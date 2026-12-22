// Test-only server: never call providers or fall through unknown assets to HTML.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
export async function serveBuilt(){
  const dist=resolve('dist'),mimes={'.glb':'model/gltf-binary','.css':'text/css','.js':'text/javascript','.html':'text/html; charset=utf-8','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
  const server=createServer(async(req,res)=>{
    let path;
    try{path=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{res.writeHead(400);return res.end();}
    if(path==='/api/customer'){res.writeHead(req.method==='GET'?200:503,{'content-type':'application/json','cache-control':'no-store'});return res.end(JSON.stringify(req.method==='GET'?{ok:true,configured:false,live:false,provider:null}:{ok:false,error:'offline_smoke'}));}
    const file=resolve(dist,'.'+(path==='/'||path==='/play'?'/index.html':path));
    if(!file.startsWith(dist+sep)){res.writeHead(404);return res.end();}
    try{const bytes=await readFile(file);res.writeHead(200,{'content-type':mimes[extname(file)]||'application/octet-stream','content-length':bytes.length});res.end(bytes);}
    catch{res.writeHead(404);res.end();}
  });
  await new Promise((done,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',done)});
  return {origin:'http://127.0.0.1:'+server.address().port,close(){server.closeAllConnections();return new Promise(r=>server.close(r));}};
}
