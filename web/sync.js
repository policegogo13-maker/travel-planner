'use strict';
/* 구글 드라이브의 앱 전용 숨김 폴더(appDataFolder)로 기기끼리 맞춘다.
   기록마다 수정 시각을 두고 합치므로 동시에 저장해도 다음 동기화에서 빠진 쪽이 복구된다. */
const Sync=(()=>{
const SCOPE='https://www.googleapis.com/auth/drive.appdata',API='https://www.googleapis.com/',ONKEY='travel-planner-sync-on',native=()=>!!window.AndroidBridge?.requestToken;
const cfg=read(ONKEY,{on:false,mail:''});
let state=cfg.on?'busy':'off',msg='',last=0,timer=0,running=false,again=false,edits=0,seen='',seenEdits=-1,token=null,waiting=null,gis=null;
const fail=(code,text)=>Object.assign(Error(text||code),{code});
const LABEL={ok:'동기화됨. 누르면 지금 맞추기',busy:'동기화 중',login:'구글 드라이브 연결이 필요해요',error:'동기화하지 못했어요. 누르면 다시 시도',offline:'오프라인. 연결되면 자동으로 맞춰요'};
const available=()=>native()||!!window.GOOGLE_CLIENT_ID;
const button=()=>cfg.on?`<button class="icon syncbtn" data-a="syncNow" data-state="${state}" aria-label="${LABEL[state]||''}">${ic(state==='ok'?'cloudok':state==='busy'?'cloud':'cloudx')}</button>`:'';
function set(s,m=''){const old=state;state=s;msg=m;const b=$('.syncbtn');if(b)b.outerHTML=button();const c=$('#synccard');if(c)c.outerHTML=card();else if(s==='login'&&old!==s&&!tid&&!view&&!sheet.open)render();}
const card=()=>cfg.on&&state==='login'?`<button class="card row shelf" id="synccard" data-a="syncLogin"><span class="sign">${ic('cloud')}</span><span class="grow"><b>구글 드라이브 연결하기</b><span class="sub" style="display:block">한 번 누르면 다른 기기의 기록을 가져와요</span></span></button>`:'<span id="synccard" hidden></span>';

/* ---- 로그인 ---- */
const loadGis=()=>gis||(gis=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.onload=ok;s.onerror=()=>{gis=null;s.remove();no(fail('offline'));};document.head.append(s);}));
async function getToken(interactive){
  if(token&&token.exp>Date.now()+6e4)return token.v;
  if(native())return new Promise((ok,no)=>{if(waiting)waiting.no(fail('login'));const w=waiting={ok:v=>{token={v,exp:Date.now()+3e6};ok(v);},no};if(!interactive)setTimeout(()=>{if(waiting===w){waiting=null;no(fail('offline'));}},2e4);AndroidBridge.requestToken(!!interactive);});
  try{const t=JSON.parse(sessionStorage.gtoken||'null');if(t&&t.exp>Date.now()+6e4){token=t;return t.v;}}catch{}
  if(!interactive)throw fail('login');
  await loadGis();
  return new Promise((ok,no)=>google.accounts.oauth2.initTokenClient({client_id:window.GOOGLE_CLIENT_ID,scope:SCOPE,prompt:'',login_hint:cfg.mail||undefined,
    callback:r=>{if(r.error||!r.access_token||!google.accounts.oauth2.hasGrantedAllScopes(r,SCOPE))return no(fail('login','드라이브 권한이 허용되지 않았어요'));token={v:r.access_token,exp:Date.now()+(+r.expires_in||3600)*1000};sessionStorage.gtoken=JSON.stringify(token);ok(token.v);},
    error_callback:e=>no(fail('login',e.type==='popup_failed_to_open'?'브라우저가 로그인 창을 막았어요. 팝업을 허용해 주세요':'로그인이 끝나지 않았어요'))}).requestAccessToken());
}
/* 안드로이드 앱이 결과를 돌려주는 곳 */
function onToken(v,err){const w=waiting;waiting=null;if(!w)return;v?w.ok(v):w.no(fail(err==='login'?'login':err==='offline'?'offline':'error',err==='login'?'':'구글 로그인에 실패했어요 ('+err+')'));}
const dropToken=()=>{if(token&&native())AndroidBridge.clearToken(token.v);token=null;delete sessionStorage.gtoken;};

