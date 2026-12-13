// The parent fetches public files only. The opaque-origin frame creates its own
// disposable worker; neither the frame nor Python inherits the site's storage.
const frameSource = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:; connect-src 'none'"><script>
addEventListener('message',event=>{
 const port=event.ports[0]; if(!port||event.source!==parent)return;
 const {script,files,code,input}=event.data;
 const url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}));
 const worker=new Worker(url);
 worker.onerror=e=>port.postMessage({init:e.message||'解释器无法启动'});
 worker.onmessage=e=>port.postMessage(e.data);
 port.onmessage=()=>worker.terminate();
 worker.postMessage({files,code,input});
},{once:true});</script>`;
const workerSource = String.raw`
onmessage=async ({data:{files,code,input}})=>{
 const send=postMessage.bind(self);
 self.fetch=async url=>{
  const name=String(url).split('/').pop();
  if(!Object.hasOwn(files,name))throw Error('此运行环境不联网');
  return new Response(files[name],{headers:{'Content-Type':name.endsWith('wasm')?'application/wasm':'application/octet-stream'}});
 };
 let py;
 try{py=await loadPyodide({indexURL:'https://runtime.invalid/',fullStdLib:false});}
 catch(e){send({init:String(e)});return;}
 send({ready:true});
 const result=[];let size=0;
 const write=bytes=>{
  size+=bytes.length;
  if(size>65536){send({error:'输出超过 64 KiB，已停止'});close();throw Error('Output limit');}
  result.push(bytes.slice());return bytes.length;
 };
 py.setStdout({write});py.setStderr({write});
 py.globals.set('__source',code);py.globals.set('__input',input);
 let error='';
 try{py.runPython('import io, sys\nsys.stdin=io.StringIO(__input)\nexec(compile(__source, "solution.py", "exec"), {"__name__":"__main__"})\nsys.stdout.flush()');}
 catch(e){error=String(e).replace(/^[\s\S]*?(?=  File "solution.py")/,'').slice(-4000)}
 send({output:await new Blob(result).text(),error});
};`;
let assets: Promise<{ script: string; files: Record<string, ArrayBuffer> }> | undefined;
async function loadFiles() {
  const get = async (name: string) => {
    const r = await fetch('/assets/python-0.27.7/' + name);
    if (!r.ok) throw Error('无法加载 ' + name);
    return r;
  };
  const [loader, asm, ...buffers] = await Promise.all(
    ['pyodide.js', 'pyodide.asm.js', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'].map(get),
  );
  const files = Object.fromEntries(
    await Promise.all(buffers.map(async (r) => [r.url.split('/').pop()!, await r.arrayBuffer()])),
  );
  return { files, script: [await loader.text(), await asm.text(), workerSource].join('\n;\n') };
}
export function runPython(code: string, input: string, signal: AbortSignal, ready: () => void) {
  return new Promise<{ output: string; error: string; stopped?: boolean }>((resolve, reject) => {
    const frame = document.createElement('iframe'),
      { port1, port2 } = new MessageChannel();
    let ended = false;
    frame.hidden = true;
    frame.sandbox.add('allow-scripts');
    frame.srcdoc = frameSource;
    let timer = setTimeout(() => fail(Error('Python 加载超时，请检查网络后重试')), 45000);
    function clean() {
      ended = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      port1.postMessage('stop');
      port1.close();
      frame.remove();
    }
    function fail(e: unknown) {
      clean();
      reject(e);
    }
    function cancel() {
      clean();
      resolve({ output: '', error: '', stopped: true });
    }
    signal.addEventListener('abort', cancel, { once: true });
    port1.onmessage = ({ data: d }) => {
      if (ended || !d) return;
      if (d.init) return fail(Error(String(d.init)));
      if (d.ready) {
        ready();
        clearTimeout(timer);
        timer = setTimeout(() => {
          clean();
          resolve({ output: '', error: '超过 5 秒，已停止运行' });
        }, 5000);
        return;
      }
      clean();
      resolve({
        output: String(d.output || '').slice(0, 65536),
        error: String(d.error || '').slice(0, 4000),
      });
    };
    frame.onload = async () => {
      try {
        const runtime = await (assets ??= loadFiles());
        if (!ended) frame.contentWindow!.postMessage({ ...runtime, code, input }, '*', [port2]);
      } catch (e) {
        assets = undefined;
        fail(e);
      }
    };
    document.body.append(frame);
  });
}
