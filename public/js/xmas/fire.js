// The Yule log. The flames are drawn into a small texture of "heat" that the
// stage colours: three rows of tongues of different heights, bent and torn by
// noise that rises through them, so they flicker for ever without a loop.

const VS = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;
const FS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform float time, power, gust, lean;
float h1(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.53+vn(p*2.03+3.1)*.29+vn(p*4.1+7.7)*.18; }
float row(float x, float y, float seed, float wide, float tall, float dens, float speed){
  // warp: the higher up, the more a flame is pushed about
  float t = time*speed;
  float wy = smoothstep(.0,.55,y);
  x += (fb(vec2(x*2.6+seed, y*2.4-t*1.25))-.5)*(.10+.85*wy)*(1.+gust*.8) + (fb(vec2(x*8.+seed*3., y*6.-t*2.6))-.5)*.16*smoothstep(.02,.3,y);
  x += lean*y*.35;
  y += (fb(vec2(x*6.+seed*2., y*3.-t*1.7))-.5)*.42*wy;
  float env = pow(smoothstep(wide*1.15, 0., abs(x)),.62);
  // each cell along the log is one tongue with its own slow life
  float c = x*dens+seed*7.; float i = floor(c), f = fract(c)-.5, h = 0.;
  for (int k=-1;k<=1;k++){ float id=i+float(k), r=h1(vec2(id,seed)), d=f-float(k)-(r-.5)*.5;
    float life=0.30+.95*vn(vec2(id*3.7+seed, time*(.7+.7*r)));
    float H=tall*env*life*(.6+.55*r)*power; float q=y/max(H,.001);
    float body=1.-q; float wdt=(.60*pow(max(0.,1.-q),.8)+.02)*(1.-.35*smoothstep(.25,.0,q));
    h=max(h, smoothstep(0.,.42,body)*smoothstep(wdt,wdt*.25,abs(d))*step(q,1.)*(.36+.72*body)); }
  // tear holes that rise through the flame
  float tear = fb(vec2(x*6.5+seed*5., y*4.2-t*2.1));
  return h - smoothstep(.42,.80,tear)*(.25+1.1*y/max(tall,.01))*.62;
}
void main(){
  float x=(uv.x-.5)*2., y=uv.y;
  float a = row(x,y,1.3,.66,.92,3.1,1.);
  float b = row(x,y,4.7,.60,1.28,2.1,.82)*.88;
  float c = row(x,y,8.1,.72,.48,5.3,1.25);
  float h = max(max(a,b),c)+.16*max(0.,min(a,b));
  // blue-dark root where the gas leaves the log
  h *= smoothstep(-.01,.05,y);
  // a scrap of flame lets go now and then
  float s = smoothstep(.70,.86,fb(vec2(x*4.+2., y*3.4-time*2.3)))*smoothstep(.62,.40,y)*smoothstep(.18,.34,y)*smoothstep(.5,.2,abs(x))*.7;
  o = vec4(clamp(max(h,s*power),0.,1.3),0,0,1);
}`;

export class Fire {
  constructor(gl, w = 320, h = 288) {
    this.gl = gl; this.w = w; this.h = h; this.time = Math.random() * 500; this.gust = 0;
    const p = this.p = gl.createProgram();
    for (const [ty, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    this.u = {}; for (const n of ['time', 'power', 'gust', 'lean']) this.u[n] = gl.getUniformLocation(p, n);
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    this.heat = [{ t, f }];
  }

  // Caller has the full-screen triangle's vertex array bound.
  step(dt, { power = 1, gust = 0 } = {}) {
    const gl = this.gl;
    this.time += Math.min(dt, .1) * (1 + .25 * this.gust);
    this.gust += (gust - this.gust) * Math.min(1, dt * 3);
    gl.viewport(0, 0, this.w, this.h); gl.disable(gl.BLEND);
    gl.useProgram(this.p); gl.bindFramebuffer(gl.FRAMEBUFFER, this.heat[0].f);
    gl.uniform1f(this.u.time, this.time); gl.uniform1f(this.u.power, power); gl.uniform1f(this.u.gust, this.gust);
    gl.uniform1f(this.u.lean, Math.sin(this.time * .37) * .12 + Math.sin(this.time * 1.13) * .08);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
