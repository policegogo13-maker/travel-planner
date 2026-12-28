/* 화면과 무관한 계산 함수 모음 (test/core.test.js에서 검증) */
const Core=(()=>{
const CATS=[['food','식비'],['stay','숙박'],['move','교통'],['tour','관광·입장'],['shop','쇼핑'],['etc','기타']];
const CURS={KRW:'대한민국 원',JPY:'일본 엔',USD:'미국 달러',EUR:'유로',CNY:'중국 위안',TWD:'대만 달러',HKD:'홍콩 달러',THB:'태국 바트',VND:'베트남 동',PHP:'필리핀 페소',SGD:'싱가포르 달러',MYR:'말레이시아 링깃',IDR:'인도네시아 루피아',GBP:'영국 파운드',CHF:'스위스 프랑',AUD:'호주 달러',NZD:'뉴질랜드 달러',CAD:'캐나다 달러',TRY:'튀르키예 리라',CZK:'체코 코루나',HUF:'헝가리 포린트',AED:'UAE 디르함',MOP:'마카오 파타카',MNT:'몽골 투그릭',INR:'인도 루피'};
const NODEC=new Set(['KRW','JPY','VND','IDR','HUF','MNT']);
const unit=c=>['JPY','VND','IDR','HUF','MNT'].includes(c)?100:1;
/* 시각+일련번호로 시작해 정렬하면 만든 순서가 된다 */
let seq=0;const uid=()=>Date.now().toString(36)+(seq=(seq+1)%1296).toString(36).padStart(2,'0')+Math.random().toString(36).slice(2,7);
const num=v=>{const n=parseFloat(String(v??'').replace(/[,\s]/g,''));return Number.isFinite(n)?n:0;};
const dayMs=864e5, parse=d=>Date.parse(d+'T00:00:00Z');
const addDays=(d,n)=>new Date(parse(d)+n*dayMs).toISOString().slice(0,10);
const days=t=>Math.max(1,Math.round((parse(t.end)-parse(t.start))/dayMs)+1);
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);};
const fmtDate=d=>{const x=new Date(parse(d));return `${x.getUTCMonth()+1}.${x.getUTCDate()} ${'일월화수목금토'[x.getUTCDay()]}`;};
const money=(n,c='KRW')=>{const f=NODEC.has(c)?0:2;const s=Math.abs(n).toLocaleString('ko-KR',{minimumFractionDigits:0,maximumFractionDigits:f});return (n<0&&s!=='0'?'-':'')+s+(c==='KRW'?'원':' '+c);};
/* 외화 1단위가 몇 원인지. 직접 입력한 환율이 우선, 모르면 0 */
const krwPer=(c,fx)=>{if(c==='KRW')return 1;const m=fx?.custom?.[c];if(m>0)return m;const r=fx?.rates;return r&&r[c]>0&&r.KRW>0?r.KRW/r[c]:0;};
const convert=(a,from,to,fx)=>{const x=krwPer(from,fx),y=krwPer(to,fx);return x&&y?a*x/y:null;};
const dist=(a,b)=>{const r=Math.PI/180,s=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lng-a.lng)*r/2)**2;return 12742*Math.asin(Math.min(1,Math.sqrt(s)));};
const fmtDist=k=>k<1?Math.round(k*1000/10)*10+'m':k.toFixed(k<10?1:0)+'km';
/* 첫 장소는 고정하고 가까운 순으로 연결한 뒤, 2-opt로 꼬인 구간을 푼다 */
const optimize=ps=>{if(ps.length<3)return ps.slice();const rest=ps.slice(1),o=[ps[0]];
  while(rest.length){const l=o[o.length-1];let k=0;rest.forEach((p,i)=>{if(dist(l,p)<dist(l,rest[k]))k=i;});o.push(rest.splice(k,1)[0]);}
  for(let go=true,n=0;go&&n<50;n++){go=false;for(let i=1;i<o.length-1;i++)for(let j=i+1;j<o.length;j++){
    const a=o[i-1],b=o[i],c=o[j],d=o[j+1];
    if(dist(a,c)+(d?dist(b,d):0)<dist(a,b)+(d?dist(c,d):0)-1e-9){o.splice(i,j-i+1,...o.slice(i,j+1).reverse());go=true;}}}
  return o;};
