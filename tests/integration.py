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
 assert ca.state['game']['index']==8 and ca.state['game']['bear']['x']==130 and len(ca.state['game']['cpHit'])==3;passed('create with start=W1-01 starts the Adventure')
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
 for path,kind in (('/style.css','text/css'),('/levels.js','text/javascript'),('/engine.js','text/javascript'),('/game.js','text/javascript'),('/app.js','text/javascript'),('/audio.js','text/javascript'),('/brand/kuma-tora.webp','image/webp'),('/favicon.ico','image/x-icon'),('/brand/icons/icon-32.png','image/png'),('/brand/icons/icon-180.png','image/png'),('/manifest.webmanifest','application/manifest+json')):
  r=get(path);assert r.status==200 and r.headers['Content-Type'].startswith(kind) and r.headers['X-Content-Type-Options']=='nosniff' and 'Content-Security-Policy' not in r.headers,path
 passed('static files served with correct types')
 class NoRedirect(urllib.request.HTTPRedirectHandler):
  def redirect_request(self,*a,**k):return None
 try:urllib.request.build_opener(NoRedirect).open(url+'/local.html',timeout=3);raise AssertionError('no redirect')
 except urllib.error.HTTPError as e:assert e.code==302 and e.headers['Location']=='/';passed('old /local.html redirects to menu')
 for path in ('/server.js','/game-core.js','/../server.js','/public/app.js','/package.json','/brand/','/brand/icons/icon-64.png','/brand/ui/online.svg','/public/brand/kuma-tora.webp','/brand/icons/../../server.js'):assert get(path).code==404,path
 passed('only whitelisted files are served')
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
 # giới hạn dò mã phòng: 30 lần join/phút/IP (đã dùng 4)
 res=[post('join',{'code':'ZZZZZZ'}).get('status') for _ in range(30)]
 assert res[0]==404 and res[-1]==429 and res.index(429)==26,res;passed('join rate limit')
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
