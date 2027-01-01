import subprocess,os,time,urllib.request,json,threading,http.client
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); port=38573; url=f'http://127.0.0.1:{port}'
p=subprocess.Popen(['node','server.js'],cwd=root,env={**os.environ,'PORT':str(port)},stdout=subprocess.PIPE,stderr=subprocess.PIPE)
class Client:
 def __init__(self,info): self.info=info;self.state=None;self.seq=0;self.conn=None;self.generation=0
 def connect(self):
  self.generation+=1;gen=self.generation
  c=http.client.HTTPConnection('127.0.0.1',port,timeout=3);self.conn=c;c.request('GET','/api/events?code='+self.info['code']+'&token='+self.info['token']);r=c.getresponse();assert r.status==200
  def read():
   try:
    while self.generation==gen:
     line=r.readline()
     if not line:break
     if line.startswith(b'data: '): self.state=json.loads(line[6:])
   except Exception:pass
  threading.Thread(target=read,daemon=True).start()
 def input(self,held,jump=False,skill=False): self.seq+=1;return post('input',{**self.info,'held':held,'jump':jump,'skill':skill,'seq':self.seq})
 def close(self): self.generation+=1; self.conn.sock.shutdown(2);self.conn.close()
def post(action,data,headers=None,base=None):
 try:
  with urllib.request.urlopen(urllib.request.Request((base or url)+'/api/'+action,data=json.dumps(data).encode(),headers={'Content-Type':'application/json',**(headers or {})}),timeout=3) as r:return json.load(r)
 except urllib.error.HTTPError as e:return {'status':e.code,**json.load(e)}
def get(path,base=None):
 try:return urllib.request.urlopen((base or url)+path,timeout=3)
 except urllib.error.HTTPError as e:return e
def raw(path,base_port=None):   # gửi đường dẫn y nguyên (urllib có thể tự chuẩn hóa), trả (status, headers, body)
 c=http.client.HTTPConnection('127.0.0.1',base_port or port,timeout=3);c.putrequest('GET',path,skip_accept_encoding=True);c.endheaders();r=c.getresponse();b=r.read();c.close();return r.status,r.headers,b
def wait(fn,timeout=3):
 end=time.monotonic()+timeout
 while time.monotonic()<end:
  if fn():return
  time.sleep(.025)
 raise AssertionError('timeout')
