# music bed (cut so its last hit lands on the end card) + voice, music ducked under speech → vo/mix.wav
import numpy as np, soundfile as sf, subprocess, json
SR=48000; T=168.1; n=int(T*SR)
m=np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-i','/home/claude/snd/x/w3.wav','-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,np.float32).reshape(-1,2).copy()
v,_=sf.read('vo/voice10.wav',dtype='float32'); v=v[:n]; m=m[:n]
if len(m)<n: m=np.pad(m,((0,n-len(m)),(0,0)))
subs=json.load(open('vo/mouth10.json'))['subs']
g=np.zeros(n)                                   # 1 = duck
merged=[]
for a,b,*_ in subs:
    if merged and a-merged[-1][1]<1.1: merged[-1][1]=b
    else: merged.append([a,b])
t=np.arange(n)/SR
for a,b in merged: g=np.maximum(g,np.clip(np.minimum((t-(a-.35))/.35,((b+.6)-t)/.6),0,1))
g=g*g*(3-2*g); m=m*(10**((-5.2-8.5*g)/20))[:,None]
m*=np.clip(t/.8,0,1)[:,None]*np.clip((T-.1-t)/1.4,0,1)[:,None]
x=m+v[:,None]*.86
sf.write('vo/mix10.wav',x,SR,subtype='FLOAT')
