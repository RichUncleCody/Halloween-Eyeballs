// Draws the Christmas scenes with WebGL 2. Each scene is a pre-rendered
// panorama split into light groups, so every string of lights, window and
// fireplace can be dimmed, blinked and recoloured live. Characters are sprites
// placed in scene inches with a depth, so they pass behind trees and houses.

import { Fire, Film } from './fire.js';

const FSQ = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;
const PRE = `#version 300 es
precision highp float; precision highp sampler2D;
`;
const NOISE = `
float h1(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h2(vec2 p){ float n=h1(p); return vec2(n,h1(p+n+7.7)); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.5+vn(p*2.03+3.)*.26+vn(p*4.1+7.)*.14+vn(p*8.3+1.)*.1; }
`;

// The files of a scene (see art/pack.py), in texture order.
const LAYERS = ['a', 'l1', 'red', 'd', 'green', 'blue', 'gold', 'l2'];
const SCENE_FS = PRE + `in vec2 uv; out vec4 o;
uniform sampler2D ta, t1, tr, td, tg, tb, ty, t2; uniform vec4 view, crop; uniform float time, opacity, dirWipe, wipe;
uniform vec3 ambC, l1C, l2C, c0, c1, c2, c3, flash, white; uniform vec4 levels; uniform vec3 levels2;
uniform float aurora, fog, outdoors, sparkle, chase, chaseAmt, moonR, starAmt; uniform vec2 moon; uniform vec4 nap; uniform float breath;
` + NOISE + `
vec3 sky(vec2 p){
  float h = clamp((p.y+8.)/28.,0.,1.);
  vec3 c = mix(vec3(.050,.085,.19), vec3(.006,.012,.045), pow(h,.75));
  // stars
  for (int i=0;i<2;i++){ vec2 g = p*(i==0?1.15:2.3); vec2 id=floor(g), f=fract(g); vec2 q=h2(id+float(i)*31.); float d=length(f-.2-.6*q);
    float m = pow(h1(id+3.3),7.); float tw=.65+.35*sin(time*(1.+3.*q.x)+q.y*40.);
    c += starAmt*vec3(.85,.92,1.)*m*tw*(i==0?1.7:.8)*smoothstep(.10,.0,d)*smoothstep(.0,.4,h); }
  // milky way
  float b = exp(-pow((p.y-10.-p.x*.13)/4.2,2.)); c += starAmt*vec3(.022,.026,.05)*b*fb(p*.35)*1.6;
  // moon
  float r=length(p-moon); vec2 mp=(p-moon)/moonR;
  float disc=smoothstep(moonR,moonR*.965,r);
  float mar=fb(mp*2.3+4.)*.6+fb(mp*6.)*.35; vec3 mc=vec3(1.,.96,.86)*(1.15-.75*smoothstep(.38,.72,mar))*(1.-.25*dot(mp,mp));
  c = mix(c, mc*1.25, disc);
  c += vec3(.55,.66,.95)*(.16*exp(-max(r-moonR,0.)/(moonR*1.0))+.05*exp(-max(r-moonR,0.)/(moonR*4.)))*(1.-disc);
  // aurora curtains
  if (aurora>.002){ vec3 a=vec3(0.);
    for (int i=0;i<3;i++){ float k=float(i); float x=p.x*.045+k*1.7; float w=fb(vec2(x*2.+time*.02*(1.+k*.4),time*.035+k*5.))*2.-1.;
      float base=3.+k*4.2+w*7.; float y=p.y-base; float ray=.35+.95*fb(vec2(p.x*.55+w*6.+time*.05,time*.09+k*9.));
      float cur=smoothstep(-.9,.5,y)*exp(-max(y,0.)*(.14+.05*k))*ray*smoothstep(.25,.65,fb(vec2(x*1.4-time*.018,k*3.+time*.02)));
      a += mix(vec3(.08,1.,.45),mix(vec3(.15,.55,1.),vec3(.75,.15,.9),clamp(y/11.-.2+k*.15,0.,1.)),clamp(y/7.,0.,1.))*cur; }
    c += a*aurora*.62; }
  // thin clouds
  float cl=smoothstep(.45,.85,fb(vec2(p.x*.05+time*.006,p.y*.16)+2.))*fog; c=mix(c,vec3(.075,.10,.17),cl*.75);
  return c; }
void main(){
  vec2 p = mix(view.xy, view.zw, uv);
  float edge = opacity;
  if (wipe>=0.){ float a = (p.x*dirWipe+76.)/152.; edge = smoothstep(0.,.16, wipe*1.32-.08-a+ .07*(fb(p*.35+time*.2)-.5)); }
  if (edge<=0.) { o=vec4(0.); return; }
  vec2 at = p;
  if (nap.z>0.){ // the sleeping cat breathes: its back rises, the basket stays put
    vec2 e = (p-nap.xy)/nap.zw; float m = smoothstep(1.,.1,length(e)); at.y -= breath*m*smoothstep(-.9,.1,e.y); at.x -= breath*.35*e.x*m; }
  vec2 q = (at-crop.xy)/(crop.zw-crop.xy); q.y=1.-q.y;
  vec4 A = texture(ta,q); float d=texture(td,q).r;
  vec3 amb = A.rgb*A.rgb*A.rgb*levels.x;
  float l1r=texture(t1,q).r, l1=l1r, l2=texture(t2,q).r; vec4 s = vec4(texture(tr,q).r,texture(tg,q).r,texture(tb,q).r,texture(ty,q).r);
  l1*=l1*l1; l2*=l2*l2; s*=s*s;
  // bulbs shimmer a little on their own, and can chase along the wall
  float n = vn(p*2.6+vec2(0.,time*1.4));
  vec4 k = vec4(1.);
  if (chaseAmt>0.) k = mix(k, .10+1.7*pow(.5+.5*cos(vec4(0.,1.57,3.14,4.71)+p.x*.16-p.y*.08-chase), vec4(2.)), chaseAmt);
  k *= 1.-sparkle*.75*smoothstep(.42,.62,n)*smoothstep(vec4(.30),vec4(.75),s); // only the bulbs, not what they light
  s *= k;
  // the rooms behind the windows: firelight and candles, each house in its own time
  if (white.x>0.) l1 *= mix(1., .80+.42*vn(p*.22+vec2(time*.55,time*.23)), smoothstep(.45,.6,l1r));
  // lamplight shows the colour of the wall or door it falls on (white.x = 0: not known for this scene)
  vec3 tone = vec3(1.);
  if (white.x>0.){ vec3 c = amb/white; float y = dot(c,vec3(.25,.6,.15)); tone = mix(vec3(1.), clamp(c/max(y,1e-4),0.,2.5), .85*smoothstep(.004,.03,y)*(1.-smoothstep(.45,.75,l1r))); }
  vec3 col = amb*ambC + l1*l1C*tone*levels.y + l2*l2C*tone*levels.z + (s.x*c0+s.y*c1+s.z*c2+s.w*c3)*levels.w;
  col += amb*flash;
  if (outdoors>.5){
    // glittering snow
    float g = pow(h1(floor(p*23.)),60.)*(.5+.5*sin(time*2.+h1(floor(p*23.)+5.)*50.)); col += g*(amb*ambC)*7.*step(.12,amb.b);
    col += amb*vec3(.10,1.,.50)*aurora*.40*(.6+.4*fb(vec2(p.x*.1+time*.05,time*.1)));
    float f = 1.-exp(-pow(d,2.6)*(.55+fog*3.4)); vec3 fc = mix(vec3(.075,.11,.20),vec3(.03,.09,.085),aurora*.5)*(.55+.45*ambC.b)+flash*.05;
    col = mix(col, fc, f*step(d,.995)*.9);
    if (A.a<.999) col = mix(sky(p)+flash*.03, col, A.a);
  }
  o = vec4(col*edge, edge); }`;

