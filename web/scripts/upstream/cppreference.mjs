// cppreference：C 与 C++ 参考手册，CC BY-SA 3.0（并列 GFDL）。
// 中文站（zh.cppreference.com）目前对脚本抓取返回 403，因此只导入英文原站，并在页面标注语言为英文。
const en = (path) => [{ lang: 'en', url: `https://en.cppreference.com/w/${path}` }];

const upstream = {
  id: 'cppreference',
  name: 'cppreference',
  home: 'https://en.cppreference.com/',
  license: 'CC-BY-SA-3.0',
  licenseUrl: 'https://en.cppreference.com/w/Cppreference:Copyrights',
  attribution: 'cppreference.com contributors，同时按 GFDL 双许可',
  scope: '参考手册正文；示例代码随正文一并按 CC BY-SA 3.0 共享',
  copyrightUrl: 'https://en.cppreference.com/w/Cppreference:Copyrights',
  licenseText: { kind: 'html', url: 'https://creativecommons.org/licenses/by-sa/3.0/legalcode', selector: '#legal-code-body' },
};

const shared = {
  upstream,
  mode: 'full-text',
  language: 'en',
  assetHosts: ['en.cppreference.com'],
  // 页面标题在正文容器之外，正文里的 h2 只有目录，真正的章节从 h3 起，故降一级。
  headingShift: -1,
  content: '#mw-content-text',
  strip: [
    '.mw-editsection',
    '.mw-jump-link',
    '#toc',
    '.toc',
    '.printfooter',
    '.mw-indicators',
    '.t-navbar',
    'table.t-dsc-begin',
    '.t-dsc-see',
    '.editsection',
    '.noprint',
    '.mw-empty-elt',
    'style',
    'script',
    'sup.reference',
    '.mw-references-wrap',
  ],
};

export default [
  {
    ...shared,
    id: 'c',
    name: 'C 语言参考',
    topic: '系统与底层',
    summary: '语言基础概念、声明、表达式与复合类型，从 cppreference 英文原站导入。',
    chapters: [
      { slug: 'language-basic-concepts', title: 'Basic concepts（基本概念）', urls: en('c/language/basic_concepts') },
      { slug: 'language-statements', title: 'Statements（语句）', urls: en('c/language/statements') },
      { slug: 'language-declarations', title: 'Declarations（声明）', urls: en('c/language/declarations') },
      { slug: 'language-expressions', title: 'Expressions（表达式）', urls: en('c/language/expressions') },
      { slug: 'language-operators', title: 'Operators（运算符）', urls: en('c/language/operators') },
      { slug: 'language-function-declaration', title: 'Function declarations（函数声明）', urls: en('c/language/function_declaration') },
      { slug: 'language-pointer', title: 'Pointer（指针）', urls: en('c/language/pointer') },
      { slug: 'language-array', title: 'Array（数组）', urls: en('c/language/array') },
      { slug: 'language-struct', title: 'Struct（结构体）', urls: en('c/language/struct') },
      { slug: 'language-union', title: 'Union（联合体）', urls: en('c/language/union') },
      { slug: 'language-enum', title: 'Enum（枚举）', urls: en('c/language/enum') },
      { slug: 'preprocessor', title: 'Preprocessor（预处理器）', urls: en('c/preprocessor') },
    ],
  },
  {
    ...shared,
    id: 'cpp',
    name: 'C++ 语言参考',
    topic: '系统与底层',
    summary: '声明、类、模板与标准容器，从 cppreference 英文原站导入。',
    chapters: [
      { slug: 'language-basic-concepts', title: 'Basic concepts（基本概念）', urls: en('cpp/language/basic_concepts') },
      { slug: 'language-declarations', title: 'Declarations（声明）', urls: en('cpp/language/declarations') },
      { slug: 'language-expressions', title: 'Expressions（表达式）', urls: en('cpp/language/expressions') },
      { slug: 'language-operators', title: 'Operators（运算符）', urls: en('cpp/language/operators') },
      { slug: 'language-functions', title: 'Functions（函数）', urls: en('cpp/language/functions') },
      { slug: 'language-classes', title: 'Classes（类）', urls: en('cpp/language/classes') },
      { slug: 'language-constructor', title: 'Constructors（构造函数）', urls: en('cpp/language/constructor') },
      { slug: 'language-derived-class', title: 'Derived classes（派生类）', urls: en('cpp/language/derived_class') },
      { slug: 'language-reference', title: 'Reference（引用）', urls: en('cpp/language/reference') },
      { slug: 'language-pointer', title: 'Pointer（指针）', urls: en('cpp/language/pointer') },
      { slug: 'language-templates', title: 'Templates（模板）', urls: en('cpp/language/templates') },
      { slug: 'container-vector', title: 'std::vector（动态数组容器）', urls: en('cpp/container/vector') },
    ],
  },
];
