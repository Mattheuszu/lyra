// The whole film is a pure function of time: render(t) draws the picture for second t.
const $=(i)=>document.getElementById(i), clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), mix=(a,b,k)=>a+(b-a)*k;
const io=(x)=>{x=clamp(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2}, out=(x)=>1-Math.pow(1-clamp(x),4), back=(x)=>{x=clamp(x);const c=1.6;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
const ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)}, rnd=(i)=>{const s=Math.sin(i*127.1+311.7)*43758.5453;return s-Math.floor(s)};
const win=(t,a,b,fi=.45,fo=.35)=>Math.min(clamp((t-a)/fi),clamp((b-t)/fo));            // visible between a and b
function key(t,ks){ if(t<=ks[0][0])return ks[0].slice(1); for(let i=1;i<ks.length;i++) if(t<ks[i][0]){const A=ks[i-1],B=ks[i],k=io((t-A[0])/(B[0]-A[0]));return A.slice(1).map((v,j)=>mix(v,B[j+1],k));} return ks[ks.length-1].slice(1); }
function put(id,o,x=0,y=0,s=1,r=0,blur=0){const e=typeof id==='string'?$(id):id;e.style.opacity=o.toFixed(3);e.style.visibility=o<=0?'hidden':'visible';e.style.transform=`translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(4)})`;e.style.filter=blur>.05?`blur(${blur.toFixed(2)}px)`:'';}
const rise=(id,t,a,b,d=40)=>{const k=out((t-a)/.7);put(id,win(t,a,b),0,(1-k)*d,1,0,(1-k)*8)};
const W=(w,n=0,after=0)=>TL.words.filter(x=>x.w===w&&x.s>=after)[n].s;
const C={};TL.clips.forEach(c=>C[c.id]=c); const END=TL.total, OPUS=W('opus'), BYE=W('thank'); // the last part follows these two words
// ---- mouth: openness and roundness from the letters of the narration
const OPEN={a:.85,e:.55,i:.42,o:.80,u:.50,y:.40,m:0,b:0,p:0,f:.10,v:.10}, ROUND={o:.9,u:1,w:1,q:.8};
const FP=100,NF=Math.ceil(END*FP)+60,mo=new Float32Array(NF),mr=new Float32Array(NF);
for(const [c,s,e] of TL.mouth){ if(!/[a-z]/.test(c))continue; for(let i=Math.floor(s*FP);i<Math.max(e*FP,s*FP+4)&&i<NF;i++){mo[i]=OPEN[c]??.24;mr[i]=ROUND[c]??0;} }
const smooth=(a,t)=>{let s=0,w=0;for(let i=-9;i<=9;i++){const k=Math.exp(-i*i/22),j=Math.round(t*FP)+i+2;if(j>=0&&j<NF){s+=a[j]*k;w+=k}}return s/w};
const talk=(t)=>smooth(mo,t), roundness=(t)=>smooth(mr,t);
// ---- moods: [time, smile, brow height, brow angle, eyes open, happy eyes, blush, energy, gaze x, gaze y]
const M=[[7,.6,.2,0,.05,0,.6,1,0,0],[8.0,.8,.3,0,1.1,0,.7,1,0,.1],[8.8,1.1,.4,0,1.05,0,.8,.9,0,0],[9.5,1.3,.5,0,1,0,1,.6,0,0],[9.9,1.3,.5,0,1,1,1,.6,0,0],[10.9,1.3,.5,0,1,1,1,.5,0,0],[11.3,1,.2,0,1,0,.7,.3,.2,0],
 [14.4,1,.2,0,1,0,.7,.2,.5,0],[15.3,.3,.3,-.3,1,0,.5,.1,.9,-.1],[16.3,.1,.2,-.5,.95,0,.5,.1,.5,-.8],[17.4,0,.2,-.6,.9,0,.5,.1,-.4,-.8],[18.6,-.2,.1,-.6,.8,0,.5,.1,-.9,-.3],[19.3,1,.6,0,1.12,0,.8,1,0,0],[20.4,1.2,.5,0,1.05,0,.9,.8,-.6,0],[21.3,1.1,.4,0,1,0,.9,.8,.7,0],[22.4,1.2,.3,0,1,0,.8,.5,0,0],
 [23.4,.8,.3,0,1,0,.7,.2,-.9,0],[25.6,.9,.5,0,1.08,0,.7,.4,-.9,0],[26.9,.7,.1,.25,.95,0,.6,.9,.95,-.05],[27.9,.8,.2,.1,1,0,.6,.9,.95,-.1],[28.5,1.1,.4,0,1,0,.8,.7,-.8,0],[29.6,1,.4,0,1,0,.8,.5,0,.2],[31.6,1.1,.3,0,1,0,.8,.3,.4,0],[33.6,1.2,.3,0,1,0,.8,.3,0,0],
 [35,1,.4,0,1,0,.8,.4,0,0],[36.3,1,.4,0,1,0,.8,.5,-.9,.6],[37.4,1,.4,0,1,0,.8,.55,-1,0],[38.9,1,.4,0,1,0,.8,.6,-.9,-.6],[39.8,1,.4,0,1,0,.8,.65,-.3,-.9],[41.2,1,.4,0,1,0,.8,.7,.9,-.6],[42.3,1,.4,0,1,0,.8,.8,1,0],[43.4,1,.4,0,1,0,.8,.9,.9,.6],[44.4,1.3,.5,0,1,1,1,1,0,0],[45.6,1.3,.5,0,1,1,1,.7,0,0],
 [46.4,.6,0,.35,.95,0,.6,.3,0,0],[48.6,.5,-.1,.6,.88,0,.5,.7,-.4,0],[49.8,.8,.1,.2,1,0,.6,.5,.4,0],[50.8,.7,.2,0,1,0,.6,.3,-.9,.2],[53.8,.6,.1,.2,1,0,.6,.5,-.9,-.3],[54.6,.9,.2,.1,1,0,.7,1,0,0],[55.8,1.1,.4,0,1,0,.8,.8,.9,0],[57.6,1.2,.4,0,1,0,.8,.4,0,0],
 [59.2,.1,.2,-.6,.9,0,.9,0,0,0],[60.4,-.4,.2,-1,.8,0,1,0,.2,-.5],[62.1,-.8,.3,-1,.85,0,1,0,.9,-.2],[64.6,-.7,.3,-1,.75,0,1,0,.9,-.4],[65.6,-.2,.5,-.7,1,0,.8,0,.8,-.8],[66.7,-.3,.4,-.6,.95,0,.7,.1,0,-.2],[67.3,.5,-.1,.5,.95,0,.5,.8,.9,0],[69.3,.7,.1,.3,1,0,.5,1,.9,.1],[70.2,1,.4,0,1,0,.7,.7,.8,-.6],[71.6,1.2,.5,0,1,1,1,.6,0,0],[72.8,1.2,.5,0,1,1,1,.5,0,0],
 [73.8,1,.3,0,1,0,.8,.4,0,0],[OPUS,1.3,.6,0,1.06,0,1,1,0,-.35],[OPUS+1.1,1.3,.5,0,1,0,1,.9,0,-.2],[W('beta'),1,.3,0,1,0,.8,.4,0,0],[W('install')-.4,1,.3,0,1,0,.8,.4,0,-.7],[BYE-.6,1,.3,0,1,0,.8,.4,0,-.5],[BYE-.13,1.2,.5,0,1.03,0,.9,.6,0,.1],[BYE+.3,1.4,.6,0,1,1,1,1,0,0],[BYE+1.5,1.4,.6,0,1,1,1,1,0,0],[BYE+1.9,1.3,.5,0,1.03,0,1,.9,0,0],[BYE+3,1.3,.5,0,1,0,1,.8,0,0],[END,1.3,.5,0,1,0,1,.6,0,0]];
