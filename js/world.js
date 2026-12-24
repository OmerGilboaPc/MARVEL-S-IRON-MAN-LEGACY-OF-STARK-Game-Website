/* The living backdrop: a procedural city under a raymarched cloud deck.
   Plain WebGL2, no libraries, so index.html also works by double-click. */
(function () {
  "use strict";
  const CELL = 64, N = 44, PERIOD = CELL * N, HALF = PERIOD / 2;
  const FAR = 6000, NEAR = 1;
  const CLOUD_LO = 290, CLOUD_HI = 430;
  const TITLE_Z = -620;

  /* One camera pose per page section. y in metres, angles in degrees. */
  const POSES = [
    { y: 492, pitch: -.6, speed: 0,  white: 0, fov: 46 }, // above the cloud
    { y: 372, pitch: -6,  speed: 0,  white: 1, fov: 52 }, // inside it
    { y: 236, pitch: -13, speed: 34, white: 0, fov: 58 }, // skyline
    { y: 112, pitch: -3,  speed: 46, white: 0, fov: 62 }, // rooftops
    { y: 7,   pitch: 9,  speed: 9,  white: 0, fov: 66 }  // street
  ];

  /* Towers tall enough to break the cloud: [x, z, height, width] */
  const GIANTS = [
    [-416, -864, 560, 40], [480, -736, 536, 38], [-288, -416, 470, 34],
    [736, -1120, 590, 42], [-800, -1184, 610, 42], [288, -1184, 545, 36],
    [352, -352, 452, 32], [-1056, -800, 520, 38], [1056, -864, 505, 36], [-96, -1312, 580, 40]
  ];

  const COMMON = `#version 300 es
  precision highp float; precision highp sampler3D;
  uniform vec3 uCam; uniform float uAbove, uTime;
  const vec3 SUN = normalize(vec3(.16,.085,-1.));
  float h11(float p){p=fract(p*.1031);p*=p+33.33;return fract(p*(p+p));}
  float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  vec3 sky(vec3 d){
    float e=max(d.y,0.), s=max(dot(d,SUN),0.);
    vec3 a=mix(vec3(.66,.235,.085),vec3(.33,.125,.135),smoothstep(0.,.10,e));
    a=mix(a,vec3(.085,.075,.185),smoothstep(.07,.27,e));
    a=mix(a,vec3(.014,.024,.080),smoothstep(.22,.62,e));
    a*=.50+.62*pow(s,4.);
    a+=vec3(.95,.36,.11)*pow(s,30.)*.55+vec3(2.6,1.4,.7)*pow(s,1400.)*2.;
    vec3 b=mix(vec3(.030,.056,.110),vec3(.012,.022,.050),smoothstep(0.,.4,e));
    b+=vec3(1.05,.40,.13)*pow(s,34.)*.75*exp(-e*7.)+vec3(.22,.085,.075)*pow(s,7.)*exp(-e*8.)*.6;
    return mix(b,a,uAbove);
  }
  vec3 haze(vec3 c,vec3 d,float t){
    float k=mix(1.-exp(-pow(t/760.,1.4)),1.-exp(-t/3800.),uAbove);
    return mix(c,sky(normalize(vec3(d.x,max(d.y,.0)*.5+.01,d.z))),k);
  }`;

  const CITY_V = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 p; layout(location=1) in vec3 n;
  layout(location=2) in vec4 a; layout(location=3) in vec4 b;
  uniform mat4 uVP; uniform vec3 uCam; uniform float uOff;
  out vec3 vW,vL; flat out vec3 vN,vS; flat out vec2 vK;
  void main(){
    vec2 c=a.xz+vec2(0.,uOff);
    c=mod(c-uCam.xz+${HALF}.,${PERIOD}.)-${HALF}.+uCam.xz;
    vL=p*b.xyz; vW=vec3(c.x,a.y,c.y)+vL; vN=n; vS=b.xyz; vK=vec2(a.w,b.w);
    gl_Position=uVP*vec4(vW,1.);
  }`;
  const CITY_F = COMMON + `
  in vec3 vW,vL; flat in vec3 vN,vS; flat in vec2 vK; out vec4 o;
  void main(){
    vec3 v=vW-uCam; float t=length(v); v/=t;
    float seed=vK.x; vec3 n=vN;
    vec3 tint=mix(vec3(.030,.040,.060),vec3(.075,.066,.066),h11(seed*7.1));
    vec3 c=tint*mix(vec3(.55,.75,1.2),vec3(1.5,1.2,1.4),uAbove)*(.55+.45*n.y);
    c+=tint*vec3(3.6,1.7,.8)*max(dot(n,SUN),0.)*mix(.5,2.4,uAbove);
    vec3 r=reflect(v,n); float fr=pow(1.-abs(dot(v,n)),4.);
    if(n.y<.5){
      vec2 u=vec2(abs(n.x)>.5?vL.z+vS.z*.5:vL.x+vS.x*.5,vW.y);
      float st=h11(seed*3.7);
      vec2 g=st<.4?vec2(1.7,3.5):st<.7?vec2(1.15,3.5):vec2(2.9,3.9);
      vec2 q=u/g+vec2(abs(n.x)>.5?31.:0.,0.), id=floor(q), f=fract(q), w=fwidth(q);
      float far=smoothstep(.30,.95,max(w.x,w.y));
      vec2 e=max(w*.7,vec2(.012)), lo=vec2(.13,.24), hi=vec2(.87,.84);
      vec2 m=smoothstep(lo-e,lo+e,f)*(1.-smoothstep(hi-e,hi+e,f));
      float pane=mix(m.x*m.y,.42,far);
      float busy=.05+.24*h11(seed*5.3);
      float room=floor(id.x/3.);
      float lit=step(h21(vec2(room,id.y)+seed*91.),busy)*step(h21(id+seed*31.),.8)+step(h21(vec2(id.y,seed*57.)),.045);
      float litFar=step(h21(vec2(floor(id.x/4.),id.y)+seed*17.),busy)+step(h21(vec2(id.y,seed*57.)),.045);
      float on=min(mix(lit,litFar,far),1.);
      float hue=h21(vec2(room,id.y)*1.7+seed*13.), pw=h21(vec2(room,id.y)+4.);
      vec3 lamp=mix(vec3(1.,.50,.17),vec3(1.,.72,.42),pw); lamp=mix(lamp,vec3(.50,.68,1.),step(.84,hue));
      lamp*=.30+1.25*pw*pw;
      lamp*=mix(.35+.9*smoothstep(.1,.85,f.y)-.35*step(h21(id*3.1),.3)*step(f.x,.5),.8,far); // ceiling light, half-drawn blind
      vec3 refl=sky(vec3(r.x,abs(r.y)*.6,r.z))*(.16+.84*fr);
      float pier=st>.7?1.:.75+.25*smoothstep(.0,.1,abs(fract(q.x/4.)-.5));
      c=mix(c*pier,c*.22+refl,pane*.9);
      c+=lamp*pane*on*mix(1.25,.40,uAbove);
      float shop=smoothstep(.6,1.,vW.y)*(1.-smoothstep(4.2,4.8,vW.y));
      float bay=floor(u.x/5.); float open=step(h21(vec2(bay,seed*77.)),.6);
      float fr2=smoothstep(.0,.05,fract(u.x/5.)-.04)*(1.-smoothstep(.92,.97,fract(u.x/5.)));
      c=mix(c,mix(vec3(1.3,.70,.30),vec3(.65,.85,1.1),step(.75,h21(vec2(bay,seed))))*open*fr2*(.6+.9*vW.y/4.5),shop*.8*(1.-smoothstep(.5,1.5,w.y)));
      c+=vec3(1.,.42,.14)*exp(-vW.y/9.)*.10*(1.-pane*.6);
    } else c+=sky(vec3(0,1,0))*.10;
    if(vK.y>1.5){ // aircraft beacon
      c+=vec3(2.6,.10,.04)*(.35+.65*smoothstep(.2,.9,sin(uTime*1.7+seed*40.)))*step(vS.y-2.2,vL.y);
    }
    o=vec4(haze(c,v,t),1.);
  }`;

  const GROUND_V = `#version 300 es
  precision highp float; layout(location=0) in vec3 p; layout(location=1) in vec3 n;
  uniform mat4 uVP; uniform vec3 uCam; out vec3 vW;
  void main(){vW=vec3(uCam.x+p.x*${PERIOD}.,0.,uCam.z+p.z*${PERIOD}.);gl_Position=uVP*vec4(vW,1.);}`;
  const GROUND_F = COMMON + `
  uniform float uOff; in vec3 vW; out vec4 o;
  vec3 lane(vec2 s,float t,vec2 id){ // s.x across the street, s.y along it
    vec3 c=vec3(0); float sd=sign(s.x), l=abs(s.x);
    for(int i=0;i<2;i++){
      float cx=2.3+float(i)*3., k=h21(id+float(i)*7.+sd*3.);
      float z=s.y*sd+t*(11.+5.*k)+k*90.; float cell=floor(z/21.);
      float here=step(h21(vec2(cell,k*50.)),.62); float f=mod(z,21.)-10.;
      float w=exp(-pow((l-cx)/.9,2.));
      vec3 col=sd>0.?vec3(1.5,.10,.05):vec3(1.5,1.2,.85);
      c+=col*here*w*(exp(-f*f/2.)*1.5+exp(-max(f,0.)/4.)*step(0.,f)*.28);
    }
    return c;
  }
  void main(){
    vec3 v=vW-uCam; float t=length(v); v/=t;
    vec2 q=vW.xz-vec2(0.,uOff); vec2 s=mod(q+32.,64.)-32.; vec2 id=floor((q+32.)/64.);
    vec2 a=abs(s); float rx=1.-smoothstep(7.6,8.,a.x), rz=1.-smoothstep(7.6,8.,a.y);
    float road=max(rx,rz);
    vec3 c=mix(vec3(.030,.030,.036),vec3(.009,.011,.016),road);
    float fw=fwidth(q.x)+fwidth(q.y);
    float dash=step(.5,fract(q.y/9.))*(1.-smoothstep(.08,.16+fw,abs(a.x-3.8)))*rx*(1.-rz);
    c+=vec3(.16)*dash*exp(-fw*2.);
    float lamp=exp(-(pow(a.x-9.,2.)+pow(mod(q.y+16.,32.)-16.,2.))/34.)+exp(-(pow(a.y-9.,2.)+pow(mod(q.x+16.,32.)-16.,2.))/34.);
    c+=vec3(1.,.48,.17)*lamp*.42;
    c+=lane(s,uTime,vec2(id.x,1.))*rx*(1.-rz)+lane(s.yx,uTime,vec2(id.y,2.))*rz*(1.-rx);
    vec3 n=normalize(vec3(sin(q.x*1.9+sin(q.y*.7))*.02,1.,sin(q.y*1.3+q.x)*.05));
    vec3 r=reflect(v,n); float fr=pow(1.-max(-v.y,0.),5.);
    c+=sky(vec3(r.x,abs(r.y)*.5,r.z))*fr*mix(.25,.85,road);
    o=vec4(haze(c,v,t),1.);
  }`;

  const TITLE_V = `#version 300 es
  precision highp float; layout(location=0) in vec2 p;
  uniform mat4 uVP; uniform vec3 uPos; uniform vec2 uSize; uniform float uLayers,uDepth;
  out vec2 vU; out vec3 vW; flat out float vZ;
  void main(){float k=float(gl_InstanceID)/(uLayers-1.);vZ=k;vU=vec2(p.x+.5,p.y);
    vW=uPos+vec3(p.x*uSize.x,p.y*uSize.y,(k-1.)*uDepth);gl_Position=uVP*vec4(vW,1.);}`;
  const TITLE_F = COMMON + `
  uniform sampler2D uTex; in vec2 vU; in vec3 vW; flat in float vZ; out vec4 o;
  void main(){
    float a=texture(uTex,vec2(vU.x,1.-vU.y)).r; if(a<.08)discard;
    vec3 v=vW-uCam; float t=length(v); v/=t; vec3 c;
    if(vZ>.999){
      vec3 lo=vec3(.74,.27,.12), hi=vec3(.80,.75,.82);
      c=mix(lo,hi,smoothstep(.02,.70,vU.y))*mix(1.,.80,smoothstep(.7,1.,vU.y));
    } else c=mix(vec3(1.25,.42,.12),vec3(.055,.030,.055),smoothstep(0.,.55,vZ));
    o=vec4(c,a);
  }`;

  const QUAD_V = `#version 300 es
  out vec2 uv; void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}`;

  const CLOUD_F = COMMON + `
  uniform sampler2D uDepth; uniform sampler3D uNoise; uniform mat3 uBasis; uniform vec2 uTan; uniform float uOff;
  in vec2 uv; out vec4 o;
  const float LO=${CLOUD_LO}.,HI=${CLOUD_HI}.;
  float dens(vec3 p,bool fine){
    float h=(p.y-LO)/(HI-LO); if(h<0.||h>1.)return 0.;
    p.z-=uOff; p.x+=uTime*3.;
    vec2 a=texture(uNoise,p*vec3(1./1500.,1./900.,1./1500.)).rg;
    vec2 b=texture(uNoise,p/410.+.37).rg;
    float s=a.g*.62+a.r*.22+b.g*.36;
    if(fine){vec2 c=texture(uNoise,(p+vec3(0,uTime*2.,0))/112.).rg; s-=(1.-c.g)*.17;}
    float cover=mix(.16,.98,pow(h,1.25));
    return smoothstep(0.,.20,s-cover)*smoothstep(0.,.10,h);
  }
  void main(){
    vec3 d=normalize(uBasis*vec3((uv*2.-1.)*uTan,1.));
    float z=texture(uDepth,uv).r;
    float lin=${2 * NEAR * FAR}./(${FAR + NEAR}.-(z*2.-1.)*${FAR - NEAR}.);
    float maxT=z>=1.?9000.:lin/dot(d,uBasis[2]);
    float t0=0.,t1=maxT;
    if(abs(d.y)<1e-4)d.y=1e-4;
    float ta=(LO-uCam.y)/d.y,tb=(HI-uCam.y)/d.y;
    t0=max(t0,min(ta,tb)); t1=min(t1,max(ta,tb));
    vec3 col=vec3(0); float T=1., wt=0., ws=0.;
    if(t1>t0){
      float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      float t=t0; float st=clamp(t0*.024,6.,70.); t+=st*j;
      float mu=max(dot(d,SUN),0.);
      float ph=.55+1.5*pow(mu,6.)+2.2*pow(mu,40.);
      for(int i=0;i<STEPS;i++){
        if(t>t1||T<.02)break;
        vec3 p=uCam+d*t; float q=dens(p,t<2600.);
        st=clamp(t*.024,6.,70.);
        if(q>.01){
          float h=(p.y-LO)/(HI-LO);
          float sh=dens(p+SUN*26.+vec3(0,9,0),false)*1.3+dens(p+SUN*78.+vec3(0,26,0),false)*1.5;
          float li=exp(-sh*1.25)*smoothstep(.16,.7,h);
          vec3 amb=mix(vec3(.022,.038,.078),vec3(.115,.092,.175),smoothstep(.05,.9,h));
          amb+=vec3(.06,.026,.012)*(1.-smoothstep(0.,.35,h))*.5;
          vec3 c=amb+vec3(1.10,.44,.20)*li*ph*(.55+.45*(1.-q*.6));
          float al=1.-exp(-q*st*.030);
          col+=c*al*T; ws+=al*T; wt+=t*al*T; T*=1.-al;
        }
        t+=st;
      }
    }
    float a=1.-T;
    if(ws>0.){
      float m=wt/ws, k=1.-exp(-pow(m/3300.,1.5));
      if(uAbove<.5)k=1.-exp(-m/1500.);
      col=mix(col,sky(normalize(vec3(d.x,.015,d.z)))*a,k);
    }
    o=vec4(col,a);
  }`;

  const COMP_F = `#version 300 es
  precision highp float; uniform sampler2D uA,uB; uniform vec2 uPx; in vec2 uv; out vec4 o;
  void main(){
    vec4 c=texture(uB,uv)*.4;
    c+=(texture(uB,uv+uPx*vec2(.8,.8))+texture(uB,uv+uPx*vec2(-.8,.8))+texture(uB,uv+uPx*vec2(.8,-.8))+texture(uB,uv+uPx*vec2(-.8,-.8)))*.15;
    o=vec4(texture(uA,uv).rgb*(1.-c.a)+c.rgb,1.);
  }`;
  const DOWN_F = `#version 300 es
  precision highp float; uniform sampler2D uA; uniform vec2 uPx; uniform float uCut; in vec2 uv; out vec4 o;
  void main(){
    vec3 c=vec3(0);
    for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
      float w=(x==0?2.:1.)*(y==0?2.:1.)/16.; c+=min(texture(uA,uv+vec2(x,y)*uPx*1.5).rgb,vec3(8.))*w;}
    float l=max(c.r,max(c.g,c.b)); o=vec4(c*max(l-uCut,0.)/max(l,1e-3),1.);
  }`;
  const TRAIL_V = `#version 300 es
  precision highp float; layout(location=0) in vec3 p; layout(location=1) in vec3 k; uniform mat4 uVP; out vec3 vK;
  void main(){vK=k;gl_Position=uVP*vec4(p,1.);}`;
  const TRAIL_F = `#version 300 es
  precision highp float; in vec3 vK; out vec4 o;
  void main(){
    float e; if(vK.z>.5){float r=length(vK.xy);e=exp(-r*r*26.)*3.+exp(-r*5.)*.45*max(1.-r,0.);o=vec4(vec3(1.,.86,.7)*e*2.2,1.);}
    else{e=1.-vK.x*vK.x;o=vec4(mix(vec3(.75,.32,.16),vec3(1.7,1.2,.85),pow(vK.y,5.))*e*vK.y*vK.y,1.);}
  }`;
  const FINAL_F = `#version 300 es
  precision highp float; precision highp sampler3D;
  uniform sampler2D uA,uB0,uB1,uB2; uniform sampler3D uNoise; uniform float uWhite,uTime,uSpeed,uAsp; in vec2 uv; out vec4 o;
  vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){
    vec2 q=uv-.5; vec3 c=texture(uA,uv).rgb;
    if(uSpeed>.01){vec3 s=c; for(int i=1;i<7;i++)s+=texture(uA,.5+q*(1.-float(i)*.012*uSpeed*dot(q,q)*4.)).rgb; c=s/7.;}
    c+=texture(uB0,uv).rgb*.20+texture(uB1,uv).rgb*.17+texture(uB2,uv).rgb*.14;
    c*=1.-dot(q,q)*.62;
    c=pow(aces(c*1.25),vec3(1./2.2));
    if(uWhite>.001){
      vec2 a=q*vec2(uAsp,1.);
      float n=texture(uNoise,vec3(a*.42+vec2(0,uTime*.012),uTime*.006)).g*.6+texture(uNoise,vec3(a*1.1+vec2(.3,uTime*.03),.4+uTime*.01)).g*.4;
      vec3 w=mix(vec3(.80,.79,.84),vec3(.985,.955,.93),smoothstep(.3,.8,n+uv.y*.22));
      float k=smoothstep(0.,1.,clamp(uWhite*1.5-(1.-n)*.5,0.,1.));
      c=mix(c,w,k);
    }
    float g=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453);
    o=vec4(c+(g-.5)*.022,1.);
  }`;

  /* ---------- small helpers ---------- */
  const rad = Math.PI / 180;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }

  function noiseVolume() {
    const S = 48, out = new Uint8Array(S * S * S * 2), rnd = rng(7);
    const worley = f => { const p = new Float32Array(f * f * f * 3).map(rnd); return (x, y, z) => {
      const X = x * f, Y = y * f, Z = z * f, ix = X | 0, iy = Y | 0, iz = Z | 0; let m = 9;
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
        const i = (((iz + c + f) % f) * f * f + ((iy + b + f) % f) * f + (ix + a + f) % f) * 3;
        const dx = ix + a + p[i] - X, dy = iy + b + p[i + 1] - Y, dz = iz + c + p[i + 2] - Z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; }
      return 1 - Math.min(1, Math.sqrt(m)); }; };
    const value = f => { const p = new Float32Array(f * f * f).map(rnd); return (x, y, z) => {
      const X = x * f, Y = y * f, Z = z * f, i = X | 0, j = Y | 0, k = Z | 0, s = t => t * t * (3 - 2 * t), u = s(X - i), v = s(Y - j), w = s(Z - k);
      const g = (a, b, c) => p[((k + c) % f) * f * f + ((j + b) % f) * f + (i + a) % f];
      return lerp(lerp(lerp(g(0, 0, 0), g(1, 0, 0), u), lerp(g(0, 1, 0), g(1, 1, 0), u), v), lerp(lerp(g(0, 0, 1), g(1, 0, 1), u), lerp(g(0, 1, 1), g(1, 1, 1), u), v), w); }; };
    const w1 = worley(4), w2 = worley(9), v1 = value(4), v2 = value(8), v3 = value(16);
    let q = 0;
    for (let z = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const a = x / S, b = y / S, c = z / S;
      out[q++] = 255 * (v1(a, b, c) * .55 + v2(a, b, c) * .3 + v3(a, b, c) * .15);
      out[q++] = 255 * clamp(w1(a, b, c) * .72 + w2(a, b, c) * .4, 0, 1);
    }
    return { S, out };
  }

  function buildCity() {
    const r = rng(1939), inst = [], cells = new Array(N * N);
    const push = (cell, x, z, y0, sx, sy, sz, seed, kind) => { inst.push(x, y0, z, seed, sx, sy, sz, kind); cell.push([x, z, y0, sx, sy, sz]); };
    const giant = {}; GIANTS.forEach(g => { giant[Math.floor(g[0] / CELL) + "," + Math.floor(g[1] / CELL)] = g; });
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const cx = i - N / 2, cz = j - N / 2, x = (cx + .5) * CELL, z = (cz + .5) * CELL, cell = cells[j * N + i] = [];
      const g = giant[cx + "," + cz], s = r();
      if (g) {
        const w = g[3], h = g[2];
        push(cell, x, z, 0, w + 4, 60, w + 4, s, 0);
        push(cell, x, z, 60, w, h * .72 - 60, w, s, 0);
        push(cell, x, z, h * .72, w * .74, h * .17, w * .74, s, 0);
        push(cell, x, z, h * .89, w * .46, h * .11, w * .46, s, 0);
        push(cell, x, z, h, 2, h * .11, 2, s, 2);
        continue;
      }
      const d = .5 + .5 * Math.sin(i * .43 + 1) * Math.cos(j * .37), tall = Math.pow(r(), 1.7);
      const h = 34 + d * 74 + tall * 138;
      if (r() < .3) { // four small buildings on one block
        for (const a of [-1, 1]) for (const b of [-1, 1]) { const w = 17 + r() * 3, k = h * (.3 + r() * .5); push(cell, x + a * 10.5, z + b * 10.5, 0, w, k, w, r(), 0); }
      } else {
        const w = 33 + r() * 9, e = 33 + r() * 9;
        if (r() < .55) {
          const k = .45 + r() * .3; push(cell, x, z, 0, w, h * k, e, s, 0); push(cell, x, z, h * k, w * .72, h * (1 - k), e * .72, s, 0);
          if (h > 150) push(cell, x, z, h, 1.4, 20 + r() * 22, 1.4, s, 2);
        } else push(cell, x, z, 0, w, h, e, s, 0);
        push(cell, x + (r() - .5) * 8, z + (r() - .5) * 8, h, 8, 4.5, 7, s, 0);
      }
    }
    return { data: new Float32Array(inst), cells };
  }

  /* ---------- world ---------- */
  function create(canvas, opts) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!gl || !gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return null;
    gl.getExtension("OES_texture_float_linear");
    const lowPower = matchMedia("(pointer: coarse)").matches;
    const steps = lowPower ? 44 : 72;

    function program(v, f) {
      const p = gl.createProgram();
      [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([t, s]) => {
        const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
        gl.attachShader(p, sh);
      });
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    }
    const P = {
      city: program(CITY_V, CITY_F), ground: program(GROUND_V, GROUND_F), title: program(TITLE_V, TITLE_F),
      cloud: program(QUAD_V, CLOUD_F.replace("STEPS", steps)), comp: program(QUAD_V, COMP_F), down: program(QUAD_V, DOWN_F),
      sky: program(QUAD_V, COMMON + `uniform mat3 uBasis;uniform vec2 uTan;in vec2 uv;out vec4 o;void main(){o=vec4(sky(normalize(uBasis*vec3((uv*2.-1.)*uTan,1.))),1.);}`),
      trail: program(TRAIL_V, TRAIL_F), final: program(QUAD_V, FINAL_F)
    };

    /* geometry */
    const buf = (data, usage) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW); return b; };
    const attr = (i, n, stride, off, div) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, off); if (div) gl.vertexAttribDivisor(i, div); };
    const cube = [];
    [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]].forEach(n => {
      const u = n[1] ? [1, 0, 0] : [0, 1, 0], w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
      [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => {
        for (let k = 0; k < 3; k++) cube.push((n[k] + u[k] * a + w[k] * b) * .5 + (k === 1 ? .5 : 0)); cube.push(...n);
      });
    });
    const city = buildCity(), count = city.data.length / 8;
    const vaoCity = gl.createVertexArray(); gl.bindVertexArray(vaoCity);
    buf(new Float32Array(cube)); attr(0, 3, 24, 0); attr(1, 3, 24, 12);
    buf(city.data); attr(2, 4, 32, 0, 1); attr(3, 4, 32, 16, 1);
    const vaoGround = gl.createVertexArray(); gl.bindVertexArray(vaoGround);
    buf(new Float32Array([-.5, 0, -.5, .5, 0, -.5, .5, 0, .5, -.5, 0, -.5, .5, 0, .5, -.5, 0, .5])); attr(0, 3, 12, 0);
    const vaoTitle = gl.createVertexArray(); gl.bindVertexArray(vaoTitle);
    buf(new Float32Array([-.5, 0, .5, 0, .5, 1, -.5, 0, .5, 1, -.5, 1])); attr(0, 2, 8, 0);
    const TN = 64, trailData = new Float32Array((TN * 2 + 6) * 6);
    const vaoTrail = gl.createVertexArray(); gl.bindVertexArray(vaoTrail);
    const trailBuf = buf(trailData, gl.DYNAMIC_DRAW); attr(0, 3, 24, 0); attr(1, 3, 24, 12);
    const vaoNone = gl.createVertexArray();

    /* textures */
    const vol = noiseVolume(), noiseTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_3D, noiseTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, vol.S, vol.S, vol.S, 0, gl.RG, gl.UNSIGNED_BYTE, vol.out);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR));
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R].forEach(k => gl.texParameteri(gl.TEXTURE_3D, k, gl.REPEAT));

    const titleTex = gl.createTexture(); let titleAspect = 0, titleStacked = null;
    function drawTitle(stacked) {
      if (titleStacked === stacked) return; titleStacked = stacked;
      const c = document.createElement("canvas"), x = c.getContext("2d");
      const lines = stacked ? ["IRON", "MAN"] : ["IRON MAN"], H = stacked ? 1000 : 1400;
      const font = `900 ${H}px "Saira"`;
      const setup = () => { x.font = font; if ("fontStretch" in x) x.fontStretch = stacked ? "condensed" : "ultra-condensed"; x.textBaseline = "alphabetic"; };
      setup();
      const ms = lines.map(l => x.measureText(l)), cap = x.measureText("I").actualBoundingBoxAscent;
      const wid = Math.max(...ms.map(m => m.actualBoundingBoxRight + m.actualBoundingBoxLeft)), gap = cap * .13, pad = 12;
      c.width = Math.ceil(wid + pad * 2); c.height = Math.ceil(cap * lines.length + gap * (lines.length - 1) + pad * 2 + cap * .02);
      setup(); x.fillStyle = "#000"; x.fillRect(0, 0, c.width, c.height); x.fillStyle = "#fff";
      lines.forEach((l, i) => { // justify every line to the same width
        const m = ms[i], w = m.actualBoundingBoxRight + m.actualBoundingBoxLeft;
        x.save(); x.translate(pad, pad + cap * (i + 1) + gap * i); x.scale(wid / w, 1); x.fillText(l, m.actualBoundingBoxLeft, 0); x.restore();
      });
      titleAspect = c.width / c.height;
      gl.bindTexture(gl.TEXTURE_2D, titleTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
    }

    /* render targets */
    let W = 0, H = 0, T = null, scale = opts.quality || Math.min(devicePixelRatio || 1, lowPower ? 1 : 1.5);
    const tex = (w, h, i, f, t, filt) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, i, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return x; };
    const target = (w, h, depth) => { w = Math.max(1, w | 0); h = Math.max(1, h | 0); const fb = gl.createFramebuffer(), t = tex(w, h, gl.RGBA16F, 0, 0, gl.LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); return { fb, t, w, h }; };
    function resize() {
      const w = Math.max(2, Math.round(canvas.clientWidth * scale)), h = Math.max(2, Math.round(canvas.clientHeight * scale));
      if (w === W && h === H) return; W = canvas.width = w; H = canvas.height = h;
      if (T) { [T.scene, T.cloud, T.hdr, T.b0, T.b1, T.b2].forEach(x => { gl.deleteFramebuffer(x.fb); gl.deleteTexture(x.t); }); gl.deleteTexture(T.depth); gl.deleteFramebuffer(T.ms); T.rb.forEach(r => gl.deleteRenderbuffer(r)); }
      const depth = tex(w, h, gl.DEPTH_COMPONENT24, 0, 0, gl.NEAREST), ms = gl.createFramebuffer(), rb = [gl.createRenderbuffer(), gl.createRenderbuffer()];
      const samples = Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)[0] || 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb[0]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb[0]);
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb[1]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb[1]);
      T = { depth, ms, rb, scene: target(w, h, depth), cloud: target(w / 2, h / 2), hdr: target(w, h, depth), b0: target(w / 4, h / 4), b1: target(w / 10, h / 10), b2: target(w / 28, h / 28) };
    }

    /* state */
    const S = { p: 0, goal: 0, px: 0, py: 0, mx: 0, my: 0, off: 0, time: opts.startTime || 0, paused: false, still: !!opts.still, speed: 0,
      fly: null, flash: 0, flashDir: 0, onFlash: null, cam: { x: 0, y: 492, z: 0, yaw: 0, pitch: 0, roll: 0, fov: 46 }, white: 0 };

    function poseAt(p) {
      const i = clamp(Math.floor(p), 0, POSES.length - 2), f = clamp(p - i, 0, 1), a = POSES[i], b = POSES[i + 1], s = smooth(0, 1, f), o = {};
      for (const k in a) o[k] = lerp(a[k], b[k], s);
      if (b.white > a.white) o.white = smooth(.30, .68, f);
      if (a.white > b.white) o.white = 1 - smooth(.40, .80, f);
      return o;
    }
    function flyer(t, c) { // a point of light looping through frame
      return [c[0] + Math.sin(t * .62) * c[3], c[1] + Math.sin(t * 1.24 + .7) * c[4] + Math.sin(t * .31) * c[4] * .5, c[2] + Math.cos(t * .62) * c[5]];
    }
    function collide(c) {
      const x = c.x, z = c.z - S.off, i = Math.floor(x / CELL), j = Math.floor(z / CELL), w = v => ((v + N / 2) % N + N) % N, m = 2.5;
      for (const b of city.cells[w(j) * N + w(i)]) {
        const lx = x - i * CELL - CELL / 2 - (b[0] - Math.floor(b[0] / CELL) * CELL - CELL / 2), lz = z - j * CELL - CELL / 2 - (b[1] - Math.floor(b[1] / CELL) * CELL - CELL / 2);
        const ex = b[3] / 2 + m - Math.abs(lx), ez = b[5] / 2 + m - Math.abs(lz), top = b[2] + b[4] + m - c.y;
        if (ex > 0 && ez > 0 && top > 0 && c.y > b[2] - m) {
          if (top < ex && top < ez) c.y += top; else if (ex < ez) c.x += ex * (lx < 0 ? -1 : 1); else c.z += ez * (lz < 0 ? -1 : 1);
          S.fly.v *= .985;
        }
      }
    }

    function step(dt) {
      const c = S.cam;
      if (!S.paused) S.time += dt;
      if (S.flashDir) {
        S.flash += S.flashDir * dt / .42;
        if (S.flash >= 1) { S.flash = 1; S.flashDir = -1; const f = S.onFlash; S.onFlash = null; if (f) f(); }
        if (S.flash <= 0) { S.flash = 0; S.flashDir = 0; }
      }
      if (S.fly) {
        const f = S.fly, k = 1 - Math.exp(-dt * 5);
        f.sx = lerp(f.sx, f.ix, k); f.sy = lerp(f.sy, f.iy, k);
        f.v = lerp(f.v, f.boost ? 150 : f.brake ? 16 : 62, 1 - Math.exp(-dt * 1.6));
        c.yaw += f.sx * dt * 1.15; c.pitch = clamp(c.pitch + f.sy * dt * .95, -1.35, 1.35);
        if (Math.abs(f.iy) < .06) c.pitch *= Math.exp(-dt * .35);
        c.roll = lerp(c.roll, -f.sx * .55, k);
        const n = Math.max(1, Math.ceil(f.v * dt / 3));
        for (let i = 0; i < n; i++) {
          const d = f.v * dt / n; c.x += Math.sin(c.yaw) * Math.cos(c.pitch) * d; c.z -= Math.cos(c.yaw) * Math.cos(c.pitch) * d; c.y += Math.sin(c.pitch) * d;
          collide(c); c.y = clamp(c.y, 3, 640);
        }
        c.fov = lerp(c.fov, 66 + f.v * .13, k); S.white = 0; S.speed = f.v / 150;
        return;
      }
      S.p = S.still ? S.goal : lerp(S.p, S.goal, 1 - Math.exp(-dt * 4.2));
      const o = poseAt(S.p), k = 1 - Math.exp(-dt * 3);
      S.mx = lerp(S.mx, S.px, k); S.my = lerp(S.my, S.py, k);
      if (o.white > .97 && S.p < 1.1) S.off = 0;
      if (!S.paused && !S.still) S.off = (S.off + o.speed * dt) % PERIOD;
      const m = S.paused || S.still ? 0 : 1, t = S.time;
      const portrait = W < H;
      c.x = Math.sin(t * .21) * 1.6 * m + S.mx * lerp(16, 2.2, smooth(0, 2, S.p));
      c.y = o.y + Math.sin(t * .33) * 1.2 * m; c.z = 0;
      c.yaw = S.mx * .035; c.pitch = o.pitch * rad - S.my * .02; c.roll = Math.sin(t * .27) * .006 * m - S.mx * .008;
      c.fov = o.fov + (portrait ? 14 : 0); S.white = o.white; S.speed = clamp(o.speed / 150, 0, .2) * m;
    }

    const bindT = (unit, t, kind) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind || gl.TEXTURE_2D, t); };
    function use(p, vals) { gl.useProgram(p.p); for (const k in vals) { const l = p.u[k], v = vals[k]; if (!l) continue;
      if (typeof v === "number") gl.uniform1f(l, v); else if (v.length === 16) gl.uniformMatrix4fv(l, false, v); else if (v.length === 9) gl.uniformMatrix3fv(l, false, v);
      else if (v.length === 3) gl.uniform3fv(l, v); else if (v.length === 2) gl.uniform2fv(l, v); else gl.uniform1i(l, v[0]); } }
    const pass = (t, p, v) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null); gl.viewport(0, 0, t ? t.w : W, t ? t.h : H); use(p, v); gl.bindVertexArray(vaoNone); gl.drawArrays(gl.TRIANGLES, 0, 3); };

    function render() {
      resize();
      const c = S.cam, asp = W / H, cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch), cr = Math.cos(c.roll), sr = Math.sin(c.roll);
      const f = [sy * cp, sp, -cy * cp], r0 = [cy, 0, sy], u0 = [-sy * sp, cp, cy * sp];
      const r = r0.map((v, i) => v * cr - u0[i] * sr), u = r0.map((v, i) => v * sr + u0[i] * cr);
      const ty = Math.tan(c.fov * rad / 2), tan = [ty * asp, ty], eye = [c.x, c.y, c.z];
      const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const V = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1];
      const Q = [1 / tan[0], 0, 0, 0, 0, 1 / ty, 0, 0, 0, 0, -(FAR + NEAR) / (FAR - NEAR), -1, 0, 0, -2 * FAR * NEAR / (FAR - NEAR), 0];
      const VP = mul(Q, V), basis = [...r, ...u, ...f];
      const G = { uCam: eye, uAbove: smooth(300, 415, c.y), uTime: S.time % 1000, uVP: VP, uOff: S.off, uBasis: basis, uTan: tan };
      const white = Math.max(S.white, S.flash), solid = white > .995;

      gl.disable(gl.BLEND);
      if (!solid) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); gl.viewport(0, 0, W, H);
        gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
        use(P.sky, G); gl.bindVertexArray(vaoNone); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
        use(P.city, G); gl.bindVertexArray(vaoCity); gl.drawArraysInstanced(gl.TRIANGLES, 0, cube.length / 6, count);
        gl.disable(gl.CULL_FACE);
        if (c.y < CLOUD_HI) { use(P.ground, G); gl.bindVertexArray(vaoGround); gl.drawArrays(gl.TRIANGLES, 0, 6); }
        const stacked = asp < .8; let tw = 0, th = 0, tY = 0;
        if (c.y > CLOUD_LO) {
          drawTitle(stacked);
          const hero = Math.tan((POSES[0].fov + (W < H ? 14 : 0)) * rad / 2), view = 2 * hero * -TITLE_Z;
          tw = view * asp * (stacked ? .84 : .76); th = tw / titleAspect;
          const maxH = view * (stacked ? .46 : .47); if (th > maxH) { tw *= maxH / th; th = maxH; }
          tY = opts.titleBase;
          gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); bindT(0, titleTex);
          use(P.title, Object.assign({ uPos: [0, tY, TITLE_Z], uSize: [tw, th], uLayers: 26, uDepth: 34, uTex: [0] }, G));
          gl.bindVertexArray(vaoTitle); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 26); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        }
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.scene.fb);
        gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);

        gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
        bindT(0, T.depth); bindT(1, noiseTex, gl.TEXTURE_3D);
        pass(T.cloud, P.cloud, Object.assign({ uDepth: [0], uNoise: [1] }, G));
        bindT(0, T.scene.t); bindT(2, T.cloud.t);
        pass(T.hdr, P.comp, { uA: [0], uB: [2], uPx: [1 / T.cloud.w, 1 / T.cloud.h] });

        if (!S.still && !S.fly) { // the light trail
          const hero = c.y > CLOUD_LO, C = hero ? [0, tY + th * .62, TITLE_Z - 10, tw * .56, th * .40, 170] : [0, c.y - 4, -210, 11, 9, 70];
          const fade = hero ? smooth(440, 480, c.y) : smooth(285, 255, c.y);
          if (fade > .01) {
            const wide = hero ? 1.5 : .42; let q = 0;
            const at = i => { const s = S.time - (TN - 1 - i) * .034, a = flyer(s, C); if (!hero) a[2] += (TN - 1 - i) * .034 * 34; return a; };
            const put = (a, x, y, z) => { trailData[q++] = a[0]; trailData[q++] = a[1]; trailData[q++] = a[2]; trailData[q++] = x; trailData[q++] = y; trailData[q++] = z; };
            let prev = at(0);
            for (let i = 0; i < TN; i++) {
              const a = i ? at(i) : prev, b = i < TN - 1 ? at(i + 1) : a, d = [b[0] - prev[0], b[1] - prev[1], b[2] - prev[2]], e = [a[0] - eye[0], a[1] - eye[1], a[2] - eye[2]];
              let s = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]]; const l = Math.hypot(...s) || 1, k = i / (TN - 1), w = wide * (.35 + .65 * k) / l;
              put([a[0] - s[0] * w, a[1] - s[1] * w, a[2] - s[2] * w], -1, k * fade, 0); put([a[0] + s[0] * w, a[1] + s[1] * w, a[2] + s[2] * w], 1, k * fade, 0); prev = a;
            }
            const h = at(TN - 1), R = wide * 13;
            [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => put([0, 1, 2].map(i => h[i] + (r[i] * a + u[i] * b) * R), a, b, 1));
            gl.bindVertexArray(vaoTrail); gl.bindBuffer(gl.ARRAY_BUFFER, trailBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, trailData);
            gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); use(P.trail, G);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, TN * 2); gl.drawArrays(gl.TRIANGLES, TN * 2, 6); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
          }
        }
        [[T.b0, T.hdr, .9], [T.b1, T.b0, 0], [T.b2, T.b1, 0]].forEach(([d, s, cut]) => { bindT(0, s.t); pass(d, P.down, { uA: [0], uPx: [1 / d.w * .6, 1 / d.h * .6], uCut: cut }); });
      } else { gl.disable(gl.DEPTH_TEST); gl.depthMask(false); bindT(1, noiseTex, gl.TEXTURE_3D); }
      bindT(0, T.hdr.t); bindT(2, T.b0.t); bindT(3, T.b1.t); bindT(4, T.b2.t);
      pass(null, P.final, { uA: [0], uNoise: [1], uB0: [2], uB1: [3], uB2: [4], uWhite: white, uTime: S.time % 1000, uSpeed: S.speed, uAsp: asp });
    }

    /* where the 3D title sits on screen, as fractions of the height */
    function titleBox() {
      const asp = canvas.clientWidth / canvas.clientHeight, st = asp < .8; drawTitle(st);
      const t = Math.tan((POSES[0].fov + (asp < 1 ? 14 : 0)) * rad / 2), view = 2 * t * -TITLE_Z;
      const h = Math.min(view * asp * (st ? .84 : .76) / titleAspect, view * (st ? .46 : .47)), a = POSES[0].pitch * rad;
      const y = w => { const u = Math.atan2(w - POSES[0].y, -TITLE_Z) - a; return .5 - Math.tan(u) / t / 2; };
      return { top: y(opts.titleBase + h), bottom: y(opts.titleBase) };
    }

    /* loop, with resolution that follows the frame rate */
    let last = 0, slow = 0, fast = 0, dirty = true;
    const maxScale = scale;
    function frame(now) {
      requestAnimationFrame(frame);
      if (document.hidden) { last = now; return; }
      const raw = now - last, dt = Math.min(.05, raw / 1000); last = now;
      if (!opts.quality && !S.still && raw < 400) {
        if (raw > 24) { slow++; fast = 0; } else { fast++; slow = Math.max(0, slow - .5); }
        if (slow > 24 && scale > .45) { scale = Math.max(.45, scale * .84); slow = 0; }
        if (fast > 900 && scale < maxScale) { scale = Math.min(maxScale, scale * 1.08); fast = 0; }
      }
      const busy = !S.still || dirty || S.fly || S.flashDir || S.goal !== S.p;
      if (!busy) return;
      step(dt); render(); dirty = false;
      if (opts.onFrame) opts.onFrame({ metres: S.cam.y, white: Math.max(S.white, S.flash), speed: S.fly ? S.fly.v : S.speed * 150, flying: !!S.fly, p: S.p });
    }
    addEventListener("resize", () => { dirty = true; });
    canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); document.documentElement.classList.add("no-gl"); });
    requestAnimationFrame(t => { last = t; frame(t); });

    const flash = fn => { S.onFlash = fn; S.flashDir = 1; };
    return {
      state: S, titleBox,
      setProgress(p, jump) { S.goal = p; if (jump) S.p = p; dirty = true; },
      setPointer(x, y) { S.px = x; S.py = y; },
      setPaused(v) { S.paused = v; dirty = true; },
      takeOff() { flash(() => { S.fly = { ix: 0, iy: 0, sx: 0, sy: 0, v: 40, boost: false, brake: false }; Object.assign(S.cam, { x: 0, y: 150, z: 0, yaw: 0, pitch: -.08, roll: 0 }); }); },
      land(done) { flash(() => { S.fly = null; dirty = true; if (done) done(); }); }
    };
  }
  window.World = { create };
})();
