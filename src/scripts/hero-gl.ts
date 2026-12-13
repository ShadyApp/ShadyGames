/**
 * Fond du haut de page : un brouillard de néons rose et cyan, en WebGL,
 * qui réagit doucement à la souris. Une image fixe si l'animation est réduite.
 */
const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform vec3 uA; uniform vec3 uB;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
}
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a*noise(p); p = p*2.03 + 17.0; a *= 0.5; } return v; }
void main(){
  vec2 uv = gl_FragCoord.xy / uRes; vec2 p = (gl_FragCoord.xy - 0.5*uRes) / uRes.y;
  float t = uTime * 0.06;
  vec2 m = (uMouse - 0.5) * 0.35;
  vec2 q = vec2(fbm(p*1.6 + t + m), fbm(p*1.6 - t + 4.0));
  vec2 r = vec2(fbm(p*2.2 + 3.0*q + vec2(1.7, 9.2) + t*1.4), fbm(p*2.2 + 3.0*q + vec2(8.3, 2.8) - t));
  float f = fbm(p*1.8 + 2.5*r);
  vec3 col = vec3(0.027, 0.024, 0.043);
  col = mix(col, uA * 0.85, smoothstep(0.45, 0.95, f) * smoothstep(0.1, 0.8, r.x));
  col = mix(col, uB * 0.8, smoothstep(0.5, 1.0, f) * smoothstep(0.2, 0.9, q.y));
  col *= smoothstep(1.25, 0.2, length(p*vec2(0.9, 1.2)));
  col *= 0.55 + 0.45 * smoothstep(0.0, 0.5, uv.y);
  gl_FragColor = vec4(col, 1.0);
}`;
const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

function hex(c: string): [number, number, number] {
  const n = parseInt(c.trim().replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function initHeroGL(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return;
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const css = getComputedStyle(document.documentElement);
  gl.uniform3fv(u('uA'), hex(css.getPropertyValue('--accent') || '#ff4a6b'));
  gl.uniform3fv(u('uB'), hex(css.getPropertyValue('--accent-2') || '#3cc8ff'));

  const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
  addEventListener('pointermove', (e) => { mouse.tx = e.clientX / innerWidth; mouse.ty = 1 - e.clientY / innerHeight; }, { passive: true });

  const scale = Math.min(devicePixelRatio, 1.5) * 0.6; // rendu sous-échantillonné : doux et léger
  const resize = () => {
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u('uRes'), canvas.width, canvas.height);
  };
  resize();
  new ResizeObserver(resize).observe(canvas);

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(canvas);
  const start = performance.now();
  const frame = (now: number) => {
    if (visible) {
      mouse.x += (mouse.tx - mouse.x) * 0.04;
      mouse.y += (mouse.ty - mouse.y) * 0.04;
      gl.uniform1f(u('uTime'), (now - start) / 1000 + 20);
      gl.uniform2f(u('uMouse'), mouse.x, mouse.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (!still) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  canvas.classList.add('is-ready');
}
