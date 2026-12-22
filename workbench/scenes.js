// One picture per track, drawn on the graphics card. Each answers the music in its own way:
// L, M, H are the lows, mids and highs. K is the latest kick. A holds the seconds since the last eight notes began. S is the 16-band spectrum.
const HEAD = `#version 300 es
precision highp float;
uniform vec2 R, P; uniform float T, L, M, H, K, A[8], N[8], S[16]; out vec4 o;
float h1(float n){return fract(sin(n*91.345)*47453.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float sp(float x){x=clamp(x,0.,1.)*15.;int i=int(x);return mix(S[i],S[min(i+1,15)],fract(x));}
vec3 fin(vec3 c,vec2 u,float g){c=c/(1.+max(c-.8,0.)*.6);return c+(h2(gl_FragCoord.xy+fract(T)*61.)-.5)*g;}
`;
/* Folds of cloth. Lows swell the folds, mids move the color, highs catch the light. */
const silk = `void main(){vec2 u=gl_FragCoord.xy/R,p=(gl_FragCoord.xy-.5*R)/R.y;float t=T*.07;p*=.78-.035*K;
vec2 q=vec2(fb(p*1.25+t),fb(p*1.25+vec2(5.2,1.3)-t));vec2 r=vec2(fb(p*1.1+q*(1.7+.5*L)+vec2(1.7,9.2)+t*.6),fb(p*1.1+q*1.9+vec2(8.3,2.8)-t*.5));
float h=fb(p*.8+r*(1.45+.5*L));vec2 g=vec2(dFdx(h),dFdy(h))*R.y;vec3 n=normalize(vec3(-g*(.5+.3*L),1.));
vec3 l=normalize(vec3((P-.5)*vec2(1.6,1.)*1.6+vec2(-.35,.55),.75));float d=max(dot(n,l),0.),s=pow(max(dot(reflect(-l,n),vec3(0,0,1)),0.),26.);
float w=sin(h*46.+M*3.)*.5+.5;vec3 a=vec3(.035,.035,.14),b=vec3(.2,.21,.72),c=vec3(.76,.79,1.),e=vec3(.86,.42,.78);
vec3 k=mix(a,b,smoothstep(.1,.95,d));k=mix(k,e,(.16+.5*M)*smoothstep(.42,.85,r.x)*d);k+=b*.2*w*d*(.3+M);k+=c*s*(.35+1.5*H+.35*K);
float z=h2(floor(gl_FragCoord.xy/2.));k+=c*step(.9965-.004*H,z)*H*s*3.;k*=.62+.38*smoothstep(1.25,.2,length(p));o=vec4(fin(k,u,.035),1);}`;
/* Still water. Every note lands as a drop, lows lift the surface, highs glint. */
const water = `float hh(vec2 p){float v=(fb(p*1.5+T*.09)-.5)*(.05+.1*L);for(int i=0;i<8;i++){float a=A[i];if(a>9.)continue;vec2 c=vec2(h1(N[i])*1.5-.75,h1(N[i]+7.)*.8-.4);float d=length((p-c)*vec2(1.,1.25)),f=a*.36;v+=.03*exp(-a*.5)*smoothstep(0.,.12,a)*sin((d-f)*52.)*exp(-pow((d-f)*6.5,2.));}return v;}
void main(){vec2 u=gl_FragCoord.xy/R,p=(gl_FragCoord.xy-.5*R)/R.y;float e=.004,v=hh(p);vec2 g=vec2(hh(p+vec2(e,0))-v,hh(p+vec2(0,e))-v)/e;vec3 n=normalize(vec3(-g*1.35,1.));
vec3 l=normalize(vec3((P-.5)*1.5+vec2(.45,.6),.8));vec2 b=p+n.xy*.32;float st=fb(b*3.1+3.),c=1.-abs(fb(b*4.+T*.05)*2.-1.);c=pow(c,7.);
vec3 k=mix(vec3(.6,.74,.68),vec3(.86,.93,.89),st);k=mix(k,vec3(.25,.42,.36),.5*smoothstep(.62,.3,st)*(.6+.5*L));k+=vec3(.95,1.,.93)*c*(.1+.35*M);
float s=pow(max(dot(reflect(-l,n),vec3(0,0,1)),0.),90.);k*=.8+.28*max(dot(n,l),0.);k+=vec3(1.,.99,.93)*s*(.35+1.3*H);k-=.16*smoothstep(.45,1.15,length(p*vec2(.8,1.)));o=vec4(fin(k,u,.025),1);}`;
/* Light through blinds in a smoky room. Each slat opens with its own frequency, and the kick throws the light. */
const blinds = `void main(){vec2 u=gl_FragCoord.xy/R,p=(gl_FragCoord.xy-.5*R)/R.y;float asp=R.x/R.y;vec2 o0=vec2(.5*asp+.12+(P.x-.5)*.25,.66+(P.y-.5)*.2);vec2 d=p-o0;float dist=length(d);
float sm=fb(p*2.2+vec2(T*.09,-T*.05)+fb(p*3.-T*.06)*1.3);sm=smoothstep(.25,.72,sm);
float an=atan(-d.y,-d.x),x=(an-.08)/1.32*16.,i=floor(x),f=fract(x),v=(i>=0.&&i<16.)?S[int(clamp(15.-i,0.,15.))]:0.;float op=.1+.8*v,edge=.05+.02*dist;
float beam=smoothstep(.5-op*.5-edge,.5-op*.5+edge,f)*smoothstep(.5+op*.5+edge,.5+op*.5-edge,f)*step(0.,x)*step(x,16.);
float fall=1.15/(.35+dist*1.15);vec3 dark=vec3(.055,.008,.016),ox=vec3(.42,.03,.06),au=vec3(1.,.66,.34);
vec3 k=dark+ox*(.12+.32*sm)*(.55+.45*L);k+=mix(ox*1.4,au,smoothstep(.15,1.,v+.25*K))*beam*fall*(.1+1.05*sm)*(.35+.75*v+.7*K);
k+=au*.5*exp(-dist*5.)*(1.+1.4*K);
vec2 g=p*34.+vec2(T*.5,-T*.9);vec2 c=floor(g);float m=h2(c);vec2 r=fract(g)-.5-.35*(vec2(h2(c+3.),h2(c+9.))-.5);k+=au*smoothstep(.09,.0,length(r))*step(.86,m)*(.12+1.5*H)*(beam*.9+.12)*fall;
k*=.5+.6*smoothstep(1.3,.1,length(p-vec2(.15,.1)));o=vec4(fin(k,u,.045),1);}`;
/* A shaft going down. Lows set the fall, the spectrum lights the walls, and each kick sends a ring past you. */
const shaft = `void main(){vec2 u=gl_FragCoord.xy/R,p=(gl_FragCoord.xy-.5*R)/R.y;p-=(P-.5)*vec2(.22,.16)+vec2(sin(T*.13),cos(T*.11))*.03;float r=length(p)+1e-4,a=atan(p.y,p.x)+.32*log(r)+T*.03;
float z=.42/r+T*.62,seg=72.,x=(a/6.28318+.5)*seg,i=floor(x),fx=fract(x);float row=floor(z*5.),fz=fract(z*5.);float bn=abs(mod(i,seg)/seg*2.-1.),v=sp(bn);
float rnd=h2(vec2(mod(i,seg),row)),lit=smoothstep(rnd-.12,rnd+.12,v*.95),px=1.6*seg/(6.28318*r*R.y),pz=clamp(2.2*5.*.42/(r*r*R.y),.02,.5);
float cell=smoothstep(.12-px,.12+px,fx)*smoothstep(.88+px,.88-px,fx)*smoothstep(.16-pz,.16+pz,fz)*smoothstep(.84+pz,.84-pz,fz);cell=mix(cell,.45,smoothstep(.25,.9,pz*2.));
float fog=smoothstep(.02,.62,r);vec3 deep=vec3(.004,.045,.06),te=vec3(.05,.48,.52),ic=vec3(.62,1.,.96);
vec3 k=deep*(.5+r);k+=mix(te*.12,mix(te,ic,smoothstep(.45,1.,v)),lit)*cell*fog*(.35+1.05*lit*v);
for(int j=0;j<8;j++){float q=A[j];if(q>2.4)continue;float rr=.03*exp(q*2.1);k+=ic*exp(-pow((r-rr)/(rr*.07+.002),2.))*exp(-q*1.3)*.75;}
k+=ic*(.012+.05*K+.02*L)/(r*r*9.+.05);
float sa=floor(a*46.),ss=h1(sa);float st=fract(ss*7.+z*.35);k+=ic*step(.88,ss)*smoothstep(.06,0.,abs(st-.5))*smoothstep(.35,.0,abs(fract(a*46.)-.5))*H*1.5*fog;
k*=1.12-.45*r;o=vec4(fin(k,u,.035),1);}`;
export const SCENES = { silk, water, blinds, shaft };

