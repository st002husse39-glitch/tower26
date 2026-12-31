import {getApps} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getFirestore,doc,getDoc,collection,query,where,getDocs,writeBatch,runTransaction,serverTimestamp,setDoc} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {getAuth} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const app=getApps()[0], db=getFirestore(app), auth=getAuth(app);
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const money=n=>Number(n||0).toLocaleString('en-US');
const MON=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const mAr=m=>MON[+String(m).slice(5,7)-1]+' '+String(m).slice(0,4);
const unitLabel=u=>{const m=String(u||'').match(/^(\d+)-(\d+)$/);return m?(m[1]+m[2]):String(u||'');};
const curMonth=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit'}).format(new Date()).slice(0,7);
const refM=()=>{const a=actOf();const f=(a&&a.from)?String(a.from).slice(0,7):'';const c=curMonth();return (f&&f>c)?f:c;};
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const HOZ='حوزة الجهاز';
const actOf=()=>((DATA&&DATA.owns)||[]).find(x=>x.status==='active'&&String(x.ownerName||'').trim());

let IDX={}, UNIT=null, DATA=null, PREVIEW=null, SHOW_HOZ=false;

const isHoz=u=>{const e=IDX[u];if(!e)return true;if(e.state==='hoz'||e.hoz===true)return true;return !String(e.name||'').trim();};
const unitTitle=u=>isHoz(u)?('شقة '+unitLabel(u)+' — '+HOZ):('شقة '+unitLabel(u));