const krw=e=>e.amount*e.rate;
const summary=t=>{const by={};CATS.forEach(([k])=>by[k]=0);let total=0;t.expenses.forEach(e=>{by[e.cat]+=krw(e);total+=krw(e);});return{total,by,left:t.budget-total};};
/* 공동 지출을 똑같이 나눠 누가 누구에게 보낼지 계산 */
const settle=t=>{const P=t.people;if(P.length<2)return[];const bal=Object.fromEntries(P.map(p=>[p,0]));
  t.expenses.filter(e=>e.shared&&P.includes(e.payer)).forEach(e=>{const v=krw(e);bal[e.payer]+=v;P.forEach(p=>bal[p]-=v/P.length);});
  const out=[],c=P.filter(p=>bal[p]>.5),d=P.filter(p=>bal[p]<-.5);
  while(c.length&&d.length){const v=Math.min(bal[c[0]],-bal[d[0]]);if(Math.round(v)>0)out.push({from:d[0],to:c[0],amount:Math.round(v)});bal[c[0]]-=v;bal[d[0]]+=v;if(bal[c[0]]<=.5)c.shift();if(bal[d[0]]>=-.5)d.shift();}
  return out;};
const okLL=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a)<=90&&Math.abs(b)<=180;
/* "37.5,127.0" 좌표나 구글 지도 주소창 링크에서 위치 추출 */
const parseLoc=s=>{const m=s.match(/!3d(-?\d+\.?\d*)!4d(-?\d+\.?\d*)/)||s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/)||s.match(/[?&](?:q|query|ll|destination)=(-?\d+\.\d+)(?:,|%2C)(-?\d+\.\d+)/i)||s.match(/^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*$/);
  if(!m||!okLL(+m[1],+m[2]))return null;let name='';const n=s.match(/\/place\/([^/@]+)/);if(n)try{name=decodeURIComponent(n[1].replace(/\+/g,' '));}catch{}
  return{lat:+m[1],lng:+m[2],name};};
const csv=t=>{const q=v=>{let s=String(v??'');if(/^[=+\-@\t\r]/.test(s)&&!/^-?[\d.]+$/.test(s))s="'"+s;return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
  const rows=[['날짜','분류','내용','금액','통화','적용환율(원)','원화금액','결제자','공동지출']];
  t.expenses.slice().sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0).forEach(e=>rows.push([e.date,CATS.find(c=>c[0]===e.cat)[1],e.memo,e.amount,e.cur,+e.rate.toFixed(4),Math.round(krw(e)),e.payer,e.shared?'예':'']));
  return '\ufeff'+rows.map(r=>r.map(q).join(',')).join('\r\n');};
/* 백업 파일은 신뢰하지 않고 필요한 항목만 형식에 맞춰 다시 만든다 */
const str=(v,n=500)=>typeof v==='string'?v.slice(0,n):'';
const isDate=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&!Number.isNaN(parse(d))&&new Date(parse(d)).toISOString().slice(0,10)===d;
const arr=v=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[];
const cleanPlace=(p,max,id)=>okLL(p.lat,p.lng)?{...(id&&{id:id(p.id)}),day:Number.isInteger(p.day)&&p.day>=0&&p.day<=max?p.day:0,name:str(p.name,120)||'이름 없음',addr:str(p.addr),lat:p.lat,lng:p.lng,time:/^\d\d:\d\d$/.test(p.time)?p.time:'',memo:str(p.memo,2000),done:!!p.done}:null;
/* 올바른 id는 유지하고, 없거나 겹치면 새로 만든다 */
const idKeeper=()=>{const seen=new Set();return v=>{let s=str(v,40).replace(/[^\w-]/g,'');if(!s||seen.has(s))s=uid();seen.add(s);return s;};};
const cleanTrip=(t,id)=>{const start=isDate(t.start)?t.start:today(),end=isDate(t.end)&&t.end>=start?t.end:start,o={id:id(t.id),name:str(t.name,80)||'여행',start,end,cur:CURS[t.cur]?t.cur:'KRW',budget:Math.max(0,num(t.budget)),catBudget:{},people:[...new Set((Array.isArray(t.people)?t.people:[]).map(p=>str(p,20).trim()).filter(Boolean))]};
  CATS.forEach(([k])=>{const v=num(t.catBudget?.[k]);if(v>0)o.catBudget[k]=v;});
  const n=days(o);o.places=arr(t.places).map(p=>cleanPlace(p,n,id)).filter(Boolean);
  o.expenses=arr(t.expenses).map(e=>({id:id(e.id),date:isDate(e.date)?e.date:start,cat:CATS.some(c=>c[0]===e.cat)?e.cat:'etc',amount:num(e.amount),cur:CURS[e.cur]?e.cur:'KRW',rate:e.cur==='KRW'||!CURS[e.cur]?1:Math.max(0,num(e.rate)),memo:str(e.memo),payer:str(e.payer,20),shared:!!e.shared}));
  o.checks=arr(t.checks).map(c=>({id:id(c.id),text:str(c.text,200),done:!!c.done})).filter(c=>c.text);return o;};
