import json,subprocess,urllib.request,urllib.error
P='tower26-restore-test'
tok=subprocess.check_output(['gcloud','auth','print-access-token']).decode().strip()
H={'Authorization':'Bearer '+tok,'x-goog-user-project':P,'Content-Type':'application/json'}
def call(url,body):
    r=urllib.request.Request(url,data=json.dumps(body).encode(),method='POST',headers=H)
    try: return json.loads(urllib.request.urlopen(r).read() or b'{}')
    except urllib.error.HTTPError as e: print('HTTP',e.code,e.read().decode()[:300]); return {}
b='https://identitytoolkit.googleapis.com/v1/projects/%s/'%P
q=call(b+'accounts:lookup',{'email':['t26test-admin@burg26.local']})
u=q['users'][0]
print(u['localId'],u.get('providerUserInfo'))
r=call(b+'accounts:update',{'localId':u['localId'],'password':'T26test-Admin#2026','disableUser':False})
print('updated',r.get('localId'))