// Sprites: textured quads with a depth.
const SPR_VS = `#version 300 es
in vec2 p; uniform vec4 box; uniform vec4 view, frame; uniform vec2 rotv; out vec2 uv; out vec2 w;
void main(){ vec2 c = p*box.zw; w = box.xy + vec2(c.x*rotv.x-c.y*rotv.y, c.x*rotv.y+c.y*rotv.x);
  uv = mix(frame.xy, frame.zw, p+vec2(.5)); 
  gl_Position = vec4((w-view.xy)/(view.zw-view.xy)*2.-1.,0.,1.); }`;
const SPR_FS = PRE + `in vec2 uv, w; out vec4 o; uniform sampler2D t, td; uniform vec4 crop; uniform float depth, alpha, add; uniform vec3 light, mixc; uniform float mixa; uniform vec3 next;
void main(){ vec4 c = texture(t,uv);
  if (next.z>0.) { vec4 n = texture(t,uv+next.xy); float A = mix(c.a,n.a,next.z); c = vec4(mix(c.rgb*c.a,n.rgb*n.a,next.z)/max(A,.001),A); } // in between two filmed frames
  if (c.a<.004) discard; vec3 l = pow(c.rgb,vec3(2.2));
  vec2 q=(w-crop.xy)/(crop.zw-crop.xy); q.y=1.-q.y; float d=texture(td,q).r; float v = depth<0.?1.:smoothstep(-.004,.004,d-depth);
  l = mix(l*light, mixc, mixa); float a=c.a*alpha*v; o = vec4(l*a, a*(1.-add)); }`;