const AIR={ICN:'인천',GMP:'김포',PUS:'부산',CJU:'제주',TAE:'대구',CJJ:'청주',KWJ:'광주',MWX:'무안',YNY:'양양',KIX:'오사카',ITM:'오사카',NRT:'도쿄',HND:'도쿄',FUK:'후쿠오카',CTS:'삿포로',OKA:'오키나와',NGO:'나고야',TPE:'타이베이',KHH:'가오슝',HKG:'홍콩',MFM:'마카오',PVG:'상하이',SHA:'상하이',PEK:'베이징',PKX:'베이징',TAO:'칭다오',BKK:'방콕',DMK:'방콕',HKT:'푸껫',CNX:'치앙마이',DAD:'다낭',SGN:'호찌민',HAN:'하노이',CXR:'냐짱',PQC:'푸꾸옥',MNL:'마닐라',CEB:'세부',SIN:'싱가포르',KUL:'쿠알라룸푸르',BKI:'코타키나발루',DPS:'발리',GUM:'괌',SPN:'사이판',HNL:'호놀룰루',LAX:'로스앤젤레스',SFO:'샌프란시스코',JFK:'뉴욕',SEA:'시애틀',YVR:'밴쿠버',CDG:'파리',LHR:'런던',FCO:'로마',BCN:'바르셀로나',MAD:'마드리드',FRA:'프랑크푸르트',ZRH:'취리히',PRG:'프라하',VIE:'빈',IST:'이스탄불',DXB:'두바이',SYD:'시드니',UBN:'울란바토르'};
/* 항공 탑승권 표준 바코드(BCBP). 연도가 없어 기준일과 가장 가까운 해로 정한다 */
const parseBCBP=(s,near)=>{const m=/^M\d.{20}.{8}([A-Z]{3})([A-Z]{3})([A-Z0-9 ]{3})([0-9 ]{4}[A-Z ])(\d{3})[A-Z ]([0-9A-Z ]{4})/.exec(s||'');if(!m||+m[5]<1||+m[5]>366)return null;
  const y=+near.slice(0,4),date=[y-1,y,y+1].map(v=>addDays(v+'-01-01',+m[5]-1)).sort((a,b)=>Math.abs(parse(a)-parse(near))-Math.abs(parse(b)-parse(near)))[0];
  return{from:AIR[m[1]]||m[1],to:AIR[m[2]]||m[2],flight:m[3].trim()+m[4].trim().replace(/^0+/,''),seat:m[6].trim().replace(/^0+/,''),date};};
const cleanPass=(p,id)=>({id:id(p.id),from:str(p.from,30),to:str(p.to,30),date:isDate(p.date)?p.date:today(),flight:str(p.flight,10),seat:str(p.seat,6),memo:str(p.memo,300),trip:str(p.trip,40).replace(/[^\w-]/g,''),photo:!!p.photo,pv:str(p.pv,40).replace(/[^\w-]/g,'')});
const cleanDB=d=>{if(!d||typeof d!=='object'||!Array.isArray(d.trips))throw Error('형식 오류');const id=idKeeper();
  return{v:1,trips:arr(d.trips).map(t=>cleanTrip(t,id)),courses:arr(d.courses).map(c=>({id:id(c.id),name:str(c.name,80)||'코스',places:arr(c.places).map(p=>cleanPlace(p,0)).filter(Boolean)})),passes:arr(d.passes).map(p=>cleanPass(p,id)),gone:[]};};
