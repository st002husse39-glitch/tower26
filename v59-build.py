# -*- coding: utf-8 -*-
"""Build index_new.html: صوتك مسموع + أرقام تهمك + إعلانات محدودة + رسومي + استئناف."""
import re, sys

import os
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'index.html')
OUT = SRC
ICON = open(os.path.join(HERE, 'v59-icon.b64'), encoding='utf-8').read().strip()
ICON2 = open(os.path.join(HERE, 'v59-icon-sug.b64'), encoding='utf-8').read().strip()

s = open(SRC, encoding='utf-8').read()
orig_len = len(s)


def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n != count:
        raise SystemExit('PATCH FAIL (%d found, %d wanted): %r' % (n, count, old[:90]))
    s = s.replace(old, new, count)


# 1) home tiles
rep('concat([["pj","المشاريع"]])',
    'concat([["pj","المشاريع"],["sug","صوتك مسموع"],["srv","أرقام تهمك"]])')

# 2) render map
rep('{ann:vAnn,dues:admin?vDuesA:vDues,fund:vFund,req:vReq,exp:vExpenses,cash:vCash,vote:vVote,res:vRes,me:vMe}[tab]||vAnn',
    '{ann:vAnn,dues:admin?vDuesA:vDues,fund:vFund,req:vReq,exp:vExpenses,cash:vCash,vote:vVote,res:vRes,me:vMe,sug:vSug,srv:vSrv}[tab]||vAnn')

# 3) no feed re-subscribe while the app is in the background
rep('function startData(){if(restoring)return;',
    'function startData(){if(restoring)return;if("hidden"===document.visibilityState)return;')

# 4) announcements: one bounded read instead of a full-collection listener
rep('"ann"===tab?sub("ann",e("announcements"),e=>{"added"!==e.type||admin||notify("📢 "+e.doc.data().title,e.doc.data().body)}):',
    '"ann"===tab?annEnsure():')

# 5) resident dues: bounded one-time reads instead of a listener over every month
rep('(sub("dues",query(e("dues"),where("unit","==",me.unit)),e=>{if("modified"===e.type){const t=e.doc.data();if(isDel(t))return;notify("رسوم "+t.month,ST[t.status][0])}}),syncPjSubscription())',
    '(duesEnsure(),syncPjSubscription())')

# 6) new tabs in startData
rep(':"pj"===tab&&(admin&&subResidents(),syncPjSubscription())}',
    ':"sug"===tab?sugEnsure():"srv"===tab?srvEnsure():"pj"===tab&&(admin&&subResidents(),syncPjSubscription())}')

# 7) reset one-time caches when leaving a tab
rep('function closeOtherTabFeeds(e){',
    'function closeOtherTabFeeds(e){if("sug"!==e)sgState.loaded=!1;if("srv"!==e)svState.loaded=!1;if("ann"!==e)anState.loaded=!1;if("dues"!==e)drState.loaded=!1;')

# 8) «كل الشهور» control on the resident dues screen
rep('${payBtnHTML()}', '${payBtnHTML()}${duesAllBtn()}')

# 9) «عرض إعلانات أقدم» under the announcements strip
rep('+"<h2>الإعلانات</h2>"+n+', '+"<h2>الإعلانات</h2>"+n+')
rep(':"")}window.addEventListener("popstate"', ':"")+annMoreBtn()}window.addEventListener("popstate"')

