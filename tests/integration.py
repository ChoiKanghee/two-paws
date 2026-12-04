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
 def input(self,held,jump=False): self.seq+=1;return post('input',{**self.info,'held':held,'jump':jump,'seq':self.seq})
 def close(self): self.generation+=1; self.conn.sock.shutdown(2);self.conn.close()
def post(action,data):
 try:
  with urllib.request.urlopen(urllib.request.Request(url+'/api/'+action,data=json.dumps(data).encode(),headers={'Content-Type':'application/json'}),timeout=3) as r:return json.load(r)
 except urllib.error.HTTPError as e:return {'status':e.code,**json.load(e)}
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
finally:
 p.terminate();p.wait(timeout=5)
