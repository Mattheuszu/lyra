# Music, sound effects and the final sound mix. Everything except the voice is synthesised here.
import json, subprocess, numpy as np, wave
SR=48000; T=json.load(open('timeline.json',encoding='utf-8')); L=T['total']; N=int(L*SR)+SR; rng=np.random.default_rng(4)
def word(w,after=0): return next(x['s'] for x in T['words'] if x['w']==w and x['s']>=after)
mus=np.zeros((N,2)); drm=np.zeros((N,2)); sfx=np.zeros((N,2)); wet=np.zeros((N,2))
def add(bus,t,x,pan=0.,g=1.,send=0.):
    i=int(t*SR); x=np.asarray(x)
    if x.ndim==1: x=np.stack([x*np.cos((pan+1)*np.pi/4),x*np.sin((pan+1)*np.pi/4)],1)*1.2
    if i<0: x=x[-i:]; i=0
    x=x[:max(0,N-i)]*g; bus[i:i+len(x)]+=x
    if send: wet[i:i+len(x)]+=x*send
tt=lambda d: np.arange(int(d*SR))/SR
hz=lambda m: 440*2**((m-69)/12)
def filt(x,lo=0,hi=1e9,soft=.25):
    F=np.fft.rfft(x,axis=0); f=np.fft.rfftfreq(len(x),1/SR)+1e-6; H=1/(1+(f/hi)**(2/soft*.5))
    if lo: H=H/(1+(lo/f)**4)
    return np.fft.irfft(F*(H if x.ndim==1 else H[:,None]),len(x),axis=0)
def fade(x,a,b):
    n=len(x); e=np.ones(n); a=int(a*SR); b=int(b*SR); e[:a]*=np.linspace(0,1,a)**1.5 if a else 1; e[n-b:]*=np.linspace(1,0,b)**1.5 if b else 1; return x*(e if x.ndim==1 else e[:,None])
def sweep(d,f0,f1,q=.5):
    x=rng.standard_normal(int(d*SR)); w=2048; h=w//2; win=np.hanning(w); y=np.zeros(len(x)+w); f=np.fft.rfftfreq(w,1/SR)+1
    for i in range(0,len(x)-w,h):
        c=f0*(f1/f0)**(i/len(x)); y[i:i+w]+=np.fft.irfft(np.fft.rfft(x[i:i+w]*win)*np.exp(-(np.log(f/c)/q)**2))
    y=y[:len(x)]; return y/np.abs(y).max()
def pluck(m,d=1.1,b=5):
    t=tt(d); f=hz(m); return sum(np.sin(2*np.pi*f*k*t+.3*k)*np.exp(-t*(3+b*k*.7))/k**1.3 for k in range(1,7))*np.minimum(1,t/.004)
def bell(m,d=2.2):
    t=tt(d); f=hz(m); return (np.sin(2*np.pi*f*t+1.6*np.exp(-t*7)*np.sin(2*np.pi*f*3.01*t))*np.exp(-t*2.6)+.25*np.sin(2*np.pi*f*2.0*t)*np.exp(-t*4))*np.minimum(1,t/.003)
def pad(ms,d,hi):
    t=tt(d); y=np.zeros((len(t),2))
    for m in ms:
        for k,(dt,p) in enumerate([(-.07,.15),(.0,.5),(.08,.85)]):
            f=hz(m+dt); ph=rng.random()*6.28; s=sum(np.sin(2*np.pi*f*h*t+ph*h)/h**1.15 for h in range(1,11) if f*h<9000); y+=np.stack([s*np.sqrt(1-p),s*np.sqrt(p)],1)
    y=filt(y,90,hi,.4)*(1+.10*np.sin(2*np.pi*.23*t))[:,None]; return fade(y/np.abs(y).max(),.7,1.0)
def boom(d=2.4,f0=105,f1=34):
    t=tt(d); f=f1+(f0-f1)*np.exp(-t*7); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*1.9)*np.minimum(1,t/.002)
