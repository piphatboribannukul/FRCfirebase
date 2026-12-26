# places every spoken line on the film's clock → vo/voice.wav, vo/mouth.json (mouth shapes per frame), vo/lines.json (subtitles)
import numpy as np, subprocess, json, soundfile as sf, sys
from scipy.signal import butter, sosfiltfilt
SR=48000; DUR=168.15; N=5044
A={}
def load(f):
    if f not in A: A[f]=np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-i',f'vo/{f}.mp3','-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,np.float32).copy()
    return A[f]
# start on the film, file, cut from–to, who (0 ยอดน้ำ 1 สายน้ำ), subtitle
L=[(12.85,'yod',0,1.7,0,'สวัสดีครับ ผมยอดน้ำ'),(14.65,'sai',0,5.85,1,'สายน้ำค่ะ ยินดีต้อนรับสู่งาน MWA Innovation Day 2027'),(20.7,'yod',3.15,5.8,0,'วันนี้เราจะพาเดินชมงานที่ชั้น 5 กันครับ'),
(25.0,'yod2',0,2.35,0,'มุมรางวัลของการประปานครหลวงครับ'),(27.4,'yod2',3.4,6.5,0,'ปีนี้เราได้รางวัลกว่า 15 รางวัล'),(30.6,'yod2',7.35,10.0,0,'เป็นความภูมิใจของชาวประปานครหลวงครับ'),
(34.3,'sai',6.95,10.45,1,'ก่อนอื่นเลย มาถึงงานแล้ว ลงทะเบียนก่อนนะคะ'),(38.0,'sai2',2.85,5.76,1,'แล้วไปเยี่ยมชมบูธนวัตกรรมต่าง ๆ กันค่ะ'),
(41.4,'yod',17.46,18.56,0,'วารีกุญชรครับ'),(44.6,'sai2',0.05,1.3,1,'Snap On ค่ะ'),(47.6,'yod',19.17,20.25,0,'C.I.A. ครับ'),
(58.7,'sai',17.08,19.7,1,'ห้องพัก มีกาแฟและของว่างค่ะ'),(64.8,'yod',21.19,24.15,0,'ห้องนี้เป็นบูธของบริษัทพันธมิตร 12 บูธครับ'),(70.2,'sai',20.65,24.78,1,'มีเครื่องวัดคุณภาพน้ำ ปั๊ม และอุปกรณ์ระบบประปาค่ะ'),
(84.6,'sai3',0,3.3,1,'ไปดูบูธนวัตกรรมของการประปานครหลวงกันต่อค่ะ'),
(92.6,'yod',25.07,27.88,0,'Chlorine Care ระบบเติมคลอรีนอัตโนมัติครับ'),(95.75,'sai',25.72,28.7,1,'Water Safety Plan และคลินิกน้ำสะอาดค่ะ'),(99.15,'yod',28.74,32.22,0,'TWQ Online ดูคุณภาพน้ำประปาออนไลน์ครับ'),
(105.3,'sai',29.73,33.08,1,'MWA Convention Hall ใช้จัด Workshop ค่ะ'),(111.0,'yod2',10.72,14.56,0,'มีเวที จอ LED และโต๊ะนั่งทำกิจกรรมกลุ่มครับ'),
(121.9,'sai3',4.78,7.04,1,'ต่อไปเป็นห้องประชุมใหญ่ค่ะ'),(127.45,'yod4',0.05,2.56,0,'เดินขึ้นบันไดได้ทั้งซ้ายและขวาครับ'),
(132.6,'yod',37.13,38.92,0,'ปิดท้ายที่ห้อง Auditorium ครับ'),(140.3,'yod3',0.05,3.2,0,'ด้านหน้าเป็นเวทีหลัก พร้อมจอขนาดใหญ่ครับ'),(147.8,'sai',33.97,36.25,1,'เดินลงไปหน้าเวทีได้สองฝั่งค่ะ'),
(158.35,'sai',37.19,41.72,1,'แล้วพบกันในงาน MWA Innovation Day 2027 นะคะ'),(162.95,'yod',39.45,40.36,0,'พบกันครับ')]
out=np.zeros(int(DUR*SR),np.float32); M=np.full((2,N+2),-1.); R=np.zeros((2,N+2)); subs=[]
hp=butter(2,85,'high',fs=SR,output='sos')
for i,(t,f,a,b,who,tx) in enumerate(L):
    x=load(f)[int(a*SR):int(b*SR)].copy(); 
    e=np.abs(x); th=0.012; on=np.nonzero(e>th)[0]; s0=max(0,on[0]-int(.03*SR)); s1=min(len(x),on[-1]+int(.12*SR)); x=x[s0:s1]
    x=sosfiltfilt(hp,x).astype(np.float32); n=int(.02*SR); x[:n]*=np.linspace(0,1,n); n=int(.05*SR); x[-n:]*=np.linspace(1,0,n)
    act=x[np.abs(x)>.01]; g=10**(-17/20)/np.sqrt((act**2).mean()); x=np.tanh(x*g*1.05)/1.05
    p=int(t*SR); out[p:p+len(x)]+=x; end=t+len(x)/SR; subs.append([round(t,3),round(end,3),who,tx])
    # mouth: loudness of the syllable under the frame, a touch ahead of the sound
    w=int(.045*SR); fr0,fr1=int(t*30)-1,int(end*30)+1; en=[]; ro=[]
    for k in range(fr0,fr1+1):
        c=int((k/30+.02-t)*SR); q=x[max(0,c-w//2):max(0,c+w//2)]; 
        if len(q)<64: en.append(0);ro.append(.3);continue
        en.append(float(np.sqrt((q**2).mean()))); S=np.abs(np.fft.rfft(q*np.hanning(len(q)),4096))**2; F=np.fft.rfftfreq(4096,1/SR); m=(F>250)&(F<3500); ce=(S[m]*F[m]).sum()/(S[m].sum()+1e-9); ro.append(float(np.clip((1150-ce)/700,0,1)))
    en=np.array(en); en/=np.percentile(en,92)+1e-9; m=.06+.82*np.clip(en,0,1.05)**1.15; m=np.convolve(np.pad(m,1,mode='edge'),[.18,.64,.18],'valid'); ro=np.convolve(np.pad(ro,2,mode='edge'),np.ones(5)/5,'valid')
    M[who,fr0:fr1+1]=m; R[who,fr0:fr1+1]=ro
for w in (0,1):
    v=M[w]>=0; O=M[w].copy()
    for k in range(len(v)):
        if not v[k]:
            for q in range(1,5):
                for z in (k-q,k+q):
                    if 0<=z<len(v) and v[z] and O[k]<0: O[k]=M[w][z]+(.5-M[w][z])*q/5
    M[w]=O
for i in range(len(subs)-1): 
    gap=subs[i+1][0]-subs[i][1]; 
    if gap<0.05: print('OVERLAP',i,gap)
    subs[i]+= [round(min(subs[i][1]+.35,subs[i+1][0]-.04),3)]
subs[-1]+=[subs[-1][1]+.25]
for s in subs: print(s[0],s[1],s[4],'สาย' if s[2] else 'ยอด',s[3])
sf.write('vo/voice10.wav',out,SR); json.dump({'m':np.round(M,3).tolist(),'r':np.round(R,3).tolist(),'subs':subs},open('vo/mouth10.json','w'),ensure_ascii=False)
if 'asr' in sys.argv:
    import sherpa_onnx; d='vo/asr/m/'
    r=sherpa_onnx.OfflineRecognizer.from_transducer(encoder=d+'encoder-epoch-12-avg-5.int8.onnx',decoder=d+'decoder-epoch-12-avg-5.onnx',joiner=d+'joiner-epoch-12-avg-5.int8.onnx',tokens=d+'tokens.txt',num_threads=2,decoding_method='modified_beam_search')
    from scipy.signal import resample_poly
    for s in subs:
        x=resample_poly(out[int((s[0]-.02)*SR):int((s[1]+.02)*SR)],1,3).astype(np.float32); z=np.zeros(6400,np.float32); x=np.concatenate([z,x,z]); q=r.create_stream(); q.accept_waveform(16000,x); r.decode_stream(q); print('|',s[3],'→',q.result.text)
