// Lyra in 3D: one fragment shader draws the planet, her face, the rings, the moon and seven small satellites.
// createLyra(canvas).draw(params) is a pure function of its parameters, so the same picture comes out for the same time.
(function (root) {
const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`;
const NOISE = `
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float h3(vec3 p){ p=fract(p*.3183099+vec3(.1,.17,.13)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n1(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n3(p); p=p*2.03+vec3(17.1,3.7,9.2); a*=.5; } return s; }
`;
const FRAG = `#version 300 es
precision highp float; out vec4 o;
uniform vec2 uRes; uniform vec2 uPos; uniform float uScale, uTime, uSpin, uReveal, uEnergy, uAlpha;
uniform vec3 uHead;            // yaw, pitch, roll of the head
uniform vec4 uEye;             // open left, open right, happy left, happy right
uniform vec4 uGaze;            // x, y, pupil size, brow strength
uniform vec4 uBrow;            // height, angle, blush, sparkle in the eyes
uniform vec4 uMouth;           // open, width, smile, roundness
uniform vec2 uLip;             // skew, wave
uniform vec4 uRing;            // tilt, roll, alpha, turn
uniform vec4 uMoon;            // position and radius
uniform vec4 uSat[7];          // position and glow
uniform vec3 uSatCol[7];
${NOISE}
const float D=7.5; const vec3 L=normalize(vec3(-.55,.52,.74));
mat3 rx(float a){ float c=cos(a),s=sin(a); return mat3(1,0,0, 0,c,s, 0,-s,c); }
mat3 ry(float a){ float c=cos(a),s=sin(a); return mat3(c,0,-s, 0,1,0, s,0,c); }
mat3 rz(float a){ float c=cos(a),s=sin(a); return mat3(c,s,0, -s,c,0, 0,0,1); }
vec2 sph(vec3 ro,vec3 rd,vec3 c,float r){ vec3 q=ro-c; float b=dot(q,rd),h=b*b-dot(q,q)+r*r; if(h<0.)return vec2(1e9,-1.); h=sqrt(h); return vec2(-b-h,-b+h); }
const vec3 PLUM=vec3(.115,.032,.115), ROSE=vec3(.84,.18,.33), PINK=vec3(1.,.47,.58), CREAM=vec3(1.,.80,.78), FOAM=vec3(.42,.82,.90), IRIS=vec3(.62,.44,.92), GOLD=vec3(1.,.66,.30);

float ringDens(float r){
  float w=smoothstep(1.34,1.40,r)*smoothstep(2.34,2.26,r);
  float d=.42+.58*n1(r*26.)*(.6+.4*n1(r*71.));
  d*=1.-.93*smoothstep(1.855,1.875,r)*smoothstep(1.955,1.935,r);
  d*=1.-.6*smoothstep(2.12,2.125,r)*smoothstep(2.15,2.145,r);
  d*=mix(.38,1.,smoothstep(1.38,1.60,r));
  return w*d;
}
vec3 ringCol(float r){
  vec3 c=mix(vec3(.30,.62,.78),FOAM,n1(r*14.)); c=mix(c,IRIS,smoothstep(1.93,2.2,r)*.75);
  c=mix(c,vec3(1.,.72,.74),smoothstep(1.62,1.40,r)*.65); c+=GOLD*.7*smoothstep(.012,.0,abs(r-1.80)); return c;
}
vec3 surface(vec3 n, out float vein){
  vec3 q=n; float t=uTime*.045;
  float w=fbm(vec3(q*2.1)+vec3(0,t,0));
  float w2=fbm(q*4.6+vec3(w*2.2,0.,t*1.6));
  float lat=q.y+.20*(w-.5)+.085*(w2-.5);
  float b=.5+.5*sin(lat*15.+1.2*sin(lat*5.3+.7)); float f=n1(lat*21.+3.)*.6+w2*.55;
  vec3 c=mix(vec3(.46,.07,.22),ROSE,smoothstep(.05,.62,b*.62+f*.42));
  c=mix(c,PINK,smoothstep(.52,.98,b*.55+f*.52));
  c=mix(c,CREAM,smoothstep(.80,1.18,b*.55+f*.62)*.85);
  c=mix(c,IRIS*.8,smoothstep(.55,.95,abs(q.y)+.25*(w-.5))*.60);
  // a slow storm
  vec3 s=normalize(vec3(.72,-.42,.55)); float sd=length(q-s); float sw=sin(sd*42.-uTime*.6+atan(q.y-s.y,q.x-s.x)*2.);
  c=mix(c,CREAM*(.86+.14*sw),smoothstep(.24,.05,sd)*.75);
  float r1=1.-abs(2.*fbm(q*3.4+vec3(4.,t,1.))-1.); vein=pow(clamp(r1,0.,1.),22.);
  return c;
}
float ell(vec2 p,vec2 r){ float k=length(p/r); return k*(k-1.)/max(length(p/(r*r)),1e-3); }
float seg(vec2 p,vec2 a,vec2 b){ vec2 q=p-a,d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.)); }
void face(vec3 f, inout vec3 col, inout float glow, float aa){
  if(f.z<.02) return; vec2 u=vec2(atan(f.x,f.z),asin(clamp(f.y,-1.,1.)));
  // blush
  for(int i=0;i<2;i++){ float s=i==0?-1.:1.; vec2 q=u-vec2(s*.555,-.075); col=mix(col,vec3(1.,.36,.47)*clamp(dot(col,vec3(.9)),.12,1.),uBrow.z*.70*exp(-dot(q/vec2(.13,.075),q/vec2(.13,.075)))); }
  for(int i=0;i<2;i++){
    float s=i==0?-1.:1.; float op=i==0?uEye.x:uEye.y; float hp=i==0?uEye.z:uEye.w;
    vec2 c=vec2(s*.305,.135); vec2 q=u-c; vec2 r=vec2(.128,.186)*vec2(1.+.05*(1.-min(op,1.)),max(op,.05));
    // soft socket so the eye sits in the surface
    col*=1.-.30*smoothstep(.09,-.02,ell(q,r+.012))*(1.-hp);
    float d=ell(q,r); float m=smoothstep(aa,-aa,d)*(1.-hp);
    vec2 g=(q-uGaze.xy*vec2(.030,.034))/vec2(.128,.186);
    vec3 e=mix(vec3(.035,.010,.06),vec3(.10,.03,.17),smoothstep(-.9,.9,-g.y));
    float iris=length(g*vec2(1.,.92)-vec2(0.,-.10));
    e=mix(e,mix(vec3(.16,.62,.78),IRIS,smoothstep(.45,-.75,g.y+.2)),smoothstep(.96,.72,iris)*smoothstep(.95,-.95,g.y)*.95);
    e+=FOAM*.55*smoothstep(.16,.0,abs(iris-.80))*smoothstep(.2,-.8,g.y);
    float rays=.5+.5*sin(atan(g.y+.10,g.x)*22.); e+=FOAM*.12*rays*smoothstep(.86,.5,iris)*smoothstep(.1,-.8,g.y);
    e=mix(e,vec3(.015,.004,.03),smoothstep(.02,-.06,iris-.44*uGaze.z));
    float hl=smoothstep(.05,-.05,ell(g-vec2(-.33,.40),vec2(.27,.23))); hl+=.8*smoothstep(.05,-.05,length(g-vec2(.34,-.34))-.12); hl+=.5*smoothstep(.04,-.04,length(g-vec2(.12,.62))-.07);
    vec2 sp=g-vec2(-.33,.40); float star=max(0.,1.-abs(sp.x)*5.)*max(0.,1.-abs(sp.y)*1.5)+max(0.,1.-abs(sp.y)*6.)*max(0.,1.-abs(sp.x)*1.5); hl+=star*uBrow.w*.8;
    e=mix(e,vec3(1.),clamp(hl,0.,1.));
    e*=1.-.55*smoothstep(-.35,1.05,g.y)*(1.-clamp(hl,0.,1.));
    col=mix(col,e,m); glow=max(glow,m);
    // upper lash line
    float ld=abs(d)-.010; float lash=smoothstep(aa,-aa,ld)*smoothstep(-.02,.10*max(op,.3),q.y)*(1.-hp); col=mix(col,vec3(.10,.015,.07),lash);
    // closed happy arc
    vec2 a=q-vec2(0.,-.03); float x=clamp(a.x/.135,-1.,1.); float ay=.105*(1.-x*x)-.03; float ad=length(vec2(a.x-x*.135,(a.y-ay)*mix(.72,1.,1.-abs(x))))-.021; float am=smoothstep(aa,-aa,ad)*hp; col=mix(col,vec3(.10,.015,.07),am); glow=max(glow,am*.7);
    // brow
    vec2 bq=u-vec2(s*.31,.415+uBrow.x*.07); float an=uBrow.y*s; vec2 b1=vec2(-.085*s,-.085*uBrow.y),b2=vec2(.085*s,.085*uBrow.y); float bd=seg(bq-vec2(0.,-.012*pow(abs(bq.x)/.085,2.)),b1,b2)-.0135; col=mix(col,vec3(.24,.03,.12),smoothstep(aa,-aa,bd)*uGaze.w);
  }
  // mouth
  vec2 q=u-vec2(0.,-.165); float wd=.115*uMouth.y; float x=clamp(q.x/wd,-1.,1.); float open=uMouth.x*.105;
  float up=(uMouth.z*.058*x*x-uMouth.z*.022)*(1.-uMouth.w)+uLip.x*.030*x+uLip.y*.015*sin(x*6.3); float shape=pow(max(1.-x*x,0.),mix(.62,.5,uMouth.w)); float lo=up-open*2.*shape*mix(1.,.62,uMouth.w); up+=open*.62*shape*uMouth.w;
  float mid=(up+lo)*.5,hh=(up-lo)*.5; float md=abs(q.x)<=wd?abs(q.y-mid)-hh-.0125:length(vec2(abs(q.x)-wd,q.y-mid))-.0125; float mm=smoothstep(aa,-aa,md);
  vec3 mc=vec3(.16,.015,.075); float tg=smoothstep(.02,-.02,ell(q-vec2(0.,lo+open*.12),vec2(wd*.62,open*.75+.001))); mc=mix(mc,vec3(.95,.30,.40),tg*step(.12,uMouth.x)*smoothstep(.0,-.012,md));
  col=mix(col,mc,mm); glow=max(glow,mm*.55);
}
vec3 shadeSphere(vec3 n,vec3 base,vec3 rimc){ float df=smoothstep(-.12,1.,dot(n,L)); float fr=pow(1.-max(n.z,0.),3.); return base*(.05+1.05*df)+rimc*fr*.55; }
void main(){
  vec2 fr=vec2(gl_FragCoord.x,gl_FragCoord.y); vec2 p=(fr-uPos)/uScale; vec3 ro=vec3(0,0,D),rd=normalize(vec3(p,-D)); float aa=1.3/uScale;
  mat3 H=ry(uHead.x)*rx(-uHead.y)*rz(uHead.z); mat3 A=rz(-.28)*rx(.22); mat3 R=rz(uRing.y)*rx(uRing.x); vec3 rn=R*vec3(0,1,0);
  vec3 col=vec3(0); float al=0.,edgeV=0.; vec2 hs=sph(ro,rd,vec3(0),1.); float tp=1e8;
  // closest approach, for the air around her
  float b=-dot(ro,rd); float cd=length(ro+rd*b); vec3 cp=normalize(ro+rd*b);
  // ring point
  float tr=-dot(ro,rn)/dot(rd,rn); vec3 pr=ro+rd*tr; float rr=length(pr); vec3 rl=transpose(R)*pr; float ang=atan(rl.z,rl.x)+uRing.w; float rd0=0.; vec3 rc=vec3(0);
  if(tr>0.&&rr>1.3&&rr<2.4){
    rd0=ringDens(rr); rc=ringCol(rr); float g=n1(rr*160.)*.35+.75; rc*=g;
    // ice grains that catch the light
    vec2 ce=vec2(floor(rr*46.),floor(ang*rr*30.)); float k=h1(ce.x*13.7+ce.y*3.1); vec2 cf=vec2(fract(rr*46.),fract(ang*rr*30.))-.5; float tw=pow(.5+.5*sin(uTime*(1.+k*3.)+k*40.),6.); rc+=vec3(1.)*step(.955,k)*tw*smoothstep(.45,.0,length(cf))*2.6;
    rc*=.55+.55*abs(dot(rn,L))+.35; vec2 sh=sph(pr,L,vec3(0),1.); float shd=sh.y>0.?1.:0.; float edge=length(cross(pr,L)); shd=dot(pr,L)<0.?smoothstep(1.03,.95,edge):0.; rc*=1.-.88*shd; rd0*=mix(1.,.92,shd);
    rd0*=uRing.z*.92;
  }
  // moon
  vec2 ms=uMoon.w>0.?sph(ro,rd,uMoon.xyz,uMoon.w):vec2(1e9);
  if(hs.y>0.){ tp=hs.x; vec3 n=normalize(ro+rd*tp); float vein; mat3 S=A*ry(uSpin); vec3 base=surface(transpose(S)*n,vein);
    vec3 f=transpose(H)*n; float calm=smoothstep(.62,.95,f.z)*.38; base=mix(base,mix(ROSE,PINK,.55),calm);
    float glow=0.; float ndl=dot(n,L); float df=smoothstep(-.18,1.,ndl);
    // ring shadow on the surface
    float sden=dot(L,rn); float st=-dot(n,rn)/sden; float rs=0.; if(st>0.){ vec3 sp=n+L*st; rs=ringDens(length(sp))*uRing.z; }
    vec3 lit=base*(vec3(.075,.030,.085)+vec3(1.20,1.08,1.04)*df*(1.-.62*rs));
    lit+=base*vec3(.20,.10,.42)*smoothstep(.1,-.7,ndl)*.35;
    lit+=CREAM*.16*pow(max(dot(n,normalize(L+vec3(0,0,1))),0.),26.);
    lit+=FOAM*vein*(1.-.9*smoothstep(.60,.80,f.z))*(.25+1.6*uEnergy)*smoothstep(.65,-.15,ndl)*1.1;
    vec3 fc=vec3(0); vec3 before=lit; vec3 skin=lit; face(f,skin,glow,aa); lit=mix(lit,skin,1.); lit=mix(lit,lit*(.62+.55*df),glow*.7);
    float fre=pow(1.-max(dot(n,-rd),0.),2.6); lit+=mix(vec3(1.,.34,.52),FOAM,smoothstep(-.3,.8,dot(n,normalize(vec3(.75,-.25,.1)))))*fre*(.40+.55*df+.35*smoothstep(.2,.9,dot(n,normalize(vec3(.8,-.35,-.05)))));
    // reveal: the new surface burns in
    float nz=fbm(n*3.2+7.); float rv=smoothstep(uReveal*1.35-.18,uReveal*1.35-.24,nz); lit+=mix(FOAM,CREAM,.4)*3.*smoothstep(.10,.0,abs(nz-(uReveal*1.35-.21)))*step(uReveal,.999); rv=uReveal>.999?1.:rv;
    float edgeA=smoothstep(1.,1.-2.2/uScale,length(cross(ro,rd))/1.0); edgeV=edgeA; col=lit*rv*edgeA; al=rv*edgeA; }
  // air
  float air=exp(-max(cd-1.,0.)*9.)*.42+exp(-max(cd-1.,0.)*2.8)*.13; float side=.30+.70*smoothstep(-.9,.9,dot(cp,L)); vec3 ac=mix(vec3(.62,.24,.80),vec3(1.,.40,.55),side)*air*side*uReveal*(1.+.8*uEnergy);
  col+=ac*(1.-edgeV);
  // moon in front or behind
  if(ms.y>0.&&ms.x<tp){ vec3 n=normalize(ro+rd*ms.x-uMoon.xyz); float c=fbm(n*4.+3.); vec3 mb=mix(vec3(.42,.30,.66),vec3(.86,.76,1.),smoothstep(.25,.75,c)); for(int k=0;k<7;k++){ float a=float(k)*2.4,z=-.1+.95*h1(float(k)+2.); vec3 q=normalize(vec3(cos(a)*sqrt(1.-z*z*.8),sin(a)*sqrt(1.-z*z*.8),z)); float cr=.13+.17*h1(float(k)*3.1+1.); float dq=length(n-q)/cr; mb*=1.-.34*smoothstep(1.,.65,dq); mb+=.13*smoothstep(.14,.0,abs(dq-1.04))*max(dot(normalize(q-n+1e-4),-L),0.); } mb=mix(mb,GOLD,.55*smoothstep(.55,.2,length(n-normalize(vec3(-.3,.5,.8))))); vec3 mcx=shadeSphere(n,mb,IRIS)*uReveal; col=mcx; al=uReveal; tp=ms.x; }
  // ring
  if(rd0>0.){ bool front=tr<tp; if(front){ col=mix(col,rc,rd0*.86); al=al+(1.-al)*rd0*.86; } else { col=col+(1.-al)*rc*rd0*.86; al=al+(1.-al)*rd0*.86; } }
  // satellites
  for(int i=0;i<7;i++){ if(uSat[i].w<=0.) continue; vec3 c=uSat[i].xyz; float r=.050; vec2 h=sph(ro,rd,c,r); float tc=dot(c-ro,rd); float dd=length(cross(c-ro,rd)); bool hid=tc>tp&&hs.y>0.&&hs.x<tc; float on=uSat[i].w; if(!hid){ vec3 sc=uSatCol[i];
      if(h.y>0.){ vec3 n=normalize(ro+rd*h.x-c); vec3 sb=mix(vec3(.80,.82,.92)*(.18+.9*smoothstep(-.1,1.,dot(n,L))),sc*1.25+.25,clamp(on-.15,0.,1.)); col=sb; al=1.; }
      else { float g=(.0045/(dd*dd+.0022))*.42*clamp(on,0.,2.); g*=smoothstep(.75,.0,dd); col+=sc*g; } } }
  col=col/(1.+.16*max(max(col.r,col.g),col.b)); col=pow(max(col,0.),vec3(.90));
  float dn=(h1(dot(fr,vec2(.7548,.5698))+uTime)-.5)/255.; al=clamp(al,0.,1.); o=vec4(clamp(col+dn,0.,1.),al)*uAlpha;
}`;
const SKY = `#version 300 es
precision highp float; out vec4 o; uniform vec2 uRes; uniform float uTime; uniform vec4 uCam; uniform vec2 uHot; uniform float uHotA; uniform vec3 uTint;
${NOISE}
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
vec3 stars(vec2 u,float sc,float thr,float t){ vec2 g=u*sc,i=floor(g),f=fract(g)-.5; float k=h2(i); vec3 c=vec3(0); if(k>thr){ vec2 off=(vec2(h2(i+7.),h2(i+19.))-.5)*.7; float d=length(f-off); float m=(k-thr)/(1.-thr); float tw=.72+.28*sin(t*(1.+3.*h2(i+3.))+k*60.); float s=.0011*sc*.045*(1.+6.*m*m*m); c=mix(vec3(.72,.82,1.),vec3(1.,.82,.80),h2(i+41.))*tw*(s/(d*d+.0006*sc*.02))*smoothstep(.5,.1,d); } return c; }
void main(){ vec2 u=(gl_FragCoord.xy-.5*uRes)/uRes.y; vec2 v=u*uCam.z+uCam.xy; float t=uTime*.012;
  float a=fbm(vec3(v*1.35,t)); float b=fbm(vec3(v*2.4+a*1.6,t*1.4+4.)); float c=fbm(vec3(v*4.8+b*1.2,8.-t));
  vec3 col=mix(vec3(.012,.008,.026),vec3(.050,.026,.095),smoothstep(.25,.85,a)); col+=uTint*.78*pow(smoothstep(.42,.98,b*.72+a*.36),2.)*1.0; col+=vec3(.030,.16,.24)*pow(smoothstep(.45,.95,c*.62+(1.-a)*.40),2.)*.95; col*=.62+.62*c;
  col+=stars(v,46.,.965,uTime)*.85; col+=stars(v*1.03+3.,24.,.972,uTime)*.95; col+=stars(v*1.10+9.,11.,.982,uTime)*.9;
  vec2 hq=u-uHot; col+=uTint*uHotA*exp(-dot(hq,hq)*5.); col*=1.-.42*smoothstep(.45,1.05,length(u*vec2(.86,1.)));
  col=pow(max(col,0.),vec3(.88)); col+=(h2(gl_FragCoord.xy+fract(uTime)*91.)-.5)/170.; o=vec4(col,1.); }`;

function program(gl, frag) {
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, frag)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const loc = {}; return { p, u: (n) => (n in loc ? loc[n] : (loc[n] = gl.getUniformLocation(p, n))) };
}
const SAT = [[.92,.44,.57],[.96,.76,.47],[.61,.81,.85],[.77,.65,.91],[.55,.86,.62],[.45,.70,1.],[1.,.62,.78]];
const REST = { pos:[0,0], scale:200, time:0, spin:0, reveal:1, energy:0, alpha:1, head:[0,0,0], eye:[1,1,0,0], gaze:[0,0,1,.9], brow:[0,0,.7,0], mouth:[0,1,1,0], lip:[0,0], ring:[.27,-.26,1,0], moon:[1.75,1.02,-.4,.17], sats:null };
function createLyra(canvas, opts) {
  const gl = canvas.getContext('webgl2', Object.assign({ alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true }, opts)); if (!gl) return null;
  const P = program(gl, FRAG);
  return { gl, draw(s) { s = Object.assign({}, REST, s); const w = canvas.width, h = canvas.height; gl.viewport(0,0,w,h); gl.useProgram(P.p); const u = P.u; gl.uniform2f(u('uRes'),w,h); gl.uniform2f(u('uPos'),w/2+s.pos[0],h/2+s.pos[1]);
    for (const [k,v] of [['uScale',s.scale],['uTime',s.time],['uSpin',s.spin],['uReveal',s.reveal],['uEnergy',s.energy],['uAlpha',s.alpha]]) gl.uniform1f(u(k),v);
    gl.uniform3fv(u('uHead'),s.head); for (const [k,v] of [['uEye',s.eye],['uGaze',s.gaze],['uBrow',s.brow],['uMouth',s.mouth],['uRing',s.ring],['uMoon',s.moon]]) gl.uniform4fv(u(k),v);
    gl.uniform2fv(u('uLip'),s.lip); gl.uniform4fv(u('uSat'), new Float32Array(s.sats ? s.sats.flat() : new Array(28).fill(0))); gl.uniform3fv(u('uSatCol'), new Float32Array(SAT.flat())); gl.drawArrays(gl.TRIANGLES,0,3); } };
}
function createSky(canvas) { const gl = canvas.getContext('webgl2', { alpha:false, antialias:false, preserveDrawingBuffer:true }); const P = program(gl, SKY);
  return { draw(s) { gl.viewport(0,0,canvas.width,canvas.height); gl.useProgram(P.p); gl.uniform2f(P.u('uRes'),canvas.width,canvas.height); gl.uniform1f(P.u('uTime'),s.time); gl.uniform4fv(P.u('uCam'),s.cam); gl.uniform2fv(P.u('uHot'),s.hot||[0,0]); gl.uniform1f(P.u('uHotA'),s.hotA||0); gl.uniform3fv(P.u('uTint'),s.tint||[.36,.12,.34]); gl.drawArrays(gl.TRIANGLES,0,3); } }; }
root.Lyra3D = { createLyra, createSky, SAT, REST };
})(typeof window !== 'undefined' ? window : globalThis);
