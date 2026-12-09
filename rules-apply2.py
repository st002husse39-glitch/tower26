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
OLD="\n    match /suggestions/{sid} {\n      allow read: if member();\n      allow create: if member()\n        && request.resource.data.uid == request.auth.uid\n        && request.resource.data.text is string\n        && request.resource.data.text.size() > 0\n        && request.resource.data.text.size() <= 300\n        && request.resource.data.kind in ['idea','complaint','question']\n        && request.resource.data.status == 'new'\n        && request.resource.data.reply == ''\n        && request.resource.data.get('hidden', false) == false;\n      allow update: if isAdmin();\n      allow delete: if false;\n    }\n    match /settings/services {\n      allow read: if member();\n      allow create, update: if isAdmin()\n        && request.resource.data.keys().hasOnly(['items','updatedAt'])\n        && request.resource.data.items is list\n        && request.resource.data.items.size() <= 60;\n    }\n"
NEW="\n    match /suggestions/{sid} {\n      allow read: if member();\n      allow create: if member()\n        && request.resource.data.uid == request.auth.uid\n        && request.resource.data.text is string\n        && request.resource.data.text.size() > 0\n        && request.resource.data.text.size() <= 300\n        && request.resource.data.kind in ['idea','complaint','question']\n        && request.resource.data.status == 'new'\n        && request.resource.data.reply == ''\n        && request.resource.data.keys().hasOnly(['uid','kind','text','ts','date','status','reply','replyBy','replyAt','hidden'])\n        && request.resource.data.get('hidden', false) == false;\n      allow update: if isAdmin();\n      allow delete: if false;\n    }\n    match /settings/services {\n      allow read: if member();\n      allow create, update: if isAdmin()\n        && request.resource.data.keys().hasOnly(['items','updatedAt'])\n        && request.resource.data.items is list\n        && request.resource.data.items.size() <= 60;\n    }\n    match /suggestionsPrivate/{sid} {\n      allow read: if isAdmin();\n      allow create: if member()\n        && request.resource.data.uid == request.auth.uid\n        && request.resource.data.keys().hasOnly(['uid','unit','name','ts'])\n        && request.resource.data.name is string\n        && request.resource.data.name.size() <= 80;\n      allow update, delete: if false;\n    }\n"
if 'suggestionsPrivate' in src: print('already updated'); sys.exit(0)
assert src.count(OLD)==1
out=src.replace(OLD,NEW)
rn=call('POST',B+'rulesets',{'source':{'files':[{'name':'firestore.rules','content':out}]}})['name']
print('ruleset',rn)
call('PATCH',B+'releases/cloud.firestore',{'release':{'name':'projects/%s/releases/cloud.firestore'%P,'rulesetName':rn}})
print('RULES RELEASED on',P)
