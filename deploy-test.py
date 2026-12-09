import os,sys,json,gzip,hashlib,subprocess,urllib.request,urllib.error
SITE='tower26-restore-test'
os.chdir(os.path.expanduser('~/t26'))
subprocess.run(['git','checkout','-q','index.html'],check=True)
s=open('index.html',encoding='utf-8').read()
for a,b in [('AIzaSyAR1WLDgsyxZmClQhXwWzyhk-YJDQvCV3Q','AIzaSyBG2QZvEV1hy3mcmRx1RCPT0IjdSpgW47U'),('safwa-towers-b26','tower26-restore-test'),('39177856586','424903334434'),('1:424903334434:web:40a41d72bc0947caa128b3','1:424903334434:web:f178c69ffbac0e2963087b')]:
    s=s.replace(a,b)
k='document.addEventListener("visibilitychange",()=>{\n  if(!me)return;'
assert s.count(k)==1
s=s.replace(k,'pushNotify=function(){};\n'+k)
open('index.html','w',encoding='utf-8').write(s)
print('patched',len(s.encode()))
tok=subprocess.check_output(['gcloud','auth','print-access-token']).decode().strip()
H={'Authorization':'Bearer '+tok,'x-goog-user-project':SITE,'Content-Type':'application/json'}
def call(m,url,body=None,raw=None,ct=None):
    h=dict(H)
    if ct: h['Content-Type']=ct
    data=raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    r=urllib.request.Request(url,data=data,method=m,headers=h)
    try:
        return json.loads(urllib.request.urlopen(r).read() or b'{}')
    except urllib.error.HTTPError as e:
        print('HTTP',e.code,url,e.read().decode()[:600]); sys.exit(1)
API='https://firebasehosting.googleapis.com/v1beta1/'
skip={'firebase.json','README.md','.gitignore','v59-build.py','v59-icon.b64','v59-smoke.txt'}
files={}
for root,ds,fs in os.walk('.'):
    ds[:]=[d for d in ds if not d.startswith('.') and d not in('tools',)]
    for f in fs:
        p=os.path.join(root,f)[1:]
        if f in skip or f.startswith('.'): continue
        files[p]=gzip.compress(open('.'+p,'rb').read(),9,mtime=0)
hashes={p:hashlib.sha256(b).hexdigest() for p,b in files.items()}
print(len(files),'files')
v=call('POST',API+'sites/%s/versions'%SITE,{'config':{}})
vn=v['name']; print('version',vn)
pf=call('POST',API+vn+':populateFiles',{'files':hashes})
need=pf.get('uploadRequiredHashes',[]); up=pf['uploadUrl']
byhash={h:p for p,h in hashes.items()}
for h in need:
    call('POST',up+'/'+h,raw=files[byhash[h]],ct='application/octet-stream')
print('uploaded',len(need))
call('PATCH',API+vn+'?updateMask=status',{'status':'FINALIZED'})
r=call('POST',API+'sites/%s/releases?versionName=%s'%(SITE,vn),{})
print('RELEASED',r.get('name'),'https://%s.web.app'%SITE)