/* For browsers without WebGL 2: a still from the same scene that breathes with the lows and brightens on the kick. */
export function stills(cv, src) {
  const g = cv.getContext('2d'), img = {}; if (!g) return null;
  return function paint(id, s) { const m = img[id] ??= Object.assign(new Image(), { src: src(id) }); if (!m.complete || !m.naturalWidth) return true; const z = Math.max(cv.width / m.width, cv.height / m.height) * (1.08 + .07 * s.L + .025 * s.K), w = m.width * z, h = m.height * z; g.globalAlpha = 1; g.drawImage(m, (cv.width - w) * (.5 + (s.px - .5) * .3), (cv.height - h) / 2, w, h); g.globalAlpha = Math.max(0, .34 - .3 * s.K - .2 * s.M); g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height); return true; };
}
/* Without a graphics card these scenes would run on the processor and take all of it. Checked on a spare canvas, because a canvas can't change its mind. */
function noCard() { const g = document.createElement('canvas').getContext('webgl2'); if (!g) return true; const i = g.getExtension('WEBGL_debug_renderer_info'), n = i ? g.getParameter(i.UNMASKED_RENDERER_WEBGL) : ''; g.getExtension('WEBGL_lose_context')?.loseContext(); return !location.search.includes('scenes') && /swiftshader|llvmpipe|software|basic render/i.test(n); }
/* Compiles a scene when it is first needed. Returns null when the browser has no WebGL 2, and stills() takes over. */
export function painter(cv) {
  if (noCard()) return null; const gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power', preserveDrawingBuffer: false }); if (!gl) return null;
  const made = {}, sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  function program(id) {
    if (made[id] !== undefined) return made[id]; const p = gl.createProgram(), f = sh(gl.FRAGMENT_SHADER, HEAD + SCENES[id]); gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0,1);}')); gl.attachShader(p, f); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.warn(id, gl.getShaderInfoLog(f)); return (made[id] = null); }
    const u = {}; for (const n of ['R', 'P', 'T', 'L', 'M', 'H', 'K', 'A', 'N', 'S']) u[n] = gl.getUniformLocation(p, n); return (made[id] = { p, u });
  }
  return function paint(id, s) {
    const m = gl.isContextLost() ? null : program(id); if (!m) return false; gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(m.p); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(m.u.R, cv.width, cv.height); gl.uniform2f(m.u.P, s.px, s.py); for (const k of ['T', 'L', 'M', 'H', 'K']) gl.uniform1f(m.u[k], s[k]); gl.uniform1fv(m.u.A, s.A); gl.uniform1fv(m.u.N, s.N); gl.uniform1fv(m.u.S, s.S); gl.drawArrays(gl.TRIANGLES, 0, 3); return true;
  };
}