// Fire: colours the simulated heat.
const FIRE_FS = PRE + `in vec2 uv, w; out vec4 o; uniform sampler2D t, td; uniform vec4 crop; uniform float depth, alpha, time, vid; uniform vec3 tint; uniform float tintA;
void main(){ float h = texture(t,uv).x; float x=clamp(h,0.,1.4);
  vec3 c = vec3(1.9,.50,.055)*smoothstep(.04,.8,x)*x*1.25 + vec3(1.1,.80,.26)*smoothstep(.55,1.3,x);
  float a = smoothstep(.03,.4,x);
  if (tintA>0.){ float l=dot(c,vec3(.4,.4,.2)); c=mix(c, tint*l*1.7+vec3(1.)*pow(max(0.,x-.6),2.)*1.5, tintA); }
  if (vid>0.){ // filmed flames on black
    vec3 f = pow(texture(t,uv).rgb, vec3(2.2)); f = max(f-.012,0.)*vid; x = max(f.r,max(f.g,f.b));
    vec2 e = smoothstep(vec2(0.),vec2(.05),uv)*smoothstep(vec2(0.),vec2(.05),1.-uv); c = f*e.x*e.y; a = 1.;
    if (tintA>0.) c = mix(c, tint*dot(c,vec3(.55,.45,.1))*1.5+vec3(1.)*pow(max(0.,x/vid-.55),2.)*1.6*vid, tintA); }
  vec2 q=(w-crop.xy)/(crop.zw-crop.xy); q.y=1.-q.y; float d=texture(td,q).r; float v=smoothstep(-.004,.006,d-depth);
  if (vid>0.) { o = vec4(c*v*alpha, 0.); return; }
  v = mix(v,1.,.22); o = vec4(c*a*v*alpha, a*.55*v*alpha); }`;

// Soft particles and confetti, instanced. Snow is computed in the vertex
// shader from an index and the clock, so every screen draws the same storm.
// A filmed piece of the scene (the turning carousel) laid over its painted self.
// It was filmed with the lights on, so it fades out along with them.
const FILM_FS = PRE + `in vec2 uv, w; out vec4 o; uniform sampler2D t, tm; uniform float alpha, gain; uniform vec3 tint;
void main(){ vec3 f = texture(t,uv).rgb; f = -log(1.-min(pow(f, vec3(2.2)),.93)); float m = texture(tm,vec2(uv.x,1.-uv.y)).r*alpha; o = vec4(f*gain*tint*m, m); }`;

const PART_VS = `#version 300 es
in vec2 p; in vec4 a; in vec4 c; in vec4 e; uniform vec4 view; out vec2 q; out vec4 col; out vec2 w; flat out vec3 ex;
void main(){ q=p*2.; col=c; ex=vec3(e.x,e.y,a.w); float s=sin(e.z), k=cos(e.z); vec2 z=p*a.z; z.x*=e.w; w=a.xy+vec2(z.x*k-z.y*s,z.x*s+z.y*k);
  gl_Position=vec4((w-view.xy)/(view.zw-view.xy)*2.-1.,0.,1.); }`;
const PART_FS = PRE + `in vec2 q, w; in vec4 col; flat in vec3 ex; out vec4 o; uniform sampler2D td; uniform vec4 crop;
void main(){ float r=length(q), m;
  if (ex.x<.5) m=exp(-r*r*3.6)*smoothstep(1.,.75,r);
  else if (ex.x<1.5) m=exp(-r*r*60.)+ .55*exp(-abs(q.x)*26.)*smoothstep(1.,0.,abs(q.y))+.55*exp(-abs(q.y)*26.)*smoothstep(1.,0.,abs(q.x))+.12*exp(-r*r*7.);
  else if (ex.x<2.5) m=1.;
  else m=smoothstep(1.,.86,r);
  if (ex.z>=0.){ vec2 u=(w-crop.xy)/(crop.zw-crop.xy); u.y=1.-u.y; m*=smoothstep(-.004,.004,texture(td,u).r-ex.z); }
  float al=clamp(m*col.a,0.,1.); o=vec4(col.rgb*al, al*(1.-ex.y)); }`;