JS = r"""
/* ===== v59 — صوتك مسموع + أرقام تهمك + إعلانات محدودة + رسومي + استئناف ===== */
HM_IMG.srv="data:image/webp;base64,__ICON__";HM_IMG.sug="data:image/webp;base64,__ICON2__";

const SG_PAGE=15, AN_PAGE=20, RESUME_STALE_MS=180000;
const SG_KIND={idea:"اقتراح",complaint:"شكوى",question:"استفسار"};
const SG_ST={new:["قيد المراجعة","wn"],replied:["تم الرد","ok"],done:["تم","mu"]};
let sgState={loaded:!1,busy:!1,rows:[],cursor:null,done:!1,kind:"idea",sent:!1,err:""};
let svState={loaded:!1,busy:!1,items:[],edit:-1,err:""};
let anState={loaded:!1,busy:!1,rows:[],cursor:null,done:!1};
let drState={loaded:!1,busy:!1,all:!1,err:""};

document.head.insertAdjacentHTML("beforeend",`<style>
.sg-chips{display:flex;gap:6px;margin:2px 0 6px}
.sg-chip{width:auto;flex:1;background:var(--bg);color:var(--mu);border:1px solid var(--bd);font-weight:600;font-size:14px;padding:8px 6px;margin:0;border-radius:10px;white-space:nowrap}
.sg-chip.on{background:linear-gradient(180deg,#f0d59a,#c9a44f);color:#1b1f24;border-color:transparent;font-weight:800}
.sg-type{font-size:12px;font-weight:800;color:var(--pr);border:1px solid var(--bd);border-radius:999px;padding:2px 9px;background:var(--bg)}
.sg-st{font-size:12px;font-weight:800;border-radius:999px;padding:2px 9px;white-space:nowrap}
.sg-st.wn{color:var(--wn);background:rgba(180,83,9,.10)}
.sg-st.ok{color:var(--ok);background:rgba(21,128,61,.10)}
.sg-st.mu{color:var(--mu);background:rgba(107,116,128,.12)}
.sg-reply{margin-top:8px;padding:8px 10px;border-right:3px solid var(--pr);background:var(--bg);border-radius:8px;font-size:14px;line-height:1.55}
.sg-reply b{color:var(--pr);font-size:12px;display:block;margin-bottom:2px}
.sg-mine{font-size:11px;font-weight:800;color:var(--pr);background:var(--bg);border:1px solid var(--bd);border-radius:999px;padding:1px 8px}
.sg-ok{margin:8px 0 4px;padding:10px 12px;border-radius:12px;background:rgba(21,128,61,.10);border:1px solid rgba(21,128,61,.25);color:var(--ok);font-weight:800;font-size:14px}
.sg-lock{font-size:12px;color:var(--mu);margin-top:2px}
.sg-name{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--mu);margin:2px 0 6px}
.sg-name input{width:auto;margin:0}
.sv-call{display:inline-flex;align-items:center;gap:6px;background:linear-gradient(180deg,#f0d59a,#c9a44f);color:#1b1f24;font-weight:800;border-radius:10px;padding:8px 12px;text-decoration:none;font-size:14px;direction:ltr}
.sv-tel{font-size:15px;font-weight:800;color:var(--tx);direction:ltr}
</style>`);

/* ---------- صوتك مسموع ---------- */
function sugEnsure(){if(!sgState.loaded&&!sgState.busy)sugLoad(!1)}
async function sugLoad(more){
  if(sgState.busy)return;sgState.busy=!0;
  try{
    const base=[collection(db,"suggestions"),orderBy("ts","desc"),limit(SG_PAGE)];
    const q=(more&&sgState.cursor)?query(...base,startAfter(sgState.cursor)):query(...base);
    const snap=await getDocs(q);
    const rows=snap.docs.map(d=>({id:d.id,...d.data()}));
    if(admin&&rows.length){
      const lo=rows[rows.length-1].ts,hi=rows[0].ts;
      const ps=await getDocs(query(collection(db,"suggestionsPrivate"),where("ts",">=",lo),where("ts","<=",hi)));
      const pm={};ps.docs.forEach(d=>{pm[d.id]=d.data()});
      rows.forEach(r=>{const p=pm[r.id];if(p){r.unit=p.unit;r.name=p.name}});
    }
    sgState.rows=more?sgState.rows.concat(rows):rows;
    sgState.cursor=snap.docs.length?snap.docs[snap.docs.length-1]:null;
    sgState.done=snap.docs.length<SG_PAGE;
    sgState.loaded=!0;sgState.err="";
  }catch(e){sgState.err=e&&(e.code||e.message)||"error";console.warn("sug",e)}
  finally{sgState.busy=!1;draw()}
}
window.sugMore=()=>sugLoad(!0);
window.sugKind=(k)=>{sgState.kind=k;draw()};
function sgFormHTML(){
  const k=sgState.kind;
  const chip=(id,label)=>`<button class="sg-chip${k===id?" on":""}" onclick="sugKind('${id}')">${label}</button>`;
  return `<div class="card">
  <div class="mu" style="margin-bottom:8px">اكتب اقتراحك أو شكوتك، والإدارة تقرأ كل رسالة وترد عليك هنا.</div>
  <div class="sg-chips">${chip("idea","اقتراح")}${chip("complaint","شكوى")}${chip("question","استفسار")}</div>
  <textarea id="sugT" rows="4" maxlength="300" placeholder="اكتب رسالتك هنا… (حتى 300 حرف)"></textarea>
  <label class="sg-name"><input id="sugN" type="checkbox"> اظهر اسمي مع الرسالة</label>
  <button onclick="addSug()">إرسال</button>
  <div class="sg-lock">🔒 رقم شقتك مش بيظهر لباقي السكان، بيظهر للإدارة بس.</div>
  </div>`;
}
function sgCard(r){
  const st=SG_ST[r.status]||SG_ST.new;
  const mine=!!(r.uid&&auth.currentUser&&r.uid===auth.currentUser.uid);
  const kind=SG_KIND[r.kind]||"رسالة";
  const who=admin?("شقة "+esc(String(r.unit||""))+" · "+(r.name?esc(r.name):"بدون اسم")):(mine?"":"ساكن");
  const meta=(who?who+" · ":"")+esc(r.date||"");
  const reply=r.reply?`<div class="sg-reply"><b>رد الإدارة</b>${esc(r.reply)}</div>`:"";
  const adm=admin?`<div style="margin-top:8px">
      <input id="sugR-${r.id}" placeholder="${r.reply?"اكتب رد جديد…":"اكتب الرد…"}">
      <div class="row" style="justify-content:flex-start;gap:6px">
        <button class="s" onclick="sugReply('${r.id}')">رد</button>
        <button class="s" onclick="sugDone('${r.id}')">تم</button>
        <button class="s" onclick="sugHide('${r.id}',${r.hidden?"false":"true"})">${r.hidden?"إظهار":"إخفاء"}</button>
      </div></div>`:"";
  return `<div class="card"${r.hidden?' style="opacity:.55"':''}>
   <div class="row"><span><span class="sg-type">${kind}</span>${mine?' <span class="sg-mine">رسالتك</span>':""}${r.hidden?' <span class="sg-type">مخفي</span>':""}</span><span class="sg-st ${st[1]}">${st[0]}</span></div>
   <div style="margin-top:6px">${esc(r.text)}</div>
   <div class="mu">${meta}</div>${reply}${adm}</div>`;
}
function vSug(){
  const rows=(sgState.rows||[]).filter(r=>admin||!r.hidden);
  const list=admin?rows:rows.slice(0,SG_PAGE);
  const head=admin?'<h2>صوتك مسموع — رسائل السكان</h2>':'<h2>صوتك مسموع</h2>';
  const banner=sgState.sent?'<div class="sg-ok">✓ تم إرسال رسالتك. الإدارة هترد عليك هنا.</div>':"";
  let body;
  if(!sgState.loaded)body='<div class="mu">جارٍ التحميل…</div>';
  else if(!list.length)body='<div class="mu">لسه مفيش رسائل.</div>';
  else body=list.map(sgCard).join("");
  const more=(!sgState.done&&sgState.loaded)?'<button class="s" style="width:100%;margin-top:6px" onclick="sugMore()">عرض رسائل أقدم</button>':"";
  const err=sgState.err?'<div class="mu">تعذر التحميل، حاول تاني.</div>':"";
  $("#v").innerHTML=banner+head+(admin?"":sgFormHTML())+(admin?"":'<h2>آخر الرسائل</h2>')+body+more+err;
}
window.addSug=()=>{
  const el=$("#sugT");const t=(el&&el.value||"").trim();
  if(!t)return alert("اكتب رسالتك الأول");
  if(t.length>300)return alert("الرسالة أطول من 300 حرف");
  const named=!!($("#sugN")&&$("#sugN").checked);
  wr(async()=>{
    const sid=uidg(),now=Date.now();
    await setDoc(doc(db,"suggestionsPrivate",sid),{uid:auth.currentUser.uid,unit:me.unit,name:named?(me.name||""):"",ts:now});
    await setDoc(doc(db,"suggestions",sid),{
      uid:auth.currentUser.uid,
      kind:sgState.kind,text:t,ts:now,date:today(),
      status:"new",reply:"",replyBy:"",replyAt:0,hidden:!1
    });
    sgState.sent=!0;sgState.loaded=!1;await sugLoad(!1);
  });
};
function sgReload(){sgState.loaded=!1;return sugLoad(!1)}
window.sugReply=(id)=>{
  const el=$("#sugR-"+id);const v=(el&&el.value||"").trim();
  if(!v)return alert("اكتب الرد الأول");
  wr(()=>updateDoc(doc(db,"suggestions",id),{reply:v,status:"replied",replyBy:(me&&me.name)||"",replyAt:Date.now()}).then(sgReload));
};
window.sugDone=(id)=>wr(()=>updateDoc(doc(db,"suggestions",id),{status:"done"}).then(sgReload));
window.sugHide=(id,h)=>wr(()=>updateDoc(doc(db,"suggestions",id),{hidden:!!h}).then(sgReload));

/* ---------- أرقام تهمك ---------- */
function srvEnsure(){if(!svState.loaded&&!svState.busy)srvLoad()}
async function srvLoad(){
  if(svState.busy)return;svState.busy=!0;
  try{
    const d=await getDoc(doc(db,"settings","services"));
    const v=d.exists()?d.data():{};
    svState.items=Array.isArray(v.items)?v.items:[];
    svState.loaded=!0;svState.err="";
  }catch(e){svState.err=e&&(e.code||e.message)||"error";console.warn("srv",e)}
  finally{svState.busy=!1;draw()}
}
function svCard(it,i){
  const tel=String(it.p||"").replace(/[^\d+]/g,"");
  return `<div class="card"><div class="row"><span><b>${esc(it.n||"")}</b><div class="mu">${esc(it.t||"")}</div></span>
   ${tel?`<a class="sv-call" href="tel:${tel}">📞 اتصال</a>`:`<span class="mu">${esc(it.p||"")}</span>`}</div>
   ${tel?`<div class="mu sv-tel">${esc(it.p||"")}</div>`:""}
   ${admin?`<div class="row" style="justify-content:flex-start;gap:6px;margin-top:6px"><button class="s" onclick="svEdit(${i})">تعديل</button><button class="s" onclick="svDel(${i})">حذف</button></div>`:""}</div>`;
}
function svFormHTML(){
  const e=svState.edit>=0?svState.items[svState.edit]:null;
  return `<div class="card"><b>${e?"تعديل رقم":"إضافة رقم"}</b>
   <input id="svN" placeholder="الاسم (مثال: عم صابر)" value="${e?esc(e.n||""):""}">
   <input id="svT" placeholder="المهنة (سباك، كهربائي، نجار…)" value="${e?esc(e.t||""):""}">
   <input id="svP" type="tel" inputmode="tel" placeholder="رقم الموبايل" value="${e?esc(e.p||""):""}">
   <div class="row" style="justify-content:flex-start;gap:6px"><button onclick="svSave()">${e?"حفظ التعديل":"إضافة"}</button>${e?'<button class="s" onclick="svCancel()">إلغاء</button>':""}</div>
  </div>`;
}
function vSrv(){
  const items=svState.items||[];
  const list=svState.loaded?(items.length?items.map(svCard).join(""):'<div class="mu">لسه مفيش أرقام مضافة.</div>'):'<div class="mu">جارٍ التحميل…</div>';
  const err=svState.err?'<div class="mu">تعذر التحميل، حاول تاني.</div>':"";
  $("#v").innerHTML='<h2>أرقام تهمك</h2><div class="mu" style="margin-bottom:6px">أرقام الخدمات والصنايعية. اضغط «اتصال» للاتصال على طول.</div>'+(admin?svFormHTML():"")+list+err;
}
window.svEdit=(i)=>{svState.edit=i;draw()};
window.svCancel=()=>{svState.edit=-1;draw()};
window.svDel=(i)=>{
  if(!confirm("حذف الرقم؟"))return;
  const items=(svState.items||[]).slice();items.splice(i,1);
  wr(()=>setDoc(doc(db,"settings","services"),{items:items,updatedAt:Date.now()},{merge:!0}).then(()=>{svState.edit=-1;svState.loaded=!1;return srvLoad()}));
};
window.svSave=()=>{
  const n=($("#svN").value||"").trim(),t=($("#svT").value||"").trim(),p=($("#svP").value||"").trim();
  if(!n||!t||!p)return alert("اكتب الاسم والمهنة والرقم");
  const items=(svState.items||[]).slice();
  if(svState.edit>=0)items[svState.edit]={n:n,t:t,p:p};else items.push({n:n,t:t,p:p});
  wr(()=>setDoc(doc(db,"settings","services"),{items:items,updatedAt:Date.now()},{merge:!0}).then(()=>{svState.edit=-1;svState.loaded=!1;return srvLoad()}));
};

/* ---------- إعلانات: آخر 20 ---------- */
function annEnsure(){if(!anState.loaded&&!anState.busy)annLoad(!1)}
async function annLoad(more){
  if(anState.busy)return;anState.busy=!0;
  try{
    const base=[collection(db,"announcements"),orderBy("ts","desc"),limit(AN_PAGE)];
    const q=(more&&anState.cursor)?query(...base,startAfter(anState.cursor)):query(...base);
    const snap=await getDocs(q);
    const rows=snap.docs.map(d=>({id:d.id,...d.data()}));
    anState.rows=more?anState.rows.concat(rows):rows;
    anState.cursor=snap.docs.length?snap.docs[snap.docs.length-1]:null;
    anState.done=snap.docs.length<AN_PAGE;
    anState.loaded=!0;S.ann=anState.rows;
  }catch(e){console.warn("ann",e)}
  finally{anState.busy=!1;draw()}
}
window.annMore=()=>annLoad(!0);
function annMoreBtn(){return anState.done?"":'<button class="s" style="width:100%;margin-top:6px" onclick="annMore()">عرض إعلانات أقدم</button>'}

/* ---------- رسومي: الشهر الحالي + غير المدفوع ---------- */
function duesEnsure(){if(!drState.loaded&&!drState.busy)duesResLoad(!1)}
async function duesResLoad(all){
  if(drState.busy)return;drState.busy=!0;
  try{
    const col=collection(db,"dues"),out=[],seen=new Set;
    const add=snap=>snap.docs.forEach(d=>{const v=d.data();if(isDel(v)||seen.has(d.id))return;seen.add(d.id);out.push({id:d.id,...v})});
    if(all){
      add(await getDocs(query(col,where("unit","==",me.unit))));
    }else{
      const r=await Promise.all([
        getDocs(query(col,where("unit","==",me.unit),where("month","==",month0()))),
        getDocs(query(col,where("unit","==",me.unit),where("status","==","unpaid"))),
        getDocs(query(col,where("unit","==",me.unit),where("status","==","pending")))
      ]);
      r.forEach(add);
    }
    drState.all=!!all;drState.loaded=!0;drState.err="";S.dues=out;ready.dues=1;
  }catch(e){drState.err=e&&(e.code||e.message)||"error";console.warn("dues",e)}
  finally{drState.busy=!1;draw()}
}
window.duesShowAll=()=>{drState.loaded=!1;return duesResLoad(!0)};
function duesAllBtn(){
  if(admin||drState.all)return "";
  return '<div class="row" style="margin:6px 0"><span class="mu">المعروض: الشهر الحالي + أي شهر غير مدفوع</span><button class="s" onclick="duesShowAll()">كل الشهور</button></div>';
}

/* ---------- استئناف: من غير إعادة قراءة كل حاجة ---------- */
let feedPausedAt=0,resumeTimer=null;
function pauseFeeds(){
  try{feedUnsubs.forEach(f=>{try{f()}catch(e){}})}catch(e){}
  feedUnsubs=[];feedStops={};feedTab={};loadedFeeds.clear();
  try{pjStop()}catch(e){}
  feedPausedAt=Date.now();
}
function resumeFeeds(){
  if(!me)return;
  if(Date.now()-feedPausedAt<RESUME_STALE_MS)return;
  sgState.loaded=!1;svState.loaded=!1;anState.loaded=!1;drState.loaded=!1;
  draw();
}
document.addEventListener("visibilitychange",()=>{
  if(!me)return;
  if("hidden"===document.visibilityState){
    pauseFeeds();
    if(resumeTimer){clearTimeout(resumeTimer);resumeTimer=null}
  }else{
    const left=RESUME_STALE_MS-(Date.now()-feedPausedAt);
    if(left<=0)resumeFeeds();
    else if(!resumeTimer)resumeTimer=setTimeout(()=>{resumeTimer=null;if("visible"===document.visibilityState)resumeFeeds()},left+500);
  }
});
"""

JS = JS.replace('__ICON__', ICON).replace('__ICON2__', ICON2)

i = s.find('<script type="module">')
j = s.find('</script>', i)
if i < 0 or j < 0:
    raise SystemExit('module script not found')
s = s[:j] + JS + s[j:]

open(OUT, 'w', encoding='utf-8').write(s)
print('wrote', OUT, orig_len, '->', len(s))
