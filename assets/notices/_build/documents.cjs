'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { execFile } = require('node:child_process');

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'tif', 'tiff']);
const TEXT_EXTENSIONS = new Set(['txt', 'md', 'csv']);
const DOCUMENT_EXTENSIONS = new Set(['pdf', 'docx']);
const MAX_DOCX_ENTRY_BYTES = 8 * 1024 * 1024;
const MAX_DOCX_TOTAL_BYTES = 24 * 1024 * 1024;
const DEFAULT_MAX_PDF_PAGES = 50;
const DEFAULT_MAX_OCR_PAGES = 8;
const DEFAULT_OCR_DPI = 180;
const DEFAULT_MAX_PAGE_PIXELS = 12 * 1024 * 1024;
const DEFAULT_MAX_TOTAL_PIXELS = 72 * 1024 * 1024;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function extensionOf(value) {
  const match = String(value || '').match(/\.([a-z0-9]+)(?:[?#]|$)/i);
  return match ? match[1].toLowerCase() : '';
}

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function safeName(value) {
  return String(value || 'attachment')
    .replace(/[^a-z0-9._-]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90) || 'attachment';
}

function assertCachePath(cacheRoot, target) {
  const root = path.resolve(cacheRoot);
  const absolute = path.resolve(target);
  const relative = path.relative(root, absolute);
  assert(relative && !relative.startsWith('..') && !path.isAbsolute(relative),
    'Document artifacts must stay inside the repository .cache directory.');
}

function artifactPath(cacheRoot, sourceId, url, filename, kind) {
  const root = path.resolve(cacheRoot);
  const urlHash = sha256(Buffer.from(String(url || ''), 'utf8')).slice(0, 16);
  const ext = extensionOf(filename) || extensionOf(url) || (
    kind === 'pdf' ? 'pdf' :
      kind === 'docx' ? 'docx' :
        kind === 'image' ? 'img' : 'bin'
  );
  const target = path.join(root, safeName(sourceId), urlHash + '-' + safeName(filename) +
    (path.extname(filename) ? '' : '.' + ext));
  assertCachePath(root, target);
  return target;
}

function writeArtifact(cacheRoot, relativeOrAbsolute, buffer) {
  const root = path.resolve(cacheRoot);
  const target = path.isAbsolute(relativeOrAbsolute)
    ? relativeOrAbsolute
    : path.join(root, relativeOrAbsolute);
  assertCachePath(root, target);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, buffer);
  return target;
}

function readUInt16(buffer, offset) {
  assert(offset >= 0 && offset + 2 <= buffer.length, 'Invalid ZIP uint16 offset.');
  return buffer.readUInt16LE(offset);
}

function readUInt32(buffer, offset) {
  assert(offset >= 0 && offset + 4 <= buffer.length, 'Invalid ZIP uint32 offset.');
  return buffer.readUInt32LE(offset);
}

function findZipEnd(buffer) {
  const minimum = Math.max(0, buffer.length - 0xFFFF - 22);
  for (let offset = buffer.length - 22; offset >= minimum; offset -= 1) {
    if (readUInt32(buffer, offset) === 0x06054b50) return offset;
  }
  throw new Error('DOCX ZIP end-of-central-directory record is missing.');
}

function decodeZipName(bytes) {
  return bytes.toString('utf8').replace(/\\/g, '/');
}

function readZipEntries(buffer, options) {
  const opts = options || {};
  const maxEntryBytes = Number(opts.maxEntryBytes) || MAX_DOCX_ENTRY_BYTES;
  const maxTotalBytes = Number(opts.maxTotalBytes) || MAX_DOCX_TOTAL_BYTES;
  const end = findZipEnd(buffer);
  const entryCount = readUInt16(buffer, end + 10);
  const centralOffset = readUInt32(buffer, end + 16);
  const entries = [];
  let offset = centralOffset;
  for (let index = 0; index < entryCount; index += 1) {
    assert(readUInt32(buffer, offset) === 0x02014b50, 'Invalid ZIP central directory.');
    const flags = readUInt16(buffer, offset + 8);
    const method = readUInt16(buffer, offset + 10);
    const compressedSize = readUInt32(buffer, offset + 20);
    const uncompressedSize = readUInt32(buffer, offset + 24);
    const nameLength = readUInt16(buffer, offset + 28);
    const extraLength = readUInt16(buffer, offset + 30);
    const commentLength = readUInt16(buffer, offset + 32);
    const localOffset = readUInt32(buffer, offset + 42);
    const name = decodeZipName(buffer.subarray(offset + 46, offset + 46 + nameLength));
    assert(!flags || name, 'ZIP entry name is invalid.');
    entries.push({
      name,
      flags,
      method,
      compressedSize,
      uncompressedSize,
      localOffset
    });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  let total = 0;
  for (const entry of entries) {
    assert(entry.uncompressedSize <= maxEntryBytes,
      'ZIP entry exceeds the uncompressed size limit: ' + entry.name);
    total += entry.uncompressedSize;
    assert(total <= maxTotalBytes, 'DOCX exceeds the total uncompressed size limit.');
    assert(readUInt32(buffer, entry.localOffset) === 0x04034b50,
      'Invalid ZIP local file header: ' + entry.name);
    const nameLength = readUInt16(buffer, entry.localOffset + 26);
    const extraLength = readUInt16(buffer, entry.localOffset + 28);
    const start = entry.localOffset + 30 + nameLength + extraLength;
    const compressed = buffer.subarray(start, start + entry.compressedSize);
    assert(compressed.length === entry.compressedSize,
      'Truncated ZIP entry: ' + entry.name);
    if (entry.method === 0) {
      entry.data = Buffer.from(compressed);
    } else if (entry.method === 8) {
      entry.data = zlib.inflateRawSync(compressed, {
        maxOutputLength: Math.max(entry.uncompressedSize, 1024 * 1024)
      });
    } else {
      throw new Error('Unsupported ZIP compression method: ' + entry.method);
    }
    assert(entry.data.length === entry.uncompressedSize,
      'ZIP entry size mismatch: ' + entry.name);
  }
  return entries;
}

function xmlText(xml) {
  return String(xml || '')
    .replace(/<w:tab\/>/gi, '\t')
    .replace(/<w:br\/>/gi, '\n')
    .replace(/<\/w:p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function contentKind(contentType, filename, url, bytes) {
  const type = String(contentType || '').toLowerCase();
  const extension = extensionOf(filename) || extensionOf(url);
  if (type.includes('pdf') || extension === 'pdf') return 'pdf';
  if (type.includes('wordprocessingml') || extension === 'docx') return 'docx';
  if (type.startsWith('image/') || IMAGE_EXTENSIONS.has(extension)) return 'image';
  if (type.startsWith('text/') || TEXT_EXTENSIONS.has(extension)) return 'text';
  if (Buffer.isBuffer(bytes)) {
    const header = bytes.subarray(0, 12);
    if (header.subarray(0, 5).toString('ascii') === '%PDF-') return 'pdf';
    if (header.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) ||
      header.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')) ||
      /^GIF8[79]a/.test(header.toString('ascii')) ||
      header.subarray(0, 4).toString('ascii') === 'RIFF' && header.subarray(8).toString('ascii') === 'WEBP') {
      return 'image';
    }
  }
  return 'file';
}

function extractDocx(buffer, options) {
  const opts = options || {};
  const entries = readZipEntries(buffer, opts);
  const xmlEntries = entries.filter((entry) =>
    /^word\/(?:document|header\d*|footer\d*)\.xml$/i.test(entry.name));
  assert(xmlEntries.length, 'DOCX does not contain readable document XML.');
  const paragraphs = [];
  xmlEntries.forEach((entry) => {
    const text = xmlText(entry.data.toString('utf8'));
    if (text) paragraphs.push(text);
  });
  const embeddedImages = entries
    .filter((entry) => /^word\/media\//i.test(entry.name))
    .map((entry, index) => {
      const filename = path.basename(entry.name);
      const kind = contentKind('', filename, filename);
      return {
        id: 'docx-image-' + (index + 1),
        filename,
        kind,
        contentType: kind === 'image' ? 'image/' + extensionOf(filename) : 'application/octet-stream',
        bytes: Buffer.from(entry.data),
        digest: sha256(entry.data),
        size: entry.data.length
      };
    });
  if (opts.artifactRoot) {
    embeddedImages.forEach((image, index) => {
      image.path = writeArtifact(
        opts.artifactRoot,
        path.join('documents', safeName(opts.sourceId || 'source'),
          'embedded-' + sha256(Buffer.from(opts.locator || 'docx')).slice(0, 12) +
          '-' + index + '-' + image.filename),
        image.bytes
      );
      delete image.bytes;
    });
  } else {
    embeddedImages.forEach((image) => delete image.bytes);
  }
  return {
    kind: 'docx',
    text: paragraphs.join('\n\n'),
    pages: [],
    paragraphs: paragraphs.map((text, index) => ({
      paragraph: index + 1,
      text
    })),
    embeddedImages
  };
}

function decodePdfString(value) {
  return String(value || '')
    .replace(/\\([nrtbf()\\])/g, (_, escaped) => ({
      n: '\n',
      r: '\r',
      t: '\t',
      b: '\b',
      f: '\f',
      '(': '(',
      ')': ')',
      '\\': '\\'
    })[escaped])
    .replace(/\\([0-7]{1,3})/g, (_, octal) => String.fromCharCode(parseInt(octal, 8)))
    .replace(/\r?\n/g, ' ');
}

function decodeHexText(value) {
  const hex = String(value || '').replace(/[^0-9a-f]/gi, '');
  if (hex.length < 4) return '';
  const bytes = Buffer.from(hex.length % 2 ? hex + '0' : hex, 'hex');
  return bytes.toString('latin1');
}

function extractPdfTextOperator(content) {
  const values = [];
  const tokenRe = /\((?:\\.|[^\\)])*\)\s*(?:Tj|TJ)|\[(?:[\s\S]*?)\]\s*TJ|<([0-9a-fA-F\s]+)>\s*Tj/g;
  let match;
  while ((match = tokenRe.exec(content))) {
    const token = match[0];
    if (token.startsWith('<')) {
      values.push(decodeHexText(token));
      continue;
    }
    const strings = token.match(/\((?:\\.|[^\\)])*\)/g) || [];
    values.push(strings.map((value) => decodePdfString(value.slice(1, -1))).join(''));
  }
  return values.join(' ').replace(/\s+/g, ' ').trim();
}

function extractPdf(buffer, options) {
  const opts = options || {};
  const source = buffer.toString('latin1');
  const streamRe = /(\d+)\s+(\d+)\s+obj([\s\S]*?)stream\r?\n([\s\S]*?)\r?\nendstream/g;
  const textChunks = [];
  const embeddedImages = [];
  let match;
  let streamIndex = 0;
  while ((match = streamRe.exec(source))) {
    streamIndex += 1;
    const dictionary = match[3] || '';
    const raw = Buffer.from(match[4], 'latin1');
    let decoded = raw;
    if (/\/FlateDecode\b/.test(dictionary)) {
      try {
        decoded = zlib.inflateSync(raw, { maxOutputLength: 16 * 1024 * 1024 });
      } catch (error) {
        decoded = zlib.inflateRawSync(raw, { maxOutputLength: 16 * 1024 * 1024 });
      }
    }
    if (/\/Subtype\s*\/Image\b/.test(dictionary) && /\/DCTDecode\b/.test(dictionary)) {
      const digest = sha256(decoded);
      const image = {
        id: 'pdf-image-' + streamIndex,
        filename: 'page-image-' + streamIndex + '.jpg',
        kind: 'image',
        contentType: 'image/jpeg',
        bytes: Buffer.from(decoded),
        digest,
        size: decoded.length
      };
      if (opts.artifactRoot) {
        image.path = writeArtifact(
          opts.artifactRoot,
          path.join('documents', safeName(opts.sourceId || 'source'),
            'pdf-image-' + digest.slice(0, 12) + '.jpg'),
          image.bytes
        );
        delete image.bytes;
      } else {
        delete image.bytes;
      }
      embeddedImages.push(image);
      continue;
    }
    const text = extractPdfTextOperator(decoded.toString('latin1'));
    if (text) textChunks.push(text);
  }
  if (!textChunks.length) {
    const text = extractPdfTextOperator(source);
    if (text) textChunks.push(text);
  }
  return {
    kind: 'pdf',
    text: textChunks.join('\n\n').trim(),
    pages: [],
    embeddedImages,
    pagination: 'unverified'
  };
}

function runOcr(file, options) {
  const opts = options || {};
  const command = opts.command || process.env.NOTICE_OCR_COMMAND || 'tesseract';
  const standardArgs = Array.isArray(opts.args)
    ? opts.args.map((value) => String(value))
    : [file, 'stdout', '-l', opts.language || process.env.NOTICE_OCR_LANGUAGE || 'chi_sim+eng',
      '--psm', String(opts.psm || 6)];
  const envArgs = process.env.NOTICE_OCR_ARGS
    ? process.env.NOTICE_OCR_ARGS.split(/\s+/).filter(Boolean)
    : [];
  const args = envArgs.length ? envArgs.concat(standardArgs) : standardArgs;
  return new Promise((resolve, reject) => {
    execFile(command, args, {
      timeout: Number(opts.timeoutMs) || 60000,
      maxBuffer: Number(opts.maxBytes) || 2 * 1024 * 1024,
      windowsHide: true
    }, (error, stdout) => {
      if (error) {
        reject(new Error('OCR command failed: ' + error.message));
        return;
      }
      resolve(String(stdout || '').trim());
    });
  });
}

function commandOutput(command, args, options) {
  const opts = options || {};
  return new Promise((resolve, reject) => {
    execFile(command, args, {
      timeout: Number(opts.timeoutMs) || 60000,
      maxBuffer: Number(opts.maxBytes) || 4 * 1024 * 1024,
      windowsHide: true
    }, (error, stdout, stderr) => {
      if (error) {
        const status = error.code === 'ENOENT'
          ? 'PDF_TEXT_DEPENDENCY_MISSING: ' + command
          : command + ' failed: ' + error.message;
        reject(new Error(status + (stderr ? ' (' + String(stderr).trim() + ')' : '')));
        return;
      }
      resolve(String(stdout || ''));
    });
  });
}

async function pdfInfo(file, options) {
  const opts = options || {};
  const command = opts.command || process.env.NOTICE_PDFINFO_COMMAND || 'pdfinfo';
  const output = await commandOutput(command, [file], {
    timeoutMs: opts.timeoutMs,
    maxBytes: 1024 * 1024
  });
  const pagesMatch = output.match(/^Pages:\s+(\d+)\s*$/mi);
  assert(pagesMatch, 'pdfinfo did not report a page count.');
  const pages = Number(pagesMatch[1]);
  assert(Number.isInteger(pages) && pages > 0, 'pdfinfo page count is invalid.');
  assert(pages <= (Number(opts.maxPages) || DEFAULT_MAX_PDF_PAGES),
    'PDF page count exceeds the configured limit: ' + pages);
  const sizeMatch = output.match(/^Page size:\s+([\d.]+)\s+x\s+([\d.]+)\s+pts/mi);
  const pageSize = sizeMatch
    ? { width: Number(sizeMatch[1]), height: Number(sizeMatch[2]) }
    : { width: 612, height: 792 };
  const detailed = await commandOutput(command, ['-f', '1', '-l', String(pages), file], {
    timeoutMs: opts.timeoutMs,
    maxBytes: 1024 * 1024
  });
  const pageSizes = {};
  for (const match of detailed.matchAll(/^Page\s+(\d+)\s+size:\s+([\d.]+)\s+x\s+([\d.]+)\s+pts/gim)) {
    pageSizes[Number(match[1])] = {
      width: Number(match[2]),
      height: Number(match[3])
    };
  }
  for (let page = 1; page <= pages; page += 1) {
    if (!pageSizes[page]) pageSizes[page] = pageSize;
  }
  return { pages, pageSize, pageSizes };
}

function usefulExtractedText(value) {
  const text = String(value || '').normalize('NFKC').trim();
  if (text.length < 4) return false;
  const bad = (text.match(/[\uFFFD\u0000-\u0008\u000B\u000C\u000E-\u001F\uE000-\uF8FF]/g) || []).length;
  const useful = (text.match(/[\p{L}\p{N}]/gu) || []).length;
  return bad / text.length < 0.05 && useful / text.length >= 0.35;
}

function pdfPagesFromText(output, pageCount) {
  const parts = String(output || '').split(/\f/);
  if (parts.length > 1 && !parts[parts.length - 1].trim()) parts.pop();
  return Array.from({ length: pageCount }, (_, index) => ({
    page: index + 1,
    text: String(parts[index] || '').trim(),
    textSource: usefulExtractedText(parts[index]) ? 'pdftotext' : 'empty'
  }));
}

function runPdfText(file, options) {
  const opts = options || {};
  const command = opts.command || process.env.NOTICE_PDFTOTEXT_COMMAND || 'pdftotext';
  const standardArgs = Array.isArray(opts.args)
    ? opts.args.map((value) => String(value))
    : ['-layout', '-enc', 'UTF-8', file, '-'];
  const envArgs = process.env.NOTICE_PDFTOTEXT_ARGS
    ? process.env.NOTICE_PDFTOTEXT_ARGS.split(/\s+/).filter(Boolean)
    : [];
  const args = envArgs.length ? envArgs.concat(standardArgs) : standardArgs;
  return commandOutput(command, args, {
    timeoutMs: opts.timeoutMs,
    maxBytes: opts.maxBytes
  }).then((output) => {
    const pages = pdfPagesFromText(output, Number(opts.pageCount) || 1);
    return { text: pages.map((page) => page.text).join('\n\n'), pages };
  });
}

async function renderPdfPage(file, page, options) {
  const opts = options || {};
  const command = opts.command || process.env.NOTICE_PDFTOPPM_COMMAND || 'pdftoppm';
  const cacheRoot = path.resolve(opts.artifactRoot || path.join(process.cwd(), '.cache'));
  const digest = sha256(Buffer.from(file + ':' + page + ':' + (opts.dpi || DEFAULT_OCR_DPI)))
    .slice(0, 16);
  const directory = path.join(cacheRoot, 'ocr', safeName(opts.sourceId || 'source'));
  fs.mkdirSync(directory, { recursive: true });
  const prefix = path.join(directory, 'page-' + digest);
  const target = prefix + '.png';
  assertCachePath(cacheRoot, target);
  await commandOutput(command, [
    '-f', String(page),
    '-l', String(page),
    '-r', String(opts.dpi || DEFAULT_OCR_DPI),
    '-png',
    '-singlefile',
    file,
    prefix
  ], {
    timeoutMs: opts.timeoutMs,
    maxBytes: 1024 * 1024
  });
  assert(fs.existsSync(target), 'pdftoppm did not create the rendered page.');
  const stat = fs.statSync(target);
  assert(stat.isFile() && stat.size <= (opts.maxRenderedBytes || 20 * 1024 * 1024),
    'Rendered PDF page is missing or too large.');
  return {
    path: target,
    digest: sha256(fs.readFileSync(target)),
    size: stat.size
  };
}

async function extractPdfWithPoppler(file, options) {
  const opts = options || {};
  const info = await pdfInfo(file, {
    command: opts.pdfinfoCommand,
    timeoutMs: opts.timeoutMs,
    maxPages: opts.maxPages
  });
  const dpi = Number(opts.dpi) || DEFAULT_OCR_DPI;
  const maxPagePixels = Number(opts.maxPagePixels) || DEFAULT_MAX_PAGE_PIXELS;
  const maxTotalPixels = Number(opts.maxTotalPixels) || DEFAULT_MAX_TOTAL_PIXELS;
  function pixelsForPage(page) {
    const size = info.pageSizes[page] || info.pageSize;
    return Math.ceil(size.width / 72 * dpi) *
      Math.ceil(size.height / 72 * dpi);
  }
  for (let page = 1; page <= info.pages; page += 1) {
    assert(pixelsForPage(page) <= maxPagePixels,
      'Rendered PDF page exceeds the pixel limit: page ' + page);
  }
  const textual = await runPdfText(file, {
    command: opts.pdftotextCommand,
    args: opts.pdftotextArgs,
    timeoutMs: opts.timeoutMs,
    maxBytes: opts.maxBytes,
    pageCount: info.pages
  });
  const pages = textual.pages.map((page) => Object.assign({}, page));
  const renderedPages = [];
  const ocr = [];
  let ocrPages = 0;
  let totalPixels = 0;
  if (opts.ocr) {
    for (const page of pages) {
      if (usefulExtractedText(page.text)) continue;
      ocrPages += 1;
      assert(ocrPages <= (Number(opts.maxOcrPages) || DEFAULT_MAX_OCR_PAGES),
        'PDF requires OCR on more pages than the configured limit.');
      const pagePixels = pixelsForPage(page.page);
      totalPixels += pagePixels;
      assert(totalPixels <= maxTotalPixels,
        'PDF OCR rendering exceeds the total pixel limit.');
      const rendered = await renderPdfPage(file, page.page, {
        command: opts.pdftoppmCommand,
        artifactRoot: opts.artifactRoot,
        sourceId: opts.sourceId,
        dpi,
        timeoutMs: opts.timeoutMs
      });
      renderedPages.push(Object.assign({ page: page.page }, rendered));
      const text = await (opts.runOcr || runOcr)(rendered.path, opts.ocrOptions);
      page.text = usefulExtractedText(text) ? text : '';
      page.textSource = page.text ? 'ocr' : 'unreadable';
      page.ocr = true;
      page.renderedImage = path.basename(rendered.path);
      page.renderedImageDigest = rendered.digest;
      ocr.push({
        page: page.page,
        image: path.basename(rendered.path),
        text: page.text,
        locator: opts.locator + '#page=' + page.page
      });
    }
  }
  return {
    kind: 'pdf',
    pagination: 'poppler',
    pageCount: info.pages,
    pages,
    text: pages.map((page) => page.text).filter(Boolean).join('\n\n'),
    ocr,
    renderedPages,
    embeddedImages: [],
    unreadablePages: pages.filter((page) =>
      !usefulExtractedText(page.text)).map((page) => page.page)
  };
}

function inspectDocument(buffer, options) {
  const opts = options || {};
  const kind = contentKind(opts.contentType, opts.filename, opts.url, buffer);
  if (kind === 'pdf') {
    throw new Error('PDF inspection requires extractPdfWithPoppler for verified page numbers.');
  }
  if (kind === 'docx') return extractDocx(buffer, opts);
  if (kind === 'text') {
    return { kind: 'text', text: buffer.toString('utf8'), pages: [], embeddedImages: [] };
  }
  return { kind, text: '', pages: [], embeddedImages: [] };
}

module.exports = {
  IMAGE_EXTENSIONS,
  DOCUMENT_EXTENSIONS,
  extensionOf,
  contentKind,
  safeName,
  assertCachePath,
  artifactPath,
  writeArtifact,
  readZipEntries,
  extractDocx,
  extractPdf,
  pdfInfo,
  usefulExtractedText,
  runPdfText,
  renderPdfPage,
  extractPdfWithPoppler,
  inspectDocument,
  runOcr,
  sha256,
  clone
};