const SNOW_VS = `#version 300 es
in vec2 p; uniform vec4 view; uniform float time, wind, amount; uniform vec2 aspect; out vec2 q; out float al; out vec2 w; flat out float dep;
float h(float n){ return fract(sin(n)*43758.5453); }
void main(){ float i=float(gl_InstanceID); float r1=h(i*1.31+.7), r2=h(i*2.17+3.1), r3=h(i*3.73+1.9), r4=h(i*5.11+9.2);
  float z = pow(r3,1.7);                      // 0 far .. 1 near
  float size = mix(.07,.36,z)*mix(.7,1.4,r4)*(z>.93?2.1:1.);
  float hv = clamp((amount-1.)*2.,0.,1.); size*=1.+.5*hv;
  float sp = mix(1.6,6.4,z)*(.8+.4*r4);
  float H=60., W=170.;
  float y = 22.-mod(r2*H+time*sp,H);
  float x = -85.+mod(r1*W+time*sp*.3+sin(time*(.35+r4)+r1*40.)*(.5+z*1.2)+ (22.-y)*wind*1.2, W);
  vec2 dr = normalize(vec2(wind*1.2+.3,-1.)); vec2 pp = mix(p, vec2(-dr.y,dr.x)*p.x*.8 + dr*p.y*2.6, hv);
  w=vec2(x,y)+pp*size; q=p*2.; al = step(r4*.999, amount)*(z>.93?.30+.2*hv:mix(.35,.9,z)+.3*hv); dep = z<.45? mix(.55,.06,z/.45) : -1.;
  if (al<=0.) gl_Position=vec4(2.); else gl_Position=vec4((w-view.xy)/(view.zw-view.xy)*2.-1.,0.,1.); }`;
const SNOW_FS = PRE + `in vec2 q, w; in float al; flat in float dep; out vec4 o; uniform sampler2D td; uniform vec4 crop; uniform vec3 col; uniform float alpha;
void main(){ float r=length(q); float m=smoothstep(1.,.15,r); if (dep>=0.){ vec2 u=(w-crop.xy)/(crop.zw-crop.xy); u.y=1.-u.y; m*=step(dep,texture(td,u).r); }
  float a=m*al*alpha; o=vec4(col*a,a); }`;

const DOWN_FS = PRE + `in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float thr;
void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 d=vec2(i%2==0?-1.:1., i<2?-1.:1.); vec3 s=min(texture(t,uv+d*px).rgb,vec3(12.)); float l=max(s.r,max(s.g,s.b)); c+=s*(thr>0.?smoothstep(thr,thr*2.2,l):1.); } o=vec4(c*.25,1.); }`;
const UP_FS = PRE + `in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float k;
void main(){ vec3 c=texture(t,uv).rgb*4.; c+=2.*(texture(t,uv+vec2(px.x,0)).rgb+texture(t,uv-vec2(px.x,0)).rgb+texture(t,uv+vec2(0,px.y)).rgb+texture(t,uv-vec2(0,px.y)).rgb);
  c+=texture(t,uv+px).rgb+texture(t,uv-px).rgb+texture(t,uv+vec2(px.x,-px.y)).rgb+texture(t,uv+vec2(-px.x,px.y)).rgb; o=vec4(c/16.*k,1.); }`;
