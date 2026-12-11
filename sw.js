/* Letras de Louvor: service worker (uso offline). Troque o número abaixo quando quiser forçar uma limpeza do cache. */
const CACHE='letras-louvor-v5';
const SHELL=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png',
  'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
  'https://cdn.jsdelivr.net/npm/mp4-muxer@5.1.3/build/mp4-muxer.js'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>Promise.all(SHELL.map(u=>c.add(new Request(u,{cache:'reload'})).catch(()=>{})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
function put(req,res){
  if(res&&(res.ok||res.type==='opaque')){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>{});}
  return res;
}
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET'||!/^https?:/.test(req.url)||req.headers.has('range'))return;
  if(req.mode==='navigate'){
    /* página: tenta a internet por até 4 s (assim as atualizações chegam); sem internet, usa a cópia guardada */
    e.respondWith((async()=>{
      try{
        const net=fetch(req).then(r=>put(req,r));
        const r=await Promise.race([net,new Promise((_,no)=>setTimeout(()=>no(new Error('lento')),4000))]);
        return r;
      }catch(err){
        const c=(await caches.match(req))||(await caches.match('index.html'))||(await caches.match('./'));
        if(c)return c;
        return fetch(req);
      }
    })());
    return;
  }
  /* demais arquivos (bibliotecas, fontes do Google): usa a cópia guardada e atualiza em segundo plano */
  e.respondWith((async()=>{
    const c=await caches.match(req);
    const net=fetch(req).then(r=>put(req,r)).catch(()=>null);
    if(c){e.waitUntil(net);return c;}
    const r=await net;
    return r||new Response('',{status:504,statusText:'offline'});
  })());
});