function css(){const s=document.createElement('style');s.textContent=`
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
let FLASH='', WIZ=null;
const RESF=['name','unit','username','role','residentType','ownerName','ownerPhone','tenantName','tenantPhone','contactPhone','unassigned'];
async function syncResident(u,fields){
  try{
    const snap=await getDocs(query(collection(db,'users'),where('unit','==',u)));
    if(snap.empty) return null;
    const id=snap.docs[0].id;
    await setDoc(doc(db,'users',id),fields,{merge:true});
    const rd=await getDoc(doc(db,'settings','residents'));
    if(rd.exists()){
      const map=Object.assign({},(rd.data()||{}).map||{});
      const next=Object.assign({},map[id]||{});
      Object.keys(fields).forEach(k=>{ if(RESF.indexOf(k)<0)return; const v=fields[k]; if(v===null||v==='')delete next[k]; else next[k]=v; });
      next.unit=next.unit||u; map[id]=next;
      await setDoc(doc(db,'settings','residents'),{map,updatedAt:Date.now()});
    }
    return id;
  }catch(e){ return null; }
}
function panel(){const w=document.createElement('div');w.id='ownWrap';w.innerHTML='<div id="ownPanel"></div>';document.body.appendChild(w);w.addEventListener('click',e=>{if(e.target===w)closePanel();});return w;}
function closePanel(){const w=document.getElementById('ownWrap');if(w)w.classList.remove('on');}
function render(h){const p=document.getElementById('ownPanel');if(p)p.innerHTML=h;}

async function boot(){
  css();panel();
}

let ALLD=[], ALLO=[], AOWN={};

async function open(){
  const w=document.getElementById('ownWrap'); if(w) w.classList.add('on');
  render('<div class="ow-mut">جاري التحميل…</div>');
  try{
    const [ui,ow,du,od]=await Promise.all([
      getDoc(doc(db,'settings','unitsIndex')),
      getDocs(query(collection(db,'ownerships'),where('status','==','active'))),
      getDocs(query(collection(db,'dues'),where('status','==','unpaid'))),
      getDocs(query(collection(db,'orders'),where('status','==','new')))
    ]);
    IDX=(ui.data()||{}).units||{};
    AOWN={};
    ow.docs.map(x=>({id:x.id,...x.data()})).forEach(o=>{const u=o.unit;if(!u)return;const cur=AOWN[u];if(!cur||(o.seq||1)>(cur.seq||1))AOWN[u]=o;});
    ALLD=du.docs.map(x=>({id:x.id,...x.data()}));
    ALLO=od.docs.map(x=>({id:x.id,...x.data()}));
    renderList('');
  }catch(e){render('<div class="ow-sum">خطأ: '+esc(e&&(e.code||e.message)||e)+'</div>');}
}

function unitOwed(u){
  const own=AOWN[u], rm=refM();
  if(!own){
    const d=ALLD.filter(x=>x.unit===u&&x.month<=rm&&x.ownerName===HOZ).reduce((a,x)=>a+(+x.amount||0),0);
    const o=ALLO.filter(x=>x.unit===u&&x.ownerName===HOZ).reduce((a,x)=>a+(+x.total||0),0);
    return d+o;
  }
  const s=own.seq||1;
  const d=ALLD.filter(x=>x.unit===u&&(x.seq||1)===s&&x.month<=rm&&x.ownerName!==HOZ).reduce((a,x)=>a+(+x.amount||0),0);
  const o=ALLO.filter(x=>x.unit===u&&(x.seq||1)===s&&x.ownerName!==HOZ).reduce((a,x)=>a+(+x.total||0),0);
  return d+o;
}

function renderList(q){
  const qq=String(q==null?'':q).trim();
  const units=Object.keys(IDX).sort((a,b)=>unitLabel(a).localeCompare(unitLabel(b),'en',{numeric:true}));
  const shown=units.filter(u=>!qq||unitLabel(u).indexOf(qq)>=0||String(u).indexOf(qq)>=0);
  const rows=shown.map(u=>{
    const own=AOWN[u], owed=unitOwed(u);
    const nm=own?String(own.ownerName||'').trim():'';
    const who=nm||(isHoz(u)?HOZ:(String((IDX[u]||{}).name||'').trim()||'—'));
    return `<div class="ow-card" data-u="${esc(u)}" style="cursor:pointer;margin:6px 0">
      <div class="ow-row" style="border:0;align-items:center">
        <div><b>شقة ${unitLabel(u)}</b><div class="ow-mut">${esc(who||'—')}${(own&&own.from)?(' · من '+esc(String(own.from).slice(0,10))):''}</div></div>
        <div style="text-align:left">${owed>0?('<b style="color:#a3231b">'+money(owed)+'</b><div class="ow-mut">مديونية</div>'):'<span class="ow-mut">لا مديونية</span>'}</div>
      </div>
    </div>`;
  }).join('');
  render(`<h3>الملاك وحوزة الجهاز</h3>
    <div class="ow-mut">${units.length} وحدة${qq?(' · ظاهر '+shown.length):''}</div>
    <input class="ow-in" id="ownQ" placeholder="ابحث برقم الشقة (مثال: 117 أو 11-7)" value="${esc(qq)}">
    <div id="ownList">${rows||'<div class="ow-mut">لا يوجد نتيجة</div>'}</div>
    <button class="ow-btn ghost" id="ownClose" style="margin-top:8px">إغلاق</button>`);
  const cl=document.getElementById('ownClose'); if(cl) cl.onclick=()=>{const w=document.getElementById('ownWrap'); if(w) w.classList.remove('on');};
  const inp=document.getElementById('ownQ');
  if(inp){ inp.oninput=ev=>{const v=ev.target.value;renderList(v);const i2=document.getElementById('ownQ');if(i2){i2.focus();try{i2.setSelectionRange(v.length,v.length);}catch(e){}}}; }
  document.querySelectorAll('#ownList [data-u]').forEach(el=>{el.onclick=()=>loadUnit(el.getAttribute('data-u'));});
}

async function loadUnit(u){
  UNIT=u;PREVIEW=null;WIZ=null;
  const b=document.getElementById('ownList')||document.getElementById('ownBody')||document.getElementById('ownPanel');
  if(b) b.innerHTML='<div class="ow-mut">جاري تحميل بيانات الوحدة…</div>';
  try{const di=await getDoc(doc(db,'settings','unitsIndex'));IDX=(di.data()||{}).units||{};}catch(e){}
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

const seqOf=x=>(x.seq||1);
const paidOf=s=>DATA.dues.filter(x=>seqOf(x)===s&&x.status==='paid').reduce((a,x)=>a+(+x.amount||0),0)
  +DATA.orders.filter(x=>seqOf(x)===s&&(x.status==='paid'||x.status==='done')).reduce((a,x)=>a+(+x.total||0),0);
const dueOf=s=>DATA.dues.filter(x=>seqOf(x)===s&&x.status==='unpaid'&&x.month<=refM()&&x.ownerName!==HOZ).reduce((a,x)=>a+(+x.amount||0),0)
  +DATA.orders.filter(x=>seqOf(x)===s&&x.status==='new'&&x.ownerName!==HOZ).reduce((a,x)=>a+(+x.total||0),0);
const hozDue=()=>DATA.dues.filter(x=>x.status==='unpaid'&&x.month<=refM()&&x.ownerName===HOZ).reduce((a,x)=>a+(+x.amount||0),0)
  +DATA.orders.filter(x=>x.status==='new'&&x.ownerName===HOZ).reduce((a,x)=>a+(+x.total||0),0);

function docsHtml(){
  const d=DATA.dues.slice().sort((a,b)=>String(a.month)<String(b.month)?-1:1).map(x=>
    `<div class="ow-row"><div>رسم ${mAr(x.month)} <span class="ow-mut">· ${esc(x.ownerName||'—')}</span></div><div class="ow-mut">${money(x.amount)} · ${esc(x.status)}</div></div>`).join('');
  const o=DATA.orders.map(x=>
    `<div class="ow-row"><div>${esc(x.pname||x.pid)} <span class="ow-mut">· ${esc(x.ownerName||'—')}</span></div><div class="ow-mut">${money(x.total)} · ${esc(x.status)}</div></div>`).join('');
  return '<div style="margin-top:8px">'+(d||'<div class="ow-mut">لا توجد رسوم</div>')+(o||'')+'</div>';
}

function drawUnit(){
  const u=UNIT, act=actOf();
  const seq=act?seqOf(act):(DATA.owns.length?Math.max.apply(null,DATA.owns.map(seqOf)):0);
  const state = act
    ? `<div><b>${esc(act.ownerName)}</b> · من ${esc(act.from)}</div><div class="ow-mut">دفع ${money(paidOf(seq))} · عليه ${money(dueOf(seq))}</div>`
    : `<div><b>${HOZ}</b> · من ${esc((IDX[u]||{}).from||'—')}</div><div class="ow-mut">المديونية المتراكمة ${money(hozDue())}</div>`;
  const rows=DATA.owns.map(o=>{const s=seqOf(o);
    return `<div class="ow-row"><div><b>${esc(o.ownerName||'—')}</b> <span class="ow-mut">${esc(o.from||'')} → ${o.status==='active'?'الآن':esc(o.to||'—')}</span></div><div class="ow-mut">دفع ${money(paidOf(s))} · عليه ${money(dueOf(s))}</div></div>`;
  }).join('');
  const fl=FLASH?('<div class="ow-sum" style="border-color:#0b6b53;background:#eef7f2">'+esc(FLASH)+'</div>'):''; FLASH='';
  render(`${fl}
   <button class="ow-btn ghost" id="ownBack" style="margin-bottom:8px">→ القايمة</button>
   <h3>${unitTitle(u)}</h3>
   <div class="ow-card"><div class="ow-mut">الحالة</div>${state}</div>
   <div class="ow-card"><button class="ow-btn" id="ownChange">تغيير المالك</button></div>
   <div class="ow-card"><div class="ow-mut">تاريخ الملاك</div>${rows||'<div class="ow-mut">لا يوجد مالك مسجل</div>'}
     <button class="ow-btn ghost" id="ownDocsBtn" style="margin-top:10px">عرض المستندات</button>
     <div id="ownDocs" style="display:none">${docsHtml()}</div></div>
   <button class="ow-btn ghost" onclick="document.getElementById('ownWrap').classList.remove('on')">إغلاق</button>`);
  const bk=document.getElementById('ownBack'); if(bk) bk.onclick=()=>renderList('');
  const ch=document.getElementById('ownChange'); if(ch) ch.onclick=startWiz;
  const db2=document.getElementById('ownDocsBtn');
  if(db2) db2.onclick=()=>{const d=document.getElementById('ownDocs');if(!d)return;const on=d.style.display==='none';d.style.display=on?'block':'none';db2.textContent=on?'إخفاء المستندات':'عرض المستندات';};
}

function wErr(msg){const m=document.getElementById('wMsg');if(m){m.style.display='block';m.textContent=msg;}else alert(msg);}
function startWiz(){WIZ={step:1,kind:null,date:today(),name:'',phone:''};renderWiz();}

function renderWiz(){
  const u=UNIT,w=WIZ;
  if(w.step===1){
    render(`<h3>${unitTitle(u)}</h3>
     <div class="ow-card"><div><b>الشقة اتباعت لمالك جديد؟</b></div>
       <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
         <button class="ow-btn" id="wYes">أيوه، مالك جديد</button>
         <button class="ow-btn ghost" id="wNo">لأ، رجعت للجهاز</button></div>
       <div id="wMsg" class="ow-sum" style="display:none"></div></div>
     <button class="ow-btn ghost" id="wBack">رجوع</button>`);
    document.getElementById('wYes').onclick=()=>{
      if(actOf()){wErr('الشقة عليها مالك حالي — اقفله الأول');return;}
      w.kind='sale';w.step=2;renderWiz();
    };
    document.getElementById('wNo').onclick=()=>{
      if(!actOf()){wErr('الوحدة أصلاً بلا مالك مسجل');return;}
      w.kind='close';w.step=2;renderWiz();
    };
    document.getElementById('wBack').onclick=drawUnit;
    return;
  }
  if(w.step===2){
    render(`<h3>${unitTitle(u)}</h3>
     <div class="ow-card"><div class="ow-mut">التاريخ</div>
       <input class="ow-in" id="wDate" type="date" value="${esc(w.date)}">
       <div id="wMsg" class="ow-sum" style="display:none"></div></div>
     <button class="ow-btn" id="wNext">التالي</button>
     <button class="ow-btn ghost" id="wBack">رجوع</button>`);
    document.getElementById('wNext').onclick=()=>{
      const d=document.getElementById('wDate').value||today();
      if(String(d)>today()){wErr('التاريخ ما ينفعش يكون في المستقبل');return;}
      if(w.kind==='close'){
        const act=actOf();
        if(!act){wErr('الوحدة أصلاً بلا مالك مسجل');return;}
        if(String(d)<String(act.from||'')){wErr('تاريخ التقفيل لازم يكون بعد تاريخ بداية المالك');return;}
      }
      w.date=d;
      if(w.kind==='sale'){w.step=3;renderWiz();}else{w.step=4;renderWiz();}
    };
    document.getElementById('wBack').onclick=()=>{w.step=1;renderWiz();};
    return;
  }
  if(w.step===3){
    render(`<h3>${unitTitle(u)}</h3>
     <div class="ow-card"><div class="ow-mut">اسم المالك الجديد</div>
       <input class="ow-in" id="wName" placeholder="اسم المالك" value="${esc(w.name)}">
       <div class="ow-mut">رقم المالك (اختياري)</div>
       <input class="ow-in" id="wPhone" placeholder="رقم المالك" value="${esc(w.phone)}">
       <div id="wMsg" class="ow-sum" style="display:none"></div></div>
     <button class="ow-btn" id="wNext">معاينة</button>
     <button class="ow-btn ghost" id="wBack">رجوع</button>`);
    document.getElementById('wNext').onclick=()=>{
      const n=(document.getElementById('wName').value||'').trim();
      if(!n){wErr('اكتب اسم المالك الجديد');return;}
      w.name=n; w.phone=(document.getElementById('wPhone').value||'').trim();
      w.step=4;renderWiz();
    };
    document.getElementById('wBack').onclick=()=>{w.step=2;renderWiz();};
    return;
  }
  if(w.step===4){
    const cm=String(w.date).slice(0,7);
    const months=DATA.dues.filter(x=>x.month<=cm).sort((a,b)=>a.month<b.month?-1:1);
    const mand=DATA.projs.filter(p=>p.mandatory===true&&p.open===true);
    const duesTotal=months.reduce((a,x)=>a+(+x.amount||0),0);
    const projTotal=mand.reduce((a,p)=>a+(+p.base||0),0);
    PREVIEW={kind:w.kind,date:w.date,name:w.name,phone:w.phone,months,mand,duesTotal,projTotal};
    let body;
    if(w.kind==='sale'){
      body=`<div class="ow-row"><div>الشهور (${months.length})</div><div>${money(duesTotal)}</div></div>
            <div class="ow-row"><div>المشاريع الإجبارية (${mand.length})</div><div>${money(projTotal)}</div></div>
            <div class="ow-row"><div><b>الإجمالي</b></div><div><b>${money(duesTotal+projTotal)}</b></div></div>`;
    }else{
      const act=actOf();
      const unpaid=DATA.dues.filter(x=>x.status==='unpaid'||x.status==='pending').reduce((a,x)=>a+(+x.amount||0),0);
      const openOrders=DATA.orders.filter(o=>['paid','done','cancelled','transferred'].indexOf(o.status)<0).reduce((a,o)=>a+(+o.total||0),0);
      body=`<div class="ow-row"><div>هيتقفل: ${esc(act?act.ownerName:'—')} بتاريخ ${esc(w.date)}</div><div></div></div>
            <div class="ow-row"><div>رسوم غير مدفوعة تتحول للجهاز</div><div>${money(unpaid)}</div></div>
            <div class="ow-row"><div>أوامر مفتوحة تتحول للجهاز</div><div>${money(openOrders)}</div></div>`;
    }
    render(`<h3>${unitTitle(u)}</h3>
     <div class="ow-card"><div class="ow-mut">معاينة</div>${body}
       <div class="ow-mut" style="margin-top:8px">${w.kind==='sale'?('مالك جديد: '+esc(w.name)+' من '+esc(w.date)):('الوحدة هتسلم لـ'+HOZ)}</div></div>
     <button class="ow-btn warn" id="wGo">تأكيد</button>
     <button class="ow-btn ghost" id="wBack">رجوع</button>
     <div id="wMsg" class="ow-sum" style="display:none"></div>`);
    document.getElementById('wGo').onclick=doApply;
    document.getElementById('wBack').onclick=()=>{w.step=w.kind==='sale'?3:2;renderWiz();};
  }
}

async function doApply(){
  const p=PREVIEW,u=UNIT; if(!p) return;
  const btn=document.getElementById('wGo'); if(btn){btn.disabled=true;btn.textContent='جاري التنفيذ…';}
  const uid=auth.currentUser.uid, now=new Date().toISOString(), cm=String(p.date).slice(0,7);
  try{
    await runTransaction(db,async tx=>{
      const idxRef=doc(db,'settings','unitsIndex');
      const idxSnap=await tx.get(idxRef);
      const idxUnits=(idxSnap.exists()?(idxSnap.data()||{}).units:null)||{};
      const cur=idxUnits[u]||{}, curSeq=+cur.seq||0, curName=String(cur.name||'').trim();
      if(p.kind==='close'){
        const act=actOf();
        const seq=curSeq||(act?seqOf(act):(DATA.owns.length?Math.max.apply(null,DATA.owns.map(seqOf)):1));
        const ownRef=doc(db,'ownerships',`${u}_${seq}`);
        const ownSnap=await tx.get(ownRef);
        const ownCur=ownSnap.exists()?(ownSnap.data()||{}):null;
        if(ownCur&&ownCur.status==='ended') throw new Error('الوحدة دي اتقفلت بالفعل — حدّث الشاشة قبل ما تحاول تاني');
        if(!curSeq&&!ownCur) throw new Error('الوحدة أصلاً بلا مالك مسجل');
        const ni=Object.assign({},idxUnits); ni[u]={seq:seq,name:'',from:p.date,state:'hoz'};
        tx.set(ownRef,{to:p.date,status:'ended',reason:'handover_to_state',by:uid,at:now},{merge:true});
        DATA.dues.filter(x=>x.status==='unpaid'||x.status==='pending').forEach(x=>tx.set(doc(db,'dues',x.id),{ownerName:HOZ,seq:null},{merge:true}));
        DATA.orders.filter(o=>['paid','done','cancelled','transferred'].indexOf(o.status)<0).forEach(o=>tx.set(doc(db,'orders',o.id),{ownerName:HOZ,seq:null},{merge:true}));
        tx.set(idxRef,{units:ni,updatedAt:Date.now(),updatedBy:uid},{merge:true});
        tx.set(doc(db,'ledger',`handover_to_state:${u}:${seq}:${Date.now()}`),{idem:`handover_to_state:${u}:${seq}:${Date.now()}`,kind:'handover_to_state',ref:`ownerships/${u}_${seq}`,unit:u,by:uid,at:serverTimestamp(),final:{unit:u,seq,from:p.date}});
        return;
      }
      if(curName) throw new Error('الوحدة دي اتسجلت بالفعل لـ'+curName+' — حدّث الشاشة قبل ما تحاول تاني');
      const seq=curSeq+1;
      const ownRef=doc(db,'ownerships',`${u}_${seq}`);
      const ownSnap=await tx.get(ownRef);
      if(ownSnap.exists()) throw new Error('الوحدة دي اتسجلت بالفعل — حدّث الشاشة قبل ما تحاول تاني');
      const months=DATA.dues.filter(x=>x.month<=cm);
      months.forEach(x=>{
        if(x.status==='unpaid'||x.status==='pending') tx.set(doc(db,'dues',x.id),{status:'transferred',transferredTo:`${u}_${seq}`,transferredAt:now},{merge:true});
        tx.set(doc(db,'dues',`${u}_${x.month}_${seq}`),{unit:u,month:x.month,amount:+x.amount||0,status:'unpaid',desc:x.desc||'رسوم شهرية',seq,ownerName:p.name,createdAt:Date.now(),batchType:'reissue',batchId:`sale_${u}_${seq}`});
      });
      DATA.dues.filter(x=>x.month>cm).forEach(x=>tx.set(doc(db,'dues',x.id),{seq,ownerName:p.name},{merge:true}));
      p.mand.forEach(mp=>{
        const openHoz=(DATA.orders||[]).find(o=>o.pid===mp.id&&o.unit===u&&o.kind==='base'&&['paid','done','cancelled','transferred'].indexOf(o.status)<0&&(o.ownerName===HOZ||!o.seq));
        if(openHoz){
          tx.set(doc(db,'orders',openHoz.id),{ownerName:p.name,seq},{merge:true});
        }else{
          tx.set(doc(db,'orders',`${mp.id}_${u}_${seq}`),{pid:mp.id,pname:mp.name,kind:'base',unit:u,total:+mp.base||0,status:'new',ts:Date.now(),seq,ownerName:p.name});
        }
      });
      tx.set(ownRef,{unit:u,seq,ownerUid:'',ownerName:p.name,from:p.date,to:null,status:'active',reason:'purchase',by:uid,at:now});
      const ni=Object.assign({},idxUnits); ni[u]={seq,name:p.name,from:p.date,state:'active'};
      tx.set(idxRef,{units:ni,updatedAt:Date.now(),updatedBy:uid},{merge:true});
      tx.set(doc(db,'ledger',`owner_registered:${u}:${seq}:${Date.now()}`),{idem:`owner_registered:${u}:${seq}:${Date.now()}`,kind:'owner_registered',ref:`ownerships/${u}_${seq}`,unit:u,by:uid,at:serverTimestamp(),final:{unit:u,seq,from:p.date}});
    });
    if(p.kind==='close'){
      await syncResident(u,{name:'',ownerName:'',ownerPhone:'',contactPhone:'',tenantName:'',tenantPhone:''});
      FLASH='✅ تم تقفيل المالك وتسليم شقة '+unitLabel(u)+' لـ'+HOZ+' بتاريخ '+p.date;
    }else{
      const rf={name:p.name,ownerName:p.name}; if(p.phone){rf.ownerPhone=p.phone;rf.contactPhone=p.phone;}
      await syncResident(u,rf);
      FLASH='✅ تم تسجيل مالك جديد ('+p.name+') على شقة '+unitLabel(u)+' بتاريخ '+p.date;
    }
  }catch(e){
    const m=String(e&&(e.code||e.message)||e);
    if(m.indexOf('بالفعل')>=0||m.indexOf('بلا مالك مسجل')>=0){
      const box=document.getElementById('wMsg');
      if(box){box.style.display='block';box.textContent=m;}
      const b2=document.getElementById('wGo'); if(b2){b2.disabled=false;b2.textContent='تأكيد';}
      return;
    }
    let landed=false;
    try{
      const idx=await getDoc(doc(db,'settings','unitsIndex'));
      const cur=((idx.exists()?(idx.data()||{}).units:null)||{})[u]||{};
      if(p.kind==='sale') landed=(cur.state==='active'&&String(cur.name||'').trim()===String(p.name||'').trim()&&String(cur.from||'')===String(p.date||''));
      else landed=(cur.state==='hoz'&&String(cur.from||'')===String(p.date||''));
    }catch(e2){}
    if(landed){
      FLASH=(p.kind==='sale')
        ? '✅ تم تسجيل المالك ('+p.name+') على شقة '+unitLabel(u)+' فعلًا بتاريخ '+p.date+' — حصل خطأ في تحديث الشاشة: '+m
        : '✅ تم تقفيل المالك وتسليم شقة '+unitLabel(u)+' لـ'+HOZ+' فعلًا بتاريخ '+p.date+' — حصل خطأ في تحديث الشاشة: '+m;
      try{ await loadUnit(u); }catch(e3){}
      return;
    }
    const box=document.getElementById('wMsg');
    if(box){box.style.display='block';box.textContent='خطأ: '+m;}
    const b2=document.getElementById('wGo'); if(b2){b2.disabled=false;b2.textContent='تأكيد';}
    return;
  }
  try{ await loadUnit(u); }catch(e){}
}

window.__own={open,loadUnit,sync:syncResident,get IDX(){return IDX},get DATA(){return DATA}};
boot();
