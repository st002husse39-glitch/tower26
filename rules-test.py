import json,subprocess,sys,urllib.request,urllib.error
P='tower26-restore-test'
tok=subprocess.check_output(['gcloud','auth','print-access-token']).decode().strip()
H={'Authorization':'Bearer '+tok,'x-goog-user-project':P,'Content-Type':'application/json'}
def call(m,url,body=None):
    r=urllib.request.Request(url,data=json.dumps(body).encode() if body is not None else None,method=m,headers=H)
    try: return json.loads(urllib.request.urlopen(r).read() or b'{}')
    except urllib.error.HTTPError as e:
        print('HTTP',e.code,url,e.read().decode()[:600]); sys.exit(1)
B='https://firebaserules.googleapis.com/v1/projects/%s/'%P
rel=call('GET',B+'releases/cloud.firestore')
rs=call('GET',B+rel['rulesetName'].split('projects/%s/'%P)[1])
src=rs['source']['files'][0]['content']
open('/tmp/rules_current.txt','w').write(src)
print(src)
