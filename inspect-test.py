import json,subprocess,sys,urllib.request,urllib.error
P='tower26-restore-test'
tok=subprocess.check_output(['gcloud','auth','print-access-token']).decode().strip()
H={'Authorization':'Bearer '+tok,'x-goog-user-project':P,'Content-Type':'application/json'}
def call(m,url,body=None):
    r=urllib.request.Request(url,data=json.dumps(body).encode() if body is not None else None,method=m,headers=H)
    try: return json.loads(urllib.request.urlopen(r).read() or b'{}')
    except urllib.error.HTTPError as e:
        print('HTTP',e.code,url,e.read().decode()[:300]); return {}
B='https://firebaserules.googleapis.com/v1/projects/%s/'%P
rel=call('GET',B+'releases/cloud.firestore')
rs=call('GET',B+rel['rulesetName'].split('projects/%s/'%P)[1])
src=rs['source']['files'][0]['content'].split('\n')
out=['RULES14-60']+[l.strip() for l in src[13:60] if l.strip()]
F='https://firestore.googleapis.com/v1/projects/%s/databases/(default)/documents/'%P
def fv(v):
    k=list(v)[0]; x=v[k]
    if k=='mapValue': return {a:fv(b) for a,b in x.get('fields',{}).items()}
    if k=='arrayValue': return [fv(a) for a in x.get('values',[])]
    return x
for coll,n in (('users',3),('announcements',2)):
    r=call('GET',F+coll+'?pageSize=%d'%n)
    for d in r.get('documents',[]):
        f={a:fv(b) for a,b in d.get('fields',{}).items()}
        for k in ('photo','receipt'): f.pop(k,None)
        out.append(coll+' '+d['name'].split('/')[-1]+' '+json.dumps(f,ensure_ascii=False)[:420])
open('/tmp/insp.txt','w').write('\n'.join(out))
print(len(out),'lines written')
