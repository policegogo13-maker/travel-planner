'use strict';
const C=Core,$=s=>document.querySelector(s),KEY='travel-planner',FXKEY='travel-planner-fx';
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const I={back:'<path d="M15 5l-7 7 7 7"/>',cloud:'<path d="M7 18a4.500 4.500 0 01-.5-9A6 6 0 0118 10a4 4 0 010 8z"/>',cloudok:'<path d="M7 18a4.500 4.500 0 01-.5-9A6 6 0 0118 10a4 4 0 010 8z"/><path d="M9.500 13.500l2 2 3.500-4"/>',cloudx:'<path d="M7 18a4.500 4.500 0 01-.5-9A6 6 0 0118 10a4 4 0 010 8z"/><path d="M12 10v3M12 15.500v.1"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',route:'<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.500 3.500 0 000-7H9a3.500 3.500 0 010-7h7"/>',wallet:'<path d="M4 7h16v12H4zM4 7l11-3v3M16 13h1"/>',fx:'<path d="M4 9h15l-4-4M20 15H5l4 4"/>',check:'<path d="M4 6l1.500 1.500L8 5M4 13l1.500 1.500L8 12M12 6h8M12 13h8M12 20h8M5 20h1"/>',search:'<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.500-4.500"/>',up:'<path d="M6 15l6-6 6 6"/>',down:'<path d="M6 9l6 6 6-6"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',plus:'<path d="M12 5v14M5 12h14"/>'};
const ic=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const DAYC=['#1c5fb8','#b3372b','#1f7a4a','#7a3fa8','#a85a00','#0a7480','#a82a70','#4c5a66'];
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d;}catch{return d;}};
const RECKEY='travel-planner-rec';
let db=read(KEY,null),fx=read(FXKEY,{rates:null,at:0,custom:{}});
/* 기록이 없거나 깨졌으면 수정 이력도 버린다. 그래야 '모두 삭제'로 오해해 다른 기기 기록까지 지우지 않는다 */
const tidyDB=d=>{const g=Array.isArray(d?.gone)?d.gone:[];return{...C.cleanDB(d),gone:g};};
try{db=tidyDB(db);}catch{db={v:1,trips:[],courses:[],passes:[],gone:[]};localStorage.removeItem(RECKEY);}
let view='',tid=sessionStorage.tid||null,tab='course',day=1,map,layer,found,calc={a:'100',from:'USD',to:'KRW'};
const T=()=>db.trips.find(t=>t.id===tid);
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true;}catch{toast('저장 공간이 부족해 저장하지 못했어요. 백업 후 오래된 여행을 지워 주세요');return false;}};
const flat=()=>C.flatten(C.cleanDB(db),fx.custom);
const saveRec=()=>put(RECKEY,C.stamp(read(RECKEY,{}),flat(),Date.now()));
const save=()=>{const ok=put(KEY,db)&&saveRec();if(ok)Sync.dirty();return ok;};
/* 동기화가 쓰는 두 함수: 지금 기록 내보내기, 합친 결과 반영하기 */
const localDoc=()=>{saveRec();return C.toDoc(read(RECKEY,{}),flat());};
function applyDoc(doc,idle){
  const n=C.fromDoc(doc),same=JSON.stringify(C.flatten(n.db,n.custom))===JSON.stringify(sortKeys(flat(),C.flatten(n.db,n.custom)));
  if(same)return put(RECKEY,n.rec);
  if(!idle)return false;
  const ids=new Set(n.db.passes.map(p=>p.id));n.db.gone=[...new Set([...db.gone,...db.passes.map(p=>p.id)])].filter(x=>!ids.has(x));
  if(!put(KEY,n.db)||!put(RECKEY,n.rec))throw Object.assign(Error('이 기기의 저장 공간이 부족해요'),{code:'error'});
  db=n.db;fx={...fx,custom:n.custom};put(FXKEY,fx);
  const m=$('#main').scrollTop,p=$('#plan')?.scrollTop,c=map&&[map.getCenter(),map.getZoom()];render();$('#main').scrollTop=m;if($('#plan')&&p)$('#plan').scrollTop=p;if(map&&c)map.setView(...c,{animate:false});
  return true;
}
/* 키 순서만 다른 경우를 같다고 보기 위해 b의 순서로 맞춘다 */
function sortKeys(a,b){const o={};for(const k in b)if(k in a)o[k]=a[k];for(const k in a)if(!(k in o))o[k]=a[k];return o;}
addEventListener('storage',e=>{if(e.key===KEY){try{db=tidyDB(read(KEY,db));}catch{return;}render();}if(e.key===FXKEY)fx=read(FXKEY,fx);});

let tt;function toast(m,undo){const e=$('#toast');e.innerHTML=`<span>${h(m)}</span>`+(undo?'<button>되돌리기</button>':'');if(undo)e.querySelector('button').onclick=()=>{undo();e.className='';};e.className='on';clearTimeout(tt);tt=setTimeout(()=>e.className='',undo?6000:3500);}
/* 삭제는 바로 실행하고 되돌리기 제공 */
function change(msg,fn){const old=JSON.stringify(db);fn();save();render();toast(msg,()=>{db=JSON.parse(old);save();render();});}

const sheet=$('#sheet');
function open(title,body,onsubmit,foot=''){
  sheet.innerHTML=`<form method="dialog" novalidate><div class="head"><h2>${h(title)}</h2><button type="button" class="icon" data-close aria-label="닫기">${ic('x')}</button></div>${body}${onsubmit?`<div class="foot">${foot}<button class="btn main">저장</button></div>`:''}</form>`;
  sheet.querySelector('[data-close]').onclick=()=>sheet.close();
  const f=sheet.querySelector('form');
  f.onsubmit=e=>{e.preventDefault();if(onsubmit&&onsubmit(Object.fromEntries(new FormData(f)),f)!==false)sheet.close();};
  if(!sheet.open)sheet.showModal();sheet.scrollTop=0;return f;}
