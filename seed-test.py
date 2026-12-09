import json,subprocess,sys,time,urllib.request,urllib.error
P='tower26-restore-test'
tok=subprocess.check_output(['gcloud','auth','print-access-token']).decode().strip()
H={'Authorization':'Bearer '+tok,'x-goog-user-project':P,'Content-Type':'application/json'}
def call(m,url,body=None):
    r=urllib.request.Request(url,data=json.dumps(body).encode() if body is not None else None,method=m,headers=H)
    try: return json.loads(urllib.request.urlopen(r).read() or b'{}')
    except urllib.error.HTTPError as e:
        print('HTTP',e.code,url[-60:],e.read().decode()[:300]); return None
EMAIL='t26test-admin@burg26.local'; PW='T26test-Admin#2026'
r=call('POST','https://identitytoolkit.googleapis.com/v1/projects/%s/accounts'%P,{'email':EMAIL,'password':PW,'emailVerified':True,'displayName':'مدير اختبار'})
uid=r and r.get('localId')
if not uid:
    q=call('POST','https://identitytoolkit.googleapis.com/v1/projects/%s/accounts:lookup'%P,{'email':[EMAIL]})
    uid=q['users'][0]['localId']; print('existing user')
print('uid',uid)
F='https://firestore.googleapis.com/v1/projects/%s/databases/(default)/documents/'%P
def S(x): return {'stringValue':x}
def I(x): return {'integerValue':str(x)}
call('PATCH',F+'users/'+uid,{'fields':{'name':S('مدير اختبار'),'username':S('t26test-admin'),'role':S('superadmin'),'unit':S('')}})
now=int(time.time()*1000)
for i in range(28):
    n=i+1
    call('PATCH',F+'announcements/t26seed%02d'%n,{'fields':{'title':S('إعلان تجريبي رقم %d'%n),'body':S('نص الإعلان التجريبي رقم %d'%n),'date':S('2026-11-%02d'%(min(n,28))),'ts':I(now-(30-n)*86400000)}})
print('seeded 28 announcements')
# remove the earlier test suggestion made before the privacy fix (unit was in the public doc)
d=call('GET',F+'suggestions?pageSize=20') or {}
for doc in d.get('documents',[]):
    if 'unit' in doc.get('fields',{}):
        call('DELETE','https://firestore.googleapis.com/v1/'+doc['name']); print('deleted old suggestion',doc['name'].split('/')[-1])
print('DONE')