/* ---- 동기화: 기록 하나하나를 '키 → 값'으로 펼치고, 키마다 [수정 시각, 값]을 비교해 나중 것을 남긴다. 삭제는 값 null ---- */
const flatten=(db,custom={})=>{const f={},put=(k,{id,...v},x)=>f[k+':'+id]={...x,...v};
  db.trips.forEach(({places,expenses,checks,...t})=>{put('trip',t);const x={trip:t.id};places.forEach(p=>put('place',p,x));expenses.forEach(e=>put('exp',e,x));checks.forEach(c=>put('chk',c,x));f['ord:'+t.id]=places.map(p=>p.id);});
  db.courses.forEach(c=>put('course',c));db.passes.forEach(p=>put('pass',p));
  Object.keys(CURS).forEach(c=>{if(custom[c]>0)f['fx:'+c]=custom[c];});return f;};
const unflatten=f=>{const g={},custom={};Object.keys(f).sort().forEach(k=>{const v=f[k],i=k.indexOf(':'),n=k.slice(0,i),id=k.slice(i+1);if(v===null||v===undefined)return;if(n==='fx'){if(CURS[id]&&v>0)custom[id]=+v;}else if(n!=='ord'&&typeof v==='object')(g[n]??=[]).push({...v,id});});
  const by=(n,t)=>(g[n]||[]).filter(x=>x.trip===t);
  const trips=(g.trip||[]).map(t=>{const o=Array.isArray(f['ord:'+t.id])?f['ord:'+t.id]:[],at=new Map(o.map((x,i)=>[x,i]));return{...t,places:by('place',t.id).sort((a,b)=>(at.get(a.id)??1e9)-(at.get(b.id)??1e9)),expenses:by('exp',t.id),checks:by('chk',t.id)};});
  return{db:cleanDB({trips,courses:g.course,passes:g.pass}),custom};};
const hash=v=>{const s=JSON.stringify(v);let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677);}return((a>>>0).toString(36)+(b>>>0).toString(36));};
/* rec: 키 → [수정 시각, 값의 해시(삭제는 0)]. 지난번과 달라진 것만 시각을 새로 찍는다 */
const stamp=(rec,flat,now)=>{const o={...rec};for(const k in flat){const x=hash(flat[k]);if(!o[k]||o[k][1]!==x)o[k]=[Math.max(now,(o[k]?.[0]||0)+1),x];}
  for(const k in o)if(!(k in flat)&&o[k][1]!==0)o[k]=[Math.max(now,o[k][0]+1),0];return o;};
const toDoc=(rec,flat)=>{const d={};for(const k in rec)d[k]=[rec[k][0],k in flat?flat[k]:null];return d;};
const cleanDoc=(r,now)=>{const d={};if(r&&typeof r==='object')for(const k of Object.keys(r)){const x=r[k];if(/^(trip|ord|place|exp|chk|course|pass|fx):[\w-]{1,40}$/.test(k)&&Array.isArray(x)&&x[0]>0&&Number.isFinite(x[0]))d[k]=[Math.min(x[0],now+864e5),x[1]??null];}return d;};
const mergeDocs=(a,b)=>{const o={...a};for(const k in b){const x=o[k],y=b[k];if(!x||y[0]>x[0]||(y[0]===x[0]&&JSON.stringify(y[1])>JSON.stringify(x[1])))o[k]=y;}return o;};
const docDiffers=(m,r)=>Object.keys(m).some(k=>!r[k]||r[k][0]!==m[k][0]||JSON.stringify(r[k][1])!==JSON.stringify(m[k][1]));
const fromDoc=d=>{const f={};for(const k in d)f[k]=d[k][1];const out=unflatten(f),flat=flatten(out.db,out.custom),rec={};
  for(const k in d){if(d[k][1]===null)rec[k]=[d[k][0],0];else if(k in flat)rec[k]=[d[k][0],hash(flat[k])];}
  for(const k in flat)if(!rec[k]||rec[k][1]===0)rec[k]=[rec[k]?.[0]||1,hash(flat[k])];return{...out,rec};};
return{flatten,stamp,toDoc,cleanDoc,mergeDocs,docDiffers,fromDoc,CATS,CURS,unit,uid,num,addDays,days,today,fmtDate,money,krwPer,convert,dist,fmtDist,optimize,krw,summary,settle,parseLoc,parseBCBP,csv,cleanDB,isDate};
})();
if(typeof module!=='undefined')module.exports=Core;