// ---- where she is: [time, x, y, radius]
const P=[[6.6,960,560,60],[8.5,960,590,262],[11.2,960,590,270],[12.3,490,480,235],[14.7,490,480,238],[15.6,960,480,122],[19.1,960,480,122],[19.8,960,480,138],[33.6,960,480,134],[35.2,960,480,166],[45.4,960,480,170],[46.8,960,480,215],[49.9,960,480,215],[50.9,960,480,150],[57.8,960,480,150],[59.0,560,470,225],[72.8,560,470,235],[74.1,960,350,205],[BYE-.6,960,350,205],[BYE+.4,960,350,225],[END,960,350,235]];
const SP=[[-2.55,1.20],[-2.90,.08],[-2.55,-1.04],[-1.35,-1.92],[2.55,-1.04],[2.90,.08],[2.55,1.20]];   // where each satellite stops
const TINT=[[11.5,.38,.12,.34],[14.6,.30,.12,.42],[19.0,.30,.12,.42],[20.0,.10,.24,.46],[33.6,.09,.22,.48],[35.4,.30,.12,.44],[46.0,.30,.12,.44],[47.4,.05,.28,.34],[58.0,.05,.28,.34],[60.4,.40,.06,.12],[67.0,.38,.06,.13],[69.4,.05,.28,.34],[73.0,.06,.26,.36],[75.0,.44,.18,.22],[85,.46,.18,.24]];
const NAMES=[['Hardware and Windows','pc_report'],['Processor and memory','current_load'],['Disk space','disk_space'],['Errors and crashes','recent_errors'],['Startup programs','startup_programs'],['Security','security_status'],['Network','network_check']];
const SW=[W('hardware'),W('processor',0,37),W('disk'),W('errors'),W('startup'),W('security'),W('network')]; const HEX=['#ff8fae','#ffcb85','#9fdce8','#cfaef7','#93e0a5','#8ab8ff','#ffa9d0'];
SP[0]=[-2.62,1.42];SP[1]=[-2.86,.08];SP[2]=[-2.62,-1.26];SP[3]=[2.62,-1.40];SP[4]=[2.86,-.46];SP[5]=[2.86,.50];SP[6]=[2.62,1.44];
NAMES.forEach((n,i)=>{const d=document.createElement('div');d.className='a lab';d.id='L'+i;d.innerHTML=n[0]+`<span style="color:${HEX[i]}">${n[1]}</span>`;d.style.textAlign=i<3?'right':'left';$('labs').appendChild(d);});
'LYRA'.split('').forEach(c=>{const s=document.createElement('span');s.textContent=c;s.style.cssText='display:inline-block;background:linear-gradient(180deg,#ffe3ea 8%,#f08bab 46%,#6b4bb0 96%);-webkit-background-clip:text;color:transparent';$('T').appendChild(s);});
const sky=Lyra3D.createSky($('sky')), ly=Lyra3D.createLyra($('ly')), fx=$('fx').getContext('2d'); let SS=1; function quality(k){SS=k;$('ly').width=1920*k;$('ly').height=1080*k;}
// ---- light effects
const glow=(x,y,r,c,a)=>{if(a<=0||r<=0)return;const g=fx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(${c},${a})`);g.addColorStop(.35,`rgba(${c},${a*.32})`);g.addColorStop(1,`rgba(${c},0)`);fx.fillStyle=g;fx.fillRect(x-r,y-r,2*r,2*r)};
const ringfx=(x,y,r,w,c,a)=>{if(a<=0||r<=0)return;for(const [k,b] of [[4,.12],[2,.25],[1,1]]){fx.beginPath();fx.arc(x,y,r,0,7);fx.lineWidth=w*k;fx.strokeStyle=`rgba(${c},${a*b})`;fx.stroke();}};
function beam(x0,x1,y,a,t,c){ if(a<=0)return; for(let s=0;s<3;s++){fx.beginPath();for(let i=0;i<=60;i++){const k=i/60,x=mix(x0,x1,k),yy=y+Math.sin(k*9+t*(2.2+s)+s*2)*9*Math.sin(k*Math.PI)*(1+s*.5);i?fx.lineTo(x,yy):fx.moveTo(x,yy);}fx.lineWidth=[9,4,2][s];fx.strokeStyle=`rgba(${c},${a*[.13,.35,.85][s]})`;fx.stroke();} }
function comet(t,t0,d,a,b,c,bend=0,size=1){ const k=(t-t0)/d; if(k<0||k>1.25)return; for(let i=0;i<16;i++){const q=k-i*.022;if(q<0||q>1)continue;const e=io(q),x=mix(a[0],b[0],e),y=mix(a[1],b[1],e)-Math.sin(e*Math.PI)*bend;glow(x,y,(38-i*1.9)*size,c,.85*(1-i/16));if(!i){fx.beginPath();fx.arc(x,y,7*size,0,7);fx.fillStyle='#fff';fx.fill();}} if(k>1)ringfx(b[0],b[1],(k-1)*4*70*size,3,c,1-(k-1)*4); }
const typed=(s,t,a,b)=>s.slice(0,Math.round(s.length*clamp((t-a)/(b-a))));
const ROSE='255,120,160',FOAM='140,225,240',GOLD='255,205,130',IRIS='196,160,255';

function render(t){
  fx.clearRect(0,0,1920,1080); fx.globalCompositeOperation='lighter';
  const [px,py,pr]=key(t,P), born=ss(6.85,7.95,t); const bob=Math.sin(t*1.15)*pr*.030; const X=px+Math.sin(t*.7)*pr*.02,Y=py+bob;
  const m=key(t,M), sp=talk(t), blinkT=(()=>{for(let i=0;i<40;i++){const b=9+i*2.35+rnd(i)*1.3;if(t>b&&t<b+.19)return Math.sin((t-b)/.19*Math.PI)}return 0})();
  // ---- sky: one slow camera move, faster when she changes place
  const drift=(px-960)/960; sky.draw({time:t,cam:[t*.0075+drift*.05,-(py-480)/9000+Math.sin(t*.08)*.02,1.05-.05*Math.sin(t*.05)-.10*ss(7,9,t)+.10*(1-ss(6.5,8,t)),0],hot:[(X-960)/1080,(540-Y)/1080],tint:key(t,TINT),hotA:born*(.45+.35*m[6])});
  // ---- Lyra
  const lookX=m[7],lookY=m[8]; const gone=t<6.7;
  const sats=SP.map((p,i)=>{const show=win(t,34.6,46.6,1.0,.5);if(show<=0)return[0,0,0,0];const a=t*.9+i*Math.PI*2/7,rr=1.75;const o=[Math.cos(a)*rr*.97,Math.sin(a)*rr*.27+Math.cos(a)*rr*-.26,Math.sin(a)*rr*.96];const k=io((t-SW[i]+.42)/.62);const D=7.5;const g=[p[0],p[1]+Math.sin(t*1.4+i)*.02,.0];const lit=k*(.85+1.6*Math.exp(-Math.max(0,t-SW[i])*2.6)*(t>SW[i]?1:0));const lv=ss(45.4,46.4,t);return[mix(mix(o[0],g[0],k),0,lv),mix(mix(o[1],g[1],k),0,lv),mix(mix(o[2],g[2],k),-.2,lv),Math.max(.12,lit)*show]});
  const wink=win(t,BYE+2.4,BYE+3.15,.14,.16); const eo=(i)=>clamp(m[3]*(1-blinkT*.96)*(1-ss(.05,.5,i?Math.max(m[4],wink):m[4])),.02,1.3), hp=(h)=>ss(.46,.56,h);
  if(!gone) ly.draw({pos:[(X-960)*SS,(540-Y)*SS],scale:pr*SS*(.55+.45*back((t-6.9)/1.4)),time:t,spin:.5+t*.10+(1-born)*3,reveal:born,energy:m[6]+sp*.25,
    head:[lookX*.20+Math.sin(t*.55)*.05,lookY*.12+Math.sin(t*.8)*.025+sp*.03,Math.sin(t*.62)*.05+(t>BYE&&t<BYE+2.4?-.10*win(t,BYE,BYE+2.4,.6,.6):0)],
    eye:[eo(0),eo(1),hp(m[4]),hp(Math.max(m[4],wink))],gaze:[lookX,lookY,1+.10*Math.sin(t*.9)-m[6]*.08,.92],brow:[m[1]+sp*.12,m[2],m[5],win(t,8.6,10.8,.2,.8)+wink+win(t,19.2,20.6,.2,.6)],
    mouth:[clamp(sp*1.02+(m[4]>.5?.30:0),0,1),.92+.16*clamp(m[0])-.35*roundness(t)*sp,m[0],roundness(t)*clamp(sp*1.5)],
    ring:[mix(1.45,.27,io((t-7.2)/1.6))+Math.sin(t*.4)*.02,mix(.9,-.26,io((t-7.2)/1.6))+Math.sin(t*.31)*.015,ss(7.5,8.6,t),t*.22],
    moon:(()=>{const a=(t<40?-.6:.8)+t*.105;const r=mix(4.5,1.9,out((t-7.6)/1.6));const hide=t>34.6&&t<46.6?0:1;return[Math.cos(a)*r,.42+Math.sin(a)*r*.42,-Math.sin(a)*r*.75,.155*ss(7.6,8.6,t)*(hide||win(t,46.2,99,.4)||(1-ss(34.6,35.2,t)))]})(),sats});
  $('ly').style.opacity=gone?0:1;
  // ---- the old Lyra, then the change
  const o=$('old'), shake=ss(4.3,6.0,t)*(t<6.7?1:0), cl=t<5.95?1500:1500*Math.pow(1-clamp((t-5.95)/.75),2.2);
  o.style.display=t<6.75?'block':'none'; if(t<6.75){o.style.clipPath=`circle(${cl.toFixed(1)}px at 960px 390px)`;const j=shake*13;$('osvg').style.transform=`translate(${Math.sin(t*83)*j}px,${Math.sin(t*2.2)*12*(1-shake)+Math.cos(t*97)*j}px) rotate(${Math.sin(t*1.3)*6*(1-shake)+Math.sin(t*71)*shake*3}deg) scale(${1-.12*ss(5.2,5.95,t)})`;
    const op=sp*7; $('om').setAttribute('d',op>.7?`M92 116 Q100 ${120+op*.2} 108 116 Q100 ${121+op*2} 92 116Z`:'M92 117 Q100 124 108 117 Q100 124 92 117Z'); const bl=(t>2.3&&t<2.45)?.12:1;$('oe1').setAttribute('ry',6*bl*(1+shake*.3));$('oe2').setAttribute('ry',6*bl*(1+shake*.3));
    const cr=ss(4.7,5.95,t); if(cr>0){for(let i=0;i<14;i++){const a=i/14*6.283+rnd(i)*.4,l=170*cr*(.6+.7*rnd(i+9));fx.beginPath();let x=960,y=390;fx.moveTo(x,y);for(let q=1;q<=6;q++){const b=a+(rnd(i*7+q)-.5)*.9;x+=Math.cos(b)*l/6;y+=Math.sin(b)*l/6;fx.lineTo(x,y);}fx.lineWidth=2+4*cr;fx.strokeStyle=`rgba(255,235,240,${cr*.9})`;fx.stroke();}glow(960,390,620*cr,ROSE,.55*cr);glow(960,390,240*cr,'255,240,245',.8*cr);} }
  // implosion, flash and shock waves at 7.0
  if(t>5.9&&t<10.5){const T0=6.95;for(let i=0;i<230;i++){const a=rnd(i)*6.283,s=.35+rnd(i+300)*.9;const c=[ROSE,FOAM,IRIS,GOLD][i%4];if(t<T0){const k=clamp((t-5.95)/(T0-5.95));const r=(1-k*k*k)*(260+700*rnd(i+50));glow(960+Math.cos(a+k*1.6)*r,480+Math.sin(a+k*1.6)*r*.7,5+9*k,c,k*.8);}else{const q=t-T0,r=(1-Math.exp(-q*2.6))*760*s;glow(960+Math.cos(a+q*.25)*r,560+Math.sin(a+q*.25)*r*.66+q*q*8,(8+8*rnd(i+4))*(1-clamp(q/3.2)*.6),c,.9*clamp(1-q/3.2));}}
    const q=t-T0;if(q>-.35&&q<2.2){glow(960,mix(480,560,clamp(q+.3)),1500,'255,225,238',q<0?(q+.35)*2.4:.9*Math.exp(-q*3.4));if(q>0){ringfx(960,560,q*1150,14*Math.exp(-q*1.4),FOAM,Math.exp(-q*2.6));ringfx(960,560,q*760,9*Math.exp(-q*1.2),ROSE,Math.exp(-q*2.4));}}}
  // title
  {const T=$('T');T.style.opacity=win(t,7.7,11.9,.1,.5);T.style.visibility=t>7.7&&t<11.9?'visible':'hidden';T.style.transform=`translateY(${-90*ss(11.3,11.9,t)}px)`;[...T.children].forEach((s,i)=>{const k=out((t-7.75-i*.11)/.9);s.style.opacity=k;s.style.transform=`translateY(${(1-k)*170}px) scale(${.9+.1*k})`;s.style.filter=k<.99?`blur(${(1-k)*14}px)`:''});}
  // ---- b: what I am, the old way, the new way
  rise('b1',t,11.95,14.95);rise('b2',t,12.95,14.95);
  const wIn=out((t-14.85)/.8), wOut=io((t-33.7)/.8), wo=win(t,14.85,34.5,.5,.6); put('chat',wo,-(1-wIn)*260-wOut*420,0,1,0,0); put('pc',wo,(1-wIn)*260+wOut*420,0,1,0,0);
  [['s1',W('made')],['s2',W('copied')],['s3',W('pasted')]].forEach(([id,a],i)=>{const k=back((t-a+.05)/.45);put(id,win(t,a-.05,19.05,.2,.25),0,(1-k)*-30,.9+.1*k);$(id).style.borderColor=t>a?'#eb6f92':'';});
  rise('n1',t,W('now',1)-.02,22.9,30);
  put('drop',win(t,15.0,19.1,.4,.25),0,0,1); $('drop').textContent=t>18.25?'✓ Pasted':'Paste a report';
  {const a=W('made')+.1,k1=out((t-a)/.55),k=io((t-W('pasted')+.05)/1.35),x=mix(1575,345,k),y=500+Math.sin(k*Math.PI)*300;const boom=clamp((t-18.95)/.35);put('sheet',win(t,a,19.3,.2,.3),x,y,(.6+.4*k1)*(1-.45*ss(.85,1,k))*(1+boom*.4),Math.sin(k*3.1)*-8,boom*14);
   const cu=win(t,16.1,18.7,.25,.3);put('cur',cu,mix(1760,x+34,io((t-16.1)/.5))-0,mix(700,y+40,io((t-16.1)/.5)),(t>16.5&&t<16.65)?.86:1);if(t>16.5&&t<17)ringfx(1600,530,(t-16.5)*190,5,GOLD,1-(t-16.5)*2);}
  const link=win(t,19.2,34.0,.5,.5)*(1-wOut); beam(632,X-pr*1.02,482,link*(t>24.6||t<22.9?1:.45),t,IRIS); beam(X+pr*1.02,1288,482,link*(t>26.6||t<22.9?1:.45),-t,FOAM);
  if(t>19.1&&t<19.9){ringfx(X,Y,(t-19.1)*900,8,FOAM,1-(t-19.1)/.8);glow(X,Y,700,FOAM,.5*(1-(t-19.1)/.8));}
  comet(t,20.0,.55,[632,482],[X-pr,482],IRIS);comet(t,20.5,.55,[X+pr,482],[1290,482],FOAM);comet(t,21.1,.5,[1290,482],[X+pr,482],GOLD);comet(t,21.6,.5,[X-pr,482],[632,482],GOLD);
  // ---- c: one question, one check, one answer
  put('ex1',win(t,23,34.5));put('q',win(t,23.2,40,.15),0,0,1);$('q').textContent=typed('Why is my PC slow right now?',t,23.3,24.6);
  {const a=W('picks')-.05;put('tool',win(t,a,40,.15),0,0,.85+.15*back((t-a)/.4));comet(t,a+.45,.75,[430,455],[X-pr,482],GOLD,60);}
  const rd=W('read',0,26.5); for(let i=0;i<5;i++){const on=i<2?ss(rd+.1+i*.35,rd+.35+i*.35,t):0;const e=$('r'+i);e.style.opacity=t<23?(.35+.5*ss(14.9+i*.12,15.3+i*.12,t)):(i<2?mix(.55,1,on):mix(.55,.35,ss(rd,rd+.4,t)));e.style.color=on>.5?'#fff':'';if(i<2)$('v'+i).textContent=on>.05?(i?`${Math.round(14*on)} of 32 GB`:`${Math.round(27*on)} %`):'';}
  comet(t,rd,.5,[X+pr,482],[1290,482],FOAM); if(t>rd+.3&&t<rd+1.2){const y=300+((t-rd-.3)/.9)*180;fx.fillStyle='rgba(140,225,240,.16)';fx.fillRect(1292,y-26,566,52);fx.fillStyle='rgba(180,240,250,.85)';fx.fillRect(1292,y,566,3);}
  {const a=W('send');for(let i=0;i<5;i++)comet(t,a+i*.09,.55,[1290,440+i*20],[X+pr*.9,482],GOLD,20,.6);for(let i=0;i<5;i++)comet(t,a+.5+i*.09,.5,[X-pr*.9,482],[632,520+i*14],GOLD,20,.6);}
  put('ans',win(t,28.9,40,.2));$('ans').textContent=typed('CPU 27 %, memory 14 of 32 GB. Nothing is overloaded right now. Next I would check the startup programs.',t,28.9,31.6);
  {const a=W('mcp')-.12;const k=back((t-a)/.5);put('mcp',win(t,a,33.9,.15,.4),0,0,.86+.14*k);if(t>a&&t<a+.7)glow(960,120,560,IRIS,.5*(1-(t-a)/.7));}
  {const a=W('server')-.05,k=out((t-a)/.8);put('own',win(t,a,33.9,.3,.4),0,0,1.03-.03*k);put('ownl',win(t,a+.15,33.9,.3,.4),0,(1-k)*-20);}
  // ---- d: seven checks
  rise('d0',t,34.7,45.9,30);
  sats.forEach((s,i)=>{const D=7.5,z=D/(D-s[2]),x=X+s[0]*z*pr,y=Y-s[1]*z*pr,k=out((t-SW[i])/.5);const e=$('L'+i);e.style.left=(i<3?x-492:x+34)+'px';e.style.top=(y-36)+'px';put(e,win(t,SW[i]-.02,45.7,.25,.3),(i<3?1:-1)*(1-k)*40,0,1,0,(1-k)*6);if(t>SW[i]&&t<SW[i]+.8&&t<46)ringfx(x,y,14+(t-SW[i])*120,4,[ROSE,GOLD,FOAM,IRIS,'140,225,165','130,180,255','255,170,208'][i],1-(t-SW[i])/.8);});
  // ---- e: only reading, and the labels
  rise('e0',t,46.4,50.3,30);
  [['x0',[-560,-170],[-1080,-230],48.15],['x1',[590,-60],[880,-190],48.6],['x2',[-520,170],[-1000,330],49.0]].forEach(([id,hit,off,a],i)=>{const e=$(id);e.style.left='960px';e.style.top='450px';const kin=io((t-a+.75)/.75),kout=out((t-a)/1.0);const fr=[hit[0]*2.0,hit[1]*1.6];const x=t<a?mix(fr[0],hit[0]*.93,kin):mix(hit[0]*.93,off[0]*.72,kout),y=t<a?mix(fr[1],hit[1],kin):mix(hit[1],off[1],kout);e.style.marginLeft=i===1?'-60px':'-120px';e.style.textDecoration=t>a?'line-through':'none';e.style.borderColor=t>a?'#eb6f92':'';e.style.color=t>a?'#ff9db5':'';put(id,win(t,a-.75,50.35,.3,.3),x,y,1,t>a?(i%2?1:-1)*5*kout:0);if(t>a&&t<a+.6){const q=(t-a)/.6;ringfx(X,Y,pr*(1.55+.12*q)+0,6*(1-q),ROSE,.8*(1-q));}});
  put('h1',win(t,50.4,58.3,.4),0,0);put('h2',win(t,54.6,58.3,.4),0,0);
  [W('name')-.05,W('account')-.05,W('address')-.05].forEach((a,i)=>{const k=out((t-a)/.5),g=W('replace')+i*.28,cy=306+i*150;put('p'+i,win(t,a,58.3,.2)*(1-.55*ss(g+.1,g+.6,t)),(1-k)*-50,0);const b=g+.95,kb=back((t-b)/.45);put('o'+i,win(t,b,58.3,.15),(1-kb)*-30,0,.92+.08*kb);comet(t,g,.5,[640,cy],[X-pr*.6,Y],ROSE,10);comet(t,g+.45,.5,[X+pr*.6,Y],[1290,cy],FOAM,10);});
  rise('be',t,55.9,58.3,20);
  // ---- f: the mistake
  const f=win(t,60.6,73.0,.5,.4), z0=W('zero')-.05, mea=67.0, fix=clamp((t-mea)/2.5), val=t<mea?0:27*io(fix); const gx=1420,gy=430,gr=246;
  put('f0',f,0,(1-out((t-60.6)/.6))*30);put('fth',win(t,W('programs',0,63)-.2,73,.4,.4)*(1-Math.min(1,Math.max(0,1-Math.abs(t-mea)/.25))));$('fth').textContent=t<mea?'Programs are running':'4 of 16 processor threads busy'; const kz=back((t-z0)/.45);put('fn',win(t,z0,73,.12,.4),0,0,.8+.2*kz);$('fn').innerHTML=Math.round(val)+'<span style="font-size:88px;margin-left:16px">%</span>';$('fn').style.color=t<mea?'#ff8fae':'#dff7fb';
  put('ft',win(t,mea-.1,73,.2,.4));$('ft').textContent=`${(fix*2.5).toFixed(1)} s measured`;
  if(f>0){fx.globalCompositeOperation='source-over';fx.lineCap='round';fx.lineWidth=22;fx.strokeStyle=`rgba(150,130,200,${.24*f})`;fx.beginPath();fx.arc(gx,gy,gr,2.36,7.07);fx.stroke();if(t>=mea){fx.strokeStyle=`rgba(150,228,240,${f})`;fx.beginPath();fx.arc(gx,gy,gr,2.36,2.36+4.71*Math.max(val/100,.004));fx.stroke();const a=2.36+4.71*fix;fx.globalCompositeOperation='lighter';if(fix<1){fx.lineWidth=5;fx.strokeStyle=`rgba(255,214,150,.9)`;fx.beginPath();fx.arc(gx,gy,gr+26,2.36,a);fx.stroke();glow(gx+Math.cos(a)*(gr+26),gy+Math.sin(a)*(gr+26),46,GOLD,.9);}}fx.globalCompositeOperation='source-over';
    for(let i=0;i<16;i++){const b=[2,5,6,11].includes(i),h=b?52+6*Math.sin(t*9+i*2):7+4*rnd(i+Math.floor(t*4)),x=1130+i*37;const on=win(t,63.3+i*.03,73,.3,.4);fx.fillStyle=`rgba(150,130,200,${.20*on})`;fx.fillRect(x,628,24,60);fx.fillStyle=b?`rgba(255,190,120,${on})`:`rgba(150,130,200,${.75*on})`;fx.fillRect(x,688-h,24,h);}fx.globalCompositeOperation='lighter';if(t>z0&&t<z0+.5)glow(gx,gy,620,ROSE,.45*(1-(t-z0)*2));if(t>69.5&&t<70.3)ringfx(gx,gy,gr+(t-69.5)*240,8,FOAM,1-(t-69.5)/.8);}
  {const a=W('tests')-.1,k=back((t-a)/.4);put('fp',win(t,a,67.1,.12,.25),0,0,1.25-.25*k);} {const a=W('test',0,69)-.1,k=back((t-a)/.45);put('fq',win(t,a,73,.15,.4),0,(1-k)*24);if(t>71&&t<71.7)glow(1420,820,460,'130,230,160',.4*(1-(t-71)/.7));}
  // ---- g: the end
  {const a=OPUS-.1,k=back((t-a)/.45);c=1-io((t-W('beta')+.75)/.6);put('g0',win(t,a,BYE-.1,.15,.3),356*c,(1-k)*24+14*c,1+.35*c);if(t>a&&t<a+1.2)glow(960,694,480,IRIS,.55*(1-(t-a)/1.2));}
  {const a=W('beta')-.15,k=back((t-a)/.4);put('g1',win(t,a,BYE-.1,.15,.3),0,(1-k)*24);const b=W('code',0,75)-.1,q=back((t-b)/.4);put('g2',win(t,b,BYE-.1,.15,.3),0,(1-q)*24);const c=W('install')-.25;put('g3',win(t,c,99,.25,.3),0,(1-out((t-c)/.5))*30);$('g3').textContent=typed('/plugin install lyra --marketplace Mattheuszu/lyra',t,c+.1,c+1.35)+(Math.floor(t*2.5)%2?'▌':' ');}
  {const a=W('thank')-.12,k=out((t-a)/.7);if(t>a&&t<a+4.2){const q=t-a;glow(X,Y,820,ROSE,.38*Math.exp(-q*1.8));for(let i=0;i<150;i++){const an=rnd(i+700)*6.283,s=.35+rnd(i+900)*.9,r=pr*1.12+(1-Math.exp(-q*1.5))*620*s,sz=5+9*rnd(i+40);glow(X+Math.cos(an+q*.10)*r*1.25,Y+Math.sin(an+q*.10)*r*.72+q*q*5,sz,[ROSE,FOAM,IRIS,GOLD][i%4],.85*clamp(q/.15)*clamp(1-q/4.1)*(.65+.35*Math.sin(t*7+i)));}}put('g4',win(t,a,99,.25),0,(1-k)*50,1,0,(1-k)*10);const b=BYE+1.45,q=back((t-b)/.5);put('g5',win(t,b,99,.2),0,(1-q)*20);}
  // ---- subtitles
  const cue=TL.cues.find((c,i)=>t>=c.start-.04&&t<Math.min(c.end+.25,(TL.cues[i+1]||{start:1e9}).start-.04)); $('sub').textContent=cue?cue.text:''; $('subs').style.opacity=cue?1:0;
  $('fade').style.opacity=Math.max(1-clamp(t/.35),ss(END-.75,END-.05,t)).toFixed(3); fx.globalCompositeOperation='source-over';
}
document.fonts.load('700 40px U');document.fonts.load('600 40px M');document.fonts.load('500 40px J');
const q0=new URLSearchParams(location.search).get('t'); if(q0!==null) document.fonts.ready.then(()=>render(+q0));
else if(!navigator.webdriver) document.fonts.ready.then(()=>{const t0=performance.now();(function play(){render((performance.now()-t0)/1000%END);requestAnimationFrame(play);})();}); // opened by hand: play without sound