def kick(): t=tt(.42); f=46+110*np.exp(-t*34); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*9.5)
def hat(d=.07): t=tt(d); return filt(rng.standard_normal(len(t)),7000)*np.exp(-t*70)*.8
def clap(): t=tt(.24); return filt(rng.standard_normal(len(t)),900,5200)*(np.exp(-t*24)+.6*np.exp(-((t-.012)*300)**2))
# --- music: a quiet memory of the first video, the change, then the groove
for i in range(6): add(mus,.35+i*.75,bell([72,76,79,83,79,76][i],2.0),(-1)**i*.35,.10,.5)
add(mus,0,pad([48,55,60,64],5.9,900),0,.12,.2)
r=sweep(2.45,180,5200,.55)*np.linspace(0,1,int(2.45*SR))**2.4; add(sfx,4.45,fade(r,.1,.03),0,.34,.25)
t=tt(2.35); add(sfx,4.55,np.sin(2*np.pi*np.cumsum(70*2**(t/2.35*2.2))/SR)*(t/2.35)**2.2,0,.13)
add(sfx,6.95,boom(3.2),0,.78,.12); add(sfx,6.95,fade(sweep(3.0,5200,500,.9),.002,2.8)*np.exp(-tt(3.0)*1.6),0,.36,.7)
for i,m in enumerate([72,76,79,84,88,91,96]): add(sfx,7.12+i*.095,bell(m,2.6),-.7+i*.23,.075,.9)
BAR=2.5; T0=6.95; CH=[[57,60,64,67,71],[53,57,60,64,67],[48,55,60,64,67],[55,59,62,67,69]]; ROOT=[33,29,36,31]
def level(t):   # how full the arrangement is
    if t<11.4: return 1
    if t<14.4: return 2
    if t<19.1: return 1.4
    if t<46: return 3
    if t<58.4: return 2.4
    if t<66.9: return .5
    if t<69.3: return 1.2
    return 3
k=0
while T0+k*BAR<L-1.5:
    b=T0+k*BAR; c=CH[k%4]; lv=level(b+.6); sad=58.4<b+.6<66.9
    ms=[45,52,57,60] if sad else c[:4]; add(mus,b,pad(ms,BAR+1.0,650 if sad else 1500+500*min(lv,3)),0,.115,.25)
    t=tt(BAR); f=hz(ROOT[k%4] if not sad else 33); add(mus,b,fade((np.sin(2*np.pi*f*t)+.35*np.sin(4*np.pi*f*t))*np.exp(-t*.55),.01,.25),0,.17 if lv>=1 else .09)
    if lv>=1:
        arp=[0,2,4,3,1,3,4,2]
        for j in range(8 if lv<2 else 16):
            st=BAR/(8 if lv<2 else 16); add(mus,b+j*st,pluck(c[arp[j%8]]+12+(12 if j%16 in(6,13) else 0),.9),np.sin(j*1.7)*.55,(.050 if j%2==0 else .034)*(1 if lv>=2 else .8),.35)
    for q in range(4):
        bt=b+q*BAR/4
        if lv>=2.4 or(lv>=2 and q%2==0): add(drm,bt,kick(),0,.40 if q%2==0 else .30)
        if lv>=3 and q%2==1: add(drm,bt,clap(),.05,.13,.25)
        if lv>=2.4:
            for h in range(2): add(drm,bt+(h+.0)*BAR/8+BAR/16*(h==1)*0,hat(),.3*(-1)**q,.055 if h else .03)
            add(drm,bt+BAR/8+BAR/32,hat(.05),-.3,.022)
    k+=1
# --- effects, each tied to a picture
def whoosh(t,d=.75,g=.16,up=1): x=sweep(d,350 if up else 2600,2600 if up else 350,.7); add(sfx,t,fade(x,d*.55,d*.42),0,g,.3)
for a in [11.35,14.45,33.6,46.0,50.15,58.45,73.3,word('thank')-.2]: whoosh(a)
def tick(t,g=.05,f=3100): x=tt(.022); add(sfx,t,np.sin(2*np.pi*f*x)*np.exp(-x*260)+.5*rng.standard_normal(len(x))*np.exp(-x*420),0,g)
def pop(t,m=76,g=.10,pan=0): add(sfx,t,pluck(m,.5,8),pan,g,.35)
for a,m in [(word('made'),69),(word('copied'),72),(word('pasted'),76)]: pop(a,m)
tick(16.55,.16,1500); add(sfx,18.3,boom(.5,170,70),-.4,.25); add(sfx,19.12,boom(1.8,95,36),0,.45,.1)
for i,m in enumerate([76,79,84]): add(sfx,19.15+i*.08,bell(m,1.8),(i-1)*.4,.08,.7)
q='Why is my PC slow right now?'
for i in range(len(q)):
    if q[i]!=' ': tick(23.3+1.3*i/len(q),.045,2600+rng.random()*900)