sheet.onclick=e=>{if(e.target===sheet)sheet.close();};
const F=(label,inner)=>`<label class="f">${label}${inner}</label>`;
const inp=(n,v='',a='')=>`<input name="${n}" value="${h(v)}" autocomplete="off" ${a}>`;
const opts=(list,v)=>list.map(([k,l])=>`<option value="${h(k)}"${String(k)===String(v)?' selected':''}>${h(l)}</option>`).join('');
const curOpts=v=>opts(Object.entries(C.CURS).map(([k,n])=>[k,`${k} ${n}`]),v);
const dayOpts=(t,v)=>opts([[0,'보관함 (날짜 미정)'],...Array.from({length:C.days(t)},(_,i)=>[i+1,`${i+1}일차 · ${C.fmtDate(C.addDays(t.start,i))}`])],v);

/* ---------- 화면 ---------- */
function render(){
  const t=T();if(!t){tid=null;delete sessionStorage.tid;}
  if(map){map.remove();map=null;}
  Album.leave();
  document.title=view==='album'?'탑승권 앨범 · 여행 플래너':t?t.name+' · 여행 플래너':'여행 플래너';
  $('#main').classList.toggle('cabinbg',view==='album');
  if(view==='album'){$('#top').className='';$('#top').innerHTML=`<button class="icon" data-a="home" aria-label="여행 목록">${ic('back')}</button><div class="title"><b>탑승권 앨범</b></div>${Sync.button()}`;$('#tabs').innerHTML='';return Album.render();}
  $('#top').className=t?'sky':'';
  $('#top').innerHTML=t?`${Art.header}<button class="icon" data-a="home" aria-label="여행 목록">${ic('back')}</button><button class="title" data-a="editTrip"><b>${h(t.name)}</b><span class="num">${C.fmtDate(t.start)} – ${C.fmtDate(t.end)}</span></button>${Sync.button()}<button class="icon" data-a="editTrip" aria-label="여행 정보 수정">${ic('edit')}</button>`
    :`<div class="title"><b>여행 플래너</b></div>${Sync.button()}<button class="icon" data-a="menu" aria-label="설정과 백업">${ic('menu')}</button>`;
  $('#tabs').innerHTML=t?[['course','코스','route'],['money','가계부','wallet'],['fx','환율','fx'],['check','준비물','check']].map(([k,l,i])=>`<button data-tab="${k}"${tab===k?' aria-current="page"':''}>${ic(i)}${l}</button>`).join(''):'';
  if(!t)return home();
  if(day>C.days(t))day=1;
  ({course,money,fx:rates,check})[tab](t);
}
function home(){
  const now=C.today(),list=db.trips.slice().sort((a,b)=>(a.end<now)-(b.end<now)||(a.start<b.start?-1:1));
  const card=t=>{const s=C.summary(t),n=Math.round((Date.parse(t.start)-Date.parse(now))/864e5),live=n<=0&&t.end>=now,past=t.end<now;
    return `<button class="pass${past?' past':''}" data-trip="${h(t.id)}"><span class="ticket"><b class="name">${h(t.name)}</b><span class="legs num"><span><small>출발</small>${C.fmtDate(t.start)}</span><i class="path"><svg viewBox="0 0 24 24" aria-hidden="true">${Art.small}</svg></i><span><small>도착</small>${C.fmtDate(t.end)}</span></span><span class="sub num">장소 ${t.places.length}곳 · ${C.money(s.total)} 사용${t.budget?` / ${C.money(t.budget)}`:''}</span></span><span class="stub"><small>${past?'다녀온':live?'여행 중':'출발까지'}</small><b class="num">${past?'여행':live?1-n+'일차':'D-'+n}</b></span></button>`;};
  $('#main').innerHTML=`${Art.windows()}<div class="page home">${Sync.card()}${list.map(card).join('')||`<div class="empty">${Art.flying}<b>첫 여행을 만들어 보세요</b>날짜를 정하면 일차별로 코스를 짤 수 있어요.</div>`}
    <button class="btn main" data-a="newTrip">${ic('plus')}새 여행 만들기</button>
    <button class="card row shelf" data-a="album">${Art.book}<span class="grow"><b>탑승권 앨범</b><span class="sub num" style="display:block">${db.passes.length?`${db.passes.length}번의 비행을 모았어요`:'탑승권 사진을 책처럼 모아 보세요'}</span></span></button></div>`;
}

