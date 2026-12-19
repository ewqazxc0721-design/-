// Run from the package directory with npm run test:browser, then open the printed URL.
// The page uses real app scripts, an in-memory store and an isolated mock cloud.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const base = new URL('../../',import.meta.url);
const read = file => readFileSync(new URL(file,base));
const path = '/?mcp=1';
const origin = 'http://127.0.0.1:8765';
const setup = `
  const data=new Map();
  const memory={
    getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,String(value)),
    removeItem:key=>data.delete(key),clear:()=>data.clear(),
    key:i=>Array.from(data.keys())[i]??null,get length(){return data.size}
  };
  Object.defineProperty(window,'localStorage',{value:memory});
`;
const js = `
  const verify=async()=>{${read('.agents/scripts/verify-mcp-browser.js')}};
  const show=text=>{
    const output=document.createElement('pre');
    output.id='results';
    output.style.cssText='position:fixed;inset:6px;z-index:2147483646;white-space:pre-wrap;padding:20px;background:white;color:#132334;overflow:auto';
    output.textContent=text;document.body.append(output);
  };
  addEventListener('load',function ready(){
    if(!document.querySelector('body:not([data-training-starting]) .tabs.ready')||!window.TrainingEnhancements){
      requestAnimationFrame(ready);return;
    }
    verify().then(data=>{
      const rows=JSON.parse(data);
      show('PASS '+rows.length+' / '+rows.length+'\\n'+rows.map(r=>r.name).join('\\n'));
    },err=>show('FAIL '+err.message+'\\n'+err.stack));
  },{once:true});
`;
const html = read('index.html').toString()
  .replace('<head>',()=>'<head><script>'+setup+'</script>')
  .replace('"./training-ui.js?', '"./mock-session.js", "./training-ui.js?')
  .replace('</body>','<script src="/checks.js"></script></body>');
if(!html.includes('mock-session.js'))throw Error('Update the test fixture for the current script manifest');
const server=createServer((req,res)=>{
  res.setHeader('Content-Security-Policy',"default-src 'self' data: blob:; connect-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; worker-src 'none'; frame-ancestors 'none'");
  res.setHeader('Cache-Control','no-store');
  const send=(mime,value)=>{
    res.setHeader('Content-Type',mime+'; charset=utf-8');
    res.end(value);
  };
  try{
    if(req.method!=='GET'||req.headers.host!=='127.0.0.1:8765')throw Error();
    const file=decodeURIComponent(new URL(req.url,origin).pathname.slice(1));
    if(req.url===path)return send('text/html',html);
    if(file==='checks.js')return send('text/javascript',js);
    if(file==='mock-session.js')return send('text/javascript','sb={auth:{getSession:async()=>({data:{session:null}})}};');
    if(/^[a-z0-9-]+\.js$/.test(file)&&file!=='sw.js')return send('text/javascript',read(file));
    if(/^[a-z0-9-]+\.css$/.test(file))return send('text/css',read(file));
    if(/^训练动作库\/[\w-]+\.json$/.test(file))return send('application/json',read(file));
  }catch{}
  res.writeHead(404);res.end();
});
server.listen(8765,'127.0.0.1',()=>console.log(origin+path));