/* ---- 드라이브 ---- */
async function api(path,o={},retry=true){
  const t=await getToken(false);let r;
  try{r=await fetch(API+path,{...o,headers:{...o.headers,Authorization:'Bearer '+t},signal:AbortSignal.timeout(6e4)});}catch{throw fail('offline');}
  if(r.status===401){dropToken();if(retry)return api(path,o,false);throw fail('login');}
  if(!r.ok&&r.status!==404){const why=await r.json().then(j=>j.error?.errors?.[0]?.reason||j.error?.status||'').catch(()=>'');
    throw fail('error',/accessNotConfigured|SERVICE_DISABLED/.test(why)?'구글 클라우드에서 Drive API를 켜야 해요':/storageQuota/.test(why)?'구글 드라이브 저장 공간이 부족해요':/insufficient/i.test(why)?'드라이브 권한이 허용되지 않았어요':`구글 드라이브 오류 ${r.status}`);}
  return r;
}
const must=async p=>{const r=await p;if(!r.ok)throw fail('error','구글 드라이브의 파일이 바뀌었어요');return r;};
async function list(){const out=[];let p='';do{const j=await(await must(api('drive/v3/files?'+new URLSearchParams({spaces:'appDataFolder',pageSize:'1000',orderBy:'createdTime',fields:'nextPageToken,files(id,name,modifiedTime)',...(p&&{pageToken:p})})))).json();out.push(...j.files);p=j.nextPageToken;}while(p);return out;}
const create=(name,blob)=>{const b='tp'+C.uid();return must(api('upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+b},body:new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name,parents:['appDataFolder']})}\r\n--${b}\r\nContent-Type: ${blob.type}\r\n\r\n`,blob,`\r\n--${b}--`])})).then(r=>r.json());};
const STATE='state.json',pname=p=>`photo_${p.id}_${p.pv||'0'}`;
const idle=()=>!sheet.open&&!$('#toast.on button')&&!Album.timer&&!document.activeElement?.matches('input:not([type=range]):not([type=checkbox]),textarea,select');

async function cycle(){
  const files=await list(),docs=files.filter(f=>f.name===STATE),byName=new Map(files.filter(f=>f.name!==STATE).map(f=>[f.name,f]));
  const mark=docs.map(d=>d.id+d.modifiedTime).join();
  /* 사진을 먼저 올려야 다른 기기가 기록만 받고 사진을 못 찾는 일이 없다 */
  for(const p of db.passes.filter(p=>p.photo&&!byName.has(pname(p)))){const b=await Photos.current(p);if(b){const f=await create(pname(p),b);byName.set(pname(p),{id:f.id,modifiedTime:f.modifiedTime});}}
  if(mark!==seen||edits!==seenEdits||!docs.length){
    let remote={};
    for(const d of docs){const r=await must(api(`drive/v3/files/${d.id}?alt=media`));let j;try{j=await r.json();}catch{j=null;}if(j&&j.v>1)throw fail('error','다른 기기의 앱이 더 새 버전이에요. 이 앱을 업데이트해 주세요');remote=C.mergeDocs(remote,C.cleanDoc(j?.rec,Date.now()));}
    const m=C.mergeDocs(localDoc(),remote);
    if(!applyDoc(m,idle()))return false;
    if(!docs.length||C.docDiffers(m,remote)||docs.length>1){
      const e=edits,body=new Blob([JSON.stringify({v:1,rec:m})],{type:'application/json'});let f;
      if(docs.length)f=await(await must(api(`upload/drive/v3/files/${docs[0].id}?uploadType=media&fields=id,modifiedTime`,{method:'PATCH',headers:{'Content-Type':'application/json'},body}))).json();
      else f=await create(STATE,body);
      for(const d of docs.slice(1))await api('drive/v3/files/'+d.id,{method:'DELETE'});
      seen=f.id+f.modifiedTime;seenEdits=e;
    }else{seen=mark;seenEdits=edits;}
  }
  let got=0;for(const p of db.passes.slice())if(p.photo&&!await Photos.current(p)){const f=byName.get(pname(p));if(!f)continue;const r=await api(`drive/v3/files/${f.id}?alt=media`);if(!r.ok)continue;await Photos.save(p.id,new Blob([await r.arrayBuffer()],{type:'image/jpeg'}),p.pv||'0');got++;}
  if(got&&view==='album'&&idle())render();
  /* 어느 탑승권에도 속하지 않은 사진은 하루 지난 것만 정리(다른 기기가 막 올린 사진 보호) */
  const used=new Set(db.passes.map(pname));for(const [n,f] of byName)if(n.startsWith('photo_')&&!used.has(n)&&Date.now()-Date.parse(f.modifiedTime)>864e5)await api('drive/v3/files/'+f.id,{method:'DELETE'});
  return true;
}
async function run(){
  if(!cfg.on)return;if(running){again=true;return;}
  clearTimeout(timer);running=true;again=false;let wait=6e4;
  try{
    if(!navigator.onLine)throw fail('offline');
    if(state!=='ok')set('busy');
    const job=async()=>{if(!cfg.mail){try{cfg.mail=(await(await api('drive/v3/about?fields=user(emailAddress)')).json()).user?.emailAddress||'';put(ONKEY,cfg);}catch(e){if(e.code==='login')throw e;}}
      if(await cycle()){last=Date.now();set('ok');}else wait=3000;};
    if(navigator.locks)await navigator.locks.request('travel-planner-sync',job);else await job();
    if(edits!==seenEdits&&wait>3000)wait=3000;
  }catch(e){set(e.code==='login'?'login':e.code==='offline'?'offline':'error',e.code==='login'||e.code==='offline'?e.message:e.code?e.message:'동기화 중 문제가 생겼어요');if(!e.code)console.error(e);if(state==='login')wait=0;}
  running=false;if(again)wait=1500;
  if(cfg.on&&wait&&(document.visibilityState==='visible'||wait<6e4))timer=setTimeout(run,wait);
}
async function login(){
  try{await getToken(true);}catch(e){if(cfg.on)set(e.code==='offline'?'offline':'login');toast(e.code==='offline'?'인터넷 연결을 확인해 주세요':e.message&&e.message!=='login'?e.message:'로그인이 끝나지 않았어요');return false;}
  if(!cfg.on){cfg.on=true;cfg.mail='';}put(ONKEY,cfg);seen='';set('busy');render();await run();
  toast(state==='ok'?'구글 드라이브와 맞췄어요':msg||'잠시 후 다시 맞출게요');return true;
}
return{
  button,card,available,login,onToken,run,
  get on(){return cfg.on;},get state(){return state;},
  dirty(){edits++;if(!cfg.on||state==='login')return;clearTimeout(timer);timer=setTimeout(run,3000);},
  async now(){if(state==='login'||state==='off')return login();seen='';await run();toast(state==='ok'?'방금 맞췄어요':state==='offline'?'인터넷에 연결되면 자동으로 맞출게요':msg||'잠시 후 다시 맞출게요');},
  menu(){if(!available())return'';
    if(!cfg.on)return `<button type="button" class="btn main" id="sy">${ic('cloud')}구글 드라이브로 자동 동기화</button><p class="sub">PC와 폰에서 같은 구글 계정으로 연결하세요. 기록과 탑승권 사진이 내 드라이브의 앱 전용 폴더에 저장돼요.</p>`;
    return `<div class="card"><b>구글 드라이브 동기화 켜짐</b><p class="sub">${h([cfg.mail,state==='ok'?'마지막으로 맞춘 시각 '+new Date(last).toLocaleTimeString('ko-KR',{hour:'numeric',minute:'2-digit'}):msg&&msg!==state?msg:LABEL[state]].filter(Boolean).join(' · '))}</p><button type="button" class="btn sm" id="syoff" style="margin-top:10px">이 기기 동기화 끄기</button></div>`;},
  bindMenu(){if(!native()&&available())loadGis().catch(()=>{});const a=$('#sy'),b=$('#syoff');if(a)a.onclick=()=>{sheet.close();login();};
    if(b)b.onclick=()=>{cfg.on=false;cfg.mail='';put(ONKEY,cfg);dropToken();clearTimeout(timer);state='off';sheet.close();render();toast('동기화를 껐어요. 기록은 이 기기에 그대로 있어요');};},
  start(){if(!cfg.on)return;if(!available()){state='off';cfg.on=false;return;}if(!native())loadGis().catch(()=>{});run();
    },
  init(){addEventListener('online',()=>run());addEventListener('offline',()=>cfg.on&&set('offline'));document.addEventListener('visibilitychange',()=>{if(cfg.on&&state!=='login'&&(document.visibilityState==='visible'||edits!==seenEdits))run();});this.start();}
};
})();