def passed(s):print('PASS',s,flush=True)
try:
 time.sleep(.25); a=Client(post('create',{}));a.connect();wait(lambda:a.state is not None);assert not a.state['ready'];passed('create/wait')
 b=Client(post('join',{'code':a.info['code']}));b.connect();wait(lambda:a.state['ready'] and b.state and b.state['ready']);passed('join/ready')
 assert post('join',{'code':a.info['code']})['status']==409;passed('third player rejected')
 assert post('resume',{'code':a.info['code'],'token':'bad'})['status']==403;passed('invalid credential rejected')
 a.input([False,True,False]);time.sleep(.5);a.input([False,False,False]);time.sleep(.15);assert a.state['game']['bear']['x']>200 and a.state['game']==b.state['game'] and a.state['game']['tiger']['x']==50;passed('bear movement synced')
 b.input([False,True,False]);time.sleep(.3);b.input([False,False,False]);time.sleep(.15);assert b.state['game']['tiger']['x']>100 and a.state['game']==b.state['game'];passed('tiger movement synced')
 post('reset',a.info);wait(lambda:a.state['game']['bear']['x']==130 and b.state['game']['tiger']['x']==50);passed('shared reset')
 b.input([False,True,True],True);time.sleep(.38);b.input([False,False,False]);wait(lambda:a.state['game']['riding'] and b.state['game']['riding']);passed('stack synced')
 a.input([False,True,False]);time.sleep(.45);a.input([False,False,False]);time.sleep(.15);assert a.state['game']['riding'] and a.state['game']['bear']['x']>180 and a.state['game']==b.state['game'];passed('carry synced')
 b.close();wait(lambda:not a.state['ready']);x=a.state['game']['bear']['x'];a.input([False,True,False]);time.sleep(.2);assert a.state['game']['bear']['x']==x;passed('disconnect pause')
 assert post('resume',b.info)['role']=='tiger';b.connect();wait(lambda:a.state['ready'] and b.state['ready']);assert b.state['game']['riding'];b.input([False,False,True],True);wait(lambda:not a.state['game']['riding']);passed('resume and jump off')
 post('leave',b.info);wait(lambda:not a.state['ready']);assert post('join',{'code':a.info['code']})['role']=='tiger';passed('leave/rejoin')

 # --- Adventure online: chọn màn bắt đầu, kỹ năng, Retry Checkpoint ---
 c=post('create',{'start':8});assert 'token' in c,c;ca=Client(c);ca.connect();wait(lambda:ca.state is not None)
 assert ca.state['game']['index']==8 and ca.state['game']['bear']['x']==130 and len(ca.state['game']['cpHit'])==6;passed('create with start=W1-01 starts the Adventure')
 assert post('create',{'start':3})['status']==400 and post('create',{'start':'x'})['status']==400;passed('invalid start level rejected')
 cb=Client(post('join',{'code':c['code']}));cb.connect();wait(lambda:ca.state['ready'] and cb.state and cb.state['ready'])
 x0=cb.state['game']['tiger']['x'];cb.input([False,True,False],False,True);time.sleep(.3);cb.input([False,False,False]);time.sleep(.2)
 gx=cb.state['game']['tiger'];assert gx['x']-x0>110 and gx['dcd']>0 and ca.state['game']['tiger']['x']==gx['x'];passed('tiger dash over the network (skill input synced)')
 assert post('input',{**cb.info,'held':[False,False,False],'jump':False,'skill':'yes','seq':10**9})['status']==400;passed('bad skill field rejected')
 assert post('retry',cb.info)['ok'];wait(lambda:ca.state['game']['tiger']['x']==50 and ca.state['game']['notice']=='' or ca.state['game']['tiger']['x']==50);passed('retry command (no checkpoint yet = restart level)')
 assert post('leave',ca.info)['ok'];time.sleep(.2)
 # --- Giai đoạn 2: hardening ---
 r=get('/healthz');assert r.status==200 and r.read()==b'ok';passed('healthz')
 r=get('/');h=r.headers;assert r.status==200 and h['X-Content-Type-Options']=='nosniff' and "frame-ancestors 'none'" in h['Content-Security-Policy'] and h['Referrer-Policy']=='no-referrer';passed('security headers on page')
 page=get('/').read().decode();assert 'user-scalable' not in page and 'maximum-scale' not in page and '<script>' not in page and '<style' not in page and ' style=' not in page;passed('page does not block zoom and has no inline script/style')
 csp=get('/').headers['Content-Security-Policy'];assert "'unsafe-inline'" not in csp and "script-src 'self'" in csp and "style-src 'self'" in csp;passed('CSP has no unsafe-inline')
 for path,kind in (('/style.css','text/css'),('/levels.js','text/javascript'),('/engine.js','text/javascript'),('/game.js','text/javascript'),('/app.js','text/javascript'),('/audio.js','text/javascript')):
  r=get(path);assert r.status==200 and r.headers['Content-Type'].startswith(kind) and r.headers['X-Content-Type-Options']=='nosniff' and 'Content-Security-Policy' not in r.headers,path
 passed('static files served with correct types')
 import hashlib,base64
 def cond(path,tag):
  c=http.client.HTTPConnection('127.0.0.1',port,timeout=3);c.request('GET',path,headers={'If-None-Match':tag});r=c.getresponse();b=r.read();c.close();return r.status,r.headers,b
 for path,file in (('/','index.html'),('/app.js','app.js'),('/style.css','style.css'),('/favicon.ico','brand/icons/favicon.ico')):
  src=open(os.path.join(root,'public',*file.split('/')),'rb').read();want='"'+base64.urlsafe_b64encode(hashlib.sha1(src).digest()).decode().rstrip('=')+'"'
  st,h,b=raw(path);assert st==200 and b==src and h['ETag']=='W/'+want,path
  for tag in ('W/'+want,want,'"x", W/'+want):   # proxy có thể thêm / bỏ W/
   st,h,b=cond(path,tag);assert st==304 and b==b'' and h['ETag']=='W/'+want and h['Cache-Control']=='no-cache' and ('Content-Security-Policy' in h)==(path=='/'),(path,tag)
  st,h,b=cond(path,'W/"ban-cu"');assert st==200 and b==src,path
 passed('unchanged files answer 304, changed files are sent in full')
 r=get('/audio/Map.mp3');assert r.status==200 and r.headers['Content-Type']=='audio/mpeg' and 'max-age' in r.headers['Cache-Control'] and len(r.read())>1000;passed('audio files served')
 class NoRedirect(urllib.request.HTTPRedirectHandler):
  def redirect_request(self,*a,**k):return None
 try:urllib.request.build_opener(NoRedirect).open(url+'/local.html',timeout=3);raise AssertionError('no redirect')
 except urllib.error.HTTPError as e:assert e.code==302 and e.headers['Location']=='/';passed('old /local.html redirects to menu')
 for path in ('/server.js','/game-core.js','/../server.js','/public/app.js','/package.json','/audio/manifest.json','/audio/','/audio/x.mp3'):assert get(path).code==404,path
 passed('only whitelisted files are served')
 # --- Kuma & Tora: 8 asset nhận diện (BR-05) ---
 import struct,re
 BRAND={'/brand/kuma-tora.webp':'image/webp','/favicon.ico':'image/x-icon','/brand/icons/icon-16.png':'image/png','/brand/icons/icon-32.png':'image/png','/brand/icons/icon-180.png':'image/png','/brand/icons/icon-192.png':'image/png','/brand/icons/icon-512.png':'image/png','/manifest.webmanifest':'application/manifest+json'}
 body={}
 for path,kind in BRAND.items():
  st,h,b=raw(path);assert st==200 and h['Content-Type'].startswith(kind) and h['Cache-Control']=='no-cache' and h['X-Content-Type-Options']=='nosniff' and h['Referrer-Policy']=='no-referrer' and 'Content-Security-Policy' not in h and b,path
  assert b==open(os.path.join(root,'public',*({'/favicon.ico':'brand/icons/favicon.ico'}.get(path,path[1:])).split('/')),'rb').read(),path;body[path]=b
 for n in (16,32,180,192,512):
  b=body[f'/brand/icons/icon-{n}.png'];assert b[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',b[16:24])==(n,n),n
 ico=body['/favicon.ico'];assert struct.unpack('<HHH',ico[:6])==(0,1,3) and sorted(ico[6+16*k] for k in range(3))==[16,32,48]
 w=body['/brand/kuma-tora.webp'];assert w[:4]==b'RIFF' and w[8:16]==b'WEBPVP8X';lw,lh=1+int.from_bytes(w[24:27],'little'),1+int.from_bytes(w[27:30],'little');assert (lw,lh)==(1774,887) and abs(lw/lh-2)<.01,(lw,lh)
 passed('brand assets: status, type, cache, security headers, bytes, sizes, logo 2:1')
 m=json.loads(body['/manifest.webmanifest']);assert m['name']==m['short_name']=='Kuma & Tora' and m['start_url']=='/' and m['theme_color']=='#24614e'
 for ic in m['icons']:
  assert 'maskable' not in ic.get('purpose','') and ic['type']=='image/png';st,h,b=raw(ic['src']);n=int(ic['sizes'].split('x')[0]);assert st==200 and h['Content-Type']=='image/png' and struct.unpack('>II',b[16:24])==(n,n),ic
 assert sorted(ic['sizes'] for ic in m['icons'])==['192x192','512x512'];passed('manifest: name, icons served at the declared size, not maskable')
 page=raw('/')[2].decode();refs=set(re.findall(r'<(?:link|img)\b[^>]*?(?:href|src)="(/[^"]+)"',page))-{'/style.css','/art-v5.css'}
 assert refs|{ic['src'] for ic in m['icons']}==set(BRAND),refs;assert all(raw(r)[0]==200 for r in refs);passed('page + manifest reference exactly the 8 brand assets and all are served')
 # --- Đường dẫn: chuẩn hóa (new URL) rồi tra đúng chuỗi trong FILES (BR-02) ---
 # Hành vi chốt: .., %2e%2e, ./, \\ được chuẩn hóa; kết quả là file được phép thì phục vụ đúng file đó, còn lại 404. Không đọc được gì ngoài FILES.
 css=raw('/style.css')[2]
 for path in ('/brand/../style.css','/brand/%2e%2e/style.css','/brand/icons/../../style.css'):st,h,b=raw(path);assert st==200 and h['Content-Type'].startswith('text/css') and b==css,path
 assert raw('/brand/./kuma-tora.webp')[2]==body['/brand/kuma-tora.webp'] and raw('/brand\\kuma-tora.webp')[2]==body['/brand/kuma-tora.webp'] and raw('/brand/kuma-tora.webp?v=1')[0]==200
 for path in ('/../server.js','/brand/../../server.js','/brand/icons/../../server.js','/brand/icons/%2e%2e/%2e%2e/server.js','/%2e%2e/package.json','/brand/../../package.json',
   '/server.js','/game-core.js','/package.json','/.git/config','/public/index.html','/public/brand/kuma-tora.webp','/brand/','/brand','/brand/icons/','/brand/icons/icon-64.png','/brand/ui/online.svg',
   '/brand%2fkuma-tora.webp','/BRAND/kuma-tora.webp','//brand/kuma-tora.webp','/favicon.ico/','/favicon.ico%00','/favicon.ico;x','/__proto__','/constructor','/hasOwnProperty','/toString'):
  st,h,b=raw(path);assert st==404 and h['Content-Type'].startswith('application/json') and h['X-Content-Type-Options']=='nosniff',path
 passed('paths are normalized then matched exactly against FILES; nothing outside FILES is readable')
 wait(lambda:a.state['players']=={'bear':True,'tiger':False,'tigerJoined':True});passed('players field: bear streaming, tiger joined but not streaming')
 assert get('/nope.html').code==404;passed('unknown path 404')
 # mỗi IP tối đa 5 phòng cùng lúc (a đã giữ 1 phòng); X-Forwarded-For giả không có tác dụng khi chưa bật TRUST_PROXY
 extra=[]
 for i in range(4):
  c=post('create',{},{'X-Forwarded-For':f'9.9.9.{i}'});assert 'token' in c,c;extra.append(c)
 c=post('create',{},{'X-Forwarded-For':'9.9.9.99'});assert c['status']==429 and 'quá nhiều phòng' in c['error'];passed('per-IP room cap (XFF ignored by default)')
 for c in extra:assert post('leave',c)['ok']
 # giới hạn tốc độ tạo phòng: 10 lần/phút/IP; đã dùng 9 (a + 3 của test Adventure + 4 + 1 bị từ chối)
 limited=None
 for i in range(8):
  c=post('create',{})
  if c.get('status')==429:limited=c;break
  assert post('leave',c)['ok']
 assert limited and 'quá nhanh' in limited['error'] and i==1,(i,limited);passed('create rate limit')
 # giới hạn dò mã phòng: 20 lần đoán sai/phút/IP (đã dùng 1: resume với token sai ở trên)
 res=[post('join',{'code':'%06d'%_}).get('status') for _ in range(30)]
 assert res[0]==404 and res[-1]==429 and res.index(429)==19,res;passed('join miss limit')
 # TRUST_PROXY=1: hạn mức tính theo địa chỉ proxy thêm vào cuối X-Forwarded-For; phần giả ở đầu không có tác dụng
 port2=port+1;url2=f'http://127.0.0.1:{port2}'
 p2=subprocess.Popen(['node','server.js'],cwd=root,env={**os.environ,'PORT':str(port2),'TRUST_PROXY':'1'},stdout=subprocess.PIPE,stderr=subprocess.PIPE)
 try:
  time.sleep(.4)
  for i in range(5):
   c=post('create',{},{'X-Forwarded-For':f'6.6.6.{i}, 10.9.9.9'},base=url2);assert 'token' in c,(i,c)
  c=post('create',{},{'X-Forwarded-For':'7.7.7.7, 10.9.9.9'},base=url2);assert c['status']==429;passed('TRUST_PROXY: cap per proxy-reported IP')
  c=post('create',{},{'X-Forwarded-For':'6.6.6.0, 10.8.8.8'},base=url2);assert 'token' in c,c;passed('TRUST_PROXY: other client IP unaffected')
  # Hồi quy: chủ phòng đóng phòng khi người kia đang kết nối SSE không được làm sập server (ERR_STREAM_WRITE_AFTER_END)
  def room2(xff):
   h={'X-Forwarded-For':xff+', 10.1.1.1'};g=post('create',{},h,base=url2);t=post('join',{'code':g['code']},h,base=url2);return g,t
  def sse2(info):
   cn=http.client.HTTPConnection('127.0.0.1',port2,timeout=3);cn.request('GET','/api/events?code='+info['code']+'&token='+info['token']);rr=cn.getresponse();assert rr.status==200;return cn,rr
  host,guest=room2('5.5.5.1');c1,r1=sse2(host);c2,r2=sse2(guest);time.sleep(.2)
  assert post('leave',host,base=url2)['ok'];time.sleep(.3)
  assert p2.poll() is None and urllib.request.urlopen(url2+'/healthz',timeout=3).read()==b'ok';passed('host closing room with guest connected keeps server alive')
  assert post('resume',guest,base=url2)['status']==404;passed('closed room rejects the guest')
  c1.close();c2.close()
  # người khách rời khi chủ vẫn kết nối
  host,guest=room2('5.5.5.2');c1,r1=sse2(host);c2,r2=sse2(guest);time.sleep(.2)
  assert post('leave',guest,base=url2)['ok'];time.sleep(.3)
  assert p2.poll() is None and post('resume',host,base=url2)['role']=='bear';passed('guest leaving keeps room and server alive')
  c1.close();c2.close()
 finally:
  p2.terminate();p2.wait(timeout=5)
finally:
 p.terminate();p.wait(timeout=5)
