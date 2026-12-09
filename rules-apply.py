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
if 'match /suggestions/' in src: print('already has suggestions'); sys.exit(0)
NEW='''
    match /suggestions/{sid} {
      allow read: if member();
      allow create: if member()
        && request.resource.data.uid == request.auth.uid
        && request.resource.data.text is string
        && request.resource.data.text.size() > 0
        && request.resource.data.text.size() <= 300
        && request.resource.data.kind in ['idea','complaint','question']
        && request.resource.data.status == 'new'
        && request.resource.data.reply == ''
        && request.resource.data.get('hidden', false) == false;
      allow update: if isAdmin();
      allow delete: if false;
    }
    match /settings/services {
      allow read: if member();
      allow create, update: if isAdmin()
        && request.resource.data.keys().hasOnly(['items','updatedAt'])
        && request.resource.data.items is list
        && request.resource.data.items.size() <= 60;
    }
'''
key="match /databases/{d}/documents {"
assert src.count(key)==1
out=src.replace(key,key+NEW)
rn=call('POST',B+'rulesets',{'source':{'files':[{'name':'firestore.rules','content':out}]}})['name']
print('ruleset',rn)
call('PATCH',B+'releases/cloud.firestore',{'release':{'name':'projects/%s/releases/cloud.firestore'%P,'rulesetName':rn}})
print('RULES RELEASED on',P)
