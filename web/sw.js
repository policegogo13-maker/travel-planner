const SHELL='shell-v2', TILES='tiles-v1', MAX_TILES=600;
const FILES=['./','index.html','style.css','config.js','core.js','sync.js','main.js','art.js','album.js','app.js','manifest.webmanifest','vendor/leaflet.js','vendor/leaflet.css','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(SHELL).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==SHELL&&k!==TILES).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
let puts=0;
async function tile(req){
  const c=await caches.open(TILES), hit=await c.match(req);
  if(hit && Date.now()-Date.parse(hit.headers.get('date')||0)<7*864e5) return hit;
  try{
    const r=await fetch(req);
    if(r.ok){ await c.put(req,r.clone()); if(++puts%50===0){const k=await c.keys(); await Promise.all(k.slice(0,Math.max(0,k.length-MAX_TILES)).map(x=>c.delete(x)));} }
    return r.ok||!hit?r:hit;
  }catch(err){ if(hit) return hit; throw err; }
}
// 앱 파일은 온라인이면 최신본, 오프라인이면 저장본
async function shell(req){
  const c=await caches.open(SHELL);
  try{ const r=await fetch(req); if(r.ok) c.put(req,r.clone()); return r; }
  catch(err){ const h=await c.match(req,{ignoreSearch:true})||(req.mode==='navigate'&&await c.match('index.html')); if(h) return h; throw err; }
}
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET') return;
  const u=new URL(e.request.url);
  if(u.hostname==='tile.openstreetmap.org') e.respondWith(tile(e.request));
  else if(u.origin===location.origin) e.respondWith(shell(e.request));
});
