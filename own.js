import {getApps} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getFirestore,doc,getDoc,collection,query,where,getDocs,writeBatch,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {getAuth,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const app=getApps()[0], db=getFirestore(app), auth=getAuth(app);
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const money=n=>Number(n||0).toLocaleString('en-US');
const MON=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const mAr=m=>MON[+String(m).slice(5,7)-1]+' '+String(m).slice(0,4);
const unitLabel=u=>{const m=String(u||'').match(/^(\d+)-(\d+)$/);return m?(m[1]+m[2]):String(u||'');};
const curMonth=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit'}).format(new Date()).slice(0,7);
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const HOZ='حوزة الجهاز';

let IDX={}, UNIT=null, DATA=null, PREVIEW=null, ROLE=null, SHOW_HOZ=false;

const isHoz=u=>{const e=IDX[u];if(!e)return true;if(e.state==='hoz'||e.hoz===true)return true;return !String(e.name||'').trim();};
const unitTitle=u=>isHoz(u)?('شقة '+unitLabel(u)+' — '+HOZ):('شقة '+unitLabel(u));

function css(){const s=document.createElement('style');s.textContent=`
#ownFab{position:fixed;inset-inline-start:12px;bottom:86px;z-index:9998;background:#0b6b53;color:#fff;border:0;border-radius:999px;padding:10px 16px;font:600 14px system-ui;box-shadow:0 6px 18px #0003;cursor:pointer}
#ownWrap{position:fixed;inset:0;z-index:9999;background:#0007;display:none;align-items:flex-end;justify-content:center}
#ownWrap.on{display:flex}
#ownPanel{background:#f6f7f9;color:#1b1f24;width:min(560px,100%);max-height:92vh;overflow:auto;border-radius:18px 18px 0 0;padding:14px 14px 22px;font:14px/1.6 system-ui;direction:rtl}
#ownPanel h3{margin:6px 0 8px;font-size:17px}
.ow-card{background:#fff;border:1px solid #e3e6ea;border-radius:14px;padding:12px;margin:10px 0}
.ow-row{display:flex;justify-content:space-between;gap:8px;padding:3px 0;border-bottom:1px dashed #eceef1}
.ow-row:last-child{border:0}
.ow-mut{color:#5b6470;font-size:12.5px}
.ow-tag{display:inline-block;background:#eef3f1;color:#0b6b53;border-radius:8px;padding:1px 8px;font-size:12px}
.ow-tag.old{background:#fff2e6;color:#9a5200}
.ow-tag.hoz{background:#eef1f6;color:#3a4a63}
.ow-btn{background:#0b6b53;color:#fff;border:0;border-radius:10px;padding:9px 14px;font:600 14px system-ui;cursor:pointer}
.ow-btn.ghost{background:#fff;color:#0b6b53;border:1px solid #0b6b53}
.ow-btn.warn{background:#a3231b}
.ow-in{width:100%;box-sizing:border-box;padding:9px 10px;border:1px solid #cfd5dc;border-radius:10px;font:14px system-ui;margin:4px 0 8px}
.ow-sum{background:#fffdf3;border:1px solid #efe3bd;border-radius:12px;padding:10px;margin:8px 0}
`;document.head.appendChild(s);}
function panel(){const w=document.createElement('div');w.id='ownWrap';w.innerHTML='<div id="ownPanel"></div>';document.body.appendChild(w);w.addEventListener('click',e=>{if(e.target===w)close()});return w;}
function close(){$('#ownWrap').classList.remove('on');}
function render(h){$('#ownPanel').innerHTML=h;}

async function boot(){
  css();panel();
  const fab=document.createElement('button');fab.id='ownFab';fab.textContent='🏠 الملاك (تجريبي)';fab.onclick=open;fab.style.display='none';document.body.appendChild(fab);
  onAuthStateChanged(auth,async u=>{
    if(!u){fab.style.display='none';return;}
    try{const s=await getDoc(doc(db,'users',u.uid));ROLE=(s.data()||{}).role||'';fab.style.display=(ROLE==='superadmin'||ROLE==='admin')?'block':'none';}
    catch(e){fab.style.display='none';}
  });
}
async function open(){
  $('#ownWrap').classList.add('on');render('<div class="ow-mut">جاري التحميل…</div>');
  try{
    const d=await getDoc(doc(db,'settings','unitsIndex'));
    IDX=(d.data()||{}).units||{};
    const units=Object.keys(IDX).sort((a,b)=>unitLabel(a).localeCompare(unitLabel(b),'en'));
    const hoz=units.filter(u=>isHoz(u));
    render(`<h3>الملاك وحوزة الجهاز</h3>
     <div class="ow-mut">${units.length} وحدة · ${hoz.length} في ${HOZ} (قراءة واحدة للفهرس)</div>
     <select class="ow-in" id="ownSel"><option value="">— اختر الوحدة —</option>${units.map(u=>`<option value="${u}" ${u==='11-7'?'selected':''}>${isHoz(u)?('شقة '+unitLabel(u)+' — '+HOZ):('شقة '+unitLabel(u)+' — '+esc(IDX[u].name||''))}</option>`).join('')}</select>
     <div id="ownBody"></div>`);
    $('#ownSel').onchange=e=>{if(e.target.value)loadUnit(e.target.value)};
    if($('#ownSel').value)loadUnit($('#ownSel').value);
  }catch(e){render('<div class="ow-sum">خطأ: '+esc(e&&(e.code||e.message)||e)+'</div>');}
}
let FLASH='';
async function loadUnit(u){
  UNIT=u;PREVIEW=null;
  const _b=document.getElementById('ownBody')||document.getElementById('ownPanel');
  if(_b) _b.innerHTML='<div class="ow-mut">جاري تحميل بيانات الوحدة…</div>';
  const [o,d,r,p]=await Promise.all([
    getDocs(query(collection(db,'ownerships'),where('unit','==',u))),
    getDocs(query(collection(db,'dues'),where('unit','==',u))),
    getDocs(query(collection(db,'orders'),where('unit','==',u))),
    getDocs(collection(db,'projects'))
  ]);
  DATA={owns:o.docs.map(x=>({id:x.id,...x.data()})).sort((a,b)=>(a.seq||1)-(b.seq||1)),
        dues:d.docs.map(x=>({id:x.id,...x.data()})),
        orders:r.docs.map(x=>({id:x.id,...x.data()})),
        projs:p.docs.map(x=>({id:x.id,...x.data()}))};
  drawUnit();
}
const ownerOf=seq=>((DATA.owns.find(x=>(x.seq||1)===seq)||{}).ownerName)||'';
function drawUnit(){
  const u=UNIT, act=DATA.owns.find(x=>x.status==='active');
  const seq=act?(act.seq||1):(DATA.owns.length?((DATA.owns[DATA.owns.length-1].seq||1)):0);
  const paidOld=DATA.dues.filter(x=>(x.seq||1)!==seq&&x.status==='paid').reduce((a,x)=>a+(+x.amount||0),0);
  const dueNow=DATA.dues.filter(x=>(x.seq||1)===seq&&x.status==='unpaid'&&x.month<=curMonth()&&x.ownerName!==HOZ).reduce((a,x)=>a+(+x.amount||0),0)
             +DATA.orders.filter(x=>(x.seq||1)===seq&&x.status==='new').reduce((a,x)=>a+(+x.total||0),0);
  const hozDue=DATA.dues.filter(x=>x.status==='unpaid'&&x.month<=curMonth()&&x.ownerName===HOZ).reduce((a,x)=>a+(+x.amount||0),0)+DATA.orders.filter(x=>x.status==='new'&&x.ownerName===HOZ).reduce((a,x)=>a+(+x.total||0),0);
  const ownsRows=DATA.owns.map(o=>{const s=o.seq||1;
    const paid=DATA.dues.filter(x=>(x.seq||1)===s&&x.status==='paid').reduce((a,x)=>a+(+x.amount||0),0)+DATA.orders.filter(x=>(x.seq||1)===s&&(x.status==='paid'||x.status==='done')).reduce((a,x)=>a+(+x.total||0),0);
    const due=DATA.dues.filter(x=>(x.seq||1)===s&&x.status==='unpaid'&&x.month<=curMonth()&&x.ownerName!==HOZ).reduce((a,x)=>a+(+x.amount||0),0)+DATA.orders.filter(x=>(x.seq||1)===s&&x.status==='new'&&x.ownerName!==HOZ).reduce((a,x)=>a+(+x.total||0),0);
    return `<div class="ow-row"><div><span class="ow-tag ${o.status==='active'?'':'old'}">مالك ${s}</span> <b>${esc(o.ownerName||'—')}</b>
      <div class="ow-mut">من ${esc(o.from||'')} ${o.to?'— لحد '+esc(o.to):'— لحد الآن'} · ${o.status==='active'?'حالي':'سابق'}</div></div>
      <div class="ow-mut" style="text-align:left">دفع ${money(paid)}${due?('<br>عليه '+money(due)):''}</div></div>`;}).join('');
  const docsRows=DATA.dues.filter(x=>x.month<=curMonth()).sort((a,b)=>a.month<b.month?-1:1)
    .map(x=>`<div class="ow-row"><div>رسم ${mAr(x.month)} <span class="ow-mut">· ${esc(x.ownerName||ownerOf(x.seq||1)||HOZ)}</span></div><div>${money(x.amount)} · ${esc(x.status)}</div></div>`).join('')
    +DATA.orders.map(o=>`<div class="ow-row"><div>${esc(o.pname||o.pid)} <span class="ow-mut">· ${esc(o.ownerName||ownerOf(o.seq||1)||HOZ)}</span></div><div>${money(o.total)} · ${esc(o.status)}</div></div>`).join('');
  const stateLine = act
    ? ('شقة '+unitLabel(u)+' — المالك '+esc(act.ownerName)+' عليه '+money(dueNow)+(paidOld?(' · المالك السابق دفع '+money(paidOld)+' (محفوظة)'):''))
    : ('شقة '+unitLabel(u)+' — <b>'+HOZ+'</b> من '+esc((IDX[u]||{}).from||'—')+' · المديونية المتراكمة '+money(hozDue));
  const _fl=FLASH?('<div class="ow-sum" style="border-color:#0b6b53;background:#eef7f2">'+esc(FLASH)+'</div>'):''; FLASH='';
  render(`${_fl}<select class="ow-in" id="ownSel2">${Object.keys(IDX).sort((a,b)=>unitLabel(a).localeCompare(unitLabel(b),'en')).map(x=>`<option value="${x}" ${x===u?'selected':''}>${isHoz(x)?('شقة '+unitLabel(x)+' — '+HOZ):('شقة '+unitLabel(x)+' — '+esc(IDX[x].name||''))}</option>`).join('')}</select>
   <h3>${unitTitle(u)}</h3>
   <div class="ow-card"><div class="ow-mut">الحالة</div><div>${stateLine}</div></div>
   <div class="ow-card"><div class="ow-mut">تاريخ الملاك</div>${ownsRows||'<div class="ow-mut">لا يوجد مالك مسجل</div>'}</div>
   <div class="ow-card"><div class="ow-mut">المستندات (اسم المالك على كل مستند)</div>${docsRows}</div>
   <div class="ow-card"><div class="ow-mut">تسجيل بيع / مالك جديد</div>
     <input class="ow-in" id="ownName" placeholder="اسم المالك الجديد">
     <input class="ow-in" id="ownDate" type="date" value="${today()}">
     <button class="ow-btn ghost" id="ownPrev">معاينة اللي هيتعمل</button>
     <div id="ownPrevBox"></div></div>
   <div class="ow-card"><div class="ow-mut">تقفيل مالك (تسليم للجهاز) — بدون مالك جديد</div>
     <input class="ow-in" id="closeDate" type="date" value="${today()}">
     <button class="ow-btn warn" id="ownClose">تقفيل المالك الحالي وتسليم الوحدة لـ${HOZ}</button>
     <div id="closeBox"></div></div>
   <div class="ow-card"><div class="ow-mut">كشف المتأخرات — ${HOZ}</div>
     <label class="ow-mut"><input type="checkbox" id="hozSw" ${SHOW_HOZ?'checked':''}> إظهار ${HOZ} كسطر منفصل بإجمالي مديونيتها</label>
     <div id="stmtBox"></div>
     <button class="ow-btn ghost" id="stmtBtn">احسب الكشف</button></div>
   <button class="ow-btn ghost" onclick="document.querySelector('#ownWrap').classList.remove('on')">إغلاق</button>`);
  $('#ownPrev').onclick=preview;
  $('#ownClose').onclick=doCloseSafe;
  $('#stmtBtn').onclick=statement;
  $('#hozSw').onchange=e=>{SHOW_HOZ=e.target.checked;statement();};
  const s2=document.getElementById('ownSel2'); if(s2) s2.onchange=e=>loadUnit(e.target.value);
}
function preview(){
  const name=$('#ownName').value.trim(), date=$('#ownDate').value||today();
  if(!name){alert('اكتب اسم المالك الجديد');return;}
  const act=DATA.owns.find(x=>x.status==='active');
  const seq=(act?(act.seq||1):(DATA.owns.length?(DATA.owns[DATA.owns.length-1].seq||1):0))+1, cm=curMonth();
  const months=DATA.dues.filter(x=>x.month<=cm).sort((a,b)=>a.month<b.month?-1:1);
  const mand=DATA.projs.filter(p=>p.mandatory===true&&p.open===true);
  const duesTotal=months.reduce((a,x)=>a+(+x.amount||0),0), projTotal=mand.reduce((a,p)=>a+(+p.base||0),0);
  const mandIds=new Set(mand.map(p=>p.id));
  const optOldDebt=DATA.orders.filter(o=>!mandIds.has(o.pid)&&!['paid','done','cancelled','transferred'].includes(o.status)).reduce((a,o)=>a+(+o.total||0),0);
  PREVIEW={name,date,seq,months,mand};
  $('#ownPrevBox').innerHTML=`<div class="ow-sum">
    <b>اللي هيتعمل لو أكّدت:</b>
    <div>• شقة ${unitLabel(UNIT)}${act?(': يتقفل مالك '+(seq-1)+' ('+esc(act.ownerName)+') بتاريخ '+esc(date)):''} ويتفتح مالك ${seq} (${esc(name)})</div>
    <div>• ${months.length} شهر يتولّد على المالك الجديد: ${months.map(m=>mAr(m.month)).join(' + ')} = ${money(duesTotal)} جنيه</div>
    <div>• ${mand.length} أمر مشروع إجباري: ${mand.map(p=>esc(p.name)+' '+money(p.base)).join(' + ')||'—'} = ${money(projTotal)} جنيه</div>
    <div>• ديون ${HOZ} والمالك السابق غير المدفوعة بتتحوّل للجديد (${money(DATA.dues.filter(x=>x.status==='unpaid'&&x.month<=cm).reduce((a,x)=>a+(+x.amount||0),0))} جنيه)</div>
    <div style="margin-top:6px"><b>إجمالي اللي هيتحاسب عليه: ${money(duesTotal+projTotal)} جنيه</b></div>
    ${optOldDebt?('<div>• الدين على مشروع اختياري ('+money(optOldDebt)+' جنيه) هيفضل على المالك القديم</div>'):''}
    <div class="ow-mut">المدفوعات القديمة بتفضل محفوظة باسم صاحبها.</div>
    <div style="margin-top:8px"><button class="ow-btn warn" id="ownGo">تأكيد التنفيذ</button></div></div>`;
  $('#ownGo').onclick=()=>window.__apply();
}
async function apply(){
  const {name,date,seq,months,mand}=PREVIEW, cm=curMonth(), u=UNIT;
  if(!confirm('تأكيد نهائي: تسجيل مالك جديد على شقة '+unitLabel(u)+' باسم '+name+' بتاريخ '+date+'؟')) return;
  const b=writeBatch(db), now=new Date().toISOString(), uid=auth.currentUser.uid;
  const act=DATA.owns.find(x=>x.status==='active');
  if(act) b.set(doc(db,'ownerships',`${u}_${seq-1}`),{to:date,status:'ended',reason:'sale',by:uid,at:now},{merge:true});
  b.set(doc(db,'ownerships',`${u}_${seq}`),{unit:u,seq,ownerUid:'',ownerName:name,from:date,to:null,status:'active',reason:'purchase',by:uid,at:now});
  months.forEach(x=>{
    if(x.status==='unpaid'||x.status==='pending') b.set(doc(db,'dues',x.id),{status:'transferred',transferredTo:`${u}_${seq}`,transferredAt:now},{merge:true});
    b.set(doc(db,'dues',`${u}_${x.month}_${seq}`),{unit:u,month:x.month,amount:+x.amount||0,status:'unpaid',desc:x.desc||'رسوم شهرية',seq,ownerName:name,createdAt:Date.now(),batchType:'reissue',batchId:`sale_${u}_${seq}`});
  });
  DATA.dues.filter(x=>x.month>cm).forEach(x=>b.set(doc(db,'dues',x.id),{seq,ownerName:name},{merge:true}));
  mand.forEach(p=>b.set(doc(db,'orders',`${p.id}_${u}_${seq}`),{pid:p.id,pname:p.name,kind:'base',unit:u,total:+p.base||0,status:'new',ts:Date.now(),seq,ownerName:name}));
  const newIdx=Object.assign({},IDX); newIdx[u]={seq,name,from:date,state:'active'};
  b.set(doc(db,'settings','unitsIndex'),{units:newIdx,updatedAt:Date.now(),updatedBy:uid},{merge:true});
  b.set(doc(db,'ledger',`owner_registered:${u}:${seq}:${Date.now()}`),{idem:`owner_registered:${u}:${seq}:${Date.now()}`,kind:'owner_registered',ref:`ownerships/${u}_${seq}`,unit:u,by:uid,at:serverTimestamp(),final:{unit:u,seq,from:date}});
  await b.commit();
  FLASH='✅ تم تسجيل مالك جديد ('+name+') على شقة '+unitLabel(u)+' بتاريخ '+date;
  try{ await loadUnit(u); }catch(e){}
}
async function doClose(){
  const date=$('#closeDate').value||today(), u=UNIT;
  const act=DATA.owns.find(x=>x.status==='active');
  if(!act){$('#closeBox').innerHTML='<div class="ow-sum">الوحدة أصلاً بلا مالك مسجل.</div>';return;}
  if(!confirm('تأكيد: تقفيل مالك شقة '+unitLabel(u)+' ('+act.ownerName+') بتاريخ '+date+' وتسليمها لـ'+HOZ+'؟')) return;
  const b=writeBatch(db), now=new Date().toISOString(), uid=auth.currentUser.uid, seq=act.seq||1;
  b.set(doc(db,'ownerships',`${u}_${seq}`),{to:date,status:'ended',reason:'handover_to_state',by:uid,at:now},{merge:true});
  DATA.dues.filter(x=>x.status==='unpaid'||x.status==='pending').forEach(x=>b.set(doc(db,'dues',x.id),{ownerName:HOZ,seq:null},{merge:true}));
  const newIdx=Object.assign({},IDX); newIdx[u]={seq,name:'',from:date,state:'hoz'};
  b.set(doc(db,'settings','unitsIndex'),{units:newIdx,updatedAt:Date.now(),updatedBy:uid},{merge:true});
  b.set(doc(db,'ledger',`handover_to_state:${u}:${seq}:${Date.now()}`),{idem:`handover_to_state:${u}:${seq}:${Date.now()}`,kind:'handover_to_state',ref:`ownerships/${u}_${seq}`,unit:u,by:uid,at:serverTimestamp(),final:{unit:u,seq,from:date}});
  await b.commit();
  FLASH='✅ تم تقفيل المالك '+act.ownerName+' بتاريخ '+date+' وتسليم شقة '+unitLabel(u)+' لـ'+HOZ;
  try{ await loadUnit(u); }catch(e){}
}
async function doCloseSafe(){
  try{ await doClose(); }
  catch(e){ const m=String(e&&(e.code||e.message)||e); const box=document.getElementById('closeBox'); if(box) box.innerHTML='<div class="ow-sum">خطأ: '+esc(m)+'</div>'; return 'ERR '+m; }
  return 'ok';
}
async function statement(){
  const box=$('#stmtBox')||$('#ownBody'); if(!box) return; box.innerHTML='<div class="ow-mut">جاري الحساب…</div>';
  const snap=await getDocs(query(collection(db,'dues'),where('status','==','unpaid')));
  const cm=curMonth(), per={};
  snap.docs.forEach(d=>{const x=d.data();if(!x.unit||!x.month||x.month>cm)return;per[x.unit]=(per[x.unit]||0)+(+x.amount||0);});
  let hozTotal=0, ownersTotal=0, hozUnits=0;
  Object.keys(per).forEach(u=>{ if(isHoz(u)){hozTotal+=per[u];hozUnits++;} else ownersTotal+=per[u]; });
  box.innerHTML=`<div class="ow-sum">
    <div class="ow-row"><div>إجمالي متأخرات الملاك المسجلين (${Object.keys(per).length-hozUnits} وحدة)</div><div>${money(ownersTotal)}</div></div>
    ${SHOW_HOZ?('<div class="ow-row"><div><span class="ow-tag hoz">'+HOZ+'</span> '+hozUnits+' وحدة</div><div><b>'+money(hozTotal)+'</b></div></div>'):('<div class="ow-mut">'+HOZ+' مستبعدة من الكشف ('+hozUnits+' وحدة)</div>')}
    <div class="ow-row"><div><b>الإجمالي</b></div><div><b>${money(SHOW_HOZ?ownersTotal+hozTotal:ownersTotal)}</b></div></div></div>`;
}
window.__apply=async function(){try{await apply();return 'ok';}catch(e){const m=String(e&&(e.code||e.message)||e);const b=document.querySelector('#ownPrevBox');if(b)b.insertAdjacentHTML('afterbegin','<div class="ow-sum">خطأ: '+esc(m)+'</div>');return 'ERR '+m;}};
window.__own={open,loadUnit,statement,get IDX(){return IDX}};
boot();