/* ---------- 코스 ---------- */
const ofDay=(t,d)=>t.places.filter(p=>p.day===d);
const gdir=(a,b,via=[])=>`https://www.google.com/maps/dir/?api=1&origin=${a.lat},${a.lng}&destination=${b.lat},${b.lng}`+(via.length?`&waypoints=${via.map(p=>p.lat+','+p.lng).join('%7C')}`:'');
function course(t){
  const n=C.days(t);
  $('#main').innerHTML=`<div id="course"><div id="mapwrap"><div id="map"></div><div id="search"><form><input type="search" enterkeyhint="search" placeholder="장소, 주소, 구글 지도 링크" aria-label="장소 검색"><button class="icon" aria-label="검색">${ic('search')}</button></form><div id="results"></div></div></div><section id="plan"></section></div>`;
  $('#search form').onsubmit=e=>{e.preventDefault();search(t);};
  $('#search input').oninput=e=>{if(!e.target.value)$('#results').innerHTML='';};
  map=L.map('map',{zoomControl:false});L.control.zoom({position:'bottomright'}).addTo(map);
  map.attributionControl.setPrefix(false);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,crossOrigin:true,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(map);
  layer=L.layerGroup().addTo(map);found=L.layerGroup().addTo(map);
  map.setView([36.4,127.9],6);
  map.on('contextmenu',e=>{const ll=e.latlng.wrap();placeForm(t,{name:'',lat:ll.lat,lng:ll.lng});});
  plan(t,true);
}
function plan(t,fit){
  const n=C.days(t),ps=day<0?t.places.filter(p=>p.day>0):ofDay(t,day);
  const tabs=[[-1,'전체',`${n}일`],...Array.from({length:n},(_,i)=>[i+1,`${i+1}일차`,C.fmtDate(C.addDays(t.start,i))]),[0,'보관함',ofDay(t,0).length+'곳']];
  let list='';
  if(day<0){list=Array.from({length:n},(_,i)=>{const d=ofDay(t,i+1);return `<button class="stop" style="width:100%;margin-top:8px" data-day="${i+1}"><span class="sign" style="background:${DAYC[i%8]};color:#fff">${i+1}</span><span class="body"><b>${C.fmtDate(C.addDays(t.start,i))}</b><span class="sub">${d.map(p=>h(p.name)).join(' → ')||'아직 비어 있어요'}</span></span></button>`;}).join('');}
  else if(!ps.length)list=`<div class="empty">${Art.flying}<b>${day?`${day}일차가 비어 있어요`:'보관함이 비어 있어요'}</b>위에서 장소를 검색하거나, 지도를 길게 눌러 추가하세요.</div>`;
  else{list='<ol class="stops">'+ps.map((p,i)=>{const q=ps[i+1];return `<li><div class="stop${p.done?' done':''}"><span class="sign">${i+1}</span><button class="body" data-place="${p.id}"><b>${h(p.name)}</b><span class="sub">${h([p.time,p.memo||p.addr].filter(Boolean).join(' · ').slice(0,90))}</span></button><span class="move"><button data-mv="-1" data-id="${p.id}" aria-label="위로"${i?'':' disabled'}>${ic('up')}</button><button data-mv="1" data-id="${p.id}" aria-label="아래로"${q?'':' disabled'}>${ic('down')}</button></span></div>${q?day?`<div class="leg num">직선 ${C.fmtDist(C.dist(p,q))} <a href="${gdir(p,q)}" target="_blank" rel="noopener">길찾기</a></div>`:'<div style="height:8px"></div>':''}</li>`;}).join('')+'</ol>';}
  const tot=ps.slice(1).reduce((s,p,i)=>s+C.dist(ps[i],p),0);
  $('#plan').innerHTML=`<div id="days">${tabs.map(([k,a,b])=>`<button data-day="${k}" aria-pressed="${k===day}">${a}<small class="num">${b}</small></button>`).join('')}</div>${list}
   ${day>0&&ps.length>1?`<p class="sub num" style="margin-bottom:10px">${ps.length}곳, 직선거리 합계 ${C.fmtDist(tot)}</p>`:''}
   ${day>=0?`<div class="tools">${day&&ps.length>1?`<a class="btn sm" target="_blank" rel="noopener" href="${gdir(ps[0],ps[ps.length-1],ps.slice(1,-1).slice(0,9))}">전체 길찾기</a>`:''}${day&&ps.length>2?'<button class="btn sm" data-a="optimize">가까운 순 정렬</button>':''}${ps.length?'<button class="btn sm" data-a="saveCourse">코스로 저장</button>':''}<button class="btn sm" data-a="loadCourse">저장한 코스 불러오기</button></div>`:''}`;
  $('#days [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'center'});
  layer.clearLayers();
  const groups=day<0?Array.from({length:n},(_,i)=>ofDay(t,i+1)):[ps];
  groups.forEach((g,gi)=>{const c=day<0?DAYC[gi%8]:day?DAYC[(day-1)%8]:'#4c5a66';
    if(g.length>1&&day)L.polyline(g.map(p=>[p.lat,p.lng]),{color:c,weight:4,opacity:.8,dashArray:'2 8'}).addTo(layer);
    g.forEach((p,i)=>L.marker([p.lat,p.lng],{title:p.name,alt:p.name,icon:L.divIcon({className:'',iconSize:[30,30],html:`<div class="pin" style="width:30px;height:30px;background:${c}">${i+1}</div>`})}).on('click',()=>placeForm(t,p)).addTo(layer));});
  if(fit){const all=ps.length?ps:t.places;if(all.length)map.fitBounds(L.latLngBounds(all.map(p=>[p.lat,p.lng])),{paddingTopLeft:[40,76],paddingBottomRight:[40,30],maxZoom:15});}
}
let busy=false;
async function search(t){
  const q=$('#search input').value.trim(),box=$('#results');if(!q||busy)return;
  const loc=C.parseLoc(q);
  if(loc){box.innerHTML='';map.setView([loc.lat,loc.lng],16);return placeForm(t,loc);}
  if(/^https?:/i.test(q)){box.innerHTML='<p class="sub">이 링크에는 좌표가 없어요. 짧은 공유 링크라면 브라우저에서 연 뒤 주소창의 긴 주소를 붙여 넣어 주세요.</p>';return;}
  busy=true;box.innerHTML='<p class="sub">찾는 중…</p>';
  try{
    const b=map.getBounds(),u=new URLSearchParams({format:'jsonv2',q,limit:8,'accept-language':'ko'});
    if(map.getZoom()>8)u.set('viewbox',[b.getWest(),b.getNorth(),b.getEast(),b.getSouth()].join());
    const r=await fetch('https://nominatim.openstreetmap.org/search?'+u,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw 0;
    const res=(await r.json()).map(x=>({name:x.name.split(';')[0]||x.display_name.split(',')[0],addr:x.display_name,lat:+x.lat,lng:+x.lon}));
    if(!box.isConnected)return;
    found.clearLayers();
    box.innerHTML=res.map((x,i)=>`<button data-i="${i}"><b>${h(x.name)}</b><span class="sub" style="display:block">${h(x.addr)}</span></button>`).join('')||'<p class="sub">결과가 없어요. 현지어나 영어 이름으로 찾거나, 지도를 길게 눌러 직접 추가하세요.</p>';
    box.onclick=e=>{const k=e.target.closest('[data-i]');if(!k)return;const x=res[k.dataset.i];box.innerHTML='';map.setView([x.lat,x.lng],16);placeForm(t,x);};
    res.forEach(x=>L.circleMarker([x.lat,x.lng],{radius:8,color:'#1b1d1f',fillColor:'#ffc81a',fillOpacity:1}).on('click',()=>placeForm(t,x)).addTo(found));
    if(res.length)map.fitBounds(L.latLngBounds(res.map(x=>[x.lat,x.lng])),{maxZoom:15,padding:[40,40]});
  }catch{if(box.isConnected)box.innerHTML='<p class="sub">검색하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.</p>';}
  finally{setTimeout(()=>busy=false,1000);} /* 검색 서버 이용 규칙: 1초에 1회 */
}
function placeForm(t,p){
  const isNew=!p.id;
  const f=open(isNew?'장소 추가':'장소 수정',F('이름',inp('name',p.name,'maxlength="120" required'))+(p.addr?`<p class="sub">${h(p.addr)}</p>`:'')+
   `<div class="two">${F('날짜',`<select name="day">${dayOpts(t,isNew?Math.max(day,day<0?1:0):p.day)}</select>`)}${F('시간',inp('time',p.time,'type="time"'))}</div>`+F('메모',`<textarea name="memo" maxlength="2000" placeholder="예약 번호, 영업시간 등">${h(p.memo)}</textarea>`)+
   (isNew?'':`<label class="chk"><input type="checkbox" name="done"${p.done?' checked':''}>다녀왔어요</label>`)+`<a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${isNew||!p.name?p.lat+','+p.lng:encodeURIComponent(p.name+' '+(p.addr||''))}">구글 지도에서 보기</a>`,
  d=>{if(!d.name.trim()){f.name.focus();toast('장소 이름을 적어 주세요');return false;}
    const v={name:d.name.trim(),day:+d.day,time:d.time,memo:d.memo.trim(),done:!!d.done};
    const live=T(),old=live.places.find(x=>x.id===p.id);
    if(old){if(old.day!==v.day){live.places=live.places.filter(x=>x!==old);live.places.push(old);}Object.assign(old,v);}
    else live.places.push({id:C.uid(),lat:p.lat,lng:p.lng,addr:p.addr||'',...v});
    save();if(day>=0)day=v.day;found?.clearLayers();const s=$('#search input');if(s){s.value='';$('#results').innerHTML='';}plan(live,isNew);if(isNew)toast('코스에 추가했어요');},
  isNew?'':'<button type="button" class="btn bad" data-del>삭제</button>');
  const del=f.querySelector('[data-del]');if(del)del.onclick=()=>{sheet.close();change('장소를 삭제했어요',()=>{const x=T();x.places=x.places.filter(y=>y.id!==p.id);});};
}
function saveCourse(t){const ps=ofDay(t,day);open('코스로 저장',`<p class="sub">${ps.length}곳을 순서대로 저장해 두고 다른 날이나 다른 여행에서 불러올 수 있어요.</p>`+F('코스 이름',inp('name',`${t.name} ${day?day+'일차':'보관함'}`,'maxlength="80"')),d=>{db.courses.push({id:C.uid(),name:d.name.trim()||'코스',places:ps.map(p=>({...p,day:0,done:false}))});if(save())toast('코스를 저장했어요');});}
function loadCourse(t){
  open('저장한 코스',`<div class="list">${db.courses.map(c=>`<div class="item"><span class="grow"><b>${h(c.name)}</b><span class="sub" style="display:block">${h(c.places.map(p=>p.name).join(' → '))}</span></span><button type="button" class="btn sm main" data-use="${h(c.id)}">추가</button><button type="button" class="icon" data-rm="${h(c.id)}" aria-label="${h(c.name)} 삭제">${ic('x')}</button></div>`).join('')||'<div class="empty"><b>저장한 코스가 없어요</b>장소가 있는 날에서 “코스로 저장”을 누르면 여기에 모입니다.</div>'}</div>`);
  sheet.querySelector('.list').onclick=e=>{const u=e.target.closest('[data-use]'),r=e.target.closest('[data-rm]');
    if(u){const c=db.courses.find(x=>x.id===u.dataset.use);sheet.close();change(`${c.places.length}곳을 추가했어요`,()=>T().places.push(...c.places.map(p=>({...p,id:C.uid(),day}))));}
    if(r){sheet.close();change('코스를 삭제했어요',()=>{db.courses=db.courses.filter(x=>x.id!==r.dataset.rm);});}};
}

/* ---------- 가계부 · 예산 ---------- */
function money(t){
  const s=C.summary(t),over=t.budget&&s.left<0,now=C.today(),left=now>t.end?0:Math.round((Date.parse(t.end)-Date.parse(now<t.start?t.start:now))/864e5)+1;
  const bar=(v,m)=>`<div class="bar${v>m?' over':''}"><i style="width:${Math.min(100,m?v/m*100:0)}%"></i></div>`;
  const max=Math.max(1,...Object.values(s.by)),dates=[...new Set(t.expenses.map(e=>e.date))].sort().reverse(),st=C.settle(t);
  const curs={};t.expenses.forEach(e=>{if(e.cur!=='KRW')curs[e.cur]=(curs[e.cur]||0)+e.amount;});
  $('#main').innerHTML=`<div class="page"><button class="btn main" data-a="newExp">${ic('plus')}지출 기록</button>
  <section class="card"><div class="between"><h2>${t.budget?over?'예산 초과':'남은 예산':'총 지출'}</h2><button class="btn sm" data-a="budget">예산 설정</button></div>
  <div class="big num${over?' bad':''}">${C.money(t.budget?Math.abs(s.left):s.total)}</div>
  ${t.budget?`${Art.flight(s.total/t.budget)}<p class="sub num">예산 ${C.money(t.budget)} 중 ${C.money(s.total)} 사용${left&&s.left>0?`. 남은 ${left}일 동안 하루 ${C.money(Math.floor(s.left/left))}`:''}</p>`:'<p class="sub">예산을 정하면 남은 금액과 하루 사용 가능 금액을 보여 드려요.</p>'}
  ${Object.keys(curs).length?`<p class="sub num">현지 통화 지출 ${Object.entries(curs).map(([k,v])=>C.money(v,k)).join(', ')}</p>`:''}
  ${s.total||Object.keys(t.catBudget).length?`<div class="cats">${C.CATS.filter(([k])=>s.by[k]||t.catBudget[k]).map(([k,l])=>{const b=t.catBudget[k];return `<div><div class="between"><span>${l}</span><span class="num${b&&s.by[k]>b?' bad':''}">${C.money(s.by[k])}${b?` <span class="sub">/ ${C.money(b)}</span>`:''}</span></div>${bar(s.by[k],b||max)}</div>`;}).join('')}</div>`:''}</section>
  ${t.people.length>1?`<section class="card"><h2>정산</h2>${st.map(x=>`<div class="between" style="padding-top:8px"><span>${h(x.from)} → ${h(x.to)}</span><b class="num">${C.money(x.amount)}</b></div>`).join('')||'<p class="sub">보낼 돈이 없어요. 공동 지출로 기록하면 자동으로 나눠 계산해요.</p>'}</section>`:''}
  <section class="card"><div class="between"><h2>지출 내역</h2>${t.expenses.length?'<button class="btn sm" data-a="csv">엑셀용 CSV 저장</button>':''}</div>${dates.map(d=>{const es=t.expenses.filter(e=>e.date===d);return `<div class="between dayhead"><span class="num">${C.fmtDate(d)}</span><span class="num">${C.money(es.reduce((a,e)=>a+C.krw(e),0))}</span></div><div class="list">${es.map(e=>`<button class="item" data-exp="${e.id}"><span class="grow">${h(e.memo||C.CATS.find(c=>c[0]===e.cat)[1])}<span class="sub" style="display:block">${h([C.CATS.find(c=>c[0]===e.cat)[1],e.payer,e.shared?'공동':''].filter(Boolean).join(' · '))}</span></span><span class="amt num">${C.money(e.amount,e.cur)}${e.cur==='KRW'?'':`<small>${C.money(C.krw(e))}</small>`}</span></button>`).join('')}</div>`;}).join('')||'<div class="empty"><b>아직 지출이 없어요</b>현지 통화로 적으면 원화로 자동 환산됩니다.</div>'}</section></div>`;
}
function expForm(t,e){
  const now=C.today(),isNew=!e;e=e||{date:now>=t.start&&now<=t.end?now:t.start,cat:'food',cur:t.cur,rate:0,payer:t.people[0]||'',shared:t.people.length>1};
  const f=open(isNew?'지출 기록':'지출 수정',`<div class="two">${F('금액',inp('amount',e.amount??'','inputmode="decimal"'))}${F('통화',`<select name="cur">${curOpts(e.cur)}</select>`)}</div><label class="f" id="ratebox"><span></span>${inp('rate','','inputmode="decimal"')}</label><p class="num" id="krw" style="font-weight:700"></p>
   <div class="two">${F('분류',`<select name="cat">${opts(C.CATS,e.cat)}</select>`)}${F('날짜',inp('date',e.date,'type="date"'))}</div>${F('내용',inp('memo',e.memo,'maxlength="200" placeholder="점심, 지하철 등"'))}`+
   (t.people.length>1?`${F('결제한 사람',`<select name="payer">${opts([...new Set([...t.people,e.payer].filter(Boolean))].map(p=>[p,p]),e.payer)}</select>`)}<label class="chk"><input type="checkbox" name="shared"${e.shared?' checked':''}>공동 지출 (${t.people.length}명이 똑같이 나눔)</label>`:''),
  d=>{const a=C.num(d.amount),u=C.unit(d.cur),r=d.cur==='KRW'?1:C.num(d.rate)/u;
    if(a===0){f.amount.focus();toast('금액을 적어 주세요');return false;}
    if(!(r>0)){f.rate.focus();toast('환율을 적어 주세요');return false;}
    if(!C.isDate(d.date)){f.date.focus();toast('날짜를 선택해 주세요');return false;}
    /* 환율칸을 건드리지 않았으면 반올림 전 값을 그대로 저장 */
    const v={amount:a,cur:d.cur,rate:d.cur!=='KRW'&&d.rate===shown?exact:r,cat:d.cat,date:d.date,memo:d.memo.trim(),payer:d.payer??e.payer??'',shared:t.people.length>1?!!d.shared:!!e.shared};
    const live=T(),old=live.expenses.find(x=>x.id===e.id);if(old)Object.assign(old,v);else live.expenses.push({id:C.uid(),...v});save();render();},
  isNew?'':'<button type="button" class="btn bad" data-del>삭제</button>');
  let exact=0,shown='';
  const calcK=()=>{const c=f.cur.value,a=C.num(f.amount.value),r=c==='KRW'?1:f.rate.value===shown?exact:C.num(f.rate.value)/C.unit(c);$('#krw').textContent=c==='KRW'?'':r?`원화 ${C.money(a*r)}`:'저장된 환율이 없어요. 적용할 환율을 적어 주세요.';};
  const setCur=r=>{const c=f.cur.value,u=C.unit(c);$('#ratebox').style.display=c==='KRW'?'none':'';$('#ratebox span').textContent=`적용 환율 (${u} ${c} = 몇 원)`;exact=r||C.krwPer(c,fx);shown=exact?String(+(exact*u).toFixed(4)):'';f.rate.value=shown;calcK();};
  setCur(e.cur!=='KRW'&&e.rate);f.cur.onchange=()=>setCur();f.amount.oninput=f.rate.oninput=calcK;if(isNew)f.amount.focus();
  const del=f.querySelector('[data-del]');if(del)del.onclick=()=>{sheet.close();change('지출을 삭제했어요',()=>{const x=T();x.expenses=x.expenses.filter(y=>y.id!==e.id);});};
}
function budgetForm(t){open('예산 설정',F('총 예산 (원)',inp('budget',t.budget||'','inputmode="numeric" placeholder="1,500,000"'))+'<p class="sub">분류별 예산은 필요한 것만 적으세요.</p><div class="two">'+C.CATS.map(([k,l])=>F(l,inp(k,t.catBudget[k]||'','inputmode="numeric"'))).join('')+'</div>',d=>{const x=T();x.catBudget={};let sum=0;C.CATS.forEach(([k])=>{const v=Math.max(0,C.num(d[k]));if(v){x.catBudget[k]=v;sum+=v;}});x.budget=Math.max(0,C.num(d.budget))||sum;save();render();});}

/* ---------- 환율 ---------- */
async function loadFx(force){
  if(!force&&fx.rates&&Date.now()-fx.at<12*36e5)return;
  try{const r=await fetch('https://open.er-api.com/v6/latest/USD',{signal:AbortSignal.timeout(12000)}),j=await r.json();if(j.result!=='success'||!(j.rates?.KRW>0))throw 0;
    const rates={};Object.keys(C.CURS).forEach(c=>{if(j.rates[c]>0)rates[c]=j.rates[c];});
    fx={...fx,rates,at:Date.now(),asof:j.time_last_update_unix*1000};put(FXKEY,fx);if(T()&&tab==='fx'&&!sheet.open)render();if(force)toast('환율을 새로 받았어요');
  }catch{if(force)toast('환율을 받지 못했어요. 인터넷 연결을 확인해 주세요');}
}
function rates(t){
  if(!calc.init){calc={init:1,a:String(C.unit(t.cur)*(t.cur==='KRW'?1000:t.cur==='JPY'?10:1)),from:t.cur==='KRW'?'USD':t.cur,to:'KRW'};}
  const list=[...new Set([t.cur,'JPY','USD','EUR','CNY','TWD','THB','VND',...Object.keys(fx.custom)])].filter(c=>c!=='KRW');
  $('#main').innerHTML=`<div class="page"><section class="card" style="display:grid;gap:12px"><div class="between mid"><h2>환율 계산기</h2>${Art.globe}</div>
  <div class="two">${F('금액',`<input id="ca" class="in fx num" inputmode="decimal" value="${h(calc.a)}">`)}${F('통화',`<select id="cf" style="height:60px">${curOpts(calc.from)}</select>`)}</div>
  <button class="btn" data-a="swap">${ic('fx')}통화 서로 바꾸기</button>
  <div class="two" style="align-items:end"><div><span class="sub">환산 금액</span><div class="big num" id="cr" aria-live="polite"></div></div>${F('바꿀 통화',`<select id="ct">${curOpts(calc.to)}</select>`)}</div></section>
  <section class="card"><div class="between"><h2>원화 기준 환율</h2><button class="btn sm" data-a="reloadFx">새로 받기</button></div><p class="sub">${fx.rates?`${new Date(fx.asof).toLocaleString('ko-KR',{month:'long',day:'numeric',hour:'numeric'})} 고시`:'아직 받은 환율이 없어요'}. 참고용 기준 환율이라 실제 환전·카드 환율과 다를 수 있어요. 눌러서 직접 정할 수 있어요.</p>
  <div class="list" style="margin-top:10px">${list.map(c=>{const r=C.krwPer(c,fx),u=C.unit(c);return `<button class="item" data-rate="${c}"><span class="grow">${C.CURS[c]}<span class="sub" style="display:block">${u} ${c}${fx.custom[c]?' · 직접 입력':''}</span></span><span class="amt num">${r?(r*u).toLocaleString('ko-KR',{maximumFractionDigits:2})+'원':'입력'}</span></button>`;}).join('')}</div>
  <p class="sub" style="margin-top:8px"><a href="https://www.exchangerate-api.com" target="_blank" rel="noopener" style="color:inherit">Rates By Exchange Rate API</a></p></section></div>`;
  const go=()=>{calc={init:1,a:$('#ca').value,from:$('#cf').value,to:$('#ct').value};const v=C.convert(C.num(calc.a),calc.from,calc.to,fx);$('#cr').textContent=v===null?'환율 없음':C.money(v,calc.to);};
  $('#ca').oninput=$('#cf').onchange=$('#ct').onchange=go;go();
}
function rateForm(c){const u=C.unit(c),r=C.krwPer(c,fx);open(`${C.CURS[c]} 환율`,F(`${u} ${c} = 몇 원`,inp('r',r?+(r*u).toFixed(4):'','inputmode="decimal"'))+'<p class="sub">환전소에서 실제로 바꾼 환율을 적어 두면 앞으로 기록하는 지출에 적용돼요. 비우면 자동 환율로 돌아갑니다.</p>',d=>{const v=C.num(d.r)/u;if(v>0)fx.custom[c]=v;else delete fx.custom[c];put(FXKEY,fx);save();render();},fx.custom[c]?'<button class="btn" type="button" id="auto">자동 환율로</button>':'');const a=$('#auto');if(a)a.onclick=()=>{delete fx.custom[c];put(FXKEY,fx);save();sheet.close();render();};}

/* ---------- 준비물 ---------- */
function check(t){
  const n=t.checks.filter(c=>c.done).length;
  $('#main').innerHTML=`<div class="page"><section class="card"><div class="between mid"><div><h2>준비물</h2><span class="sub num">${t.checks.length?n===t.checks.length?'짐 싸기 끝, 떠날 준비 완료!':`${t.checks.length}개 중 ${n}개 챙겼어요`:'빠뜨리기 쉬운 것부터 적어 보세요'}</span></div>${Art.suitcase}</div><form class="row" id="addc" style="margin:12px 0"><input class="in grow" aria-label="준비물" placeholder="준비물 추가" maxlength="200"><button class="btn main">추가</button></form>
  <div class="list">${t.checks.map(c=>`<div class="item"><label class="row grow"><input type="checkbox" data-ck="${c.id}"${c.done?' checked':''}><span style="${c.done?'text-decoration:line-through;color:var(--sub)':''}">${h(c.text)}</span></label><button class="icon" data-ckrm="${c.id}" aria-label="${h(c.text)} 삭제">${ic('x')}</button></div>`).join('')}</div>
  ${t.checks.length?'':'<button class="btn" data-a="basic" style="width:100%">기본 목록 넣기</button>'}</section></div>`;
  $('#addc').onsubmit=e=>{e.preventDefault();const v=e.target[0].value.trim();if(!v)return;T().checks.push({id:C.uid(),text:v,done:false});save();render();$('#addc input').focus();};
}

/* ---------- 여행 정보 · 백업 ---------- */
function tripForm(t){
  const isNew=!t,d0=C.today();
  const f=open(isNew?'새 여행':'여행 정보',F('여행 이름',inp('name',t?.name,'maxlength="80" placeholder="오사카 3박 4일"'))+`<div class="two">${F('출발',inp('start',t?.start||d0,'type="date"'))}${F('도착',inp('end',t?.end||C.addDays(d0,2),'type="date"'))}</div>`+F('현지 통화',`<select name="cur">${curOpts(t?.cur||'KRW')}</select>`)+(isNew?F('총 예산 (원)',inp('budget','','inputmode="numeric" placeholder="나중에 정해도 돼요"')):'')+F('함께 가는 사람',inp('people',t?.people.join(', '),'placeholder="쉼표로 구분해 적으면 정산해 드려요"')),
  d=>{if(!d.name.trim()){f.name.focus();toast('여행 이름을 적어 주세요');return false;}
    if(!C.isDate(d.start)||!C.isDate(d.end)||d.end<d.start){f.end.focus();toast('도착일은 출발일과 같거나 뒤여야 해요');return false;}
    if((Date.parse(d.end)-Date.parse(d.start))/864e5>365){toast('여행 기간은 1년까지 정할 수 있어요');return false;}
    const v={name:d.name.trim(),start:d.start,end:d.end,cur:d.cur,people:[...new Set(d.people.split(/[,，]/).map(s=>s.trim().slice(0,20)).filter(Boolean))]};
    if(isNew){const x={id:C.uid(),...v,budget:Math.max(0,C.num(d.budget)),catBudget:{},places:[],expenses:[],checks:[]};db.trips.push(x);save();go(x.id);Art.takeoff();}
    else{const x=T();Object.assign(x,v);const n=C.days(x);let m=0;x.places.forEach(p=>{if(p.day>n){p.day=0;m++;}});calc.init=0;save();render();if(m)toast(`줄어든 날짜의 장소 ${m}곳을 보관함으로 옮겼어요`);}},
  isNew?'':'<button type="button" class="btn bad" data-del>여행 삭제</button>');
  const del=f.querySelector('[data-del]');if(del)del.onclick=()=>{const id=t.id;sheet.close();change('여행을 삭제했어요',()=>{db.trips=db.trips.filter(x=>x.id!==id);});};
}
const go=id=>{tid=id;sessionStorage.tid=id;const t=T(),now=C.today();tab='course';day=now>=t.start&&now<=t.end?Math.round((Date.parse(now)-Date.parse(t.start))/864e5)+1:1;calc.init=0;render();};
async function saveFile(name,text,type){
  const parts=[].concat(text);
  if(window.AndroidBridge){if(!AndroidBridge.begin())return toast('저장 공간이 부족해요');for(const p of parts)for(let i=0;i<p.length;i+=4e5)if(!AndroidBridge.write(p.slice(i,i+4e5)))return toast('저장 공간이 부족해요');return AndroidBridge.finish(name,type);}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(parts,{type}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1e4);toast('파일로 저장했어요');
}
let installEvt;addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;});
function menu(){
  const standalone=matchMedia('(display-mode:standalone)').matches||navigator.standalone||window.AndroidBridge;
  open('설정과 백업',`${standalone?'':`<button type="button" class="btn main" id="inst">앱으로 설치</button>`}${Sync.menu()}<p>${Sync.on?'동기화를 켰어도 중요한 기록은 가끔 백업해 두세요.':'기록과 탑승권 사진은 이 기기에만 저장됩니다.'} 백업 파일에는 탑승권 사진도 들어가니 다른 사람과 공유하지 마세요. 기기를 바꾸거나 앱을 지우기 전에 백업 파일을 만들어 두세요.</p><button type="button" class="btn" id="bk">백업 파일 저장</button><label class="btn">백업 파일 불러오기<input type="file" id="rs" accept=".json,application/json" style="position:absolute;opacity:0;width:1px;height:1px"></label>`);
  Sync.bindMenu();
  $('#bk').onclick=async e=>{const b=e.currentTarget;b.disabled=true;b.textContent='백업 만드는 중…';try{await backup();}catch{toast('백업을 만들지 못했어요');}b.disabled=false;b.textContent='백업 파일 저장';};
  const i=$('#inst');if(i)i.onclick=async()=>{if(installEvt){installEvt.prompt();installEvt=null;sheet.close();}else toast('브라우저 메뉴에서 “홈 화면에 추가” 또는 “앱 설치”를 눌러 주세요');};
  $('#rs').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{const raw=JSON.parse(await file.text()),d=C.cleanDB(raw);await restorePhotos(d,raw.photos);sheet.close();
    change(`여행 ${d.trips.length}개, 코스 ${d.courses.length}개, 탑승권 ${d.passes.length}장을 불러왔어요`,()=>{const pid=new Set(d.passes.map(p=>p.id));db.passes=db.passes.filter(p=>!pid.has(p.id)).concat(d.passes);db.gone=db.gone.filter(x=>!pid.has(x));const ids=new Set(d.trips.map(t=>t.id));db.trips=db.trips.filter(t=>!ids.has(t.id)).concat(d.trips);const has=new Set(db.courses.map(c=>c.name+c.places.map(p=>p.lat+','+p.lng)));db.courses.push(...d.courses.filter(c=>!has.has(c.name+c.places.map(p=>p.lat+','+p.lng))));});
  }catch{toast('백업 파일을 불러오지 못했어요. 파일과 저장 공간을 확인해 주세요');}};
}
const A={syncNow:()=>Sync.now(),syncLogin:()=>Sync.login(),album(){view='album';Album.cur=0;render();},newPass:()=>passForm(),home(){view='';tid=null;delete sessionStorage.tid;render();},menu,newTrip:()=>tripForm(),editTrip:()=>tripForm(T()),newExp:()=>expForm(T()),budget:()=>budgetForm(T()),saveCourse:()=>saveCourse(T()),loadCourse:()=>loadCourse(T()),reloadFx:()=>loadFx(true),
 optimize(){change('첫 장소를 기준으로 가까운 순서로 정렬했어요',()=>{const t=T(),o=C.optimize(ofDay(t,day));t.places=t.places.filter(p=>p.day!==day).concat(o);});},
 csv(){const t=T();saveFile(`${t.name.replace(/[\\/:*?"<>|]/g,'_')}-가계부.csv`,C.csv(t),'text/csv');},
 swap(){[calc.from,calc.to]=[calc.to,calc.from];render();},
 basic(){T().checks=['여권','항공권·숙소 예약 확인','환전·카드','유심·로밍','충전기·어댑터','보조배터리','상비약','세면도구','여벌 옷','우산'].map(text=>({id:C.uid(),text,done:false}));save();render();}};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||sheet.contains(b))return;const d=b.dataset,t=T();
  if(d.a)A[d.a]();else if(d.trip)go(d.trip);else if(d.tab){tab=d.tab;render();$('#main').scrollTop=0;}
  else if(d.day!==undefined){day=+d.day;plan(t,true);}
  else if(d.place)placeForm(t,t.places.find(p=>p.id===d.place));
  else if(d.exp)expForm(t,t.expenses.find(x=>x.id===d.exp));
  else if(d.rate)rateForm(d.rate);
  else if(d.ckrm)change('삭제했어요',()=>{const x=T();x.checks=x.checks.filter(c=>c.id!==d.ckrm);});
  else if(d.mv){const ps=ofDay(t,day),i=ps.findIndex(p=>p.id===d.id),j=i+ +d.mv;if(!ps[j])return;const a=t.places.indexOf(ps[i]),k=t.places.indexOf(ps[j]);[t.places[a],t.places[k]]=[t.places[k],t.places[a]];save();plan(t);(document.querySelector(`[data-mv="${d.mv}"][data-id="${d.id}"]:not(:disabled)`)||document.querySelector(`[data-place="${d.id}"]`))?.focus();}});
document.addEventListener('change',e=>{const id=e.target.dataset?.ck;if(id){T().checks.find(c=>c.id===id).done=e.target.checked;save();render();}});
/* 안드로이드 뒤로 가기: 처리했으면 true */
window.appBack=()=>{if(sheet.open){sheet.close();return true;}if(tid||view){A.home();return true;}return false;};
