import json,subprocess,time,urllib.request,urllib.error
P='tower26-restore-test'
tok=subprocess.check_output(['gcloud','auth','print-access-token']).decode().strip()
H={'Authorization':'Bearer '+tok,'x-goog-user-project':P,'Content-Type':'application/json'}
F='https://firestore.googleapis.com/v1/projects/%s/databases/(default)/documents/'%P
def call(m,url,body=None):
    r=urllib.request.Request(url,data=json.dumps(body).encode() if body is not None else None,method=m,headers=H)
    try: return json.loads(urllib.request.urlopen(r).read() or b'{}')
    except urllib.error.HTTPError as e: print('HTTP',e.code,e.read().decode()[:200]); return {}
def S(x): return {'stringValue':x}
def I(x): return {'integerValue':str(x)}
def B(x): return {'booleanValue':x}
now=int(time.time()*1000)
rows=[('t26seed-s1','unit74uid','74','شريف تيسير','idea','اقتراح تجريبي: ممكن نضيف إضاءة أقوى في مدخل العمارة بالليل.','2026-12-09'),
      ('t26seed-s2','unit33uid','33','','complaint','شكوى تجريبية: صوت المصعد عالي بعد الساعة ١١ بالليل.','2026-12-09'),
      ('t26seed-s3','unit12uid','12','','question','استفسار تجريبي: إمتى هيبدأ دهان السلم؟','2026-12-08')]
for i,(sid,uid,unit,name,kind,text,date) in enumerate(rows):
    call('PATCH',F+'suggestionsPrivate/'+sid,{'fields':{'uid':S(uid),'unit':S(unit),'name':S(name),'ts':I(now-i*3600000)}})
    call('PATCH',F+'suggestions/'+sid,{'fields':{'uid':S(uid),'kind':S(kind),'text':S(text),'ts':I(now-i*3600000),'date':S(date),'status':S('new'),'reply':S(''),'replyBy':S(''),'replyAt':I(0),'hidden':B(False)}})
print('seeded',len(rows))
