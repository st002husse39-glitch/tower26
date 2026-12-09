import os,sys,json,gzip,hashlib,subprocess,urllib.request,urllib.error,re
SITE='tower26-restore-test'
ROOT=os.path.expanduser('~/t26')
os.chdir(ROOT)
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
        print('HTTP',e.code,url,e.read().decode()[:400]); sys.exit(1)
B='https://firebasehosting.googleapis.com/v1beta1/sites/%s/'%SITE
# reuse current version config
cfg={}
try:
    rel=call('GET',B+'releases?pageSize=1')
    vname=rel['releases'][0]['version']['name']
    v=call('GET','https://firebasehosting.googleapis.com/v1beta1/'+vname)
    cfg=v.get('config',{}) or {}
except Exception as e:
    print('config reuse failed',e)
# test project config from the live test site
cur=urllib.request.urlopen('https://tower26-restore-test.web.app/index.html').read().decode('utf-8')
mcfg=re.search(r'const CFG=\{[^}]*\}',cur); assert mcfg,'no test CFG'
mvap=re.search(r'VAPID_KEY="[^"]*"',cur); assert mvap,'no test VAPID'
s=open('index.html',encoding='utf-8').read()
prod=re.search(r'const CFG=\{[^}]*\}',s); assert prod,'no prod CFG'
s=s.replace(prod.group(0),mcfg.group(0))
pv=re.search(r'VAPID_KEY="[^"]*"',s); assert pv,'no prod VAPID'
s=s.replace(pv.group(0),mvap.group(0))
if 'function pushNotify(' in s and 'pushNotify=function(){}' not in s:
    s=s.replace('function pushNotify(e,t)','function pushNotify(e,t){return}function pushNotifyOff(e,t)',1)
open('index.html','w',encoding='utf-8').write(s)
print('built',len(s.encode()),'test-cfg',mcfg.group(0)[:60])
files={}
for f in sorted(os.listdir('.')):
    if f.startswith('.') or f.endswith('.py') or f.endswith('.yml') or f.endswith('.b64'): continue
    if f in ('README.md',): continue
    files['/'+f]=open(f,'rb').read()
print('files',len(files),sorted(files))
ver=call('POST',B+'versions',{'config':cfg})
vn=ver['name']
print('version',vn)
h={}
for p,b in files.items():
    g=gzip.compress(b,mtime=0)
    h[p]=hashlib.sha256(g).hexdigest()
pop=call('POST','https://firebasehosting.googleapis.com/v1beta1/%s:populateFiles'%vn,{'files':h})
up=pop.get('uploadUrl'); need=set(pop.get('uploadRequiredHashes') or [])
print('upload needed',len(need),'url',bool(up))
for p,hh in h.items():
    if hh in need:
        g=gzip.compress(files[p],mtime=0)
        r=urllib.request.Request(up+'/'+hh,data=g,method='POST',headers={'Content-Type':'application/octet-stream','Authorization':'Bearer '+tok})
        urllib.request.urlopen(r).read()
call('PATCH','https://firebasehosting.googleapis.com/v1beta1/%s?update_mask=status'%vn,{'status':'FINALIZED'})
r=call('POST',B+'releases?versionName='+urllib.parse.quote(vn,safe=''),{'message':'v60 role gate test'})
print('RELEASED',r.get('name'))
