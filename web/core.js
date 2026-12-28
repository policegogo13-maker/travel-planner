/* 화면과 무관한 계산 함수 모음 (test/core.test.js에서 검증) */
const Core=(()=>{
const CATS=[['food','식비'],['stay','숙박'],['move','교통'],['tour','관광·입장'],['shop','쇼핑'],['etc','기타']];
const CURS={KRW:'대한민국 원',JPY:'일본 엔',USD:'미국 달러',EUR:'유로',CNY:'중국 위안',TWD:'대만 달러',HKD:'홍콩 달러',THB:'태국 바트',VND:'베트남 동',PHP:'필리핀 페소',SGD:'싱가포르 달러',MYR:'말레이시아 링깃',IDR:'인도네시아 루피아',GBP:'영국 파운드',CHF:'스위스 프랑',AUD:'호주 달러',NZD:'뉴질랜드 달러',CAD:'캐나다 달러',TRY:'튀르키예 리라',CZK:'체코 코루나',HUF:'헝가리 포린트',AED:'UAE 디르함',MOP:'마카오 파타카',MNT:'몽골 투그릭',INR:'인도 루피'};
const NODEC=new Set(['KRW','JPY','VND','IDR','HUF','MNT']);
const unit=c=>['JPY','VND','IDR','HUF','MNT'].includes(c)?100:1;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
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
const cleanPlace=(p,max)=>okLL(p.lat,p.lng)?{id:uid(),day:Number.isInteger(p.day)&&p.day>=0&&p.day<=max?p.day:0,name:str(p.name,120)||'이름 없음',addr:str(p.addr),lat:p.lat,lng:p.lng,time:/^\d\d:\d\d$/.test(p.time)?p.time:'',memo:str(p.memo,2000),done:!!p.done}:null;
const cleanTrip=t=>{const start=isDate(t.start)?t.start:today(),end=isDate(t.end)&&t.end>=start?t.end:start,o={id:str(t.id,40).replace(/[^\w-]/g,'')||uid(),name:str(t.name,80)||'여행',start,end,cur:CURS[t.cur]?t.cur:'KRW',budget:Math.max(0,num(t.budget)),catBudget:{},people:[...new Set((Array.isArray(t.people)?t.people:[]).map(p=>str(p,20).trim()).filter(Boolean))]};
  CATS.forEach(([k])=>{const v=num(t.catBudget?.[k]);if(v>0)o.catBudget[k]=v;});
  const n=days(o);o.places=arr(t.places).map(p=>cleanPlace(p,n)).filter(Boolean);
  o.expenses=arr(t.expenses).map(e=>({id:uid(),date:isDate(e.date)?e.date:start,cat:CATS.some(c=>c[0]===e.cat)?e.cat:'etc',amount:num(e.amount),cur:CURS[e.cur]?e.cur:'KRW',rate:e.cur==='KRW'||!CURS[e.cur]?1:Math.max(0,num(e.rate)),memo:str(e.memo),payer:str(e.payer,20),shared:!!e.shared}));
  o.checks=arr(t.checks).map(c=>({id:uid(),text:str(c.text,200),done:!!c.done})).filter(c=>c.text);return o;};
const AIR={ICN:'인천',GMP:'김포',PUS:'부산',CJU:'제주',TAE:'대구',CJJ:'청주',KWJ:'광주',MWX:'무안',YNY:'양양',KIX:'오사카',ITM:'오사카',NRT:'도쿄',HND:'도쿄',FUK:'후쿠오카',CTS:'삿포로',OKA:'오키나와',NGO:'나고야',TPE:'타이베이',KHH:'가오슝',HKG:'홍콩',MFM:'마카오',PVG:'상하이',SHA:'상하이',PEK:'베이징',PKX:'베이징',TAO:'칭다오',BKK:'방콕',DMK:'방콕',HKT:'푸껫',CNX:'치앙마이',DAD:'다낭',SGN:'호찌민',HAN:'하노이',CXR:'냐짱',PQC:'푸꾸옥',MNL:'마닐라',CEB:'세부',SIN:'싱가포르',KUL:'쿠알라룸푸르',BKI:'코타키나발루',DPS:'발리',GUM:'괌',SPN:'사이판',HNL:'호놀룰루',LAX:'로스앤젤레스',SFO:'샌프란시스코',JFK:'뉴욕',SEA:'시애틀',YVR:'밴쿠버',CDG:'파리',LHR:'런던',FCO:'로마',BCN:'바르셀로나',MAD:'마드리드',FRA:'프랑크푸르트',ZRH:'취리히',PRG:'프라하',VIE:'빈',IST:'이스탄불',DXB:'두바이',SYD:'시드니',UBN:'울란바토르'};
/* 항공 탑승권 표준 바코드(BCBP). 연도가 없어 기준일과 가장 가까운 해로 정한다 */
const parseBCBP=(s,near)=>{const m=/^M\d.{20}.{8}([A-Z]{3})([A-Z]{3})([A-Z0-9 ]{3})([0-9 ]{4}[A-Z ])(\d{3})[A-Z ]([0-9A-Z ]{4})/.exec(s||'');if(!m||+m[5]<1||+m[5]>366)return null;
  const y=+near.slice(0,4),date=[y-1,y,y+1].map(v=>addDays(v+'-01-01',+m[5]-1)).sort((a,b)=>Math.abs(parse(a)-parse(near))-Math.abs(parse(b)-parse(near)))[0];
  return{from:AIR[m[1]]||m[1],to:AIR[m[2]]||m[2],flight:m[3].trim()+m[4].trim().replace(/^0+/,''),seat:m[6].trim().replace(/^0+/,''),date};};
const cleanPass=p=>({id:str(p.id,40).replace(/[^\w-]/g,'')||uid(),from:str(p.from,30),to:str(p.to,30),date:isDate(p.date)?p.date:today(),flight:str(p.flight,10),seat:str(p.seat,6),memo:str(p.memo,300),trip:str(p.trip,40).replace(/[^\w-]/g,''),photo:!!p.photo});
const cleanDB=d=>{if(!d||typeof d!=='object'||!Array.isArray(d.trips))throw Error('형식 오류');
  return{v:1,trips:arr(d.trips).map(cleanTrip),courses:arr(d.courses).map(c=>({id:uid(),name:str(c.name,80)||'코스',places:arr(c.places).map(p=>cleanPlace(p,0)).filter(Boolean)})),passes:arr(d.passes).map(cleanPass),gone:[]};};
return{CATS,CURS,unit,uid,num,addDays,days,today,fmtDate,money,krwPer,convert,dist,fmtDist,optimize,krw,summary,settle,parseLoc,parseBCBP,csv,cleanDB,isDate};
})();
if(typeof module!=='undefined')module.exports=Core;