pop(word('picks')-.05,81,.12,-.4)
def blip(t,m,pan): add(sfx,t,bell(m,.8),pan,.055,.5)
for a,m,p in [(20.0,79,-.5),(20.55,84,.5),(21.1,86,.5),(21.6,88,-.5),(word('picks')+.4,79,-.4),(word('read',26.5),83,.4),(word('send'),86,.4),(word('send')+.5,88,-.4)]: blip(a,m,p)
for i in range(18): tick(28.95+i*.145,.018,2400)
add(sfx,word('mcp')-.1,bell(84,2.4),0,.10,.8); add(sfx,word('mcp')-.1,bell(91,2.4),0,.05,.8); whoosh(word('server')-.1,.6,.08)
for i,(w,a) in enumerate([('hardware',0),('processor',37),('disk',0),('errors',0),('startup',0),('security',0),('network',0)]): add(sfx,word(w,a)-.02,bell([72,74,76,79,81,84,88][i],2.0),[-.6,-.7,-.6,.5,.7,.7,.6][i],.105,.7)
for a,p in [(48.15,-.4),(48.6,.4),(49.0,-.4)]: add(sfx,a,boom(.45,210,85),p,.36,.15); add(sfx,a,fade(sweep(.25,2400,700),.002,.2),p,.09)
for w in ['name','account','address']: pop(word(w,51)-.05,67,.08,-.5)
for i in range(3): blip(word('replace')+i*.28,79+i*3,-.3); pop(word('replace')+i*.28+.95,84+i*2,.10,.5)
z=word('zero')-.05; t=tt(1.3); add(sfx,z,(np.sin(2*np.pi*110*t)+.7*np.sin(2*np.pi*116.5*t)+.3*np.sign(np.sin(2*np.pi*55*t)))*np.exp(-t*3.2),0,.20,.35)
pop(word('tests')-.1,74,.12,.4)
for i in range(11): tick(67.0+i*.25,.07,1500+i*90)
x=sweep(2.5,300,3800,.45)*np.linspace(0,1,int(2.5*SR))**1.8; add(sfx,67.0,fade(x,.1,.03),.3,.12,.3)
for i,m in enumerate([72,79,84,88]): add(sfx,69.5+i*.06,bell(m,2.2),.1+i*.12,.09,.8)
add(sfx,69.5,boom(1.4,100,40),0,.40)
for i,m in enumerate([84,91]): add(sfx,word('test',69.6)-.08+i*.09,bell(m,1.6),.4,.08,.7)
for i,m in enumerate([76,83,88]): add(sfx,word('opus')-.1+i*.08,bell(m,2.4),(i-1)*.4,.08,.8)
pop(word('beta')-.15,72,.09,-.2); pop(word('code',75)-.1,76,.09,.2)
c0=word('install')-.15
for i in range(49): tick(c0+1.25*i/49,.035,2500+rng.random()*900)
for i,m in enumerate([79,84,88]): add(sfx,word('thank')+1.45+i*.09,bell(m,3.0),(i-1)*.4,.08,.9)
for i,m in enumerate([60,67,72,76,79,84,91]): add(sfx,word('thank')-.1+i*.07,bell(m,3.2),-.6+i*.2,.075,.9)
add(sfx,word('thank')-.1,boom(2.2,90,36),0,.38,.1)
# --- space around the sounds
n=int(2.6*SR); ir=rng.standard_normal((n,2))*np.exp(-np.arange(n)/SR*2.7)[:,None]; ir=filt(ir,220,5200); ir/=np.sqrt((ir**2).sum(0))
F=2**int(np.ceil(np.log2(N+n))); rev=np.fft.irfft(np.fft.rfft(wet,F,axis=0)*np.fft.rfft(ir,F,axis=0),F,axis=0)[:N]
# --- voice
vo=np.zeros((N,2))
for c in T['clips']:
    raw=subprocess.run(['ffmpeg','-v','error','-i',f"voice/{c['id']}.mp3",'-af','highpass=f=75,equalizer=f=250:t=q:w=1:g=-1.5,equalizer=f=4200:t=q:w=1:g=2,acompressor=threshold=-20dB:ratio=2.6:attack=8:release=140:makeup=2','-ar',str(SR),'-ac','1','-f','f32le','-'],capture_output=True,check=True).stdout
    x=np.frombuffer(raw,np.float32).astype(float); add(vo,c['audio'],np.stack([x,x],1))
vo/=np.abs(vo).max(); env=np.abs(vo).mean(1); w=int(.16*SR); env=np.convolve(env,np.ones(w)/w,'same')[:N]; duck=1-.58*np.clip(env/.055,0,1); w=int(.12*SR); duck=np.convolve(duck,np.ones(w)/w,'same')[:N]
bed=(mus*1.0+drm*.80+rev*.55)*duck[:,None]+sfx*(.45+.55*duck)[:,None]
g=np.ones(N); e=int(L*SR); a=int(2.4*SR); g[e-a:e]=np.linspace(1,0,a)**1.3; g[e:]=0; bed*=g[:,None]
out=vo*.80+bed*.62; out=np.tanh(out*1.05)/1.05; out=out[:e]
def save(p,x):
    with wave.open(p,'wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes())
save('mix.wav',out)
sp=env[:e]>.03; r=lambda x: 20*np.log10(np.sqrt((x**2).mean())+1e-9); print('voice over music while she speaks: %.1f dB'%(r(vo[:e][sp]*.80)-r(bed[:e][sp]*.62)))
