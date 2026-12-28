'use strict';
/* 탑승권 앨범: 사진은 IndexedDB, 글자 정보는 db.passes에 저장 */
const Photos=(()=>{
  let p;const conn=()=>p||(p=new Promise((ok,no)=>{const r=indexedDB.open('travel-planner-photos',1);r.onupgradeneeded=()=>r.result.createObjectStore('p');r.onsuccess=()=>ok(r.result);r.onerror=()=>{p=null;no(r.error);};}));
  const run=(mode,fn)=>conn().then(d=>new Promise((ok,no)=>{const t=d.transaction('p',mode),r=fn(t.objectStore('p'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error);}));
  return{get:k=>run('readonly',s=>s.get(k)),put:(k,b)=>run('readwrite',s=>s.put(b,k)),del:k=>run('readwrite',s=>{s.delete('v:'+k);return s.delete(k);}),
    /* 사진을 바꾸면 id는 같고 판(pv)만 달라진다 */
    save:(k,b,v)=>run('readwrite',s=>{s.put(v,'v:'+k);return s.put(b,k);}),
    async current(p){const b=await this.get(p.id);return b&&(await this.get('v:'+p.id)||'0')===(p.pv||'0')?b:null;}};
})();
/* 긴 변 1800px JPEG로 줄여 저장. 다시 그리면서 촬영 위치 같은 사진 속 정보도 빠진다 */
async function shrink(src,turn=0){
  const b=await createImageBitmap(src,{imageOrientation:'from-image'}),k=Math.min(1,1800/Math.max(b.width,b.height)),w=Math.round(b.width*k),q=Math.round(b.height*k);
  const c=document.createElement('canvas');[c.width,c.height]=turn%2?[q,w]:[w,q];const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  x.translate(c.width/2,c.height/2);x.rotate(turn*Math.PI/2);x.drawImage(b,-w/2,-q/2,w,q);b.close();
  return new Promise((ok,no)=>c.toBlob(o=>o?ok(o):no(Error('변환 실패')),'image/jpeg',.85));
}
const toB64=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(b);});
/* 지원하는 기기에서는 탑승권 바코드를 읽어 빈칸을 채운다. 이름과 예약번호는 쓰지 않는다 */
async function readPass(blob,near){
  if(!('BarcodeDetector'in window))return null;
  try{const have=await BarcodeDetector.getSupportedFormats(),f=['pdf417','aztec','qr_code','data_matrix'].filter(x=>have.includes(x));if(!f.length)return null;
    const b=await createImageBitmap(blob);for(const r of await new BarcodeDetector({formats:f}).detect(b)){const v=C.parseBCBP(r.rawValue,near);if(v)return v;}}catch{}
  return null;
}
const passes=()=>db.passes.slice().sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
const dotDate=d=>d.replace(/-/g,'.');
const Album={
  cur:0,urls:new Map(),timer:0,
  leave(){this.stop();this.urls.forEach(u=>URL.revokeObjectURL(u));this.urls.clear();},
  stop(){clearInterval(this.timer);this.timer=0;const b=$('#bplay');if(b)b.textContent='쭉 넘겨보기';},
  render(){
    this.leave();const ps=passes(),n=ps.length;this.n=n;
    if(!n){$('#main').innerHTML=`<div class="page"><div class="empty">${Art.flying}<b>탑승권을 모아 보세요</b>탑승권 사진을 찍고 행선지와 날짜를 적으면 한 권의 앨범이 됩니다.</div><button class="btn main" data-a="newPass">${ic('plus')}탑승권 추가</button></div>`;return;}
    const label=p=>p.to||'행선지',stamp=p=>`<svg class="stamp" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54"/><circle cx="60" cy="60" r="46"/><text x="60" y="${label(p).length>5?58:60}" font-size="${Math.min(20,96/Math.max(4,label(p).length))}">${h(label(p).slice(0,12))}</text><text x="60" y="78" font-size="12">${dotDate(p.date)}</text><g transform="translate(48 20)">${Art.small}</g></svg>`;
    const info=(p,i)=>`<div class="info"><p class="sub num">${i+1}번째 비행</p><p class="route"><span>${h(p.from||'출발지')}</span><svg viewBox="0 0 24 24" aria-hidden="true">${Art.small}</svg><span>${h(label(p))}</span></p><p class="num">${[dotDate(p.date),p.flight,p.seat&&'좌석 '+p.seat].filter(Boolean).map(h).join(' · ')}</p>${p.memo?`<p class="memo">${h(p.memo)}</p>`:''}</div>`;
    const leaf=(i,f,b)=>`<div class="leaf" data-leaf="${i}"><div class="face front">${f}</div><div class="face back">${b}</div></div>`;
    const left=i=>ps[i]?`<div class="lp">${stamp(ps[i])}${info(ps[i],i)}</div>`:'<div class="lp"></div>';
    const cover=`<div class="cover"><svg viewBox="0 0 240 150" aria-hidden="true">${Art.cloud(14,84,.8,.5)}${Art.cloud(150,20,.6,.4)}<g transform="translate(26 30) rotate(-10 90 45) scale(.92)">${Art.plane}</g></svg><b>탑승권 앨범</b><span class="num">${n}번의 비행<br>${dotDate(ps[0].date)} – ${dotDate(ps[n-1].date)}</span></div>`;
    $('#main').innerHTML=`<div class="album"><div class="bookwrap"><div class="book" id="book" tabindex="0" role="group" aria-label="탑승권 앨범. 좌우 화살표로 넘기기">${leaf(0,cover,left(0))}${ps.map((p,i)=>leaf(i+1,`<div class="rp"><div class="photo" data-pid="${h(p.id)}">${p.photo?'':Art.flying}</div>${stamp(p)}${info(p,i)}</div>`,left(i+1))).join('')}<div class="leaf last" data-leaf="${n+1}"><div class="face front"><div class="rp end">${Art.flying}<b>다음 비행을 기다리는 자리</b><button class="btn main" data-a="newPass">탑승권 추가</button></div></div></div></div></div>
      <div class="ctrl"><div class="row"><button class="btn icon" id="bprev" aria-label="이전 장">${ic('back')}</button><input class="grow" type="range" id="brange" min="0" max="${n+1}" aria-label="페이지"><button class="btn icon flip" id="bnext" aria-label="다음 장">${ic('back')}</button></div><p class="sub num" id="bpos" aria-live="polite"></p><div class="tools"><button class="btn sm" id="bplay">쭉 넘겨보기</button><button class="btn sm" id="bedit">이 장 수정</button><button class="btn sm main" data-a="newPass">${ic('plus')}탑승권 추가</button></div></div></div>`;
    this.ps=ps;this.cur=Math.min(this.cur,n+1);this.go(this.cur,true);
    $('#bprev').onclick=()=>{this.stop();this.go(this.cur-1);};$('#bnext').onclick=()=>{this.stop();this.go(this.cur+1);};
    $('#brange').oninput=e=>{this.stop();this.go(+e.target.value);};
    $('#bedit').onclick=()=>passForm(this.ps[this.cur-1]);
    $('#bplay').onclick=()=>{if(this.timer)return this.stop();if(this.cur>=n)this.go(0);$('#bplay').textContent='멈추기';this.timer=setInterval(()=>{if(this.cur>=n)return this.stop();this.go(this.cur+1);},1300);};
    this.gestures();
  },
  go(to,now){
    to=Math.max(0,Math.min(this.n+1,to));const old=this.cur,book=$('#book');if(!book)return;this.cur=to;
    const lo=Math.min(old,to),hi=Math.max(old,to);
    book.classList.toggle('closed',to===0);
    book.querySelectorAll('.leaf').forEach((l,i)=>{
      const flip=i<to,moving=!now&&i>=lo&&i<hi;
      l.style.transition=now?'none':'';l.style.transform='';
      l.style.transitionDelay=moving?Math.min(500,(to>old?i-lo:hi-1-i)*70)+'ms':'0ms';
      l.classList.toggle('flipped',flip);l.style.zIndex=moving?500+(to>old?-i:i):flip?i:200-Math.min(199,i-to);
      l.style.display=i>=lo-2&&i<=hi+1?'':'none';l.inert=i!==to;});
    clearTimeout(this.tidy);if(!now)this.tidy=setTimeout(()=>{if(book.isConnected)this.go(this.cur,true);},1300);
    $('#brange').value=to;$('#bprev').disabled=to===0;$('#bnext').disabled=to>this.n;const p=this.ps[to-1];$('#bedit').style.display=p?'':'none';
    $('#bpos').textContent=p?`${to} / ${this.n} · ${p.to||'행선지'} ${dotDate(p.date)}`:to?'마지막 장':'표지';
    this.load();
  },
  /* 현재 장 근처 사진만 메모리에 올린다 */
  async load(){
    const near=new Set(this.ps.slice(Math.max(0,this.cur-3),this.cur+2).filter(p=>p.photo).map(p=>p.id));
    for(const [k,u] of this.urls)if(!near.has(k)){URL.revokeObjectURL(u);this.urls.delete(k);document.querySelector(`[data-pid="${k}"] img`)?.remove();}
    for(const id of near){if(this.urls.has(id))continue;this.urls.set(id,'');
      const b=await Photos.get(id).catch(()=>null),box=document.querySelector(`[data-pid="${id}"]`);
      if(!box||!this.urls.has(id))continue;
      if(!b){box.innerHTML=`<p class="sub">${Sync.on?'다른 기기에서 사진을 받는 중이에요':'사진을 불러올 수 없어요'}</p>`;continue;}
      const u=URL.createObjectURL(b);this.urls.set(id,u);const im=new Image();im.src=u;im.alt='탑승권 사진';im.draggable=false;box.replaceChildren(im);}
  },
  /* 손가락을 따라 종이가 넘어간다 */
  gestures(){
    const b=$('#book');let s=null;
    b.onpointerdown=e=>{if(e.target.closest('button')||e.button)return;s={x:e.clientX,y:e.clientY,d:0,id:e.pointerId};};
    b.onpointermove=e=>{if(!s||e.pointerId!==s.id)return;const d=e.clientX-s.x;if(!s.on){if(Math.abs(d)<8)return;s.on=true;this.stop();b.setPointerCapture(e.pointerId);}
      s.d=d;const i=d<0?this.cur:this.cur-1;if(i<0||i>this.n)return;const l=b.querySelector(`[data-leaf="${i}"]`);if(s.l&&s.l!==l){s.l.style.transform='';}s.l=l;
      l.style.transition='none';l.style.zIndex=600;const k=Math.min(1,Math.abs(d)/(l.offsetWidth*1.300));l.style.transform=`perspective(1800px) rotateY(${d<0?-180*k:-180+180*k}deg)`;};
    b.onpointerup=e=>{if(!s)return;const {on,d,l}=s;s=null;
      if(on){if(l){l.style.transition='';void l.offsetWidth;}this.go(this.cur+(Math.abs(d)>45?(d<0?1:-1):0));}
      else{this.stop();const r=b.getBoundingClientRect(),x=(e.clientX-r.left)/r.width;this.go(this.cur+(this.cur===0||x>.5?1:-1));}};
    b.onpointercancel=()=>{if(s?.on)this.go(this.cur);s=null;};
    b.onkeydown=e=>{const m={ArrowRight:1,ArrowLeft:-1}[e.key];if(m){e.preventDefault();this.stop();this.go(this.cur+m);}};
  }
};
function passForm(p){
  const isNew=!p,now=C.today();p=p||{from:'',to:'',date:now,flight:'',seat:'',memo:'',trip:db.trips.find(t=>t.start<=now&&now<=t.end)?.id||''};
  let blob=null,url='',busy=false;
  const f=open(isNew?'탑승권 추가':'탑승권 수정',`<div class="shot" id="shot"></div><div class="row"><label class="btn grow" id="pick">사진 찍기·고르기<input type="file" accept="image/*" id="pf" class="hid"></label><button type="button" class="btn" id="turn">돌리기</button></div><p class="sub" id="pmsg" aria-live="polite">${Sync.on?'사진은 이 기기와 내 구글 드라이브에 저장돼요.':'사진은 이 기기에만 저장돼요.'}</p>
   <div class="two">${F('출발지',inp('from',p.from,'maxlength="30" placeholder="인천"'))}${F('행선지',inp('to',p.to,'maxlength="30" placeholder="오사카"'))}</div><div class="two">${F('탑승일',inp('date',p.date,'type="date"'))}${F('편명',inp('flight',p.flight,'maxlength="10" placeholder="KE723"'))}</div>
   <div class="two">${F('좌석',inp('seat',p.seat,'maxlength="6" placeholder="32A"'))}${F('여행',`<select name="trip">${opts([['','선택 안 함'],...db.trips.map(t=>[t.id,t.name])],p.trip)}</select>`)}</div>${F('한 줄 기록',`<textarea name="memo" maxlength="300">${h(p.memo)}</textarea>`)}`,
  d=>{if(busy)return false;if(!d.to.trim()){f.to.focus();toast('행선지를 적어 주세요');return false;}if(!C.isDate(d.date)){f.date.focus();toast('탑승일을 선택해 주세요');return false;}
    const v={from:d.from.trim(),to:d.to.trim(),date:d.date,flight:d.flight.trim().toUpperCase(),seat:d.seat.trim().toUpperCase(),memo:d.memo.trim(),trip:d.trip},id=p.id||C.uid(),pv=blob?C.uid():'';busy=true;
    (async()=>{try{if(blob)await Photos.save(id,blob,pv);}catch{busy=false;toast('사진을 저장하지 못했어요. 저장 공간을 확인해 주세요');return;}
      const old=db.passes.find(x=>x.id===id);if(old)Object.assign(old,v,blob?{photo:true,pv}:{});else db.passes.push({id,...v,photo:!!blob,pv});
      save();sheet.close();view='album';Album.cur=passes().findIndex(x=>x.id===id)+1;render();})();return false;},
  isNew?'':'<button type="button" class="btn bad" data-del>삭제</button>');
  const show=b=>{if(url)URL.revokeObjectURL(url);url=b?URL.createObjectURL(b):'';$('#shot').innerHTML=url?`<img src="${url}" alt="고른 탑승권 사진">`:Art.flying;$('#turn').style.display=b?'':'none';};
  show(null);sheet.addEventListener('close',()=>{if(url)URL.revokeObjectURL(url);},{once:true});
  if(p.photo)Photos.get(p.id).then(b=>{if(b&&!blob&&f.isConnected)show(b);}).catch(()=>{});
  $('#turn').onclick=async()=>{if(busy)return;busy=true;try{blob=await shrink(blob||await Photos.get(p.id),1);if(f.isConnected)show(blob);}catch{toast('사진을 돌리지 못했어요');}busy=false;};
  $('#pf').onchange=async e=>{const file=e.target.files[0];if(!file||busy)return;busy=true;$('#pmsg').textContent='사진을 정리하는 중…';
    try{const b=await shrink(file);if(!f.isConnected)return;blob=b;show(b);const day=new Date(file.lastModified||Date.now()).toISOString().slice(0,10),r=await readPass(file,day);if(!f.isConnected)return;
      if(r){for(const k of ['from','to','flight','seat'])if(!f[k].value)f[k].value=r[k];if(isNew&&f.date.value===now)f.date.value=r.date;}
      $('#pmsg').textContent=r?'바코드에서 읽은 내용을 채웠어요. 맞는지 확인해 주세요.':'행선지와 날짜를 적어 주세요.';
    }catch{if(f.isConnected)$('#pmsg').textContent='이 사진은 열 수 없어요. JPG나 PNG 사진으로 다시 골라 주세요.';}finally{busy=false;e.target.value='';}};
  const del=f.querySelector('[data-del]');if(del)del.onclick=()=>{sheet.close();change('탑승권을 삭제했어요',()=>{db.passes=db.passes.filter(x=>x.id!==p.id);db.gone.push(p.id);});};
}
/* 삭제한 탑승권의 사진은 되돌리기가 끝난 다음 실행 때 지운다 */
async function sweep(){const keep=new Set(db.passes.map(p=>p.id)),old=db.gone.slice();if(!old.length)return;for(const id of old)if(!keep.has(id))try{await Photos.del(id);}catch{return;}db.gone=db.gone.filter(x=>!old.includes(x));save();}
/* 백업은 조각으로 나눠 만들어 사진이 많아도 한 번에 큰 문자열을 만들지 않는다 */
async function backup(){
  const parts=[JSON.stringify({...db,gone:[]}).slice(0,-1)+',"photos":{'];let c='',miss=0;
  for(const p of db.passes)if(p.photo){const b=await Photos.get(p.id).catch(()=>null);if(!b){miss++;continue;}parts.push(c+JSON.stringify(p.id)+':"'+await toB64(b)+'"');c=',';}
  parts.push('}}');await saveFile(`여행플래너-백업-${C.today()}.json`,parts,'application/json');if(miss)toast(`사진 ${miss}장은 읽지 못해 백업에서 빠졌어요`);
}
async function restorePhotos(d,raw){for(const p of d.passes)if(p.photo){const s=raw?.[p.id],m=typeof s==='string'&&s.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);if(!m){p.photo=false;continue;}
  p.pv=C.uid();await Photos.save(p.id,new Blob([Uint8Array.from(atob(m[1]),x=>x.charCodeAt(0))],{type:'image/jpeg'}),p.pv);}}