const POST_FS = PRE + `in vec2 uv; out vec4 o; uniform sampler2D t, bl; uniform float exposure, fade, dim, seed; uniform vec4 view; uniform vec3 spot; uniform float spotA;
float h1(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec3 c=texture(t,uv).rgb; vec2 p=mix(view.xy,view.zw,uv);
  float s = 1.; if (spotA>0.) s = mix(1., .10+1.25*smoothstep(spot.z,spot.z*.55,length((p-spot.xy)*vec2(1.,.92))), spotA);
  c = c*dim*s + texture(bl,uv).rgb*.9*mix(1.,s,.6)*mix(1.,dim,.7);
  vec2 v=uv-.5; c*=1.-.32*dot(v,v)*1.6;
  c=pow(aces(c*exposure),vec3(1./2.2)); c+=(h1(uv*917.+seed)-.5)/255.*1.4; o=vec4(c*fade,1.); }`;

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This browser has no WebGL 2, which the Christmas theme needs.');
    this.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.maxPixels = 3840 * 2160; this.scale = 1;
    this.sprites = {}; this.scenes = {}; this.parts = []; this.cmds = [];
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setTimeout(() => location.reload(), 1500); });
    const mk = (vs, fs) => {
      const p = gl.createProgram();
      for (const [ty, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Shader: ${gl.getShaderInfoLog(s)}`);
        gl.attachShader(p, s);
      }
      ['p', 'a', 'c', 'e'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Shader link: ${gl.getProgramInfoLog(p)}`);
      const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
      return { p, u };
    };
    this.pr = { scene: mk(FSQ, SCENE_FS), spr: mk(SPR_VS, SPR_FS), fire: mk(SPR_VS, FIRE_FS), film: mk(SPR_VS, FILM_FS), part: mk(PART_VS, PART_FS), snow: mk(SNOW_VS, SNOW_FS), down: mk(FSQ, DOWN_FS), up: mk(FSQ, UP_FS), post: mk(FSQ, POST_FS) };
    const vao = (data) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); return v; };
    this.tri = vao([-1, -1, 3, -1, -1, 3]);
    const quad = [-.5, -.5, .5, -.5, -.5, .5, .5, .5];
    this.quad = vao(quad);
    this.partVao = vao(quad);
    this.partBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.partBuf);
    this.partData = new Float32Array(12 * 6000); gl.bufferData(gl.ARRAY_BUFFER, this.partData.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i + 1, 1); }
    gl.bindVertexArray(null);
    this.black = this.tex(new Uint8Array([255, 255, 255, 255]), 1, 1);
    try { this.fire = this.hdr ? new Fire(gl) : null; } catch (err) { console.warn('fire simulation unavailable', err); this.fire = null; }
    this.film = new Film(gl, '/art/video/fire.webm');
  }

  tex(src, w, h, mip = false, grey = false) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
    else gl.texImage2D(gl.TEXTURE_2D, 0, grey ? gl.R8 : gl.RGBA, grey ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, src);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    for (const [k, v] of [[gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }

  // Only this screen's part of each panorama is kept on the graphics card.
  async loadScene(id, view, pano) {
    const key = [view.x0, view.y0, view.x1, view.y1].map((v) => v.toFixed(1)).join();
    const old = this.scenes[id];
    if (old?.key === key) return old.promise;
    const gl = this.gl;
    const entry = { key, ready: false };
    entry.promise = (async () => {
      const [meta, levels] = await Promise.all([`/art/${id}.json`, `/art/${id}-levels.json`].map(async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); }));
      const texs = await Promise.all(LAYERS.map(async (k) => {
        const r = await fetch(`/art/${id}-${k}.webp`); if (!r.ok) throw new Error(`${id}-${k}: ${r.status}`);
        const full = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
        const m = 1, W = full.width, HH = full.height, sx = W / (pano.x1 - pano.x0), sy = HH / (pano.y1 - pano.y0);
        const x0 = Math.max(0, Math.floor((view.x0 - m - pano.x0) * sx)), x1 = Math.min(W, Math.ceil((view.x1 + m - pano.x0) * sx));
        const y0 = Math.max(0, Math.floor((pano.y1 - view.y1 - m) * sy)), y1 = Math.min(HH, Math.ceil((pano.y1 - view.y0 + m) * sy));
        const cut = await createImageBitmap(full, x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
        full.close();
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        const t = this.tex(cut, 0, 0, false, k !== 'a'); cut.close();
        return { t, crop: [pano.x0 + x0 / sx, pano.y1 - y1 / sy, pano.x0 + x1 / sx, pano.y1 - y0 / sy] };
      }));
      entry.films = await Promise.all((meta.films || []).filter((f) => f.box[0] < view.x1 && f.box[2] > view.x0 && f.box[1] < view.y1 && f.box[3] > view.y0).map(async (f) => {
        const bmp = await createImageBitmap(await (await fetch(`/art/video/${f.id}-mask.webp`)).blob());
        const mask = this.tex(bmp, 0, 0, false, true); bmp.close();
        return { ...f, mask, film: new Film(gl, `/art/video/${f.id}.webm`) };
      }));
      if (old?.tex) for (const t of old.tex) gl.deleteTexture(t);
      if (old?.films) for (const f of old.films) { f.film.free(); gl.deleteTexture(f.mask); }
      Object.assign(entry, { tex: texs.map((x) => x.t), crop: texs[0].crop, meta, levels, ready: true });
      return entry;
    })();
    // Keep showing the old crop until the new one is in.
    if (old?.ready) entry.promise.then(() => { this.scenes[id] = entry; }); else this.scenes[id] = entry;
    return entry.promise;
  }

  dropScene(id) {
    const s = this.scenes[id];
    if (!s?.ready) return;
    for (const t of s.tex) this.gl.deleteTexture(t);
    for (const f of s.films) { f.film.free(); this.gl.deleteTexture(f.mask); }
    delete this.scenes[id];
  }

  sprite(name) {
    let s = this.sprites[name];
    if (!s) {
      // The sheets are big and the show runs all night: let go of those nobody has used for a minute.
      for (const [k, o] of Object.entries(this.sprites)) if (o.ready && performance.now() - o.used > 60000) { this.gl.deleteTexture(o.t); delete this.sprites[k]; }
      s = this.sprites[name] = { ready: false };
      s.promise = (async () => {
        const meta = await (await fetch(`/art/sprites/${name}.json`)).json();
        const r = await fetch(`/art/sprites/${name}.webp`);
        const bmp = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
        this.gl.pixelStorei(this.gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        Object.assign(s, { meta, W: bmp.width, H: bmp.height, t: this.tex(bmp, 0, 0, true), ready: true });
        bmp.close();
      })().catch((err) => { console.warn('sprite', name, err); });
    }
    s.used = performance.now();
    return s;
  }

  resize(cssW, cssH, dpr) {
    let w = cssW * dpr, h = cssH * dpr;
    const f = Math.min(1, Math.sqrt(this.maxPixels / (w * h))) * this.scale;
    w = Math.max(16, Math.round(w * f)); h = Math.max(16, Math.round(h * f));
    if (this.canvas.width === w && this.canvas.height === h && this.rt) return;
    this.canvas.width = w; this.canvas.height = h;
    const gl = this.gl;
    for (const r of [this.rt, ...(this.mips || [])]) if (r) { gl.deleteTexture(r.t); gl.deleteFramebuffer(r.f); }
    const mk = (W, HH) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      if (this.hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, HH, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, HH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, f: fb, w: W, h: HH };
    };
    this.rt = mk(w, h);
    this.mips = [];
    // Start the glow at a fixed size so it looks the same at any resolution.
    let mw = Math.max(8, Math.round(w / 2)), mh = Math.max(8, Math.round(h / 2));
    for (let i = 0; i < 6 && mh >= 8; i++) { this.mips.push(mk(mw, mh)); mw = Math.max(4, mw >> 1); mh = Math.max(4, mh >> 1); }
  }

  // ----------------------------------------------------- per-frame drawing
  // Queue a sprite. x, y: scene inches of its pivot; s: scene inches per metre.
  draw(name, frame, x, y, s, { flip = false, rot = 0, depth = -1, alpha = 1, light = [1, 1, 1], add = 0, mix = null, over = false } = {}) {
    this.cmds.push({ name, frame, x, y, s, flip, rot, depth, alpha, light, add, mix, over });
  }

  // Queue a particle. shape: 0 soft, 1 sparkle, 2 paper, 3 disc.
  dot(x, y, size, r, g, b, a, { shape = 0, add = 1, depth = -1, rot = 0, sq = 1 } = {}) {
    if (this.parts.length < 6000 * 12) this.parts.push(x, y, size, depth, r, g, b, a, shape, add, rot, sq);
  }

  // Whatever fn queues is drawn before everything queued so far.
  behind(fn) {
    const cmds = this.cmds, parts = this.parts;
    this.cmds = []; this.parts = [];
    fn();
    for (const c of cmds) this.cmds.push(c);
    const n = Math.min(parts.length, 6000 * 12 - this.parts.length);
    for (let i = 0; i < n; i++) this.parts.push(parts[i]);
  }

  use(name) { const g = this.gl, q = this.pr[name]; g.useProgram(q.p); return q.u; }
  bind(u, i, t) { const g = this.gl; g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); g.uniform1i(u, i); }

  flushParts(view, sc) {
    if (!this.parts.length) return;
    const gl = this.gl, u = this.use('part'), n = this.parts.length / 12;
    this.partData.set(this.parts);
    gl.bindVertexArray(this.partVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.partBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.partData, 0, this.parts.length);
    gl.uniform4fv(u.view, view); gl.uniform4fv(u.crop, sc?.crop || [0, 0, 1, 1]); this.bind(u.td, 0, sc ? sc.tex[3] : this.black);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    this.parts.length = 0;
  }

  flushSprites(view, sc, over) {
    const gl = this.gl;
    let u = null;
    // Far things first.
    const list = this.cmds.filter((c) => c.over === over).sort((a, b) => (b.depth < 0 ? -1 : b.depth) - (a.depth < 0 ? -1 : a.depth));
    for (const c of list) {
      const s = this.sprite(c.name);
      if (!s.ready) continue;
      const m = s.meta, w = m.w * c.s, h = m.h * c.s;
      const dx = (0.5 - m.ox) * w * (c.flip ? -1 : 1), dy = (m.oy - 0.5) * h, k = Math.cos(c.rot), q = Math.sin(c.rot);
      const cx = c.x + dx * k - dy * q, cy = c.y + dx * q + dy * k, rad = Math.hypot(w, h) / 2;
      if (cx + rad < view[0] || cx - rad > view[2] || cy + rad < view[1] || cy - rad > view[3]) continue;
      if (!u) { u = this.use('spr'); gl.bindVertexArray(this.quad); gl.uniform4fv(u.view, view); gl.uniform4fv(u.crop, sc?.crop || [0, 0, 1, 1]); this.bind(u.td, 1, sc ? sc.tex[3] : this.black); }
      this.bind(u.t, 0, s.t);
      // Effects count in `per` frames a cycle; filmed characters have more in-between ones.
      const per = m.per || m.n, at = m.once && per > 1 ? Math.max(0, Math.min(1, c.frame / (per - 1))) * (m.n - 1) : c.frame * m.n / per;
      const f = ((Math.floor(at) % m.n) + m.n) % m.n, fx = f % m.cols, fy = Math.floor(f / m.cols), fw = 1 / m.cols, fh = 1 / m.rows, e = 0.5 / s.W, e2 = 0.5 / s.H;
      const u0 = fx * fw + e, u1 = (fx + 1) * fw - e, v0 = fy * fh + e2, v1 = (fy + 1) * fh - e2;
      gl.uniform4f(u.frame, c.flip ? u1 : u0, v1, c.flip ? u0 : u1, v0);
      const g = m.once ? Math.min(f + 1, m.n - 1) : (f + 1) % m.n; gl.uniform3f(u.next, (g % m.cols - fx) * fw, (Math.floor(g / m.cols) - fy) * fh, m.per ? at - Math.floor(at) : 0);
      gl.uniform4f(u.box, cx, cy, w, h); gl.uniform2f(u.rotv, k, q);
      gl.uniform1f(u.depth, c.depth); gl.uniform1f(u.alpha, c.alpha); gl.uniform1f(u.add, c.add); gl.uniform3fv(u.light, c.light);
      gl.uniform3fv(u.mixc, c.mix ? c.mix.slice(0, 3) : [0, 0, 0]); gl.uniform1f(u.mixa, c.mix ? c.mix[3] ?? 1 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    this.cmds = this.cmds.filter((c) => c.over !== over);
  }

  drawScene(sc, id, env, view, time, wipe, dir) {
    const gl = this.gl, u = this.use('scene'), L = env.colors, on = env.on, lit = env.lit[id];
    gl.bindVertexArray(this.tri);
    ['ta', 't1', 'tr', 'td', 'tg', 'tb', 'ty', 't2'].forEach((n, i) => this.bind(u[n], i, sc.tex[i]));
    const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
    gl.uniform4fv(u.view, view); gl.uniform4fv(u.crop, sc.crop); gl.uniform1f(u.time, time); gl.uniform1f(u.opacity, 1); gl.uniform1f(u.wipe, wipe); gl.uniform1f(u.dirWipe, dir);
    gl.uniform3fv(u.ambC, lit.amb); gl.uniform3fv(u.l1C, lit.l1); gl.uniform3fv(u.l2C, lit.l2);
    [0, 1, 2, 3].forEach((i) => gl.uniform3fv(u[`c${i}`], mul(L[i], on[i] * env.strings)));
    { // about eleven breaths a minute, in faster than out
      const b = (time / 5.4) % 1; gl.uniform4fv(u.nap, sc.meta.nap || [0, 0, 0, 0]);
      gl.uniform1f(u.breath, .2 * (b < .38 ? .5 - .5 * Math.cos(b / .38 * Math.PI) : .5 + .5 * Math.cos((b - .38) / .62 * Math.PI)));
    }
    gl.uniform4f(u.levels, 1, 1, 1, 1); gl.uniform3fv(u.flash, env.flash); gl.uniform3fv(u.white, sc.levels.white || [0, 0, 0]);
    gl.uniform1f(u.aurora, env.aurora); gl.uniform1f(u.fog, env.fog); gl.uniform1f(u.outdoors, id === 'room' ? 0 : 1); gl.uniform1f(u.sparkle, env.sparkle);
    gl.uniform1f(u.chase, env.chase); gl.uniform1f(u.chaseAmt, env.chaseAmt); gl.uniform2fv(u.moon, env.moon); gl.uniform1f(u.moonR, env.moonR); gl.uniform1f(u.starAmt, 1 - env.fog * .75);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // Everything for one frame. env comes from the show (see show.js).
  render(env, { view, scene, prev, wipe, dir, time, dt }) {
    const gl = this.gl;
    const cur = this.scenes[scene]?.ready ? this.scenes[scene] : null, old = prev && this.scenes[prev]?.ready ? this.scenes[prev] : null;
    const main = wipe < 0.5 && old ? old : cur || old, mainId = main === cur ? scene : prev;
    const room = this.scenes.room?.ready && (scene === 'room' || (old && prev === 'room')) ? this.scenes.room : null;
    let op = null;
    let film = false;
    if (room) {
      op = room.meta.opening;
      if (op[2] + 3 < view[0] || op[0] - 3 > view[2] || op[3] < view[1] || op[1] > view[3]) op = null;
      else if (!(film = this.film.step({ gust: env.fireGust }))) { if (this.fire) { gl.bindVertexArray(this.tri); this.fire.step(dt, { power: env.firePower, gust: env.fireGust }); } else op = null; }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.rt.f); gl.viewport(0, 0, this.rt.w, this.rt.h);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (old && wipe < 1) this.drawScene(old, prev, env, view, time, -1, dir);
    if (cur) this.drawScene(cur, scene, env, view, time, old && wipe < 1 ? wipe : -1, dir);
    if (cur && !(old && wipe < 1)) for (const f of cur.films) {
      const on = Math.min(1, env.l2K) * Math.min(1, env.strings * (env.on[0] + env.on[1] + env.on[2] + env.on[3]) / 4 * 1.3);
      if (!f.film.step() || on < .02) continue;
      const [x0, y0, x1, y1] = f.box, u = this.use('film'); gl.bindVertexArray(this.quad);
      this.bind(u.t, 0, f.film.t); this.bind(u.tm, 1, f.mask);
      gl.uniform4f(u.box, (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0); gl.uniform4fv(u.view, view); gl.uniform4f(u.frame, 0, 0, 1, 1); gl.uniform2f(u.rotv, 1, 0);
      gl.uniform1f(u.alpha, on); gl.uniform1f(u.gain, f.gain || .6); gl.uniform3fv(u.tint, f.tint || [1, 1, 1]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    if (op && mainId === 'room') {
      const u = this.use('fire'); gl.bindVertexArray(this.quad);
      this.bind(u.t, 0, film ? this.film.t : this.fire.heat[0].t); this.bind(u.td, 1, room.tex[3]);
      let w = (op[2] - op[0]) * .98, h = (op[3] - op[1]) * 1.12, y = op[1] + 1;
      if (film) { w = 25; h = 17.6 * (.55 + .45 * env.firePower); y = op[1] + 1.1 + (17.6 - h) * .18; }
      gl.uniform1f(u.vid, film ? .8 * env.firePower : 0);
      gl.uniform4f(u.box, (op[0] + op[2]) / 2, y + h / 2, w, h); gl.uniform4fv(u.view, view); gl.uniform4f(u.frame, 0, 0, 1, 1); gl.uniform2f(u.rotv, 1, 0);
      gl.uniform4fv(u.crop, room.crop); gl.uniform1f(u.depth, film ? op[4] + .002 : room.meta.fire[3] - .012); gl.uniform1f(u.alpha, wipe < 1 && old ? (mainId === scene ? wipe * 2 - 1 : 1 - wipe * 2) : 1); gl.uniform1f(u.time, time);
      gl.uniform3fv(u.tint, env.fireTint); gl.uniform1f(u.tintA, env.fireTintA);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    this.flushSprites(view, main, false);
    if (env.snow > .004 && mainId !== 'room') {
      const u = this.use('snow'); gl.bindVertexArray(this.quad);
      gl.uniform4fv(u.view, view); gl.uniform1f(u.time, time); gl.uniform1f(u.wind, env.wind); gl.uniform1f(u.amount, env.snow);
      gl.uniform4fv(u.crop, main ? main.crop : [0, 0, 1, 1]); this.bind(u.td, 0, main ? main.tex[3] : this.black);
      const k = .62 * (env.lit[mainId]?.amb[1] ?? .4) + .1; gl.uniform3f(u.col, k * .9 + env.flash[0] * .3, k + env.flash[1] * .3, k * 1.22 + env.flash[2] * .3); gl.uniform1f(u.alpha, 1);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, env.snow > 1 ? 9000 : 5200);
    }
    this.flushParts(view, main);
    this.flushSprites(view, main, true);

    // Glow, then tone mapping.
    gl.disable(gl.BLEND); gl.bindVertexArray(this.tri);
    let src = this.rt, u = this.use('down');
    this.mips.forEach((m, i) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, m.f); gl.viewport(0, 0, m.w, m.h);
      this.bind(u.t, 0, src.t); gl.uniform2f(u.px, .5 / src.w * (i ? 1 : 1), .5 / src.h); gl.uniform1f(u.thr, i ? 0 : .62);
      gl.drawArrays(gl.TRIANGLES, 0, 3); src = m;
    });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); u = this.use('up');
    for (let i = this.mips.length - 1; i > 0; i--) {
      const a = this.mips[i], b = this.mips[i - 1];
      gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h);
      this.bind(u.t, 0, a.t); gl.uniform2f(u.px, 1 / a.w, 1 / a.h); gl.uniform1f(u.k, .62); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    u = this.use('post'); this.bind(u.t, 0, this.rt.t); this.bind(u.bl, 1, this.mips[0].t);
    gl.uniform1f(u.exposure, env.exposure); gl.uniform1f(u.fade, env.fade); gl.uniform1f(u.dim, env.dim); gl.uniform1f(u.seed, (time * 7.13) % 1);
    gl.uniform4fv(u.view, view); gl.uniform3fv(u.spot, env.spot); gl.uniform1f(u.spotA, env.spotA);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.parts.length = 0; this.cmds.length = 0;
  }
}
