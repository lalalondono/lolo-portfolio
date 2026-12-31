/* Opened straight from a computer (file://), browsers refuse to let the page read its own pictures' pixels.
   There, reading pixels falls back to a solid picture so nothing stops working; online this never runs. */
if(location.protocol === 'file:'){
  const read = CanvasRenderingContext2D.prototype.getImageData;
  CanvasRenderingContext2D.prototype.getImageData = function(x, y, w, h, o){
    try{ return read.call(this, x, y, w, h, o); }catch(e){ const d = new ImageData(Math.max(1, Math.abs(w | 0)), Math.max(1, Math.abs(h | 0))); d.data.fill(255); return d; }
  };
}
(function(){
const P = DATA.projects, N = P.length;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s);
/* ================= GOOEY NAV ================= */
/* Vanilla port of React Bits <GooeyNav /> (JS + CSS variant). The active pill breaks into droplets that fly to the
   newly selected item and melt back into a pill (WebGL2 signed-distance field; plain sliding pill as fallback).
   Extra options for this site: `pressed` uses aria-pressed instead of aria-current (for toggles), item.id,
   item.icon as an HTML string, and set(-1) to show no pill (no section selected). */
const GN = { MAX_DROPS:32, MAX_PILLS:4, MARGIN:72 };
const GN_THEMES = {
  dark:  { '--gn-frame':'rgba(38, 35, 46, 0.66)', '--gn-frame-edge':'rgba(255, 255, 255, 0.08)', '--gn-frame-highlight':'rgba(255, 255, 255, 0.07)',
           '--gn-frame-shadow':'0 22px 44px -20px rgba(0, 0, 0, 0.8), 0 6px 16px -8px rgba(0, 0, 0, 0.5)', '--gn-ink':'#f4f4f5', '--gn-muted':'rgba(244, 244, 245, 0.62)' },
  light: { '--gn-frame':'rgba(240, 240, 243, 0.8)', '--gn-frame-edge':'rgba(24, 24, 27, 0.07)', '--gn-frame-highlight':'rgba(255, 255, 255, 0.95)',
           '--gn-frame-shadow':'0 22px 44px -22px rgba(24, 24, 27, 0.3), 0 6px 16px -10px rgba(24, 24, 27, 0.16)', '--gn-ink':'#27272a', '--gn-muted':'rgba(39, 39, 42, 0.62)' }
};
const GN_PILLS = { dark:{ color:'#f4f4f5', hover:'rgba(255, 255, 255, 0.08)', shadow:0.4 }, light:{ color:'#27272a', hover:'rgba(24, 24, 27, 0.06)', shadow:0.2 } };
const GN_VERT = `#version 300 es
in vec2 aPosition;
void main() { gl_Position = vec4(aPosition, 0.0, 1.0); }
`;
const GN_FRAG = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform float uRatio;
uniform vec4 uPills[${GN.MAX_PILLS}];
uniform vec4 uHover;
uniform vec4 uDrops[${GN.MAX_DROPS}];
uniform vec2 uTails[${GN.MAX_DROPS}];
uniform vec3 uTints[${GN.MAX_DROPS}];
uniform int uCount;
uniform float uSmooth;
uniform vec3 uPill;
uniform vec4 uHoverColor;
uniform float uShadow;
out vec4 outColor;
float sdPill(vec2 p, vec4 box) {
  vec2 extent = max(box.zw, vec2(0.0));
  float r = min(extent.x, extent.y);
  vec2 q = abs(p - box.xy) - extent + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a; vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec4 blend(vec4 a, vec4 b, float k) {
  float h = clamp(0.5 + 0.5 * (b.w - a.w) / k, 0.0, 1.0);
  return vec4(mix(b.rgb, a.rgb, h), mix(b.w, a.w, h) - k * h * (1.0 - h));
}
vec4 field(vec2 p) {
  vec4 shape = vec4(uPill, 1e5);
  for (int i = 0; i < ${GN.MAX_PILLS}; i++) {
    vec4 pill = uPills[i];
    if (pill.z <= 0.0) continue;
    shape = blend(shape, vec4(uPill, sdPill(p, pill)), uSmooth);
  }
  for (int i = 0; i < ${GN.MAX_DROPS}; i++) {
    if (i >= uCount) break;
    vec4 drop = uDrops[i];
    if (drop.z <= 0.0) continue;
    float d = sdCapsule(p, drop.xy, drop.xy - uTails[i], drop.z);
    if (d > shape.w + uSmooth) continue;
    shape = blend(shape, vec4(uTints[i], d), uSmooth);
  }
  return shape;
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uRatio - gl_FragCoord.y) / uRatio;
  vec4 shape = field(p);
  float d = shape.w;
  float aa = max(fwidth(d), 0.35);
  float body = clamp(0.5 - d / aa, 0.0, 1.0);
  vec2 grad = vec2(dFdx(d), -dFdy(d));
  vec2 n = length(grad) > 0.0001 ? normalize(grad) : vec2(0.0, 1.0);
  float rim = (1.0 - smoothstep(0.0, 1.6, -d)) * max(0.0, -n.y) * 0.3;
  vec3 fill = mix(shape.rgb, vec3(1.0), rim) * (1.0 - 0.06 * max(0.0, n.y) * (1.0 - smoothstep(0.0, 6.0, -d)));
  float lifted = field(p - vec2(0.0, 3.0)).w;
  float shadow = (1.0 - smoothstep(-3.0, 9.0, lifted)) * uShadow * (1.0 - body);
  float hover = clamp(0.5 - sdPill(p, uHover) / aa, 0.0, 1.0) * uHoverColor.a;
  vec4 color = vec4(0.0, 0.0, 0.0, shadow);
  color = vec4(uHoverColor.rgb * hover, hover) + color * (1.0 - hover);
  color = vec4(fill * body, body) + color * (1.0 - body);
  outColor = color;
}
`;
const gnParse = value => {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(value).trim());
  if(m){ const hex = m[1].length === 3 ? m[1].replace(/./g, d => d + d) : m[1]; return [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).concat(1); }
  const rgba = /rgba?\(([^)]+)\)/i.exec(String(value));
  if(rgba){ const p = rgba[1].split(',').map(parseFloat); return [p[0] / 255, p[1] / 255, p[2] / 255, p[3] ?? 1]; }
  return [1, 1, 1, 1];
};
const gnInk = rgb => (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] > 0.55 ? '#18161d' : '#ffffff');
const gnClamp = v => Math.min(1, Math.max(0, v));
const gnTravel = t => { const x = gnClamp(t); return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };
const gnBez = (a, b, c, d, t) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
const gnPillPath = (x, y, w, h) => {
  if(w <= 0.5 || h <= 0.5) return '';
  const r = Math.min(w, h) / 2;
  return `M${x + r},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + h - r}A${r},${r} 0 0 1 ${x + w - r},${y + h}H${x + r}A${r},${r} 0 0 1 ${x},${y + h - r}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}Z`;
};

function createGooeyNav(mount, o){
  const s = Object.assign({
    items:[], active:0, theme:'dark', color:null, activeTextColor:null, colors:[], size:'md', frame:true,
    animationTime:600, particleCount:15, timeVariance:300, spread:56, gooeyness:0.5, wobble:0.5, hoverEffect:true,
    tag:'nav', label:'', className:'', pressed:false, onSelect:null
  }, o);
  const palette = s.theme === 'light' ? 'light' : 'dark';
  const pillColor = s.color || GN_PILLS[palette].color;
  const pillRgb = gnParse(pillColor);
  const set = {
    pillRgb, tints:s.colors.map(gnParse), hoverRgb:gnParse(GN_PILLS[palette].hover), shadow:GN_PILLS[palette].shadow
  };
  let current = s.active;

  /* markup, as the component renders it */
  const root = document.createElement(s.tag);
  root.className = `gooey-nav gooey-nav--${s.size}${s.frame ? ' gooey-nav--framed' : ''} ${s.className}`.trim();
  if(s.label) root.setAttribute(s.tag === 'nav' ? 'aria-label' : 'aria-label', s.label);
  if(s.tag !== 'nav') root.setAttribute('role', 'group');
  Object.entries(GN_THEMES[palette]).forEach(([k, v]) => root.style.setProperty(k, v));
  root.style.setProperty('--gn-pill', pillColor);
  root.style.setProperty('--gn-active-ink', s.activeTextColor || gnInk(pillRgb));
  if(s.frame){ const rim = document.createElement('span'); rim.className = 'gooey-nav__rim'; root.appendChild(rim); }
  const stage = document.createElement('div'); stage.className = 'gooey-nav__stage';
  const canvas = document.createElement('canvas'); canvas.className = 'gooey-nav__canvas'; canvas.setAttribute('aria-hidden', 'true');
  const fallback = document.createElement('span'); fallback.className = 'gooey-nav__fallback'; fallback.setAttribute('aria-hidden', 'true');
  const list = document.createElement('ul'); list.className = 'gooey-nav__list';
  const overlay = document.createElement('ul'); overlay.className = 'gooey-nav__list gooey-nav__list--active'; overlay.setAttribute('aria-hidden', 'true');
  const content = it => `${it.icon ? `<span class="gooey-nav__icon">${it.icon}</span>` : ''}${it.label ? `<span class="gooey-nav__label">${it.label}</span>` : ''}`;
  const links = s.items.map((it, i) => {
    const li = document.createElement('li'); li.className = 'gooey-nav__item'; li.dataset.gooeyIndex = i;
    const el = document.createElement(it.href ? 'a' : 'button');
    el.className = 'gooey-nav__link'; el.innerHTML = content(it);
    if(it.href) el.href = it.href; else el.type = 'button';
    if(it.id) el.id = it.id;
    if(it.title) el.title = it.title;
    el.addEventListener('click', e => {
      if(!it.href || it.href === '#') e.preventDefault();
      if(s.onSelect) s.onSelect(i, it);
    });
    li.appendChild(el); list.appendChild(li);
    const oli = document.createElement('li'); oli.className = 'gooey-nav__item';
    oli.innerHTML = `<span class="gooey-nav__link">${content(it)}</span>`; overlay.appendChild(oli);
    return el;
  });
  stage.append(canvas, fallback, list, overlay); root.appendChild(stage);
  mount.replaceWith ? mount.replaceWith(root) : mount.appendChild(root);

  const marks = () => links.forEach((el, i) => {
    const on = i === current;
    el.parentNode.toggleAttribute('data-active', on);
    if(s.pressed) el.setAttribute('aria-pressed', on);
    else if(on) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
  });
  marks();

  /* engine */
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = canvas.getContext('webgl2', { alpha:true, premultipliedAlpha:true, antialias:false });
  let pipeline = null;
  if(gl){
    const prog = gl.createProgram();
    const sh = (t, src) => { const x = gl.createShader(t); gl.shaderSource(x, src); gl.compileShader(x); return x; };
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, GN_VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, GN_FRAG)); gl.linkProgram(prog);
    if(gl.getProgramParameter(prog, gl.LINK_STATUS)){
      const names = ['uSize', 'uRatio', 'uPills', 'uHover', 'uDrops', 'uTails', 'uTints', 'uCount', 'uSmooth', 'uPill', 'uHoverColor', 'uShadow'];
      const buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      pipeline = { program:prog, uniforms:Object.fromEntries(names.map(n => [n, gl.getUniformLocation(prog, n)])), buffer, position:gl.getAttribLocation(prog, 'aPosition') };
    }
  }
  fallback.style.display = pipeline ? 'none' : 'block';
  canvas.style.display = pipeline ? 'block' : 'none';

  const M = GN.MARGIN;
  const view = { width:0, height:0 };
  let rects = [], target = -1, raf = 0, last = 0;
  const pills = new Map(), drops = [];
  const hover = { x:0, y:0, w:0, h:0, alpha:0, index:-1 };
  const pillData = new Float32Array(GN.MAX_PILLS * 4), dropData = new Float32Array(GN.MAX_DROPS * 4);
  const tailData = new Float32Array(GN.MAX_DROPS * 2), tintData = new Float32Array(GN.MAX_DROPS * 3);

  const measure = () => {
    const box = stage.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 2);
    view.width = box.width; view.height = box.height;
    const ow = box.width + M * 2, oh = box.height + M * 2;
    Object.assign(canvas.style, { left:`${-M}px`, top:`${-M}px`, width:`${ow}px`, height:`${oh}px` });
    const w = Math.max(1, Math.round(ow * ratio)), h = Math.max(1, Math.round(oh * ratio));
    if(canvas.width !== w || canvas.height !== h){ canvas.width = w; canvas.height = h; }
    rects = Array.from(list.children).map(item => { const r = item.getBoundingClientRect(); return { x:r.left - box.left, y:r.top - box.top, w:r.width, h:r.height }; });
  };
  const trace = (boxes, blobs, smooth) => {
    const field = (x, y) => {
      let d = 1e5;
      const merge = v => { const h = gnClamp(0.5 + (0.5 * (v - d)) / smooth); d = v + (d - v) * h - smooth * h * (1 - h); };
      for(const b of boxes){
        const r = Math.min(b.hw, b.hh), qx = Math.abs(x - b.cx) - b.hw + r, qy = Math.abs(y - b.cy) - b.hh + r;
        merge(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r);
      }
      for(const b of blobs){
        const px = x - b.x, py = y - b.y, bx = -b.tx, by = -b.ty, span = bx * bx + by * by;
        const h = span > 0.0001 ? gnClamp((px * bx + py * by) / span) : 0;
        const v = Math.hypot(px - bx * h, py - by * h) - b.r;
        if(v > d + smooth) continue;
        merge(v);
      }
      return d;
    };
    const step = 2, parts = [];
    for(let y = 0; y < view.height; y += 1){
      const cy = y + 0.5;
      let prev = field(0, cy), start = prev < 0 ? 0 : null;
      for(let x = step; x <= view.width + step; x += step){
        const v = field(Math.min(x, view.width), cy);
        if(prev < 0 !== v < 0){
          const cross = x - step + (step * prev) / (prev - v);
          if(v < 0) start = cross;
          else if(start !== null){ parts.push(`M${start.toFixed(1)},${y}H${cross.toFixed(1)}V${y + 1}H${start.toFixed(1)}Z`); start = null; }
        }
        prev = v;
      }
      if(start !== null) parts.push(`M${start.toFixed(1)},${y}H${view.width}V${y + 1}H${start.toFixed(1)}Z`);
    }
    return parts.join('');
  };
  const pill = i => { if(!pills.has(i)) pills.set(i, { mass:0, scale:0, velocity:0, outgoing:0 }); return pills.get(i); };
  const shape = (i, amount) => {
    const r = rects[i];
    if(!r || amount <= 0.002) return null;
    const h = r.h * Math.min(1.08, 0.42 + 0.58 * Math.sqrt(Math.max(0, amount)));
    const w = Math.max(h, r.w * Math.max(0, amount) ** 0.75);
    return { x:r.x + r.w / 2 - w / 2, y:r.y + r.h / 2 - h / 2, w, h };
  };
  const plan = (drop, i, now, fresh) => {
    const r = rects[i]; if(!r) return;
    const reach = Math.max(0, s.spread);
    const ex = r.x + r.w / 2 + (Math.random() - 0.5) * r.w * 0.45, ey = r.y + r.h / 2 + (Math.random() - 0.5) * r.h * 0.2;
    const base = Math.max(0.15, s.animationTime / 1000), variance = (Math.random() - 0.5) * (Math.max(0, s.timeVariance) / 1000);
    const duration = Math.max(0.15, base * (0.62 + Math.random() * 0.32) + variance * 0.6);
    const out = Math.random() * Math.PI * 2, into = Math.random() * Math.PI * 2;
    const burst = reach * (0.7 + Math.random() * 0.6), swing = reach * (0.55 + Math.random() * 0.55), carry = Math.min(duration / 3, 0.12);
    drop.index = i; drop.start = now; drop.duration = duration;
    drop.path = [drop.x, drop.y,
      fresh ? drop.x + Math.cos(out) * burst * 1.6 : drop.x + drop.vx * carry,
      fresh ? drop.y + Math.sin(out) * burst * 1.6 : drop.y + drop.vy * carry,
      ex + Math.cos(into) * swing * 1.5, ey + Math.sin(into) * swing * 1.5, ex, ey];
  };
  const emit = (from, to, now) => {
    const src = pills.get(from), r = rects[from];
    if(!src || !r || !rects[to]) return;
    const avail = src.mass - src.outgoing;
    if(avail <= 0.002) return;
    const count = Math.min(GN.MAX_DROPS - drops.length, Math.max(1, Math.round(Math.max(1, s.particleCount) * avail)));
    if(count <= 0) return;
    const win = Math.max(0.15, s.animationTime / 1000) * 0.16;
    for(let k = 0; k < count; k++){
      const mass = avail / count; src.outgoing += mass;
      drops.push({ x:r.x + r.w / 2 + (Math.random() - 0.5) * r.w * 0.6, y:r.y + r.h / 2 + (Math.random() - 0.5) * r.h * 0.3, vx:0, vy:0,
        mass, size:0.8 + Math.random() * 0.4, given:0, source:from, index:to, leave:now + Math.random() * win * 1000,
        emerged:0, absorbed:0, state:'waiting', tint:set.tints.length ? set.tints[Math.floor(Math.random() * set.tints.length)] : null });
    }
  };
  const render = () => {
    const height = rects[target]?.h ?? rects[0]?.h ?? 36;
    const smooth = height * (0.18 + 0.5 * gnClamp(s.gooeyness));
    const boxes = [], blobs = [];
    for(const [i, st] of pills){ const b = shape(i, st.scale); if(b) boxes.push({ cx:b.x + b.w / 2, cy:b.y + b.h / 2, hw:b.w / 2, hh:b.h / 2 }); }
    for(const d of drops){
      if(d.state === 'waiting') continue;
      const radius = 0.26 * height * d.size * Math.min(d.emerged, 1 - d.absorbed);
      if(radius <= 0.05) continue;
      const speed = Math.hypot(d.vx, d.vy), len = Math.min(radius * 1.1, speed * 0.018);
      blobs.push({ x:d.x, y:d.y, r:radius, tx:speed > 0.01 ? d.vx / speed * len : 0, ty:speed > 0.01 ? d.vy / speed * len : 0, tint:d.tint });
    }
    if(boxes.length === 1 && !blobs.length){ const b = boxes[0]; overlay.style.clipPath = `path('${gnPillPath(b.cx - b.hw, b.cy - b.hh, b.hw * 2, b.hh * 2)}')`; }
    else overlay.style.clipPath = `path('${trace(boxes, blobs, smooth) || 'M0,0Z'}')`;
    overlay.style.visibility = 'visible';
    if(!pipeline){
      const b = shape(target, 1);
      if(b){ fallback.style.transform = `translate(${b.x.toFixed(2)}px, ${b.y.toFixed(2)}px)`; fallback.style.width = `${b.w}px`; fallback.style.height = `${b.h}px`; }
      fallback.style.opacity = b ? '1' : '0';
      return;
    }
    let slot = 0;
    for(const b of boxes){ if(slot >= GN.MAX_PILLS) break; pillData.set([b.cx + M, b.cy + M, b.hw, b.hh], slot * 4); slot++; }
    pillData.fill(0, slot * 4);
    let count = 0;
    for(const b of blobs){
      if(count >= GN.MAX_DROPS) break;
      dropData.set([b.x + M, b.y + M, b.r, 0], count * 4);
      tailData.set([b.tx, b.ty], count * 2);
      const t = b.tint || set.pillRgb; tintData.set([t[0], t[1], t[2]], count * 3);
      count++;
    }
    const { program, uniforms:u, buffer, position } = pipeline;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.enableVertexAttribArray(position); gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(u.uSize, view.width + M * 2, view.height + M * 2);
    gl.uniform1f(u.uRatio, canvas.width / Math.max(1, view.width + M * 2));
    gl.uniform4fv(u.uPills, pillData);
    gl.uniform4f(u.uHover, hover.x + M, hover.y + M, hover.w / 2, hover.h / 2);
    gl.uniform4fv(u.uDrops, dropData); gl.uniform2fv(u.uTails, tailData); gl.uniform3fv(u.uTints, tintData);
    gl.uniform1i(u.uCount, count);
    gl.uniform1f(u.uSmooth, smooth);
    gl.uniform3f(u.uPill, set.pillRgb[0], set.pillRgb[1], set.pillRgb[2]);
    gl.uniform4f(u.uHoverColor, set.hoverRgb[0], set.hoverRgb[1], set.hoverRgb[2], set.hoverRgb[3] * hover.alpha);
    gl.uniform1f(u.uShadow, set.shadow);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const frame = now => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    const emergeTime = 0.09, absorbTime = 0.12;
    for(let i = drops.length - 1; i >= 0; i--){
      const d = drops[i];
      if(d.state === 'waiting'){ if(now < d.leave) continue; d.state = 'flying'; plan(d, d.index, now, true); }
      if(d.state === 'flying'){
        d.emerged = Math.min(1, d.emerged + dt / emergeTime);
        const src = pills.get(d.source);
        if(src && d.given < d.mass){
          const st = Math.min(d.mass * (dt / emergeTime), d.mass - d.given);
          src.mass = Math.max(0, src.mass - st); src.outgoing = Math.max(0, src.outgoing - st); d.given += st;
        }
        const t = gnClamp((now - d.start) / 1000 / d.duration), e = gnTravel(t);
        const [x0, y0, x1, y1, x2, y2, x3, y3] = d.path;
        const x = gnBez(x0, x1, x2, x3, e), y = gnBez(y0, y1, y2, y3, e);
        if(dt > 0){ d.vx = (x - d.x) / dt; d.vy = (y - d.y) / dt; }
        d.x = x; d.y = y;
        if(t >= 1) d.state = 'absorbing';
      }
      if(d.state === 'absorbing'){
        const st = Math.min(1 - d.absorbed, dt / absorbTime);
        d.absorbed += st; d.vx *= 0.8; d.vy *= 0.8;
        const host = pill(d.index); host.mass = Math.min(1, host.mass + d.mass * st);
        if(d.absorbed >= 1) drops.splice(i, 1);
      }
    }
    const zeta = reduced ? 1 : 1 - 0.72 * gnClamp(s.wobble), omega = 26;
    const steps = Math.max(1, Math.ceil(dt / (1 / 240))), h = dt / steps;
    for(const [i, st] of pills){
      for(let k = 0; k < steps; k++){ st.velocity += (omega * omega * (st.mass - st.scale) - 2 * zeta * omega * st.velocity) * h; st.scale += st.velocity * h; }
      if(i !== target && st.mass <= 0.002 && st.outgoing <= 0.002 && Math.abs(st.scale) < 0.004) pills.delete(i);
    }
    if(hover.index >= 0 && rects[hover.index]){
      const r = rects[hover.index], k = 1 - Math.exp(-dt / 0.06);
      hover.x += (r.x + r.w / 2 - hover.x) * k; hover.y += (r.y + r.h / 2 - hover.y) * k;
      hover.w += (r.w - hover.w) * k; hover.h += (r.h - hover.h) * k;
    }
    const hoverGoal = s.hoverEffect && hover.index >= 0 && hover.index !== target ? 1 : 0;
    hover.alpha += (hoverGoal - hover.alpha) * (1 - Math.exp(-dt / 0.08));
    render();
    const host = pills.get(target);
    const resting = drops.length === 0 && (target < 0 ? pills.size === 0 : pills.size === 1 && host && Math.abs(host.mass - host.scale) < 0.0008 && Math.abs(host.velocity) < 0.004);
    const hr = rects[hover.index];
    const hovering = Math.abs(hoverGoal - hover.alpha) > 0.003 || (hr && Math.abs(hr.x + hr.w / 2 - hover.x) + Math.abs(hr.w - hover.w) > 0.1);
    if(!resting || hovering) raf = requestAnimationFrame(frame);
    else { if(host){ host.mass = 1; host.scale = 1; host.velocity = 0; } hover.alpha = hoverGoal; render(); }
  };
  const wake = () => { if(raf) return; last = performance.now(); raf = requestAnimationFrame(frame); };
  const settle = i => {
    pills.clear(); drops.length = 0; target = i;
    if(i >= 0){ const st = pill(i); st.mass = 1; st.scale = 1; st.velocity = 0; }
    render();
  };
  const go = (i, animate) => {
    if(i === target) return;
    if(i < 0 && target >= 0 && animate && !reduced){
      /* nothing selected any more: the pill drains away instead of jumping */
      target = -1;
      for(const st of pills.values()) st.mass = 0;
      drops.length = 0;
      wake(); return;
    }
    if(!rects[i] || !animate || reduced || target < 0 || !rects[target]){ settle(i); return; }
    const now = performance.now();
    target = i; pill(i);
    for(const d of drops){
      d.index = i;
      if(d.state === 'flying') plan(d, i, now, false);
      if(d.state === 'absorbing'){ d.state = 'flying'; d.mass *= 1 - d.absorbed; d.absorbed = 0; plan(d, i, now, false); }
    }
    for(const from of [...pills.keys()]) if(from !== i) emit(from, i, now);
    wake();
  };
  list.addEventListener('pointerover', e => {
    const item = e.target.closest('[data-gooey-index]');
    if(!item || !list.contains(item)) return;
    const i = Number(item.dataset.gooeyIndex), r = rects[i];
    if(!r) return;
    if(hover.alpha < 0.01){ hover.x = r.x + r.w / 2; hover.y = r.y + r.h / 2; hover.w = r.w; hover.h = r.h; }
    hover.index = i; wake();
  });
  list.addEventListener('pointerleave', () => { hover.index = -1; wake(); });
  const ro = new ResizeObserver(() => { measure(); if(!drops.length) settle(target < 0 && current >= 0 ? current : target); else render(); });
  ro.observe(stage); ro.observe(list);
  measure(); settle(current);
  if(document.fonts) document.fonts.ready.then(() => { measure(); if(!drops.length) settle(target); });

  return {
    el:root, links,
    get index(){ return current; },
    set(i, animate = true){ if(i === current) return; current = i; marks(); go(i, animate); },
    /* repaint the pill in another colour (the 3D portfolio uses a light pill) */
    pill(c){ set.pillRgb = gnParse(c); root.style.setProperty('--gn-pill', c); root.style.setProperty('--gn-active-ink', gnInk(set.pillRgb)); const i = current; current = -1; this.set(i, false); }
  };
}

/* ================= HOME: circular gallery ================= */
/* Vanilla port of React Bits <CircularGallery /> (JS + CSS variant), with paper creases added to each card
   and clicks wired to the portfolio: click a side card to center it, click the centered card to open it. */
const CG = { SX:32, SY:24, INTRO:1.4, WORLD_H:16.57 };
const CG_VERT = `#version 300 es
in vec2 aPosition;
uniform vec2 uResolution;
uniform vec2 uCenter;
uniform vec2 uSize;
uniform float uAngle;
uniform float uPad;
uniform float uWave;
uniform float uWaveTime;
uniform float uFocal;
out vec2 vLocal;
void main() {
  vec2 local = aPosition * (uSize + 2.0 * uPad);
  vec2 unit = local / max(uSize, vec2(1.0));
  float z = uWave * (sin(unit.x * 4.0 + uWaveTime) + cos(unit.y * 2.0 + uWaveTime)) * 0.5;
  float depth = uFocal / max(uFocal - z, 1.0);
  float c = cos(uAngle);
  float s = sin(uAngle);
  vec2 turned = vec2(c * local.x - s * local.y, s * local.x + c * local.y);
  vLocal = local;
  gl_Position = vec4((uCenter + turned * depth) / (uResolution * 0.5), 0.0, 1.0);
}`;
const CG_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uTexture;
uniform vec2 uResolution;
uniform vec2 uSize;
uniform float uRadius;
uniform float uImageAspect;
uniform float uReady;
uniform vec3 uPlaceholder;
uniform float uAlpha;
uniform float uRing;
uniform vec3 uRingColor;
uniform float uRingWidth;
uniform float uRingGap;
uniform float uFade;
uniform float uShadow;
uniform float uBlur;
uniform vec2 uShadowOffset;
uniform float uCrease;
uniform float uSeed;
uniform float uClear;
in vec2 vLocal;
out vec4 outColor;
float roundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float smoother(float x) { x = clamp(x, 0.0, 1.0); return x * x * x * (x * (x * 6.0 - 15.0) + 10.0); }
float edgeFade() {
  if (uFade <= 0.0) return 1.0;
  float u = gl_FragCoord.x / uResolution.x;
  return smoother(u / uFade) * smoother((1.0 - u) / uFade);
}
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * n2(p); p *= 2.07; a *= 0.5; } return v; }
void main() {
  vec2 extent = uSize * 0.5;
  if (uShadow > 0.0) {
    float d = roundBox(vLocal - uShadowOffset, extent, uRadius);
    float a = uShadow * (1.0 - smoothstep(-uBlur, uBlur, d)) * uAlpha * edgeFade();
    outColor = vec4(0.0, 0.0, 0.0, a);
    return;
  }
  float d = roundBox(vLocal, extent, uRadius);
  float pixel = max(length(vec2(dFdx(d), dFdy(d))), 1e-4);
  float cover = clamp(0.5 - d / pixel, 0.0, 1.0);
  vec2 uv = vLocal / uSize + 0.5;
  float aspect = uSize.x / uSize.y;
  vec2 crop = aspect > uImageAspect ? vec2(1.0, uImageAspect / aspect) : vec2(aspect / uImageAspect, 1.0);
  if (uClear > 0.5) {
    /* a cut-out poster (the About sticker): keep its transparency, no paper, no shadow card */
    vec4 tex = texture(uTexture, (uv - 0.5) * crop + 0.5);
    float rr = clamp(0.5 - (abs(d - uRingGap - uRingWidth * 0.5) - uRingWidth * 0.5) / pixel, 0.0, 1.0) * uRing * 0.0;
    outColor = vec4(tex.rgb * tex.a, tex.a) * clamp(0.5 - d / pixel, 0.0, 1.0) * uReady * uAlpha * edgeFade() + vec4(uRingColor * rr, rr);
    return;
  }
  vec3 image = texture(uTexture, (uv - 0.5) * crop + 0.5).rgb;
  /* crumpled paper: crease lines and uneven tone, deeper while the gallery moves */
  vec2 q = uv * vec2(5.0, 6.5) + uSeed;
  float lines = smoothstep(0.035, 0.0, abs(fbm(q) - 0.5));
  float tone = fbm(q * 1.7 + 3.0) - 0.5;
  image = clamp(image + (tone * 0.06 - lines * 0.07) * (0.14 + uCrease * 0.6), 0.0, 1.0);
  vec3 color = mix(uPlaceholder, image, uReady);
  float body = cover * mix(0.08, 1.0, uReady);
  float band = abs(d - uRingGap - uRingWidth * 0.5) - uRingWidth * 0.5;
  float ring = clamp(0.5 - band / pixel, 0.0, 1.0) * uRing;
  vec4 card = vec4(color * body, body);
  vec4 outline = vec4(uRingColor * ring, ring);
  outColor = (card + outline * (1.0 - card.a)) * uAlpha * edgeFade();
}`;

function createCircularGallery(container, options){
  const cl = (v,a,b) => Math.min(b, Math.max(a, v));
  const ease = v => v * v * (3 - 2 * v);
  const wrap = (v,l) => ((v % l) + l) % l;
  const s = Object.assign({
    items:[], bend:3, textColor:'#ffffff', borderRadius:0.05, font:'bold 30px Inter',
    scrollSpeed:2, scrollEase:0.05, itemSize:1, itemAspect:0.78, gap:0.26, wave:1,
    fadeEdges:0.12, shadow:0.25, showTitles:true, snap:true, intro:true, label:'Image gallery',
    onOpen:null, onActiveChange:null, live:false, onCardPointer:null
  }, options);
  const fontScale = (() => { const m = String(s.font).match(/(\d+(?:\.\d+)?)px/); return m ? parseFloat(m[1]) / 30 : 1; })();

  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha:true, premultipliedAlpha:true, antialias:false, depth:false, stencil:false });
  if(!gl) return null;
  const compile = (type, src) => { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh);
    if(gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return sh; console.warn(gl.getShaderInfoLog(sh)); gl.deleteShader(sh); return null; };
  const vs = compile(gl.VERTEX_SHADER, CG_VERT), fs = compile(gl.FRAGMENT_SHADER, CG_FRAG);
  if(!vs || !fs) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.bindAttribLocation(prog, 0, 'aPosition'); gl.linkProgram(prog);
  gl.deleteShader(vs); gl.deleteShader(fs);
  if(!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  const u = {};
  for(let i = 0, n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i < n; i++){
    const info = gl.getActiveUniform(prog, i); u[info.name] = gl.getUniformLocation(prog, info.name);
  }

  /* DOM, mirroring the component's markup */
  container.classList.add('circular-gallery');
  container.setAttribute('role', 'region');
  container.setAttribute('aria-roledescription', 'carousel');
  container.setAttribute('aria-label', s.label);
  canvas.className = 'circular-gallery-canvas'; canvas.setAttribute('aria-hidden', 'true');
  const labelLayer = document.createElement('div'); labelLayer.className = 'circular-gallery-labels'; labelLayer.setAttribute('aria-hidden', 'true');
  const ul = document.createElement('ul'); ul.className = 'circular-gallery-hidden'; ul.dataset.galleryList = '';
  const buttons = s.items.map((item, index) => {
    const li = document.createElement('li'); const b = document.createElement('button');
    b.type = 'button'; b.textContent = item.text || item.alt || `Image ${index + 1}`;
    b.setAttribute('aria-label', `${b.textContent}, ${index + 1} of ${s.items.length}`);
    b.tabIndex = index === 0 ? 0 : -1;
    b.addEventListener('focus', () => api.focus(index));
    b.addEventListener('click', () => s.onOpen && s.onOpen(index));
    li.appendChild(b); ul.appendChild(li); return b;
  });
  container.append(canvas, labelLayer, ul);

  /* geometry */
  const verts = [], idx = [];
  for(let y = 0; y <= CG.SY; y++) for(let x = 0; x <= CG.SX; x++) verts.push(x / CG.SX - 0.5, y / CG.SY - 0.5);
  for(let y = 0; y < CG.SY; y++) for(let x = 0; x < CG.SX; x++){
    const a = y * (CG.SX + 1) + x, b = a + 1, c = a + CG.SX + 1, d = c + 1; idx.push(a, b, d, a, d, c);
  }
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const blank = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, blank);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0,0,0,0]));

  const probe = document.createElement('canvas').getContext('2d', { willReadFrequently:true });
  const parse = v => { probe.clearRect(0,0,1,1); probe.fillStyle = '#fff'; probe.fillStyle = v; probe.fillRect(0,0,1,1);
    const [r,g,b] = probe.getImageData(0,0,1,1).data; return [r/255, g/255, b/255]; };
  const textRGB = parse(s.textColor);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const textures = new Map();
  const view = { width:1, height:1, ratio:1 };
  const state = { scroll:0, target:0, velocity:0, intro: s.intro && !reduce ? 0 : 1, waveTime:0, ring:0, keyboard:false,
                  hovered:null, hover:new Map(), drag:null, lastInput:0, active:0, spacing:1 };
  let cards = [], pool = [], raf = 0, last = 0, snapTimer = 0, typing = false, paused = false;

  const upload = e => {
    gl.bindTexture(gl.TEXTURE_2D, e.texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, e.canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    e.aspect = e.canvas.width / Math.max(1, e.canvas.height);
  };
  const textureFor = item => {
    const key = item.canvas || item.image;
    if(textures.has(key)) return textures.get(key);
    const entry = { texture:null, aspect:1, ready:0, loaded:false, canvas:item.canvas || null };
    textures.set(key, entry);
    if(item.canvas){
      /* live poster: a 2D canvas re-uploaded every frame (one shared WebGL context for all posters) */
      entry.texture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, entry.texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      upload(entry); entry.loaded = true;
      return entry;
    }
    const url = item.image;
    const img = new Image(); img.decoding = 'async';
    img.onload = () => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if(aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      entry.texture = t; entry.aspect = img.naturalWidth / Math.max(1, img.naturalHeight); entry.loaded = true; wake();
    };
    img.src = url;
    return entry;
  };

  const measure = () => {
    const height = 0.6 * view.height * s.itemSize, width = height * s.itemAspect;
    const scale = Math.min(1, (view.width * 0.82) / width);
    return { w: width * scale, h: height * scale, spacing: width * scale * (1 + s.gap) };
  };
  const arcOf = x => {
    if(!s.bend) return { y:0, angle:0 };
    const depth = (Math.abs(s.bend) * view.height) / CG.WORLD_H;
    const half = Math.max(view.width, view.height * 1.9) / 2;
    const radius = (half * half + depth * depth) / (2 * depth);
    const reach = Math.min(Math.abs(x), half, radius * 0.999);
    const arc = radius - Math.sqrt(radius * radius - reach * reach);
    const angle = Math.sign(x) * Math.asin(reach / radius);
    return s.bend > 0 ? { y:-arc, angle:-angle } : { y:arc, angle };
  };
  const ensurePool = spacing => {
    const size = Math.ceil(view.width / Math.max(spacing, 1)) + 8;
    if(pool.length === size) return;
    labelLayer.replaceChildren();
    pool = Array.from({ length:size }, () => { const el = document.createElement('span'); el.className = 'circular-gallery-label';
      el.style.opacity = '0'; el.style.font = s.font; labelLayer.appendChild(el); return { el, slot:null, text:'' }; });
  };

  const layout = () => {
    const count = s.items.length;
    const { w, h, spacing } = measure();
    state.spacing = spacing;
    const introEase = 1 - Math.pow(1 - state.intro, 3);
    const scroll = state.scroll + (1 - introEase) * spacing * 1.6;
    const baseLabel = h * 0.072 * fontScale;
    const first = Math.floor((scroll - view.width / 2 - spacing * 2) / spacing);
    const lastSlot = Math.ceil((scroll + view.width / 2 + spacing * 2) / spacing);
    const next = [];
    for(let slot = first; slot <= lastSlot; slot++){
      const index = wrap(slot, count), item = s.items[index];
      const x = slot * spacing - scroll, arc = arcOf(x);
      const order = Math.abs(slot * spacing - state.scroll) / spacing;
      const shown = ease(cl(state.intro * 2.2 - order * 0.22, 0, 1));
      const lift = 1 + (state.hover.get(slot) || 0) * 0.04;
      next.push({ slot, index, item, entry:textureFor(item), x, y:arc.y - (1 - shown) * h * 0.18, angle:arc.angle,
                  w:w * lift, h:h * lift, radius:s.borderRadius * Math.min(w, h), alpha:shown, labelSize:baseLabel, seed:index * 1.37 + 0.4 });
    }
    next.sort((a, b) => Math.abs(b.x) - Math.abs(a.x));
    cards = next;
    return { w, h, spacing };
  };

  const draw = m => {
    const r = view.ratio;
    const speed = Math.min(Math.abs(state.velocity) / Math.max(m.spacing * 4, 1), 1);
    const wavePx = reduce ? 0 : s.wave * speed * view.height * 0.08 * r;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(prog); gl.bindVertexArray(vao);
    gl.uniform2f(u.uResolution, canvas.width, canvas.height);
    gl.uniform1f(u.uFocal, view.height * 1.207 * r);
    gl.uniform1f(u.uWaveTime, state.waveTime);
    gl.uniform1f(u.uFade, s.fadeEdges);
    gl.uniform3fv(u.uPlaceholder, textRGB);
    gl.uniform3fv(u.uRingColor, textRGB);
    gl.uniform1f(u.uRingWidth, 2 * r);
    gl.uniform1f(u.uRingGap, 5 * r);
    gl.uniform1f(u.uCrease, reduce ? 0 : speed * s.wave);
    gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.uTexture, 0);
    if(s.live){ const done = new Set(); cards.forEach(c => { if(c.entry.canvas && !done.has(c.entry)){ done.add(c.entry); upload(c.entry); } }); }
    const count = CG.SX * CG.SY * 6;
    const blur = Math.max(10, m.h * 0.09) * r;
    const place = c => {
      gl.uniform2f(u.uCenter, c.x * r, c.y * r);
      gl.uniform2f(u.uSize, c.w * r, c.h * r);
      gl.uniform1f(u.uAngle, c.angle);
      gl.uniform1f(u.uRadius, Math.min(c.radius, c.w / 2, c.h / 2) * r);
      gl.uniform1f(u.uWave, wavePx);
      gl.uniform1f(u.uAlpha, c.alpha);
      gl.uniform1f(u.uSeed, c.seed);
    };
    if(s.shadow > 0){
      gl.uniform1f(u.uShadow, s.shadow); gl.uniform1f(u.uBlur, blur);
      gl.uniform2f(u.uShadowOffset, 0, -blur * 0.45); gl.uniform1f(u.uPad, blur * 1.6);
      gl.bindTexture(gl.TEXTURE_2D, blank);
      cards.forEach(c => { if(s.items[c.index] && (s.items[c.index].clear || s.items[c.index].hide)) return; place(c); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0); });
    }
    gl.uniform1f(u.uShadow, 0); gl.uniform1f(u.uPad, 10 * r);
    cards.forEach(c => {
      if(s.items[c.index] && s.items[c.index].hide) return;
      place(c);
      gl.bindTexture(gl.TEXTURE_2D, c.entry.texture || blank);
      gl.uniform1f(u.uImageAspect, c.entry.aspect);
      gl.uniform1f(u.uReady, c.entry.ready);
      gl.uniform1f(u.uRing, c.slot === state.active ? state.ring : 0);
      gl.uniform1f(u.uClear, s.items[c.index] && s.items[c.index].clear ? 1 : 0);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    });
  };

  const placeLabels = m => {
    ensurePool(m.spacing);
    const used = new Set();
    const fade = v => { if(s.fadeEdges <= 0) return 1; const t = cl(v / s.fadeEdges, 0, 1); return t*t*t*(t*(t*6-15)+10); };
    if(s.showTitles) cards.forEach(c => {
      if(!c.item.text) return;
      const e = pool[wrap(c.slot, pool.length)]; used.add(e);
      if(e.slot !== c.slot || e.text !== c.item.text){ e.slot = c.slot; e.text = c.item.text; e.el.textContent = c.item.text; }
      const off = c.h / 2 + c.labelSize * 1.1;
      const x = c.x + Math.sin(c.angle) * off, y = c.y - Math.cos(c.angle) * off;
      const cssX = view.width / 2 + x, cssY = view.height / 2 - y;
      e.el.style.fontSize = `${c.labelSize}px`;
      e.el.style.color = s.textColor;
      e.el.style.transform = `translate(${cssX}px, ${cssY}px) translate(-50%, -50%) rotate(${-c.angle}rad)`;
      e.el.style.opacity = String(c.alpha * fade(cssX / view.width) * fade(1 - cssX / view.width));
    });
    pool.forEach(e => { if(!used.has(e) && e.el.style.opacity !== '0') e.el.style.opacity = '0'; });
  };

  const nearest = () => Math.round(state.target / Math.max(state.spacing, 1));
  const announce = slot => {
    const index = wrap(slot, s.items.length);
    buttons.forEach((b, i) => { b.tabIndex = i === index ? 0 : -1; if(i === index) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    s.onActiveChange && s.onActiveChange(index);
  };
  const setSlot = slot => {
    state.target = slot * state.spacing;
    if(slot !== state.active){ state.active = slot; announce(slot); }
    wake();
  };

  const frame = now => {
    raf = 0;
    if(document.hidden || paused) return;
    const dt = last ? cl((now - last) / 1000, 0.0005, 0.05) : 1 / 60;
    last = now;
    const follow = reduce ? 1 : 1 - Math.pow(1 - s.scrollEase, dt * 60);
    const before = state.scroll;
    state.scroll += (state.target - state.scroll) * follow;
    if(Math.abs(state.target - state.scroll) < 0.05) state.scroll = state.target;
    const vel = (state.scroll - before) / dt;
    state.velocity += (vel - state.velocity) * (1 - Math.exp(-dt / 0.08));
    if(Math.abs(state.velocity) < 0.5) state.velocity = 0;
    state.waveTime += dt * 2.4;
    const ringGoal = state.keyboard ? 1 : 0;
    state.ring += (ringGoal - state.ring) * (1 - Math.exp(-dt / 0.1));
    if(Math.abs(ringGoal - state.ring) < 0.002) state.ring = ringGoal;
    if(state.intro < 1) state.intro = Math.min(1, state.intro + dt / CG.INTRO);
    let settling = false;
    state.hover.forEach((v, slot) => {
      const goal = slot === state.hovered ? 1 : 0;
      const n = v + (goal - v) * (1 - Math.exp(-dt / 0.12));
      if(Math.abs(goal - n) < 0.002){ if(goal === 0) state.hover.delete(slot); else state.hover.set(slot, 1); }
      else { state.hover.set(slot, n); settling = true; }
    });
    textures.forEach(e => { if(!e.loaded || e.ready >= 1) return; e.ready = reduce ? 1 : Math.min(1, e.ready + dt / 0.45); settling = true; });
    const slot = nearest();
    if(slot !== state.active && !state.drag){ state.active = slot; announce(slot); }
    const m = layout(); draw(m); placeLabels(m);
    const moving = s.live || state.scroll !== state.target || state.velocity !== 0 || state.intro < 1 || (state.ring !== 0 && state.ring !== 1) || settling;
    if(moving) raf = requestAnimationFrame(frame); else last = 0;
  };
  function wake(){ if(!raf && !document.hidden && !paused) raf = requestAnimationFrame(frame); }

  const resize = () => {
    view.width = Math.max(1, container.clientWidth); view.height = Math.max(1, container.clientHeight);
    view.ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(view.width * view.ratio)); canvas.height = Math.max(1, Math.round(view.height * view.ratio));
    const before = state.spacing, { spacing } = measure();
    if(before > 1 && spacing !== before){ state.scroll = state.scroll / before * spacing; state.target = state.target / before * spacing; }
    state.spacing = spacing; wake();
  };
  const point = e => { const r = container.getBoundingClientRect(); return { x:e.clientX - r.left - r.width / 2, y:r.height / 2 - (e.clientY - r.top) }; };
  const hit = ({ x, y }) => {
    for(let i = cards.length - 1; i >= 0; i--){
      const c = cards[i]; if(c.alpha < 0.05) continue;
      const dx = x - c.x, dy = y - c.y, co = Math.cos(-c.angle), si = Math.sin(-c.angle);
      if(Math.abs(co * dx - si * dy) <= c.w / 2 && Math.abs(si * dx + co * dy) <= c.h / 2) return c;
    }
    return null;
  };
  const setPointer = c => {
    const slot = c ? c.slot : null;
    if(slot !== state.hovered){ state.hovered = slot; if(slot !== null && !state.hover.has(slot)) state.hover.set(slot, 0); wake(); }
    if(c) container.setAttribute('data-pointer', ''); else container.removeAttribute('data-pointer');
  };
  const snapNow = () => { if(s.snap) setSlot(nearest()); };

  container.addEventListener('pointerdown', e => {
    if(e.button !== 0) return;
    state.drag = { id:e.pointerId, x0:e.clientX, y0:e.clientY, start:state.target, moved:false, samples:[], p:point(e) };
    state.lastInput = performance.now(); wake();
  });
  container.addEventListener('pointermove', e => {
    const d = state.drag;
    if(d && d.id === e.pointerId){
      const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
      if(!d.moved && Math.hypot(dx, dy) > 6){
        if(Math.abs(dy) > Math.abs(dx) && e.pointerType !== 'mouse'){ state.drag = null; return; }
        d.moved = true; container.setPointerCapture?.(e.pointerId); container.setAttribute('data-dragging', ''); setPointer(null);
      }
      if(d.moved){
        state.target = d.start - dx * (s.scrollSpeed / 2);
        d.samples.push({ x:e.clientX, t:performance.now() }); if(d.samples.length > 6) d.samples.shift();
        state.lastInput = performance.now(); wake();
      }
      return;
    }
    if(e.pointerType === 'mouse') setPointer(hit(point(e)));
    if(s.onCardPointer){
      /* hand the pointer to the centered poster, in its own 0..1 coordinates, so its artwork can react */
      const p = point(e), c = cards.find(c => c.slot === state.active);
      if(c){ const dx = p.x - c.x, dy = p.y - c.y, co = Math.cos(-c.angle), si = Math.sin(-c.angle);
        s.onCardPointer(c.index, (co * dx - si * dy) / c.w + 0.5, 0.5 - (si * dx + co * dy) / c.h); }
    }
  });
  container.addEventListener('pointerup', e => {
    const d = state.drag; if(!d || d.id !== e.pointerId) return;
    state.drag = null; container.removeAttribute('data-dragging');
    if(container.hasPointerCapture?.(e.pointerId)) container.releasePointerCapture(e.pointerId);
    if(d.moved){
      const sm = d.samples;
      if(sm.length > 1){ const a = sm[0], b = sm[sm.length - 1]; state.target -= ((b.x - a.x) / Math.max(b.t - a.t, 16)) * 1000 * 0.18 * (s.scrollSpeed / 2); }
      snapNow(); return;
    }
    const c = hit(d.p); if(!c) return;
    if(c.slot === state.active && s.onOpen) s.onOpen(c.index);
    else setSlot(c.slot);
  });
  container.addEventListener('pointercancel', e => { if(state.drag && state.drag.id === e.pointerId){ state.drag = null; container.removeAttribute('data-dragging'); snapNow(); } });
  container.addEventListener('pointerleave', () => { setPointer(null); s.onCardPointer && s.onCardPointer(null); });
  container.addEventListener('wheel', e => {
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? view.height : 1;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if(!delta) return;
    e.preventDefault();
    state.target += delta * unit * (s.scrollSpeed / 2);
    state.lastInput = performance.now();
    clearTimeout(snapTimer); snapTimer = setTimeout(snapNow, 140); wake();
  }, { passive:false });
  const STEPS = { ArrowRight:1, ArrowDown:1, ArrowLeft:-1, ArrowUp:-1 };
  container.addEventListener('keydown', e => {
    const step = STEPS[e.key];
    if(step){
      e.preventDefault();
      if(document.activeElement !== container) state.keyboard = true;
      setSlot(nearest() + step);
      buttons[wrap(state.active, s.items.length)]?.focus({ preventScroll:true });
      return;
    }
    if(e.key === 'Home' || e.key === 'End'){
      e.preventDefault();
      const base = nearest() - wrap(nearest(), s.items.length);
      setSlot(e.key === 'Home' ? base : base + s.items.length - 1);
    }
  });
  container.addEventListener('focusin', e => { if(!e.target.closest('[data-gallery-list]')) return; state.keyboard = typing || e.target.matches(':focus-visible'); wake(); });
  container.addEventListener('focusout', e => { if(container.contains(e.relatedTarget)) return; state.keyboard = false; wake(); });
  document.addEventListener('keydown', e => { if(e.key === 'Tab' || e.key.startsWith('Arrow')) typing = true; }, true);
  document.addEventListener('pointerdown', () => { typing = false; }, true);
  document.addEventListener('visibilitychange', () => { last = 0; wake(); });
  new ResizeObserver(resize).observe(container);
  s.items.forEach(item => textureFor(item));
  resize();

  const slotFor = index => {
    const count = s.items.length, slot = nearest(), base = slot - wrap(slot, count) + index;
    return [base - count, base, base + count].reduce((best, v) => Math.abs(v - slot) < Math.abs(best - slot) ? v : best);
  };
  const api = {
    wake,
    pause: b => { paused = b; if(!b){ last = 0; wake(); } },
    focus: index => setSlot(slotFor(index)),
    step: n => setSlot(nearest() + n),
    activeIndex: () => wrap(state.active, s.items.length),
    contains: el => container.contains(el),
    /* where an item's card sits on screen (the nearest copy to the middle): centre, size, rotation, opacity */
    cardRect: index => {
      const r = container.getBoundingClientRect(); let best = null;
      cards.forEach(c => { if(c.index === index && (!best || Math.abs(c.x) < Math.abs(best.x))) best = c; });
      return best && { x:r.left + r.width / 2 + best.x, y:r.top + r.height / 2 - best.y, w:best.w, h:best.h, angle:-best.angle, alpha:best.alpha };
    }
  };
  return api;
}





/* ================= FOLDER ================= */
/* A vanilla take on React Bits' Folder (flap mode, solid variant, spread layout). The folder stands up with its files
   tucked inside; hovering teases them up (the one under the cursor rises highest), and opening drops the front flap
   and fans the files out above it. Everything runs on springs. The host decides what a press does through press():
   a press on a file while open picks it, any other press toggles. The folder tilts a little toward the cursor. */
function createFolder(root, o){
  const opt = Object.assign({ items:[], label:'', color:'#8f6fe0', paper:'#ffffff', size:1, bounce:0.4, speed:1, tilt:0.5, onItemClick:null, onOpenChange:null }, o);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2;
  const REST = [{ x:0.16, rise:0, r:3 }, { x:-0.17, rise:0.05, r:-3.5 }, { x:0, rise:0.1, r:0.5 }, { x:0.25, rise:0.08, r:5 }, { x:-0.25, rise:0.09, r:-5.5 }, { x:0.08, rise:0.12, r:1.5 }];
  const TURN = [4, -5, 3, -6, 5, -3], DROP = [0.03, -0.04, 0.05, -0.02, 0.04, -0.05];
  const ANG = { open:-64, peek:-15, rest:0 };
  const sc = opt.size, w = 224 * sc, h = 176 * sc, tabH = 20 * sc, r = 12 * sc, shoulder = tabH * 0.75;
  const frontTop = tabH + h * 0.3, frontH = tabH + h - frontTop, docW = w * 0.54, docH = docW * 1.22;
  /* colour shades from the base colour */
  const rgb = (() => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = opt.color; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data.slice(0, 3)]; })();
  const mix = (t, a) => `rgb(${rgb.map((v, i) => Math.round(v + (t[i] - v) * a)).join(',')})`;
  const luma = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
  root.classList.add('fd');
  Object.entries({ '--fd-w':w + 'px', '--fd-h':h + 'px', '--fd-tab':tabH + 'px', '--fd-s':sc, '--fd-doc-w':docW + 'px', '--fd-doc-h':docH + 'px', '--fd-front-h':frontH + 'px', '--fd-r':r + 'px',
    '--fd-base':opt.color, '--fd-top':mix([255, 255, 255], 0.2), '--fd-bot':mix([0, 0, 0], 0.14), '--fd-in-top':mix([0, 0, 0], 0.18), '--fd-in-bot':mix([0, 0, 0], 0.32),
    '--fd-ink':luma > 0.62 ? 'rgba(20,18,28,.78)' : 'rgba(255,255,255,.92)', '--fd-paper':opt.paper }).forEach(([k, v]) => root.style.setProperty(k, v));
  /* the back panel with its tab */
  const tabW = Math.max(w * 0.3, Math.min(w - 2 * r - shoulder * 2 - 10 * sc, opt.label.length * 6.4 * sc + 14 * sc + shoulder));
  const tabX = w - r - 5 * sc - shoulder - tabW, top = tabH, bottom = tabH + h;
  const back = `M0 ${top + r}Q0 ${top} ${r} ${top}L${tabX - shoulder} ${top}C${tabX} ${top} ${tabX} 0 ${tabX + shoulder} 0L${tabX + tabW - shoulder} 0C${tabX + tabW} 0 ${tabX + tabW} ${top} ${tabX + tabW + shoulder} ${top}L${w - r} ${top}Q${w} ${top} ${w} ${top + r}L${w} ${bottom - r}Q${w} ${bottom} ${w - r} ${bottom}L${r} ${bottom}Q0 ${bottom} 0 ${bottom - r}Z`;
  const gid = 'fd' + Math.random().toString(36).slice(2, 8);
  root.innerHTML = `<div class="fd-tilt"><div class="fd-stage">
      <div class="fd-ground"></div>
      <svg class="fd-back" width="${w}" height="${tabH + h}" viewBox="0 0 ${w} ${tabH + h}" aria-hidden="true"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--fd-in-top)"/><stop offset="1" stop-color="var(--fd-in-bot)"/></linearGradient></defs><path d="${back}" fill="url(#${gid})"/></svg>
      <span class="fd-label" style="left:${tabX}px;width:${tabW}px">${opt.label}</span>
      <div class="fd-items"></div>
      <div class="fd-front"><div class="fd-face"></div></div>
    </div></div>`;
  const tiltEl = root.querySelector('.fd-tilt'), front = root.querySelector('.fd-front'), face = root.querySelector('.fd-face'), label = root.querySelector('.fd-label'), box = root.querySelector('.fd-items');
  const S = v => ({ value:v, v:0 });
  const st = { open:false, hover:false, px:0, py:0, front:S(0), rx:S(0), ry:S(0), raf:0, last:0, introAt:-1, items:[] };
  function setItems(list){
    box.innerHTML = ''; root.classList.toggle('fd-grid', !!(list[0] && list[0].grid));
    st.items = list.slice(0, list[0] && list[0].grid ? 12 : 6).map((it, i) => {
      const el = document.createElement('a');
      el.className = 'fd-file'; el.href = it.href || '#'; el.tabIndex = -1; el.draggable = false;
      el.setAttribute('aria-label', it.title);
      el.innerHTML = `<span class="fd-img">${it.live ? '<canvas width="320" height="400"></canvas>' : `<img loading="lazy" decoding="async" src="${it.image}" alt="" draggable="false">`}</span><span class="fd-name"><i style="background:${it.color || opt.color}"></i>${it.file || it.title}</span>`;
      el.addEventListener('click', e => e.preventDefault());
      el.addEventListener('keydown', e => { if(e.key === 'Enter'){ e.preventDefault(); e.stopPropagation(); opt.onItemClick && opt.onItemClick(it, i); } });
      el.addEventListener('pointerenter', () => { if(st.open){ st.hot = i; wake(); } });
      el.addEventListener('pointerleave', () => { if(st.hot === i){ st.hot = -1; wake(); } });
      box.appendChild(el);
      const lc = it.live ? el.querySelector('canvas') : null;
      return { el, it, i, lc, lctx:lc && lc.getContext('2d'), x:S(w / 2), y:S(tabH + h), r:S(0), s:S(1), a:S(1), lift:S(0) };
    });
    st.items.forEach(m => { const p = slot(m.i, 'rest'); m.x.value = p.x; m.y.value = p.y; m.r.value = p.r; m.s.value = p.s; });
    wake();
  }
  function slot(rank, phase){
    const n = st.items.length, rest = REST[rank] || REST[REST.length - 1], floor = tabH + h - 5 * sc - docH / 2, mid = (n - 1) / 2;
    if(phase === 'open' && st.items[0] && st.items[0].it.grid){
      /* files laid out in rows (press: rows of 4), centred over the open folder */
      const cols = innerWidth < 700 ? 2 : st.items[0].it.grid, gap = 14 * sc, rows = Math.ceil(n / cols), row = Math.floor(rank / cols), col = rank % cols, inRow = Math.min(cols, n - row * cols);
      const vw = st.vw || { x:w * 3.4, y:h * 4 }, fit = Math.min(1.25, (Math.min(w * 3.3, vw.x) - gap * (cols - 1)) / (cols * docW), (vw.y - gap * (rows - 1)) / (rows * docH)), stepX = docW * fit + gap, stepY = docH * fit + gap;
      return { x:w / 2 + (vw.dx || 0) + (col - (inRow - 1) / 2) * stepX, y:(tabH + h) / 2 + (vw.dy || 0) + (row - (rows - 1) / 2) * stepY, r:TURN[rank % TURN.length] * 0.25, s:fit };
    }
    if(phase === 'open'){
      const gap = 12 * sc, fit = Math.min(0.94, (w * 2.3 - gap * (n - 1)) / (n * docW)), step = docW * fit + gap;
      return { x:w / 2 + (rank - mid) * step, y:tabH - h * 0.02 + DROP[rank] * h * 0.7 - docH * fit * 0.12, r:TURN[rank] * 0.55, s:fit };
    }
    const part = phase === 'peek' ? 1.3 : 1, x = w / 2 + rest.x * w * part;
    if(phase === 'rest') return { x, y:floor - rest.rise * h, r:rest.r, s:1 };
    const near = Math.max(0, 1 - Math.abs((st.px + 1) / 2 * w - x) / (w * 0.32));
    return { x, y:floor - (rest.rise + 0.1) * h - near * near * h * 0.09, r:rest.r * 1.6, s:1 };
  }
  const spring = (sp, target, om, z, dt) => {
    if(reduce){ sp.value = target; sp.v = 0; return false; }
    const n = Math.max(1, Math.ceil(dt * 240)), k = dt / n;
    for(let i = 0; i < n; i++){ sp.v += (om * om * (target - sp.value) - 2 * z * om * sp.v) * k; sp.value += sp.v * k; }
    return Math.abs(target - sp.value) > 0.01 || Math.abs(sp.v) > 0.01;
  };
  function frame(now){
    st.raf = 0;
    const dt = Math.min(0.05, (now - st.last) / 1000 || 0.016); st.last = now;
    const z = 1 - 0.72 * opt.bounce, sp = opt.speed;
    const phase = st.open ? 'open' : st.hover ? 'peek' : 'rest';
    /* files laid out in rows fit the room on screen (the board's canvas, or the window), measured in the folder's own units */
    if(st.open && st.items[0] && st.items[0].it.grid && (!st.vw || now - st.changed < 900)){ const b = root.getBoundingClientRect(), k = b.width / w || 1, c = root.closest('.bd-canvas'), r = c && c.getBoundingClientRect();
      const cx = r ? r.left + r.width / 2 : innerWidth / 2, cy = r ? r.top + r.height / 2 : (70 + innerHeight - 100) / 2;
      st.vw = { x:(r ? r.width * 0.92 : innerWidth * 0.94) / k, y:(r ? r.height - 60 : innerHeight - 230) / k, dx:(cx - b.left - b.width / 2) / k, dy:(cy - b.top - b.height / 2) / k }; }
    let busy = false;
    /* entrance: the files drop in one by one, then the flap closes over them */
    const t = st.introAt >= 0 ? (now - st.introAt) / 1000 : 99, n = st.items.length;
    const closeAt = (0.16 + n * 0.085 + 0.3) / sp, holding = t < closeAt;
    if(t < closeAt + 1) busy = true;
    let ft = holding ? -42 : phase === 'open' && st.items[0] && st.items[0].it.grid ? -88 : ANG[phase];
    if(phase !== 'open' && st.wasOpen && now - st.changed < (0.06 + 0.035 * n) * 1000 / sp){ ft = ANG.open; busy = true; }
    busy = spring(st.front, ft, TAU * 2 * sp, z, dt) || busy;
    busy = spring(st.rx, st.hover && !st.open ? -st.py * 8 * opt.tilt : 0, TAU * 1.6, 0.8, dt) || busy;
    busy = spring(st.ry, st.hover && !st.open ? st.px * 10 * opt.tilt : 0, TAU * 1.6, 0.8, dt) || busy;
    st.items.forEach(m => {
      let p = slot(m.i, phase);
      const dropAt = (0.16 + (n - 1 - m.i) * 0.085) / sp;
      if(t < dropAt) p = { ...p, y:p.y - (h * 0.8 + docH * 0.5), r:p.r + (m.i % 2 ? 9 : -7) };
      const om = TAU * 2.1 * sp;
      busy = spring(m.x, p.x, om, z, dt) || busy; busy = spring(m.y, p.y, om, z, dt) || busy;
      busy = spring(m.r, p.r, om, z, dt) || busy; busy = spring(m.s, p.s, om, z, dt) || busy;
      busy = spring(m.a, t < dropAt ? 0 : 1, TAU * 3, 1, dt) || busy;
      busy = spring(m.lift, st.open && st.hot === m.i ? 1 : 0, TAU * 2.4, 0.7, dt) || busy;
      const L = m.lift.value;
      m.el.style.transform = `translate3d(${(m.x.value - docW / 2).toFixed(2)}px,${(m.y.value - docH / 2 - L * 10 * sc).toFixed(2)}px,0) rotate(${(m.r.value * (1 - L)).toFixed(2)}deg) scale(${(m.s.value * (1 + L * 0.06)).toFixed(4)})`;
      m.el.style.opacity = m.a.value.toFixed(3);
      m.el.style.setProperty('--fd-lift', L.toFixed(3));
      m.el.style.zIndex = st.open ? 50 + (st.hot === m.i ? 20 : m.i) : 10 + m.i;
    });
    const th = st.front.value, a = th * Math.PI / 180;
    front.style.transform = `translate3d(0,${frontTop}px,${2 * sc}px) rotateX(${th.toFixed(2)}deg)`;
    const light = (Math.sin(a) * 0.5 + Math.cos(a) * 0.86) / 0.86;
    face.style.setProperty('--fd-glint', Math.max(0, Math.min(0.18, (light - 1) * 0.9)).toFixed(3));
    face.style.setProperty('--fd-dim', Math.max(0, Math.min(0.5, (1 - light) * 0.22)).toFixed(3));
    label.style.opacity = (1 - Math.max(0, Math.min(1, (-th - 18) / 26))).toFixed(3);
    tiltEl.style.transform = `perspective(${900 * sc}px) rotateX(${st.rx.value.toFixed(2)}deg) rotateY(${st.ry.value.toFixed(2)}deg)`;
    if(busy) st.raf = requestAnimationFrame(frame);
  }
  const wake = () => { if(!st.raf){ st.last = performance.now(); st.raf = requestAnimationFrame(frame); } };
  function setOpen(v){
    v = !!v; if(v === st.open) return;
    st.wasOpen = st.open; st.open = v; st.changed = performance.now(); st.hot = -1; st.vw = null;
    root.toggleAttribute('data-open', v);
    st.items.forEach(m => m.el.tabIndex = v ? 0 : -1);
    if(opt.onOpenChange) opt.onOpenChange(v);
    wake();
  }
  root.addEventListener('pointerenter', () => { st.hover = true; wake(); });
  root.addEventListener('pointerleave', () => { st.hover = false; st.px = st.py = 0; wake(); });
  root.addEventListener('pointermove', e => {
    const b = root.getBoundingClientRect();
    st.px = Math.max(-1, Math.min(1, ((e.clientX - b.left) / b.width) * 2 - 1)); st.py = Math.max(-1, Math.min(1, ((e.clientY - b.top) / b.height) * 2 - 1));
    if(!st.open) wake();
  });
  setItems(opt.items);
  return {
    /* files that mirror a live canvas get a fresh copy each frame */
    paint(){ st.items.forEach(m => { if(m.lc && m.it.live.width > 1) m.lctx.drawImage(m.it.live, 0, 0, 320, 400); }); },
    setItems, setOpen, isOpen:() => st.open,
    intro(){ if(reduce) return; st.introAt = performance.now(); wake(); },
    /* the host forwards a press: a file while open picks it, anything else toggles */
    press(target){
      const f = target && target.closest && target.closest('.fd-file');
      if(st.open && f){ const m = st.items.find(k => k.el === f); if(m && opt.onItemClick) opt.onItemClick(m.it, m.i); return; }
      setOpen(!st.open);
    }
  };
}
/* ================= DESIGN BOARD ================= */
/* A home view that looks and works like an Illustrator / Miro canvas. Laura's character card sits on the left; the rest
   is an endless dotted board holding the six section posters as artboards, plus sticky notes and doodles.
   Tools (left toolbar, or keys V H P N E): select & move, hand, pen, sticky note, eraser. Wheel or two fingers pan,
   Ctrl/⌘ + wheel or a pinch zooms, Shift+1 / the fit button fits everything. Click an artboard to select it,
   double-click (or Enter, or the "Enter" chip) to go in. A collaborator cursor called Lolo wanders between boards.
   Layers panel lists the artboards; the minimap shows where you are. Notes, doodles and board positions are kept in
   this browser only. */
function createBoard(root, o){
  const items = o.items, n = items.length;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TALK_NUDGE = 110;
  const AW = 320, AH = 400, KEY = o.storeKey || 'lolo-board-v1';
  const COLORS = ['#f9e3a3', '#f7c6dc', '#a7dccd', '#bcd7f5', '#c9b8ef'];
  const INKS = ['#1f1b1b', '#ef476f', '#3552d6', '#2f9e7a'];
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const ico = {
    select:'<svg viewBox="0 0 20 20"><path d="M5 3l10 6.2-4.6 1.2 2.7 5-2 1-2.7-5L5 14.6z" fill="currentColor"/></svg>',
    hand:'<svg viewBox="0 0 20 20"><path d="M7 9V4.6a1.2 1.2 0 012.4 0V9m0-.4V3.4a1.2 1.2 0 012.4 0v5.2m0-.2V4.6a1.2 1.2 0 012.4 0v6.6c0 3.3-2 5.8-5.2 5.8-2.2 0-3.4-1-4.6-2.8L2.8 10.6a1.2 1.2 0 012-1.3L7 11.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    pen:'<svg viewBox="0 0 20 20"><path d="M3.5 16.5l1-4L13 4a1.8 1.8 0 012.6 2.6L7.2 15.2z M11.6 5.4l3 3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    sticky:'<svg viewBox="0 0 20 20"><path d="M4 3.5h12v8.5l-4.5 4.5H4z M11.5 16.5V12H16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    eraser:'<svg viewBox="0 0 20 20"><path d="M8 16.5h8 M3.8 12.3l7.6-7.6a1.6 1.6 0 012.3 0l2.4 2.4a1.6 1.6 0 010 2.3L10 15.5H7z M7.6 8.5l4.6 4.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
    undo:'<svg viewBox="0 0 20 20"><path d="M7 5L3.5 8.5 7 12 M4 8.5h7.5a4.5 4.5 0 010 9H9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  const TOOLS = [['select', 'Select and move', 'V'], ['hand', 'Hand: pan the board', 'H'], ['pen', 'Pen: doodle', 'P'], ['sticky', 'Sticky note', 'N'], ['eraser', 'Eraser', 'E']];

  root.classList.add('board');
  root.innerHTML = `
    <div class="bd-char">
      <div class="ab-frame"><div class="ab-card"></div></div>
      <div class="bd-name"><span class="bd-live"><i></i>Lolo is on the board</span><b>Laura Londoño</b><span class="bd-role"></span></div>
      <div class="mascot bd-mascot"></div>
      <span class="ab-badge" aria-hidden="true">poke me ✦</span>
    </div>
    <div class="bd-canvas" role="region" aria-roledescription="design board" aria-label="${esc(o.label || 'Design board')}">
      <div class="bd-world"><svg class="bd-ink" aria-hidden="true"></svg></div>
      <div class="bd-ghost" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M3 2l13 7.6-6 1.4-3 5.8z" fill="#ef476f" stroke="#fff" stroke-width="1.3" stroke-linejoin="round"/></svg><span>Lolo</span></div>
      <div class="bd-ctx" hidden><b></b><a href="#">Enter <span aria-hidden="true">→</span></a></div>
      <div class="bd-top">
        <div class="bd-doc"><span class="bd-ai" aria-hidden="true">${esc(o.docTag || 'Ai')}</span><span class="bd-file">${esc(o.doc || 'lolo-portfolio.ai')} @ <b class="bd-zpc">100%</b> (RGB/Preview)</span></div>
        <div class="bd-people" aria-hidden="true"><span style="background:#ef476f">L</span><span style="background:#3552d6">You</span></div>
      </div>
      <div class="bd-tools" role="toolbar" aria-label="Tools" aria-orientation="vertical">
        ${TOOLS.map(([k, t, s]) => `<button type="button" data-tool="${k}" aria-pressed="${k === 'select'}" title="${t} (${s})"><span class="sr">${t}</span>${ico[k]}</button>`).join('')}
        <span class="bd-sep"></span>
        <button type="button" data-act="undo" title="Undo (Ctrl+Z)"><span class="sr">Undo</span>${ico.undo}</button>
        <button type="button" data-act="center" title="Recenter on the folders (Shift+1)"><span class="sr">Recenter on the folders</span><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/><circle cx="12" cy="12" r="2.6"/></svg></button>
        <div class="bd-swatch" hidden>${INKS.map((c, i) => `<button type="button" data-ink="${c}" aria-pressed="${i === 0}" style="--k:${c}"><span class="sr">Ink ${i + 1}</span></button>`).join('')}</div>
      </div>
      <aside class="bd-layers">
        <button type="button" class="bd-lh" aria-expanded="true"><span>Layers</span><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5L6 7.5 9 4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>
        <ol class="bd-ll"></ol>
      </aside>
      <div class="bd-zoom">
        <div class="bd-mini" aria-hidden="true"><div class="bd-mini-in"></div><i class="bd-mini-v"></i></div>
        <div class="bd-zbar"><button type="button" data-z="-1" title="Zoom out (−)">−</button><button type="button" data-z="0" class="bd-zval" title="Fit everything (Shift+1)">100%</button><button type="button" data-z="1" title="Zoom in (+)">+</button></div>
      </div>
    </div>`;
  const cvs = root.querySelector('.bd-canvas'), world = root.querySelector('.bd-world'), ink = root.querySelector('.bd-ink');
  const ctx = root.querySelector('.bd-ctx'), ghost = root.querySelector('.bd-ghost'), mini = root.querySelector('.bd-mini-in'), miniV = root.querySelector('.bd-mini-v');
  const layersList = root.querySelector('.bd-ll'), swatch = root.querySelector('.bd-swatch');

  /* ---- saved state ---- */
  const DEF = {
    boards:items.map((it, i) => ({ x:(i % 3) * (AW + 120) + (it.id === 'contact' && it.sticker ? TALK_NUDGE : 0), y:Math.floor(i / 3) * (AH + 150) + (i % 3 === 1 ? 60 : 0) })),
    stickies:(o.stickies || ['Hi! I’m Lolo. This is my board. Double-click any artboard to step inside →', 'Drag the boards around, leave me a note, doodle. I won’t mind.', 'my favourite one ↓']).map((t, k) => [
      { x:-250, y:40, c:'#f9e3a3', r:-4 }, { x:3 * (AW + 120) - 60, y:AH + 70, c:'#f7c6dc', r:5 }, { x:AW + 120 + 70, y:-160, c:'#a7dccd', r:-3 }][k] && Object.assign({ t }, [
      { x:-250, y:40, c:'#f9e3a3', r:-4 }, { x:3 * (AW + 120) - 60, y:AH + 70, c:'#f7c6dc', r:5 }, { x:AW + 120 + 70, y:-160, c:'#a7dccd', r:-3 }][k])).filter(Boolean),
    ink:[]
  };
  let S;
  try{ S = JSON.parse(localStorage.getItem(KEY)); }catch(e){}
  if(!S || !Array.isArray(S.boards) || S.boards.length !== n) S = JSON.parse(JSON.stringify(DEF));
  /* the LET'S TALK sticker overhangs its slot: a board still in the old default spot moves over to make room */
  items.forEach((it, i) => { const b = S.boards[i], d = DEF.boards[i]; if(it.id === 'contact' && it.sticker && b && b.x === d.x - TALK_NUDGE && b.y === d.y){ b.x = d.x; } });
  const save = () => { try{ localStorage.setItem(KEY, JSON.stringify(S)); }catch(e){} };
  const hist = [];

  /* ---- artboards ---- */
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const boards = items.map((it, i) => {
    const sel8 = `<span class="bd-sel" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><em>${it.folder ? 'folder' : '640 × 800'}</em></span>`;
    const lab = `<span class="bd-art-label"><b>${String(it.num || i + 1).padStart(2, '0')}</b> ${esc(it.name)}</span>`;
    if(it.folder){
      /* this artboard is a folder: the files inside are the projects */
      const el = document.createElement('div');
      el.className = 'bd-art bd-art-folder'; el.tabIndex = 0; el.setAttribute('role', 'group');
      el.setAttribute('aria-label', `${it.name} folder. Press Enter to open it, then Tab to a file.`);
      el.innerHTML = lab + `<div class="bd-folder"></div>` + sel8;
      world.appendChild(el);
      const folder = createFolder(el.querySelector('.bd-folder'), { label:it.name, color:it.folderColor || '#8f6fe0', size:1.36, items:[],
        onItemClick:f => { hintDone('pick'); o.onFile && o.onFile(f); }, onOpenChange:v => { el.classList.toggle('fd-is-open', v); if(v) hintDone('open'); if(v && CW){ const p = S.boards[i], g = it.id === 'press'; fitTo(g ? { l:p.x + AW / 2 - 560, t:p.y + AH / 2 - 470, r:p.x + AW / 2 + 560, b:p.y + AH / 2 + 470 } : { l:p.x + AW / 2 - 400, t:p.y - 40, r:p.x + AW / 2 + 400, b:p.y + AH + 10 }, true); } } });
      return { el, cv:null, it, i, folder };
    }
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'bd-art' + (it.sticker ? ' bd-art-sticker' : '') + (it.id === 'contact' && it.sticker ? ' bd-art-talk' : '');
    el.innerHTML = lab + `<canvas></canvas>` + sel8;
    el.setAttribute('aria-label', `Artboard ${it.num || i + 1}, ${it.name}. Press Enter to open.`);
    world.appendChild(el);
    const cv = el.querySelector('canvas'); cv.width = 640; cv.height = 800;
    return { el, cv, c:cv.getContext('2d'), it, i };
  });
  const placeBoard = b => { const p = S.boards[b.i]; b.el.style.transform = `translate(${p.x}px,${p.y}px)`; };
  boards.forEach(placeBoard);
  /* ---- tips: hand-drawn notes with arrows, like scribbles on a sketch, that say what you can do here.
     A tip fades once you have done its thing; "hide tips" in the top bar turns them all off, "show tips" brings them back. ---- */
  if(!document.getElementById('bdHintFont')){ const l = document.createElement('link'); l.id = 'bdHintFont'; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Gochi+Hand&display=swap'; document.head.appendChild(l); }
  const HINT_AR = {
    l:'<svg viewBox="0 0 70 50" aria-hidden="true"><path d="M3 9C24 2 48 10 63 38"/><path d="M50 34l13 4 1-14"/></svg>',
    r:'<svg viewBox="0 0 70 50" aria-hidden="true"><path d="M67 9C46 2 22 10 7 38"/><path d="M20 34L7 38 6 24"/></svg>',
    b:'<svg viewBox="0 0 50 60" aria-hidden="true"><path d="M34 57C14 44 34 22 18 5"/><path d="M9 15l9-10 9 9"/></svg>'
  };
  let hintsDone = {}; try{ hintsDone = JSON.parse(localStorage.getItem('lolo-tips-done')) || {}; }catch(e){}
  Object.keys(hintsDone).forEach(k => root.classList.add('tip-' + k));
  try{ root.classList.toggle('tips-off', localStorage.getItem('lolo-tips') === 'off'); }catch(e){}
  const hintFolders = boards.filter(b => b.it.folder);
  const hintOf = b => b.it.id === 'about' ? ['PEEL ME! ✦\nDOUBLE-CLICK\nTO MEET LOLO', 'enter']
    : b.it.id === 'contact' ? ['SAY HI!\nDOUBLE-CLICK\nTO WRITE ME ✉', 'enter']
    : b === hintFolders[0] ? ['CLICK A FOLDER\nTO PEEK INSIDE!', 'open']
    : b === hintFolders[1] ? ['THEN CHOOSE\nA PROJECT ✦', 'pick']
    : b.it.folder && b.i % 3 === 0 ? ['DRAG THE BOARDS\nAROUND, IT’S YOUR\nBOARD TOO!', 'drag'] : null;
  boards.forEach(b => {
    const t = hintOf(b); if(!t) return;
    const side = b.i % 3 === 0 ? 'l' : b.i % 3 === 2 ? 'r' : 'b';
    const box = document.createElement('div'); box.className = 'bd-hintbox'; box.setAttribute('aria-hidden', 'true');
    box.innerHTML = `<div class="bd-hint bd-hint-${side} bd-hint-${t[1]}">${HINT_AR[side]}<span></span></div>`;
    box.querySelector('span').textContent = t[0];
    world.appendChild(box); b.hint = box;
    const sync = () => { box.style.transform = b.el.style.transform; box.classList.toggle('open', b.el.classList.contains('fd-is-open')); };
    sync(); new MutationObserver(sync).observe(b.el, { attributes:true, attributeFilter:['style', 'class'] });
  });
  {
    const tb = document.createElement('button'); tb.type = 'button'; tb.className = 'bd-tipbtn';
    const syncTb = () => { const off = root.classList.contains('tips-off'); tb.setAttribute('aria-pressed', String(!off)); tb.innerHTML = `<span aria-hidden="true">✎</span> ${off ? 'show tips' : 'hide tips'}`; };
    tb.addEventListener('click', () => {
      const off = !root.classList.contains('tips-off'); root.classList.toggle('tips-off', off);
      if(!off){ Object.keys(hintsDone).forEach(k => root.classList.remove('tip-' + k)); hintsDone = {}; try{ localStorage.removeItem('lolo-tips-done'); }catch(e){} }
      try{ localStorage.setItem('lolo-tips', off ? 'off' : 'on'); }catch(e){}
      syncTb();
    });
    syncTb(); root.querySelector('.bd-top').insertBefore(tb, root.querySelector('.bd-people'));
    const tour = document.createElement('button'); tour.type = 'button'; tour.className = 'bd-tipbtn bd-tourbtn';
    tour.innerHTML = '<span aria-hidden="true">?</span> tour'; tour.setAttribute('aria-label', 'Take the tour of the design board');
    tour.addEventListener('click', () => window.LOLO_TOUR && window.LOLO_TOUR.start());
    root.querySelector('.bd-top').insertBefore(tour, tb); }
  function hintDone(k){ if(hintsDone[k]) return; hintsDone[k] = 1; root.classList.add('tip-' + k); try{ localStorage.setItem('lolo-tips-done', JSON.stringify(hintsDone)); }catch(e){} }
  layersList.innerHTML = boards.map(b => `<li><button type="button" data-b="${b.i}"><span class="bd-lthumb"></span>${String(b.it.num || b.i + 1).padStart(2, '0')} ${esc(b.it.name)}</button></li>`).join('')
    + `<li class="bd-lmeta"><span>Sticky notes</span><b class="bd-ns"></b></li><li class="bd-lmeta"><span>Doodles</span><b class="bd-ni"></b></li>`;

  /* ---- stickies ---- */
  let stickies = [];
  function makeSticky(d){
    const el = document.createElement('div'); el.className = 'bd-note'; el.tabIndex = 0;
    el.setAttribute('role', 'note');
    el.innerHTML = `<p></p>`; el.firstChild.textContent = d.t;
    el.style.setProperty('--nc', d.c); el.style.setProperty('--nr', (d.r || 0) + 'deg');
    el.style.transform = `translate(${d.x}px,${d.y}px)`;
    world.appendChild(el);
    const s = { el, d }; stickies.push(s);
    el.addEventListener('dblclick', () => edit(s));
    el.addEventListener('keydown', e => { if(e.key === 'Enter' && document.activeElement === el){ e.preventDefault(); edit(s); } });
    return s;
  }
  function edit(s){
    const p = s.el.firstChild; p.contentEditable = 'plaintext-only'; if(p.contentEditable !== 'plaintext-only') p.contentEditable = 'true';
    s.el.classList.add('editing'); p.focus();
    const r = document.createRange(); r.selectNodeContents(p); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    const done = () => { p.contentEditable = 'false'; s.el.classList.remove('editing'); s.d.t = p.textContent.trim() || ' '; save(); p.removeEventListener('blur', done); };
    p.addEventListener('blur', done);
    p.addEventListener('keydown', e => { if(e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey)){ e.preventDefault(); p.blur(); } e.stopPropagation(); });
  }
  S.stickies.forEach(makeSticky);
  /* ---- ink ---- */
  let paths = [];
  const NS = 'http://www.w3.org/2000/svg';
  function makePath(d){
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d.d); p.setAttribute('stroke', d.c); p.setAttribute('stroke-width', d.w || 4);
    ink.appendChild(p); const q = { el:p, d }; paths.push(q); return q;
  }
  S.ink.forEach(makePath);
  const counts = () => { root.querySelector('.bd-ns').textContent = stickies.length; root.querySelector('.bd-ni').textContent = paths.length; };
  counts();

  /* ---- view ---- */
  const V = { x:0, y:0, z:1 }, T = { x:0, y:0, z:1, on:false };
  let CW = 0, CH = 0, fitted = false, miniDirty = true;
  const apply = () => {
    world.style.transform = `translate(${V.x.toFixed(2)}px,${V.y.toFixed(2)}px) scale(${V.z.toFixed(4)})`;
    cvs.style.setProperty('--z', V.z);
    let g = 16 * V.z; while(g < 11) g *= 2; while(g > 32) g /= 2; cvs.style.backgroundSize = `${g}px ${g}px`; cvs.style.backgroundPosition = `${V.x}px ${V.y}px`;
    const pc = Math.round(V.z * 100) + '%'; root.querySelector('.bd-zval').textContent = pc; root.querySelector('.bd-zpc').textContent = pc;
    miniDirty = true; placeCtx();
  };
  const toWorld = (sx, sy) => [(sx - V.x) / V.z, (sy - V.y) / V.z];
  const local = e => { const r = cvs.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const clampZ = z => Math.max(0.2, Math.min(3, z));
  function zoomAt(sx, sy, z){ z = clampZ(z); const [wx, wy] = toWorld(sx, sy); V.z = z; V.x = sx - wx * z; V.y = sy - wy * z; T.on = false; apply(); }
  function bounds(all){
    let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
    S.boards.forEach(p => { l = Math.min(l, p.x); t = Math.min(t, p.y - 30); r = Math.max(r, p.x + AW); b = Math.max(b, p.y + AH + 30); });
    if(all) S.stickies.forEach(d => { l = Math.min(l, d.x); t = Math.min(t, d.y); r = Math.max(r, d.x + 170); b = Math.max(b, d.y + 170); });
    return { l, t, r, b };
  }
  const pads = () => { const narrow = CW < 640; return Object.assign({ l:narrow ? 62 : 76, t:narrow ? 58 : 66, r:narrow || layersShut ? 20 : 214, b:narrow ? 70 : 30 }, o.pads ? o.pads(CW, CH) : {}); };
  function fitTo(bx, animate){
    const P = pads(), w = CW - P.l - P.r, h = CH - P.t - P.b;
    const z = clampZ(Math.min(w / (bx.r - bx.l), h / (bx.b - bx.t), 1.4));
    const x = P.l + (w - (bx.r - bx.l) * z) / 2 - bx.l * z, y = P.t + (h - (bx.b - bx.t) * z) / 2 - bx.t * z;
    if(animate && !reduce){ T.x = x; T.y = y; T.z = z; T.on = true; } else { V.x = x; V.y = y; V.z = z; T.on = false; apply(); }
  }
  const fitAll = a => fitTo(bounds(true), a);
  function focusBoard(i){ const p = S.boards[i]; fitTo({ l:p.x - 40, t:p.y - 50, r:p.x + AW + 40, b:p.y + AH + 50 }, true); select({ type:'board', i }); }

  /* ---- selection ---- */
  let sel = null;
  function select(s){
    root.querySelectorAll('.bd-art.on,.bd-note.on').forEach(e => e.classList.remove('on'));
    sel = s;
    boards.forEach(b => { if(b.folder && !(s && s.type === 'board' && s.i === b.i)) b.folder.setOpen(false); });
    if(s && s.type === 'board'){ boards[s.i].el.classList.add('on'); ctx.querySelector('b').textContent = boards[s.i].it.kind || boards[s.i].it.name; ctx.querySelector('a').href = boards[s.i].it.link; ctx.querySelector('a').setAttribute('aria-label', `Enter ${boards[s.i].it.name}`); }
    if(s && s.type === 'note') s.s.el.classList.add('on');
    layersList.querySelectorAll('[data-b]').forEach(b => b.classList.toggle('on', !!s && s.type === 'board' && +b.dataset.b === s.i));
    ctx.hidden = !(s && s.type === 'board');
    placeCtx();
    if(s && s.type === 'board' && o.onSelect) o.onSelect(s.i);
  }
  function placeCtx(){
    if(!sel || sel.type !== 'board') return;
    const p = S.boards[sel.i];
    ctx.style.transform = `translate(${(V.x + (p.x + AW / 2) * V.z).toFixed(1)}px,${(V.y + (p.y - 28) * V.z - 14).toFixed(1)}px) translate(-50%,-100%)`;
  }

  /* ---- tools ---- */
  let tool = 'select', inkColor = INKS[0], space = false;
  function setTool(t){
    tool = t;
    root.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === t));
    swatch.hidden = t !== 'pen';
    cvs.dataset.tool = t;
  }
  setTool('select');
  root.querySelector('.bd-tools').addEventListener('click', e => {
    const b = e.target.closest('button'); if(!b) return;
    if(b.dataset.tool) setTool(b.dataset.tool);
    else if(b.dataset.ink){ inkColor = b.dataset.ink; swatch.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); }
    else if(b.dataset.act === 'undo') undo();
    else if(b.dataset.act === 'center') fitAll(true);
  });
  function undo(){
    const h = hist.pop(); if(!h) return;
    if(h.type === 'ink'){ h.q.el.remove(); paths = paths.filter(p => p !== h.q); S.ink = S.ink.filter(d => d !== h.q.d); }
    if(h.type === 'note'){ h.s.el.remove(); stickies = stickies.filter(p => p !== h.s); S.stickies = S.stickies.filter(d => d !== h.s.d); if(sel && sel.s === h.s) select(null); }
    if(h.type === 'move'){ Object.assign(h.ref, h.from); refresh(); }
    if(h.type === 'del'){ if(h.q){ ink.appendChild(h.q.el); paths.push(h.q); S.ink.push(h.q.d); } if(h.s){ world.appendChild(h.s.el); stickies.push(h.s); S.stickies.push(h.s.d); } }
    counts(); save(); miniDirty = true;
  }
  function refresh(){ boards.forEach(placeBoard); stickies.forEach(s => s.el.style.transform = `translate(${s.d.x}px,${s.d.y}px)`); placeCtx(); miniDirty = true; }
  function remove(t){
    if(t.q){ t.q.el.remove(); paths = paths.filter(p => p !== t.q); S.ink = S.ink.filter(d => d !== t.q.d); hist.push({ type:'del', q:t.q }); }
    if(t.s){ t.s.el.remove(); stickies = stickies.filter(p => p !== t.s); S.stickies = S.stickies.filter(d => d !== t.s.d); hist.push({ type:'del', s:t.s }); if(sel && sel.s === t.s) select(null); }
    counts(); save(); miniDirty = true;
  }

  /* ---- pointer ---- */
  const ptrs = new Map(); let act = null, pinch = null, hoverB = -1;
  const boardAt = el => { const a = el && el.closest && el.closest('.bd-art'); return a ? boards.findIndex(b => b.el === a) : -1; };
  const noteAt = el => { const a = el && el.closest && el.closest('.bd-note'); return a ? stickies.find(s => s.el === a) : null; };
  const pathAt = el => el && el.tagName === 'path' && el.parentNode === ink ? paths.find(p => p.el === el) : null;
  cvs.addEventListener('pointerdown', e => {
    if(e.target.closest('.bd-note.editing')) return;
    /* a click anywhere else finishes the note being edited and lets it go (the board's preventDefault would keep its focus) */
    { const ed = root.querySelector('.bd-note.editing p'); if(ed){ ed.blur(); select(null); } }
    if(e.target.closest('.bd-tools,.bd-layers,.bd-zoom,.bd-ctx,.bd-top')) return;
    const [sx, sy] = local(e);
    ptrs.set(e.pointerId, [sx, sy]);
    cvs.setPointerCapture(e.pointerId);
    if(ptrs.size === 2){
      const [a, b] = [...ptrs.values()];
      if(act && act.type === 'pen'){ act.q.el.remove(); paths.pop(); S.ink.pop(); }
      act = null; pinch = { d:Math.hypot(a[0] - b[0], a[1] - b[1]), z:V.z, mx:(a[0] + b[0]) / 2, my:(a[1] + b[1]) / 2, x:V.x, y:V.y }; return;
    }
    T.on = false;
    const [wx, wy] = toWorld(sx, sy);
    const t = (space || e.button === 1) ? 'hand' : tool;
    if(t === 'hand'){ act = { type:'pan', sx, sy, x:V.x, y:V.y }; cvs.classList.add('panning'); e.preventDefault(); return; }
    if(t === 'pen'){
      const d = { d:`M${wx.toFixed(1)} ${wy.toFixed(1)}`, c:inkColor, w:4 }; S.ink.push(d);
      act = { type:'pen', q:makePath(d), pts:[[wx, wy]] }; e.preventDefault(); return;
    }
    if(t === 'sticky'){
      const d = { x:wx - 80, y:wy - 30, c:COLORS[stickies.length % COLORS.length], r:(Math.random() - 0.5) * 6, t:'New note' };
      S.stickies.push(d); const s = makeSticky(d); hist.push({ type:'note', s }); counts(); save(); miniDirty = true;
      setTool('select'); select({ type:'note', s }); act = { type:'newnote', s }; e.preventDefault(); return;
    }
    if(t === 'eraser'){ act = { type:'erase' }; erase(e); e.preventDefault(); return; }
    /* select */
    const bi = boardAt(e.target), ns = noteAt(e.target);
    if(bi >= 0){ select({ type:'board', i:bi }); act = { type:'move', ref:S.boards[bi], from:{ ...S.boards[bi] }, wx, wy, moved:false, bi, target:e.target }; }
    else if(ns){ select({ type:'note', s:ns }); act = { type:'move', ref:ns.d, from:{ x:ns.d.x, y:ns.d.y }, wx, wy, moved:false }; }
    else { select(null); act = { type:'pan', sx, sy, x:V.x, y:V.y }; cvs.classList.add('panning'); }
    e.preventDefault();
  });
  function erase(e){
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const q = pathAt(el), s = noteAt(el);
    if(q) remove({ q }); else if(s && !s.el.classList.contains('editing')) remove({ s });
  }
  cvs.addEventListener('pointermove', e => {
    const [sx, sy] = local(e);
    if(ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [sx, sy]);
    if(pinch && ptrs.size >= 2){
      const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const z = clampZ(pinch.z * d / pinch.d), wx = (pinch.mx - pinch.x) / pinch.z, wy = (pinch.my - pinch.y) / pinch.z;
      V.z = z; V.x = mx - wx * z; V.y = my - wy * z; apply(); return;
    }
    if(!act){
      /* hovering a poster lets its scene react, as in the other views */
      let bi = tool === 'select' ? boardAt(e.target) : -1; if(bi >= 0 && boards[bi].folder) bi = -1;
      if(bi !== hoverB){ if(hoverB >= 0) items[hoverB].scene.leave(); hoverB = bi; }
      if(bi >= 0){ const r = boards[bi].cv.getBoundingClientRect(), sc = items[bi].scene; sc.move((e.clientX - r.left) / r.width * sc.w, (e.clientY - r.top) / r.height * sc.h); }
      return;
    }
    if(act.type === 'pan'){ V.x = act.x + sx - act.sx; V.y = act.y + sy - act.sy; apply(); }
    else if(act.type === 'move'){
      const [wx, wy] = toWorld(sx, sy);
      if(!act.moved && Math.hypot(wx - act.wx, wy - act.wy) * V.z < 4) return;
      act.moved = true; cvs.classList.add('moving');
      act.ref.x = Math.round(act.from.x + wx - act.wx); act.ref.y = Math.round(act.from.y + wy - act.wy); refresh();
    }
    else if(act.type === 'pen'){
      const [wx, wy] = toWorld(sx, sy), last = act.pts[act.pts.length - 1];
      if(Math.hypot(wx - last[0], wy - last[1]) * V.z < 2) return;
      act.pts.push([wx, wy]);
      const P = act.pts; let d = `M${P[0][0].toFixed(1)} ${P[0][1].toFixed(1)}`;
      for(let i = 1; i < P.length - 1; i++){ const mx = (P[i][0] + P[i + 1][0]) / 2, my = (P[i][1] + P[i + 1][1]) / 2; d += `Q${P[i][0].toFixed(1)} ${P[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`; }
      d += `L${wx.toFixed(1)} ${wy.toFixed(1)}`;
      act.q.d.d = d; act.q.el.setAttribute('d', d);
    }
    else if(act.type === 'erase') erase(e);
  });
  const up = e => {
    ptrs.delete(e.pointerId);
    if(pinch){ if(ptrs.size < 2) pinch = null; return; }
    if(!act) return;
    const a = act; act = null; cvs.classList.remove('panning', 'moving');
    if(a.type === 'newnote') requestAnimationFrame(() => edit(a.s));
    if(a.type === 'move' && !a.moved && a.bi != null && boards[a.bi].folder) boards[a.bi].folder.press(a.target);
    if(a.type === 'move' && !a.moved && a.bi != null && boards[a.bi].it.sticker){ select(null); o.onOpen(a.bi); return; }
    if(a.type === 'move' && a.moved){ hist.push({ type:'move', ref:a.ref, from:a.from }); save(); }
    if(a.type === 'pen'){ if(a.pts.length < 2){ a.q.d.d += 'l0.1 0'; a.q.el.setAttribute('d', a.q.d.d); } hist.push({ type:'ink', q:a.q }); counts(); save(); miniDirty = true; }
  };
  cvs.addEventListener('pointerup', up); cvs.addEventListener('pointercancel', up);
  cvs.addEventListener('pointerleave', () => { if(hoverB >= 0){ items[hoverB].scene.leave(); hoverB = -1; } });
  cvs.addEventListener('dblclick', e => {
    /* the board captures the pointer, so the double-click lands on the board: find the note under it and edit it */
    const ns = noteAt(e.target) || noteAt(document.elementFromPoint(e.clientX, e.clientY));
    if(ns && tool !== 'pen' && tool !== 'eraser'){ e.preventDefault(); if(!ns.el.classList.contains('editing')) edit(ns); return; }
    const bi = boardAt(e.target); if(bi >= 0 && tool === 'select' && !boards[bi].folder) o.onOpen(bi); });
  cvs.addEventListener('wheel', e => {
    if(e.target.closest('.bd-layers')) return;
    e.preventDefault(); T.on = false;
    const [sx, sy] = local(e), k = e.deltaMode === 1 ? 16 : 1;
    if(e.ctrlKey || e.metaKey) zoomAt(sx, sy, V.z * Math.exp(-e.deltaY * k * (e.ctrlKey && !e.metaKey && Math.abs(e.deltaY) < 50 ? 0.01 : 0.0025)));
    else { V.x -= (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * k; V.y -= (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * k; apply(); }
  }, { passive:false });
  boards.forEach(b => b.el.addEventListener('keydown', e => {
    if(e.target !== b.el) return;
    if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); if(b.folder) b.folder.setOpen(!b.folder.isOpen()); else o.onOpen(b.i); }
    else if(e.key.startsWith('Arrow')){ e.preventDefault(); const p = S.boards[b.i], st = e.shiftKey ? 40 : 10; p.x += e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0; p.y += e.key === 'ArrowUp' ? -st : e.key === 'ArrowDown' ? st : 0; refresh(); save(); }
  }));
  boards.forEach(b => b.el.addEventListener('focus', () => { if(!b.el.matches(':focus-visible')) return; select({ type:'board', i:b.i }); const p = S.boards[b.i], r = [V.x + p.x * V.z, V.y + p.y * V.z, AW * V.z, AH * V.z]; if(r[0] < 0 || r[1] < 0 || r[0] + r[2] > CW || r[1] + r[3] > CH) focusBoard(b.i); }));
  ctx.querySelector('a').addEventListener('click', e => { if(sel && sel.type === 'board'){ e.preventDefault(); o.onOpen(sel.i); } });
  root.querySelector('.bd-zbar').addEventListener('click', e => {
    const b = e.target.closest('button'); if(!b) return; const z = +b.dataset.z;
    if(z === 0) fitAll(true); else zoomAt(CW / 2, CH / 2, V.z * (z > 0 ? 1.25 : 0.8));
  });
  let layersShut = false;
  root.querySelector('.bd-lh').addEventListener('click', e => { layersShut = !layersShut; root.querySelector('.bd-layers').classList.toggle('shut', layersShut); e.currentTarget.setAttribute('aria-expanded', !layersShut); });
  layersList.addEventListener('click', e => { const b = e.target.closest('[data-b]'); if(b) focusBoard(+b.dataset.b); });
  root.querySelector('.bd-mini').addEventListener('pointerdown', e => {
    const r = mini.getBoundingClientRect(); if(!miniMap) return;
    const wx = miniMap.l + (e.clientX - r.left) / miniMap.k, wy = miniMap.t + (e.clientY - r.top) / miniMap.k;
    V.x = CW / 2 - wx * V.z; V.y = CH / 2 - wy * V.z; T.on = false; apply();
  });
  addEventListener('keydown', e => { if(e.key === ' ' && o.active() && !e.target.closest('input,textarea,[contenteditable="true"],[contenteditable="plaintext-only"],button,a')){ space = true; cvs.classList.add('spacey'); e.preventDefault(); } });
  addEventListener('keyup', e => { if(e.key === ' '){ space = false; cvs.classList.remove('spacey'); } });
  addEventListener('keydown', e => {
    if(!o.active() || e.altKey) return;
    const tg = e.target; if(tg.closest && tg.closest('input,textarea,[contenteditable="true"],[contenteditable="plaintext-only"]')) return;
    const k = e.key.toLowerCase();
    if((e.ctrlKey || e.metaKey) && k === 'z'){ e.preventDefault(); undo(); return; }
    if(e.ctrlKey || e.metaKey) { if(k === '0' || k === '=' || k === '-' || k === '+'){ e.preventDefault(); if(k === '0') fitAll(true); else zoomAt(CW / 2, CH / 2, V.z * (k === '-' ? 0.8 : 1.25)); } return; }
    const m = { v:'select', h:'hand', p:'pen', n:'sticky', e:'eraser' };
    if(m[k]){ setTool(m[k]); return; }
    if(e.key === '!' || (e.shiftKey && e.code === 'Digit1')){ fitAll(true); return; }
    if((e.key === 'Delete' || e.key === 'Backspace') && sel && sel.type === 'note'){ e.preventDefault(); remove({ s:sel.s }); }
    if(e.key === 'Escape') select(null);
  });

  /* ---- Lolo's cursor ---- */
  const G = { x:0, y:0, vx:0, vy:0, tx:0, ty:0, wait:1.2, hop:0 };
  function nextSpot(){
    const r = Math.random();
    if(r < 0.7){ const p = S.boards[(Math.random() * n) | 0]; G.tx = p.x + AW * (0.2 + Math.random() * 0.6); G.ty = p.y + AH * (0.15 + Math.random() * 0.7); }
    else if(S.stickies.length){ const d = S.stickies[(Math.random() * S.stickies.length) | 0]; G.tx = d.x + 120; G.ty = d.y + 110; }
    G.wait = 1.6 + Math.random() * 2.6;
  }
  /* ---- minimap ---- */
  let miniMap = null;
  function drawMini(){
    miniDirty = false;
    const bx = bounds(true), pad = 120; bx.l -= pad; bx.t -= pad; bx.r += pad; bx.b += pad;
    const MW = 156, MH = 96, k = Math.min(MW / (bx.r - bx.l), MH / (bx.b - bx.t));
    miniMap = { l:bx.l, t:bx.t, k };
    mini.innerHTML = S.boards.map((p, i) => `<i style="left:${((p.x - bx.l) * k).toFixed(1)}px;top:${((p.y - bx.t) * k).toFixed(1)}px;width:${(AW * k).toFixed(1)}px;height:${(AH * k).toFixed(1)}px;background:${items[i].tint || '#d8d2cc'}"></i>`).join('')
      + S.stickies.map(d => `<i class="n" style="left:${((d.x - bx.l) * k).toFixed(1)}px;top:${((d.y - bx.t) * k).toFixed(1)}px;width:${(160 * k).toFixed(1)}px;height:${(150 * k).toFixed(1)}px;background:${d.c}"></i>`).join('');
    const [vl, vt] = toWorld(0, 0), [vr, vb] = toWorld(CW, CH);
    const L = Math.max(0, (vl - bx.l) * k), Tp = Math.max(0, (vt - bx.t) * k), R = Math.min(MW, (vr - bx.l) * k), B = Math.min(MH, (vb - bx.t) * k);
    miniV.style.cssText = `left:${(L + 6).toFixed(1)}px;top:${(Tp + 6).toFixed(1)}px;width:${Math.max(4, R - L).toFixed(1)}px;height:${Math.max(4, B - Tp).toFixed(1)}px`;
  }

  /* ---- life ---- */
  function measure(){
    const r = cvs.getBoundingClientRect(); if(r.width < 10) return false;
    const changed = Math.abs(r.width - CW) > 1 || Math.abs(r.height - CH) > 1;
    CW = r.width; CH = r.height;
    if(!fitted || changed){ fitted = true; fitAll(false); }
    return true;
  }
  function attach(){
    if(!measure()) requestAnimationFrame(() => measure());
    root.querySelector('.bd-role').textContent = o.role ? o.role() : '';
    if(!G.x){ const p = S.boards[0]; G.x = G.tx = p.x + AW / 2; G.y = G.ty = p.y + AH / 2; }
    if(!reduce){ root.classList.remove('bd-enter'); void root.offsetWidth; root.classList.add('bd-enter'); }
    boards.forEach(b => { if(b.folder){ b.folder.setItems(o.files ? o.files(b.it.id) : []); b.folder.intro(); } });
    select(sel);
  }
  new ResizeObserver(() => { if(!root.hidden) measure(); }).observe(cvs);
  function frame(dt){
    if(root.hidden) return;
    if(T.on){
      const k = 1 - Math.pow(0.0015, dt);
      V.x += (T.x - V.x) * k; V.y += (T.y - V.y) * k; V.z += (T.z - V.z) * k;
      if(Math.abs(T.x - V.x) + Math.abs(T.y - V.y) < 0.5 && Math.abs(T.z - V.z) < 0.001){ V.x = T.x; V.y = T.y; V.z = T.z; T.on = false; }
      apply();
    }
    boards.forEach(b => {
      const p = S.boards[b.i], x = V.x + p.x * V.z, y = V.y + p.y * V.z;
      if(x > CW || y > CH || x + AW * V.z < 0 || y + AH * V.z < 0) return;
      if(!b.cv){ if(b.folder) b.folder.paint(); return; } const src = b.it.scene.cvPoster; if(src.width < 2) return;
      if(b.it.sticker) b.c.clearRect(0, 0, 640, 800);
      b.c.drawImage(src, 0, 0, 640, 800);
    });
    if(!reduce){
      G.wait -= dt; if(G.wait <= 0) nextSpot();
      const k = 26, d = 9;
      G.vx += (k * (G.tx - G.x) - d * G.vx) * dt; G.vy += (k * (G.ty - G.y) - d * G.vy) * dt;
      G.x += G.vx * dt; G.y += G.vy * dt;
      ghost.style.transform = `translate(${(V.x + G.x * V.z).toFixed(1)}px,${(V.y + G.y * V.z).toFixed(1)}px)`;
    }
    if(miniDirty) drawMini();
  }
  return { items, leave:() => select(null), attach, frame, mascot:root.querySelector('.bd-mascot'), char:root.querySelector('.bd-char'), fit:() => fitAll(true) };
}
/* ================= 3D VIEWPORT (Maya-like) ================= */
/* The 3D portfolio's version of the design board: a dark, Maya-style workspace. The section posters stand in the
   scene as cards (live textures); the Outliner lists them, with the folders as groups holding their files. The shelf
   creates basic polygon primitives; the tool box selects, moves, rotates and scales them, and the Channel Box edits
   their numbers. Navigation: drag empty space to orbit (or Alt+drag), right-drag or wheel to dolly, middle-drag or
   Shift+drag to pan, F frames the selection, A frames everything, 4/5 toggle wireframe/shaded, Q W E R pick tools.
   Shapes you make are kept in this browser only. three.js loads from cdnjs the first time this view opens. */
/* the pieces each window brings into the viewport */
/* the windows on the shelf: Poly Modeling (the shape tools), then the work */
const MY_GROUP = a => a.group || (/character|realistic|stylized|redesign|texturing/.test(a.kind) ? 'characters' : 'assets');
/* ================= CARD SPREAD ================= */
/* A vanilla take on a "card spread": a fanned deck that opens on hover. Cards hang along an arc from an
   invisible circle; the hovered card slides out along its own axis and its neighbours lean away, all on
   springs. Cards fade in one after another. Keyboard: Tab to a card, arrows move along the fan. */
function createCardSpread(root, o){
  const opt = Object.assign({ cards:[], cardWidth:168, cardHeight:252, cardRadius:12, radius:440, arc:88, shadow:0.28,
    lift:26, push:3.6, pushReach:3, stiffness:150, damping:16, mass:1, stagger:0.06, fit:true, maxScale:1, onFocus:null }, o);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const n = opt.cards.length;
  root.classList.add('cs');
  root.style.setProperty('--cs-w', opt.cardWidth + 'px');
  root.style.setProperty('--cs-h', opt.cardHeight + 'px');
  root.style.setProperty('--cs-r', opt.cardRadius + 'px');
  root.style.setProperty('--cs-shadow', opt.shadow);
  const fan = document.createElement('div'); fan.className = 'cs-fan'; root.appendChild(fan);
  const cards = opt.cards.map((c, i) => {
    const el = document.createElement(c.href ? 'a' : 'div');
    el.className = 'cs-card'; el.tabIndex = 0;
    if(c.href){ el.href = c.href; if(/^https?:/.test(c.href)){ el.target = '_blank'; el.rel = 'noopener'; } }
    el.setAttribute('aria-label', c.label || c.alt || '');
    el.innerHTML = c.html;
    fan.appendChild(el);
    const base = n > 1 ? -opt.arc / 2 + opt.arc * i / (n - 1) : 0;
    return { el, base, a:base, va:0, l:0, vl:0, op:0, born:i * opt.stagger };
  });
  let hover = -1, raf = 0, last = 0, t0 = performance.now(), scale = 1;
  function measure(){
    const r = root.getBoundingClientRect();
    scale = opt.fit && r.width && box ? Math.min(opt.maxScale, r.width / box.w, r.height / box.h) : 1;
    fan.style.transform = `translate(-50%, 0) scale(${scale})`;
    root.style.setProperty('--cs-fh', (box.h * scale) + 'px');
  }
  function targetOf(i){
    if(hover < 0) return [cards[i].base, 0];
    const d = i - hover;
    if(d === 0) return [cards[i].base, opt.lift];
    if(Math.abs(d) > opt.pushReach) return [cards[i].base, 0];
    return [cards[i].base + Math.sign(d) * opt.push * (1 - (Math.abs(d) - 1) / opt.pushReach), 0];
  }
  function tick(now){
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    const k = opt.stiffness, c = opt.damping, m = opt.mass, since = (now - t0) / 1000;
    let busy = false;
    cards.forEach((cd, i) => {
      const [ta, tl] = targetOf(i);
      if(reduce){ cd.a = ta; cd.l = tl; cd.va = cd.vl = 0; cd.op = 1; }
      else {
        const steps = Math.max(1, Math.ceil(dt * 240)), h = dt / steps;
        for(let s = 0; s < steps; s++){
          cd.va += ((k * (ta - cd.a) - c * cd.va) / m) * h; cd.a += cd.va * h;
          cd.vl += ((k * (tl - cd.l) - c * cd.vl) / m) * h; cd.l += cd.vl * h;
        }
        const top = since > cd.born ? 1 : 0;
        cd.op += (top - cd.op) * Math.min(1, dt * 9);
        if(Math.abs(ta - cd.a) > 0.01 || Math.abs(cd.va) > 0.01 || Math.abs(tl - cd.l) > 0.05 || Math.abs(cd.vl) > 0.05 || Math.abs(top - cd.op) > 0.005) busy = true;
      }
      /* each card hangs from the circle's centre, below the fan: rotate about it, then slide out along the radius */
      cd.el.style.transform = `rotate(${cd.a.toFixed(3)}deg) translateY(${(-opt.radius - cd.l).toFixed(2)}px)`;
      cd.el.style.opacity = cd.op.toFixed(3);
      cd.el.style.zIndex = i === hover ? 100 : i;
      cd.el.classList.toggle('on', i === hover);
    });
    if(busy || since < n * opt.stagger + 0.5) raf = requestAnimationFrame(tick);
  }
  const wake = () => { if(!raf){ last = performance.now(); raf = requestAnimationFrame(tick); } };
  function setHover(i){ if(i === hover) return; hover = i; if(opt.onFocus) opt.onFocus(i); wake(); }
  cards.forEach((cd, i) => {
    cd.el.addEventListener('pointerenter', () => setHover(i));
    cd.el.addEventListener('focus', () => setHover(i));
    cd.el.addEventListener('keydown', e => {
      if(e.key === 'ArrowRight' || e.key === 'ArrowLeft'){ e.preventDefault(); const j = Math.max(0, Math.min(n - 1, i + (e.key === 'ArrowRight' ? 1 : -1))); cards[j].el.focus(); }
    });
  });
  fan.addEventListener('pointerleave', () => setHover(-1));
  fan.addEventListener('focusout', e => { if(!fan.contains(e.relatedTarget)) setHover(-1); });
  /* the fan's true box: every card's rotated corners around the pivot, plus room for the lift */
  const box = (() => {
    let l = 1e9, r = -1e9, t = 1e9, btm = -1e9;
    cards.forEach(cd => {
      const a = cd.base * Math.PI / 180, cx = opt.radius * Math.sin(a), cy = -opt.radius * Math.cos(a);
      const hx = Math.abs(opt.cardWidth / 2 * Math.cos(a)) + Math.abs(opt.cardHeight / 2 * Math.sin(a));
      const hy = Math.abs(opt.cardWidth / 2 * Math.sin(a)) + Math.abs(opt.cardHeight / 2 * Math.cos(a));
      l = Math.min(l, cx - hx); r = Math.max(r, cx + hx); t = Math.min(t, cy - hy - opt.lift); btm = Math.max(btm, cy + hy);
    });
    const pad = 8, half = Math.max(-l, r) + pad;
    return { w:half * 2, h:btm - t + pad * 2, py:-t + pad };
  })();
  fan.style.width = box.w + 'px'; fan.style.height = box.h + 'px';
  fan.style.setProperty('--cs-py', box.py + 'px');
  new ResizeObserver(() => { measure(); wake(); }).observe(root);
  /* replay the fade-in each time the deck comes into view */
  new IntersectionObserver(es => es.forEach(e => { if(e.isIntersecting){ t0 = performance.now(); cards.forEach(cd => cd.op = 0); wake(); } }), { threshold:0.3 }).observe(root);
  measure(); wake();
  return { focus:setHover };
}
/* ================= ANIMATED LIST ================= */
/* A vanilla port of React Bits' AnimatedList: rows pop in as they scroll into view, a spring-driven
   selection ring follows the hovered or keyboard-selected row, and the edges fade while there is more
   to scroll. Light theme to match the About page. */
function createAnimatedList(root, o){
  const opt = Object.assign({ items:[], onItemSelect:null, selectOnHover:true, loop:false, animation:'pop', stagger:0.05,
    showGradients:true, fadeSize:56, radius:14, gap:8, maxHeight:440, label:'List' }, o);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const HIDDEN = { pop:{ above:'translate3d(0,-12px,0) scale(0.8)', below:'translate3d(0,12px,0) scale(0.8)' },
    slide:{ above:'translate3d(0,-28px,0) scale(0.98)', below:'translate3d(0,28px,0) scale(0.98)' }, fade:{ above:'translate3d(0,-4px,0)', below:'translate3d(0,4px,0)' } };
  const SPRING = 'linear(0, 0.0603, 0.2033, 0.3821, 0.5633, 0.7258, 0.8584, 0.9574, 1.0242, 1.0634, 1.0809, 1.0828, 1.0747, 1.0613, 1.046, 1.0313, 1.0186, 1.0085, 1.0012, 0.9965, 0.994, 0.9931, 0.9933, 0.9941, 0.9953, 0.9966, 0.9978, 0.9988, 1)';
  const ss = t => t * t * t * (t * (t * 6 - 15) + 10);
  const steps = [0, .15, .3, .45, .6, .75, .9, 1];
  const MASK = `linear-gradient(to bottom, ${[...steps.map(t => `rgba(0,0,0,${ss(t).toFixed(3)}) calc(var(--al-fade-top) * ${t})`), ...[...steps].reverse().map(t => `rgba(0,0,0,${ss(t).toFixed(3)}) calc(100% - var(--al-fade-bottom) * ${t})`)].join(', ')})`;
  const mode = reduced ? 'fade' : opt.animation;
  const ease = CSS.supports && CSS.supports('transition-timing-function', 'linear(0, 1)') ? SPRING : 'cubic-bezier(0.34, 1.4, 0.64, 1)';
  const transition = `transform 620ms ${ease}, opacity 300ms cubic-bezier(0.22, 1, 0.36, 1), filter 200ms ease`;
  const uid = 'al' + Math.random().toString(36).slice(2, 8);

  root.classList.add('animated-list', 'animated-list--framed');
  root.dataset.animated = '';
  root.style.setProperty('--al-radius', opt.radius + 'px');
  root.style.setProperty('--al-gap', opt.gap + 'px');
  root.innerHTML = `<div class="animated-list__viewport" role="listbox" tabindex="0" aria-label="${opt.label}"><div class="animated-list__track"></div></div><span class="animated-list__frame-rim" aria-hidden="true"></span>`;
  const viewport = root.querySelector('.animated-list__viewport'), track = root.querySelector('.animated-list__track');
  viewport.style.maxHeight = typeof opt.maxHeight === 'number' ? opt.maxHeight + 'px' : opt.maxHeight;
  if(opt.showGradients){ viewport.style.maskImage = MASK; viewport.style.webkitMaskImage = MASK; }
  const items = opt.items.map((it, i) => {
    const el = document.createElement('div');
    el.className = 'animated-list__item'; el.id = `${uid}-${i}`; el.setAttribute('role', 'option'); el.setAttribute('aria-selected', 'false'); el.dataset.index = i;
    el.innerHTML = `${it.lead ? `<span class="animated-list__lead">${it.lead}</span>` : ''}<span class="animated-list__text"><span class="animated-list__title">${it.title}</span>${it.description ? `<span class="animated-list__description">${it.description}</span>` : ''}</span>${it.meta ? `<span class="animated-list__meta">${it.meta}</span>` : ''}<span class="animated-list__rim" aria-hidden="true"></span>`;
    track.appendChild(el);
    return el;
  });
  const indicator = document.createElement('span'); indicator.className = 'animated-list__indicator'; indicator.setAttribute('aria-hidden', 'true');
  const ring = document.createElement('span'); ring.className = 'animated-list__ring'; indicator.appendChild(ring); track.appendChild(indicator);

  let selected = -1, entered = false, engaged = false, navigating = false, pointer = [0, 0], boxes = [];
  const motion = { y:0, h:0, vy:0, vh:0, ty:0, th:0, ready:false };
  let raf = 0, last = 0;
  const apply = (el, state) => { el.dataset.state = state; const pose = mode !== 'none' && state !== 'in' ? HIDDEN[mode][state] : ''; el.style.transform = pose; el.style.opacity = pose ? '0' : ''; };
  const syncRing = () => { const it = items[selected]; if(!it) return; const st = it.dataset.state || 'in'; if(st === ring.dataset.state) return; ring.style.transitionDelay = it.style.transitionDelay; apply(ring, st); };
  const write = () => { indicator.style.transform = `translate3d(0,${motion.y.toFixed(2)}px,0)`; indicator.style.height = motion.h.toFixed(2) + 'px'; };
  function frame(now){
    raf = 0; const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    const w = 30, z = 0.78, n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for(let i = 0; i < n; i++){ motion.vy += (w * w * (motion.ty - motion.y) - 2 * z * w * motion.vy) * h; motion.vh += (w * w * (motion.th - motion.h) - 2 * z * w * motion.vh) * h; motion.y += motion.vy * h; motion.h += motion.vh * h; }
    const moving = Math.abs(motion.ty - motion.y) > 0.05 || Math.abs(motion.th - motion.h) > 0.05 || Math.abs(motion.vy) + Math.abs(motion.vh) > 0.5;
    if(!moving){ motion.y = motion.ty; motion.h = motion.th; motion.vy = motion.vh = 0; }
    write(); if(moving) raf = requestAnimationFrame(frame);
  }
  function place(snap){
    const it = items[selected];
    if(!it){ indicator.style.opacity = '0'; motion.ready = false; return; }
    indicator.style.opacity = '1'; motion.ty = it.offsetTop; motion.th = it.offsetHeight;
    if(snap || reduced || !motion.ready){ motion.y = motion.ty; motion.h = motion.th; motion.vy = motion.vh = 0; motion.ready = true; write(); return; }
    if(!raf){ last = performance.now(); raf = requestAnimationFrame(frame); }
  }
  const fades = () => {
    const span = opt.fadeSize, { scrollTop, scrollHeight, clientHeight } = viewport;
    viewport.style.setProperty('--al-fade-top', (opt.showGradients ? Math.min(span, Math.max(0, scrollTop)) : 0).toFixed(1) + 'px');
    viewport.style.setProperty('--al-fade-bottom', (opt.showGradients ? Math.min(span, Math.max(0, scrollHeight - clientHeight - scrollTop)) : 0).toFixed(1) + 'px');
  };
  const measure = () => { const off = track.offsetTop; boxes = items.map(it => [off + it.offsetTop, it.offsetHeight]); };
  function reveal(entrance){
    if(!entered) return;
    const top = viewport.scrollTop, view = viewport.clientHeight; let order = 0;
    items.forEach((it, i) => {
      const b = boxes[i]; if(!b) return;
      const start = b[0] - top, overlap = Math.min(view, start + b[1]) - Math.max(0, start);
      const hidden = mode !== 'none' && view > 0 && overlap < Math.min(b[1], view) * 0.5;
      const state = hidden ? (start + b[1] / 2 < view / 2 ? 'above' : 'below') : 'in';
      if(state === it.dataset.state) return;
      const d = entrance && !hidden ? (order++ * opt.stagger).toFixed(3) : 0;
      it.style.transitionDelay = d ? `${d}s, ${d}s, 0s` : '';
      apply(it, state);
    });
    syncRing();
  }
  function select(i, fromKey){
    if(i === selected) return;
    if(items[selected]){ items[selected].removeAttribute('data-selected'); items[selected].setAttribute('aria-selected', 'false'); }
    selected = i;
    if(items[i]){ items[i].dataset.selected = ''; items[i].setAttribute('aria-selected', 'true'); viewport.setAttribute('aria-activedescendant', items[i].id); }
    else viewport.removeAttribute('aria-activedescendant');
    place(false); syncRing();
    if(fromKey && items[i]){
      const t = track.offsetTop + items[i].offsetTop, bt = t + items[i].offsetHeight, m = Math.min(Math.max(12, opt.fadeSize), Math.max(0, (viewport.clientHeight - items[i].offsetHeight) / 2));
      if(t < viewport.scrollTop + m) viewport.scrollTo({ top:Math.max(0, t - m), behavior:'smooth' });
      else if(bt > viewport.scrollTop + viewport.clientHeight - m) viewport.scrollTo({ top:bt - viewport.clientHeight + m, behavior:'smooth' });
    }
  }
  /* first paint: every row hidden below, then revealed on entering the screen */
  items.forEach(it => { it.style.transition = 'none'; apply(it, mode === 'none' ? 'in' : 'below'); });
  ring.style.transition = 'none'; apply(ring, 'in');
  void root.offsetHeight;
  items.forEach(it => it.style.transition = transition); ring.style.transition = transition;
  measure();
  /* the About page hides views with a class, so re-run the entrance whenever the list comes into view */
  new IntersectionObserver(es => es.forEach(e => {
    if(e.isIntersecting && !entered){ entered = true; measure(); reveal(true); }
    else if(!e.isIntersecting && entered && e.intersectionRatio === 0){ entered = false; items.forEach(it => { it.style.transition = 'none'; apply(it, 'below'); }); void root.offsetHeight; items.forEach(it => it.style.transition = transition); }
  }), { threshold:[0, 0.15] }).observe(root);
  new ResizeObserver(() => { place(true); fades(); measure(); reveal(false); }).observe(viewport);
  viewport.addEventListener('scroll', () => { fades(); reveal(false); }, { passive:true });
  addEventListener('keydown', e => {
    if(e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const a = document.activeElement, focused = a === viewport, idle = !a || a === document.body;
    if(!focused && !(engaged && idle)) return;
    const n = items.length; let next = null;
    if(e.key === 'ArrowDown') next = selected < 0 ? 0 : selected + 1;
    else if(e.key === 'ArrowUp') next = selected < 0 ? n - 1 : selected - 1;
    else if(e.key === 'Home') next = 0; else if(e.key === 'End') next = n - 1;
    else if((e.key === 'Enter' || (focused && e.key === ' ')) && selected >= 0){ e.preventDefault(); opt.onItemSelect && opt.onItemSelect(opt.items[selected], selected); return; }
    if(next === null) return;
    e.preventDefault(); next = opt.loop ? (next + n) % n : Math.min(n - 1, Math.max(0, next));
    navigating = true; select(next, true);
  });
  root.addEventListener('pointerenter', () => engaged = true);
  root.addEventListener('pointerleave', () => { engaged = false; });
  root.addEventListener('pointermove', e => {
    const moved = e.clientX !== pointer[0] || e.clientY !== pointer[1]; pointer = [e.clientX, e.clientY];
    if(!navigating || !moved) return; navigating = false;
    const it = e.target.closest('[data-index]'); if(it && opt.selectOnHover) select(+it.dataset.index);
  });
  items.forEach((it, i) => {
    if(opt.selectOnHover) it.addEventListener('pointerenter', () => { if(!navigating) select(i); });
    it.addEventListener('click', () => { select(i); opt.onItemSelect && opt.onItemSelect(opt.items[i], i); });
  });
  fades(); place(true);
  return { viewport, select };
}
/* ================= PILL WALL ================= */
/* A small tumble wall: every word is a colourful pill that drops in when the wall comes into view.
   Drag and throw pills, tap one to make it hop, hover a legend entry to light up its group. */
function createPillWall(root, o){
  const groups = o.groups, M = window.Matter;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('pw');
  root.innerHTML = `<div class="pw-stage"><canvas></canvas></div>
    <ul class="pw-legend">${groups.map((g, i) => `<li data-g="${i}"><span style="background:${g.color}"></span>${g.name}</li>`).join('')}</ul>
    <div class="sr">${groups.map(g => `<p>${g.name}: ${g.items.join(', ')}.</p>`).join('')}</div>`;
  const stage = root.querySelector('.pw-stage'), cv = root.querySelector('canvas'), c = cv.getContext('2d');
  cv.setAttribute('aria-hidden', 'true');
  const font = () => getComputedStyle(root).getPropertyValue('--pw-font').trim() || '600 12.5px Inter, system-ui, sans-serif';
  let W = 0, H = 0, dpr = 1, engine = null, pills = [], queue = [], dropT = 0, raf = 0, last = 0, visible = false, started = false, focus = -1, drag = null;
  const ink = hex => { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#2b2530' : '#ffffff'; };
  function build(){
    const r = stage.getBoundingClientRect(); W = Math.round(r.width); H = Math.round(r.height);
    if(W < 40 || H < 40) return false;
    dpr = Math.min(devicePixelRatio || 1, 2); cv.width = W * dpr; cv.height = H * dpr;
    c.font = font();
    const fs = parseFloat(/(\d+(\.\d+)?)px/.exec(c.font)[1]) || 12.5, ph = Math.round(fs * 2.1);
    pills = []; queue = [];
    if(!M){ return true; }
    engine = M.Engine.create(); engine.gravity.y = 1;
    const T = 200, opt = { isStatic:true, friction:0.3, restitution:0.2 };
    M.Composite.add(engine.world, [M.Bodies.rectangle(W / 2, H + T / 2, W * 3, T, opt), M.Bodies.rectangle(-T / 2, H / 2 - H, T, H * 4, opt), M.Bodies.rectangle(W + T / 2, H / 2 - H, T, H * 4, opt)]);
    groups.forEach((g, gi) => g.items.forEach(t => {
      const w = Math.ceil(c.measureText(t).width + fs * 1.7);
      const b = M.Bodies.rectangle(0, 0, w, ph, { chamfer:{ radius:ph / 2 - 0.5 }, restitution:0.25, friction:0.12, frictionAir:0.015, density:0.002 });
      b.plugin = { t, w, h:ph, gi, color:g.color, ink:ink(g.color), pop:0 };
      pills.push(b);
    }));
    queue = pills.slice().sort(() => Math.random() - 0.5);
    return true;
  }
  function drop(b){
    M.Body.setPosition(b, { x:b.plugin.w / 2 + 4 + Math.random() * Math.max(1, W - b.plugin.w - 8), y:-b.plugin.h - Math.random() * 80 });
    M.Body.setAngle(b, (Math.random() - 0.5) * 0.8); M.Body.setVelocity(b, { x:(Math.random() - 0.5) * 2, y:2 });
    M.Composite.add(engine.world, b);
  }
  function settleNow(){ while(queue.length) drop(queue.shift()); for(let i = 0; i < 600; i++) M.Engine.update(engine, 1000 / 60); }
  function draw(){
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    c.font = font(); c.textAlign = 'center'; c.textBaseline = 'middle';
    const order = pills.filter(b => b.plugin.in);
    order.sort((a, b) => (a === (drag && drag.b)) - (b === (drag && drag.b)));
    order.forEach(b => {
      const p = b.plugin, dim = focus >= 0 && p.gi !== focus;
      c.save(); c.translate(b.position.x, b.position.y); c.rotate(b.angle);
      const s = 1 + p.pop * 0.08; c.scale(s, s);
      c.globalAlpha = dim ? 0.22 : 1;
      c.shadowColor = 'rgba(31,27,27,.16)'; c.shadowBlur = 6 + p.pop * 6; c.shadowOffsetY = 2 + p.pop * 3;
      c.fillStyle = p.color; rrect(c, -p.w / 2, -p.h / 2, p.w, p.h, p.h / 2); c.fill();
      c.shadowColor = 'transparent';
      const g = c.createLinearGradient(0, -p.h / 2, 0, p.h / 2); g.addColorStop(0, 'rgba(255,255,255,.28)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.08)');
      c.fillStyle = g; rrect(c, -p.w / 2, -p.h / 2, p.w, p.h, p.h / 2); c.fill();
      c.fillStyle = p.ink; c.fillText(p.t, 0, 0.5);
      c.restore();
    });
  }
  function frame(now){
    raf = 0; const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    if(M && engine){
      dropT -= dt;
      if(queue.length && dropT <= 0){ const b = queue.shift(); b.plugin.in = true; drop(b); dropT = 0.045; }
      if(drag){ const b = drag.b; M.Body.setVelocity(b, { x:(drag.x - b.position.x) * 0.35, y:(drag.y - b.position.y) * 0.35 }); M.Body.setAngularVelocity(b, b.angularVelocity * 0.8); }
      M.Engine.update(engine, 1000 / 120); M.Engine.update(engine, 1000 / 120);
      pills.forEach(b => {
        if(b.plugin.in && (b.position.y > H + 300 || b.position.x < -300 || b.position.x > W + 300)){ M.Body.setVelocity(b, { x:0, y:0 }); drop(b); }
        const hot = (drag && drag.b === b) || (hover === b);
        b.plugin.pop += ((hot ? 1 : 0) - b.plugin.pop) * Math.min(1, dt * 12);
      });
    }
    draw();
    if(visible) raf = requestAnimationFrame(frame);
  }
  const start = () => {
    if(!started){ if(!build()) return; started = true; if(M && reduce){ pills.forEach(b => b.plugin.in = true); settleNow(); } }
    if(!raf){ last = performance.now(); raf = requestAnimationFrame(frame); }
  };
  /* pointer: grab, throw, tap to hop */
  let hover = null;
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const hit = (x, y) => M ? M.Query.point(pills.filter(b => b.plugin.in), { x, y }).pop() || null : null;
  cv.addEventListener('pointerdown', e => {
    const [x, y] = at(e), b = hit(x, y); if(!b) return;
    drag = { b, x, y, x0:x, y0:y, t:performance.now() }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; e.preventDefault();
  });
  cv.addEventListener('pointermove', e => {
    const [x, y] = at(e);
    if(drag){ drag.x = x; drag.y = y; return; }
    hover = hit(x, y); cv.style.cursor = hover ? 'grab' : '';
  });
  const up = e => {
    if(!drag) return; const d = drag; drag = null; cv.style.cursor = hover ? 'grab' : '';
    if(Math.hypot(d.x - d.x0, d.y - d.y0) < 5 && performance.now() - d.t < 400){ M.Body.setVelocity(d.b, { x:(Math.random() - 0.5) * 3, y:-9 }); M.Body.setAngularVelocity(d.b, (Math.random() - 0.5) * 0.2); }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', () => { hover = null; });
  root.querySelectorAll('.pw-legend li').forEach(li => {
    li.addEventListener('pointerenter', () => { focus = +li.dataset.g; li.classList.add('on'); });
    li.addEventListener('pointerleave', () => { focus = -1; li.classList.remove('on'); });
  });
  new IntersectionObserver(es => es.forEach(e => { visible = e.isIntersecting; if(visible) start(); }), { threshold:0.2 }).observe(stage);
  new ResizeObserver(() => {
    const r = stage.getBoundingClientRect();
    if(!started || Math.abs(r.width - W) < 2 && Math.abs(r.height - H) < 2) return;
    started = false; start();
  }).observe(stage);
  return {};
}
/* ================= STACK ================= */
/* A vanilla port of React Bits' Stack: cards piled like loose photos. Drag the top card past a threshold
   (or flick it) and it flies out and tucks in at the back; it tilts in 3D around the point you hold.
   Click, Enter, Space or the arrow keys also send it back. onChange reports the new top card. */
function createStack(root, o){
  const opt = Object.assign({ cards:[], layout:'pile', visible:4, spread:0.6, depth:0.5, tilt:24, threshold:90, sendToBackOnClick:true, onChange:null, label:'Card stack' }, o);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const n = opt.cards.length;
  const noise = s => { const v = Math.sin(s * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const place = (pos, card) => opt.layout === 'pile'
    ? { x:(noise(card + 1) - 0.5) * opt.spread * 56, y:(noise(card + 2) - 0.5) * opt.spread * 44, r:(noise(card + 3) - 0.5) * opt.spread * 40, s:1 - pos * opt.depth * 0.03 }
    : { x:0, y:0, r:pos * opt.spread * 8, s:1 - pos * opt.depth * 0.12 };
  root.classList.add('stack');
  root.tabIndex = 0; root.setAttribute('role', 'group'); root.setAttribute('aria-roledescription', 'photo stack'); root.setAttribute('aria-label', opt.label);
  let order = opt.cards.map((_, i) => i);
  const cards = opt.cards.map((html, i) => {
    const el = document.createElement('div'); el.className = 'stack-card';
    el.innerHTML = `<div class="stack-card-face">${html}<div class="stack-card-shade"></div></div>`;
    root.appendChild(el);
    const p = place(0, i);
    return { el, face:el.firstChild, shade:el.querySelector('.stack-card-shade'), i,
      x:p.x, y:p.y, r:p.r, s:p.s, vx:0, vy:0, vr:0, vs:0, tx:p.x, ty:p.y, tr:p.r, ts:p.s, op:0, top:0, tiltX:0, tiltY:0, lift:1, held:false, flying:false };
  });
  let raf = 0, last = 0, drag = null;
  function targets(){
    order.forEach((ci, pos) => {
      const c = cards[ci]; if(c.held || c.flying) return;
      const shown = Math.min(pos, opt.visible - 1), p = place(shown, ci);
      c.tx = p.x; c.ty = p.y; c.tr = p.r; c.ts = p.s; c.top = pos < opt.visible ? 1 : 0;
      c.el.style.zIndex = n - pos; c.shadeT = Math.min(0.5, shown * opt.depth * 0.12);
      c.el.toggleAttribute('data-top', pos === 0); c.el.setAttribute('aria-hidden', pos === 0 ? 'false' : 'true');
    });
    wake();
  }
  function tick(now){
    raf = 0; const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    let busy = !!drag;
    cards.forEach(c => {
      if(!c.held){
        if(reduce){ c.x = c.tx; c.y = c.ty; c.r = c.tr; c.s = c.ts; }
        else {
          const k = c.flying ? 120 : 260, d = c.flying ? 16 : 24, st = Math.max(1, Math.ceil(dt * 240)), h = dt / st;
          for(let i = 0; i < st; i++){
            c.vx += (k * (c.tx - c.x) - d * c.vx) * h; c.x += c.vx * h;
            c.vy += (k * (c.ty - c.y) - d * c.vy) * h; c.y += c.vy * h;
            c.vr += (k * (c.tr - c.r) - d * c.vr) * h; c.r += c.vr * h;
            c.vs += (k * (c.ts - c.s) - d * c.vs) * h; c.s += c.vs * h;
          }
        }
        c.tiltX *= Math.pow(0.85, dt * 60); c.tiltY *= Math.pow(0.85, dt * 60); c.lift += (1 - c.lift) * Math.min(1, dt * 12);
      }
      c.op += (c.top - c.op) * Math.min(1, dt * (reduce ? 60 : 8));
      if(Math.abs(c.tx - c.x) + Math.abs(c.ty - c.y) + Math.abs(c.tr - c.r) > 0.1 || Math.abs(c.vx) + Math.abs(c.vy) > 0.5 || Math.abs(c.tiltX) + Math.abs(c.tiltY) > 0.05 || Math.abs(c.top - c.op) > 0.01) busy = true;
      c.el.style.transform = `translate3d(${c.x.toFixed(2)}px,${c.y.toFixed(2)}px,0) rotate(${c.r.toFixed(2)}deg) scale(${c.s.toFixed(4)})`;
      c.el.style.opacity = c.op.toFixed(3);
      c.face.style.transform = `perspective(800px) rotateX(${c.tiltX.toFixed(2)}deg) rotateY(${c.tiltY.toFixed(2)}deg) scale(${c.lift.toFixed(4)})`;
      c.shade.style.opacity = (c.shadeT || 0).toFixed(3);
    });
    if(busy) raf = requestAnimationFrame(tick);
  }
  const wake = () => { if(!raf){ last = performance.now(); raf = requestAnimationFrame(tick); } };
  function sendToBack(dir){
    if(n < 2) return;
    const top = cards[order[0]];
    order = [...order.slice(1), order[0]];
    if(!reduce){
      const [dx, dy] = dir || [1, -0.35], L = Math.hypot(dx, dy) || 1, r = root.getBoundingClientRect(), far = Math.max(r.width, r.height) * 0.9;
      top.flying = true; top.tx = top.x + dx / L * far; top.ty = top.y + dy / L * far; top.tr = top.r + dx / L * 14;
      top.el.style.zIndex = n + 1;
      setTimeout(() => { top.flying = false; targets(); }, 260);
    }
    targets();
    if(opt.onChange) opt.onChange(order[0]);
  }
  root.addEventListener('pointerdown', e => {
    const el = e.target.closest('.stack-card'); if(!el || e.button !== 0) return;
    const c = cards.find(k => k.el === el); if(c !== cards[order[0]] || c.flying) return;
    const b = el.getBoundingClientRect();
    c.face.style.transformOrigin = `${((e.clientX - b.left) / b.width * 100).toFixed(1)}% ${((e.clientY - b.top) / b.height * 100).toFixed(1)}%`;
    drag = { c, sx:e.clientX, sy:e.clientY, ox:c.x, oy:c.y, moved:false, samples:[[e.clientX, e.clientY, e.timeStamp]] };
    c.lift = 1.035; root.setPointerCapture(e.pointerId); e.preventDefault(); wake();
  });
  root.addEventListener('pointermove', e => {
    if(!drag) return; const c = drag.c, dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if(!drag.moved && Math.hypot(dx, dy) < 6) return;
    drag.moved = true; c.held = true; root.classList.add('dragging');
    c.x = drag.ox + dx; c.y = drag.oy + dy;
    drag.samples.push([e.clientX, e.clientY, e.timeStamp]); if(drag.samples.length > 10) drag.samples.shift();
    const f = drag.samples[0], l = drag.samples[drag.samples.length - 1], el = Math.max((l[2] - f[2]) / 1000, 0.008);
    drag.vx = (l[0] - f[0]) / el; drag.vy = (l[1] - f[1]) / el;
    c.tiltY = Math.max(-1, Math.min(1, drag.vx / 1300)) * opt.tilt; c.tiltX = Math.max(-1, Math.min(1, -drag.vy / 1300)) * opt.tilt;
    wake();
  });
  const up = e => {
    if(!drag) return; const d = drag; drag = null; d.c.held = false; root.classList.remove('dragging');
    if(!d.moved){ if(opt.sendToBackOnClick && e.type === 'pointerup') sendToBack(null); else targets(); return; }
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy, dist = Math.hypot(dx, dy), pace = Math.hypot(d.vx || 0, d.vy || 0);
    if(dist > opt.threshold || (pace > 650 && dist > 16)) sendToBack(pace > 300 ? [d.vx, d.vy] : [dx, dy]);
    else { d.c.vx = (d.vx || 0) * 0.3; d.c.vy = (d.vy || 0) * 0.3; targets(); }
  };
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  root.addEventListener('keydown', e => { if(['ArrowRight', 'ArrowDown', 'Enter', ' '].includes(e.key)){ e.preventDefault(); sendToBack(null); } });
  /* entrance: cards drop in one after another */
  order.forEach((ci, pos) => { const c = cards[ci]; c.y -= 40; c.s *= 0.92; });
  targets();
  return { next:() => sendToBack(null), top:() => order[0] };
}
/* ================= SLING BUTTON ================= */
/* A vanilla port of React Bits' SlingButton: pull the pad away from its seat, the band stretches and a
   power arc fills; past the arming distance a release snaps it back through the seat and throws a burst
   of particles the other way, which sends. A tap or Enter also sends. */
function createSlingButton(root, o){
  const opt = Object.assign({ onSend:null, size:56, strokeWidth:3, armAt:48, maxPull:160, launchSpeed:2600, recoil:0.2, flight:120, particles:14, spread:60,
    padColor:'#1f1b1b', iconColor:'#fff', accentColor:'#c9b8ef', wellColor:'#e9e5f2', bandColor:'#b8b0c8', ariaLabel:'Send', canSend:() => true }, o);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GAP = 4, R = opt.maxPull, ARM = Math.min(opt.armAt, 0.8 * R), size = opt.size, sw = opt.strokeWidth;
  const wellR = size / 2 + GAP + sw, padR = size / 2 - sw / 2, H = wellR + sw + 2, DOT = Math.max(6, Math.round(size / 7));
  root.classList.add('sling-button');
  Object.entries({ '--sl-size':size + 'px', '--sl-svg':2 * H + 'px', '--sl-pad':opt.padColor, '--sl-icon':opt.iconColor, '--sl-accent':opt.accentColor, '--sl-well':opt.wellColor, '--sl-band':opt.bandColor, '--sl-stroke':sw + 'px', '--sl-dot':DOT + 'px' })
    .forEach(([k, v]) => root.style.setProperty(k, v));
  root.innerHTML = `<svg class="sling-button__fx" viewBox="${-H} ${-H} ${2 * H} ${2 * H}" aria-hidden="true"><g class="sling-button__tension" style="opacity:0"><path class="sling-button__band"/><path class="sling-button__band sling-button__band--hot"/></g><circle class="sling-button__well" r="${wellR}"/><circle class="sling-button__arc" r="${wellR}" pathLength="1" stroke-dasharray="0 1" style="opacity:0"/></svg>`
    + Array.from({ length:opt.particles }, () => '<span class="sling-button__dot" aria-hidden="true"></span>').join('')
    + `<span class="sling-button__move"><button type="button" class="sling-button__pad" aria-label="${opt.ariaLabel}"><span class="sling-button__face"><span class="sling-button__sent" aria-hidden="true">Sent!</span><span class="sling-button__icon"><svg viewBox="0 0 24 24" width="${Math.round(size * 0.4)}" height="${Math.round(size * 0.4)}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg></span></span></button></span>`;
  const fx = root.querySelector('.sling-button__tension'), [band, hot] = root.querySelectorAll('.sling-button__band'), arc = root.querySelector('.sling-button__arc');
  const move = root.querySelector('.sling-button__move'), pad = root.querySelector('.sling-button__pad'), icon = root.querySelector('.sling-button__icon'), dots = [...root.querySelectorAll('.sling-button__dot')];
  let x = 0, y = 0, vx = 0, vy = 0, ux = 0, uy = -1, grip = null, armed = false, raf = 0, last = 0, dotPending = false, power = 0;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function paint(){
    move.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px)`;
    const proj = x * ux + y * uy, p = clamp(proj / ARM, 0, 1), dist = Math.hypot(x, y);
    let d = '';
    if(dist > 0.5){
      const a = Math.atan2(y, x), b = Math.acos(clamp((wellR - padR) / dist, -1, 1));
      d = [a + b, a - b].map(t => `M${(wellR * Math.cos(t)).toFixed(2)},${(wellR * Math.sin(t)).toFixed(2)}L${(x + padR * Math.cos(t)).toFixed(2)},${(y + padR * Math.sin(t)).toFixed(2)}`).join('');
    }
    band.setAttribute('d', d); hot.setAttribute('d', d); hot.style.opacity = p; fx.style.opacity = clamp(proj / 6, 0, 1);
    arc.setAttribute('stroke-dasharray', `${p} ${1 - p}`); arc.setAttribute('stroke-dashoffset', p / 2); arc.style.opacity = p > 0.01 ? 1 : 0;
    arc.setAttribute('transform', `rotate(${Math.atan2(-uy, -ux) * 180 / Math.PI})`);
    if(grip){ const ang = Math.atan2(-uy, -ux) * 180 / Math.PI + 90; icon.style.transition = 'none'; icon.style.transform = `rotate(${ang * clamp(dist / 12, 0, 1)}deg)`; }
    if(dotPending && proj <= size / 4) burst();
  }
  const relax = () => { icon.style.transition = reduce ? 'none' : 'transform 360ms cubic-bezier(0.23,1,0.32,1)'; icon.style.transform = 'rotate(0deg)'; };
  /* after a send: the arrow turns into "Sent!" and stars fly out of the button */
  let sentT = 0;
  function markSent(){
    clearTimeout(sentT); root.classList.add('is-sent'); pad.setAttribute('aria-label', 'Message sent');
    if(!reduce){
      const cols = ['#8f6fe0', '#f2b705', '#ef5c9a', '#2fb38e', '#f07a4f', '#4f8ff0'];
      for(let i = 0; i < 18; i++){
        const st = document.createElement('span'); st.className = 'sling-button__star'; st.setAttribute('aria-hidden', 'true');
        st.innerHTML = '<svg viewBox="0 0 24 24"><path d="m12 2 2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z"/></svg>';
        st.style.color = cols[i % cols.length];
        root.appendChild(st);
        const a = (i / 18) * Math.PI * 2 + Math.random() * 0.5, d = size * (1.1 + Math.random() * 1.1), sz = 0.7 + Math.random() * 0.8, spin = (Math.random() - 0.5) * 360;
        st.animate([{ transform:'translate(0,0) scale(0) rotate(0deg)', opacity:1 }, { transform:`translate(${Math.cos(a) * d * 0.6}px,${Math.sin(a) * d * 0.6}px) scale(${sz}) rotate(${spin * 0.5}deg)`, opacity:1, offset:0.5 },
          { transform:`translate(${Math.cos(a) * d}px,${Math.sin(a) * d + 10}px) scale(${sz * 0.6}) rotate(${spin}deg)`, opacity:0 }], { duration:1300 + Math.random() * 600, delay:Math.random() * 120, easing:'cubic-bezier(.2,.8,.3,1)', fill:'forwards' })
          .onfinish = () => st.remove();
      }
    }
    sentT = setTimeout(() => { root.classList.remove('is-sent'); pad.setAttribute('aria-label', opt.ariaLabel); }, 3400);
  }
  function burst(){
    dotPending = false; relax();
    const base = Math.atan2(-uy, -ux), cone = opt.spread * Math.PI / 180, push = 0.85 + 0.35 * power;
    dots.forEach((dot, i) => {
      const lead = i === 0, ang = base + (lead ? 0 : (Math.random() + Math.random() - 1) * cone / 2), cx = Math.cos(ang), cy = Math.sin(ang);
      const reach = (lead ? opt.flight : opt.flight * (0.3 + Math.random())) * push, drift = lead ? 0 : (Math.random() - 0.5) * opt.flight * 0.4;
      const sc = lead ? 1 : 0.3 + Math.random() * 0.6, sh = lead ? 0.6 : sc * (0.2 + Math.random() * 0.4), dur = lead ? 300 : 300 * (0.7 + Math.random()), delay = lead ? 0 : Math.random() * 70, to = wellR + reach;
      dot.animate([{ transform:`translate(${cx * wellR}px,${cy * wellR}px) scale(${sc})` }, { transform:`translate(${cx * to - cy * drift}px,${cy * to + cx * drift}px) scale(${sh})` }], { duration:dur, delay, easing:'cubic-bezier(0.23,1,0.32,1)' });
      dot.animate([{ opacity:1, offset:0 }, { opacity:1, offset:0.55 }, { opacity:0, offset:1 }], { duration:dur, delay });
    });
  }
  /* return spring: duration ~0.4s with the recoil as bounce */
  function frame(now){
    raf = 0; const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    if(!grip){
      const w = 2 * Math.PI / 0.4, z = 1 - opt.recoil, st = Math.max(1, Math.ceil(dt * 480)), h = dt / st;
      for(let i = 0; i < st; i++){ vx += (-w * w * x - 2 * z * w * vx) * h; vy += (-w * w * y - 2 * z * w * vy) * h; x += vx * h; y += vy * h; }
      if(Math.abs(x) + Math.abs(y) < 0.05 && Math.abs(vx) + Math.abs(vy) < 1){ x = y = vx = vy = 0; }
    }
    paint();
    if(grip || x || y) raf = requestAnimationFrame(frame);
  }
  const wake = () => { if(!raf){ last = performance.now(); raf = requestAnimationFrame(frame); } };
  const send = () => { if(!opt.canSend()) { root.classList.remove('nudge'); void root.offsetWidth; root.classList.add('nudge'); return false; } opt.onSend && opt.onSend(); markSent(); return true; };
  let skipClick = false;
  pad.addEventListener('pointerdown', e => {
    if(e.button !== 0 || grip) return;
    const d = Math.hypot(x, y), dc = Math.min(d, 0.95 * R), raw = d > 0.5 ? R * dc / (R - dc) : 0;
    grip = { id:e.pointerId, sx:e.clientX, sy:e.clientY, moved:false, hist:[], ox:d > 0.5 ? raw * x / d : 0, oy:d > 0.5 ? raw * y / d : 0, slop:e.pointerType === 'touch' ? 8 : 4 };
    pad.setPointerCapture(e.pointerId); pad.dataset.held = ''; wake();
  });
  pad.addEventListener('pointermove', e => {
    const g = grip; if(!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.sx, dy = e.clientY - g.sy, rx = g.ox + dx, ry = g.oy + dy;
    if(!g.moved && Math.hypot(dx, dy) > g.slop) g.moved = true;
    const raw = Math.hypot(rx, ry); if(raw < 0.01) return;
    const d = R * raw / (R + raw); ux = rx / raw; uy = ry / raw; x = d * ux; y = d * uy;
    const t = performance.now(); g.hist.push({ x, y, t }); while(g.hist.length > 4 || t - g.hist[0].t > 80) g.hist.shift();
    const a = d >= ARM; if(a !== armed){ armed = a; root.toggleAttribute('data-armed', a); pad.toggleAttribute('data-armed', a); }
    wake();
  });
  function release(id, cancelled){
    const g = grip; if(!g || g.id !== id) return;
    grip = null; skipClick = true; delete pad.dataset.held;
    const d = Math.hypot(x, y), p = d / ARM;
    let hx = 0, hy = 0;
    if(!cancelled && g.hist.length > 1){ const a = g.hist[0], b = g.hist[g.hist.length - 1], dt = b.t - a.t; if(dt > 0 && performance.now() - b.t < 50){ hx = (b.x - a.x) / dt * 1000; hy = (b.y - a.y) / dt * 1000; } }
    if(!g.moved){ relax(); if(!cancelled) send(); }
    else {
      const fire = armed && !cancelled && opt.canSend(), launch = fire ? opt.launchSpeed * Math.min(p, 1.5) : 0.5 * opt.launchSpeed * Math.min(p, 1);
      vx = hx - ux * launch; vy = hy - uy * launch;
      const m = Math.hypot(vx, vy); if(m > 6000){ vx *= 6000 / m; vy *= 6000 / m; }
      if(fire){ opt.onSend && opt.onSend(); setTimeout(markSent, 160); if(reduce){ root.dataset.sent = ''; setTimeout(() => delete root.dataset.sent, 200); } else { power = clamp((Math.min(p, 1.5) - 1) / 0.5, 0, 1); dotPending = true; setTimeout(() => dotPending && burst(), 150); } }
      else { relax(); if(armed && !cancelled) send(); }
      if(reduce){ x = y = vx = vy = 0; }
    }
    armed = false; root.removeAttribute('data-armed'); pad.removeAttribute('data-armed'); wake();
  }
  pad.addEventListener('pointerup', e => release(e.pointerId, false));
  pad.addEventListener('pointercancel', e => release(e.pointerId, true));
  pad.addEventListener('keydown', e => { if(e.key === 'Escape' && grip) release(grip.id, true); });
  pad.addEventListener('click', () => { if(skipClick){ skipClick = false; return; } send(); });
  paint();
  return { pad };
}
/* ================= STICKER PEEL ================= */
/* A vanilla port of React Bits' StickerPeel, drawn off-screen so a poster scene can paint it into its own canvas.
   The sticker sits in the poster's coordinates: hover peels the edge nearest the cursor, press-and-drag picks it up,
   swings it around the held point and throws it inside the poster. It blinks now and then by swapping to a
   closed-eye texture. Without WebGL2 it falls back to a flat, gently tilting image. */
const SP_GRID = 64, SP_PAD = 0.18, SP_MAXTEX = 1024, SP_MASK = 96, SP_LIGHT = 260;
const SP_VERTEX = `#version 300 es
in vec2 aGrid;
uniform vec2 uCanvas;
uniform vec2 uMesh;
uniform vec2 uCenter;
uniform vec2 uDir;
uniform float uFold;
uniform float uRadius;
uniform float uAngle;
uniform float uScale;
uniform float uLift;
uniform int uPass;
uniform vec2 uShadowOffset;
uniform vec2 uShadowSlope;
out vec2 vUv;
out float vFold;
out vec3 vNormal;
out vec3 vPos;
out float vHeight;
out float vCurl;
const float PI = 3.14159265;

void main() {
  vec2 local = (aGrid - 0.5) * uMesh;
  float s = dot(local, uDir);
  float d = uFold - s;
  vec3 normal = vec3(0.0, 0.0, 1.0);
  float z = 0.0;
  vec2 p = local;
  if (d > 0.0) {
    float theta = d / uRadius;
    float along = uFold + d - PI * uRadius;
    z = 2.0 * uRadius;
    normal = vec3(0.0, 0.0, -1.0);
    if (theta < PI) {
      along = uFold - uRadius * sin(theta);
      z = uRadius * (1.0 - cos(theta));
      normal = vec3(uDir * sin(theta), cos(theta));
    }
    p += (along - s) * uDir;
  }
  float c = cos(uAngle);
  float sn = sin(uAngle);
  vec2 turned = vec2(c * p.x - sn * p.y, sn * p.x + c * p.y) * uScale;
  vNormal = vec3(c * normal.x - sn * normal.y, sn * normal.x + c * normal.y, normal.z);
  vUv = aGrid;
  vFold = d;
  vCurl = z * uScale;
  float height = z * uScale + uLift;
  vec2 screen = uCenter + turned;
  float depth = 0.0;
  if (uPass == 0 || uPass == 2) {
    vHeight = uPass == 0 ? height : z * uScale;
    screen += uShadowOffset + uShadowSlope * vHeight;
  } else {
    vHeight = height;
    depth = clamp(-height / 1000.0, -1.0, 1.0);
  }
  vPos = vec3(uCenter + turned, height);
  gl_Position = vec4(screen.x / uCanvas.x * 2.0 - 1.0, 1.0 - screen.y / uCanvas.y * 2.0, depth, 1.0);
}`;

const SP_FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uImage;
uniform int uPass;
uniform int uFinish;
uniform vec3 uBack;
uniform vec3 uLight;
uniform float uShine;
uniform float uShadow;
uniform float uTexel;
uniform float uLod;
uniform float uRadius;
uniform vec2 uGlint;
in vec2 vUv;
in float vFold;
in vec3 vNormal;
in vec3 vPos;
in float vHeight;
in float vCurl;
out vec4 outColor;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

vec3 spectrum(float t) {
  t = fract(t) * 6.0;
  vec3 a = vec3(1.0, 0.478, 0.46);
  vec3 b = vec3(1.0, 0.928, 0.38);
  vec3 c = vec3(0.659, 1.0, 0.38);
  vec3 d = vec3(0.52, 1.0, 0.968);
  vec3 e = vec3(0.48, 0.584, 1.0);
  vec3 f = vec3(0.68, 0.52, 1.0);
  if (t < 1.0) return mix(a, b, t);
  if (t < 2.0) return mix(b, c, t - 1.0);
  if (t < 3.0) return mix(c, d, t - 2.0);
  if (t < 4.0) return mix(d, e, t - 3.0);
  if (t < 5.0) return mix(e, f, t - 4.0);
  return mix(f, a, t - 5.0);
}

float bars(float t) {
  t = fract(t) * 12.0;
  if (t < 3.8) return mix(0.08, 0.6, t / 3.8);
  if (t < 4.5) return mix(0.6, 0.72, (t - 3.8) / 0.7);
  if (t < 5.2) return mix(0.72, 0.6, (t - 4.5) / 0.7);
  if (t < 10.0) return mix(0.6, 0.08, (t - 5.2) / 4.8);
  return 0.08;
}

void main() {
  if (uPass == 0) {
    float alpha;
    if (vFold > 0.0) {
      alpha = textureLod(uImage, vUv, log2(max(1.5 * uTexel, 1.0))).a * (1.0 - smoothstep(0.0, uRadius, vCurl));
    } else {
      alpha = textureLod(uImage, vUv, log2(max((1.2 + vHeight * 0.55) * uTexel, 1.0))).a;
    }
    outColor = vec4(0.0, 0.0, 0.0, alpha * uShadow / (1.0 + vHeight * 0.03));
    return;
  }
  if (uPass == 2) {
    if (vFold <= 0.0) discard;
    float alpha = textureLod(uImage, vUv, log2(max(uTexel, 1.0))).a * smoothstep(0.0, uRadius, vCurl);
    outColor = vec4(alpha);
    return;
  }
  if (uPass == 1 && vFold > 0.0) discard;
  if (uPass == 3 && vFold <= 0.0) discard;
  vec4 art = textureLod(uImage, vUv, uLod);
  if (art.a < 0.004) discard;
  bool front = vNormal.z >= 0.0;
  vec3 n = normalize(front ? vNormal : -vNormal);
  vec3 toLight = normalize(uLight - vPos);
  vec3 halfway = normalize(toLight + vec3(0.0, 0.0, 1.0));
  float diffuse = max(dot(n, toLight), 0.0);
  float nh = max(dot(n, halfway), 0.0);
  vec3 key = normalize(vec3(-0.45, -0.6, 0.66));
  float shade = clamp(0.5 + 0.25 * dot(n, key) / key.z + 0.25 * n.z, 0.5, front ? 1.0 : 1.08);
  if (uPass == 1) shade = 1.0;
  vec3 color;
  if (!front) {
    float grain = hash(floor(vUv * 700.0)) * 0.06 - 0.03;
    color = uBack * (0.7 + 0.3 * diffuse + grain) * art.a + vec3(pow(nh, 24.0) * 0.2 * uShine) * art.a;
  } else if (uFinish == 1) {
    color = art.rgb * (0.8 + 0.22 * diffuse) + vec3(pow(nh, 8.0) * 0.08 * uShine) * art.a;
  } else if (uFinish == 2) {
    vec3 albedo = art.rgb / art.a;
    float lum = dot(albedo, vec3(0.299, 0.587, 0.114));
    float foil = smoothstep(0.5, 0.92, lum);
    vec2 q = vUv - uGlint;
    float near = exp(-dot(q, q) * 3.0);
    float tilt = dot(n.xy, vec2(0.6, 0.8)) * 1.6;
    vec3 rainbow = spectrum((vUv.x + vUv.y) * 0.85 - (uGlint.x + uGlint.y) * 1.2 + tilt);
    float streak = bars((vUv.x - vUv.y) * 2.6 + uGlint.x * 1.8 - uGlint.y * 0.6 + tilt * 0.5);
    float band = smoothstep(0.32, 0.7, streak);
    vec3 silver = vec3(0.8, 0.82, 0.86) * (0.88 + 0.16 * diffuse);
    vec3 film = mix(silver, rainbow * 1.08, clamp(band * (0.55 + 0.45 * near) + 0.18 * near, 0.0, 1.0));
    vec3 ink = albedo * (0.86 + 0.14 * diffuse) + rainbow * band * 0.22 * (0.4 + 0.6 * near);
    vec3 base = mix(albedo * (0.86 + 0.14 * diffuse), mix(ink, film, foil), uShine * 0.6 + 0.4);
    vec2 cell = floor(vUv * 180.0);
    vec2 jitter = vec2(hash(cell), hash(cell + 7.3)) * 0.6 + 0.2;
    float dist = length(fract(vUv * 180.0) - jitter);
    vec3 facet = normalize(vec3(vec2(hash(cell + 2.1), hash(cell + 5.7)) * 2.0 - 1.0, 1.6));
    float glint = pow(max(dot(facet, halfway), 0.0), 60.0) * smoothstep(0.32, 0.05, dist) * step(0.55, hash(cell + 3.1)) * (0.15 + 0.85 * foil);
    color = (base + spectrum(hash(cell) + uGlint.x) * glint * 1.6 * uShine + vec3(pow(nh, 140.0) * 0.4 * uShine)) * art.a;
  } else {
    color = art.rgb * (0.86 + 0.16 * diffuse) + vec3(pow(nh, 220.0) * 0.4 + pow(nh, 24.0) * 0.03) * uShine * art.a;
  }
  float bend = uPass == 3 ? smoothstep(0.0, uRadius * 0.6, vCurl) : 0.0;
  float glare = pow(max(dot(n, normalize(key + vec3(0.0, 0.0, 1.0))), 0.0), 28.0) * bend * (0.18 + 0.3 * uShine);
  outColor = vec4(min(color * shade + vec3(glare) * art.a, vec3(art.a)), art.a);
}`;

const SP_POST_VERTEX = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const SP_POST_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uSource;
uniform vec2 uStep;
uniform float uSigma;
uniform float uStrength;
uniform int uMode;
in vec2 vUv;
out vec4 outColor;

void main() {
  if (uMode == 1) {
    outColor = vec4(0.0, 0.0, 0.0, texture(uSource, vUv).a * uStrength);
    return;
  }
  vec4 sum = vec4(0.0);
  float total = 0.0;
  for (int i = -8; i <= 8; i++) {
    float offset = float(i);
    float weight = exp(-0.5 * offset * offset / (uSigma * uSigma));
    sum += texture(uSource, vUv + uStep * offset) * weight;
    total += weight;
  }
  outColor = sum / total;
}`;

function createStickerPeel(o){
  const opt = Object.assign({ y:0.46, widthFrac:0.62, rotate:-6, finish:1, peelHover:0.12, peelActive:0.24, curlRadius:14, backColor:[0.86, 0.86, 0.88],
    lighting:0.55, shadow:0.6, swing:1.3, friction:0.25, bounce:0.8, followPointer:true }, o);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const spring = (s, k, target, f, z, dt) => { const w = 2 * Math.PI * f, v = k + 'V'; s[v] += (w * w * (target - s[k]) - 2 * z * w * s[v]) * dt; s[k] += s[v] * dt; };
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha:true, premultipliedAlpha:true, antialias:true, depth:true, stencil:false, preserveDrawingBuffer:true });
  const sticker = { ready:false, aspect:1, meshX:1, meshY:1, texel:1, mask:null, maskW:1, maskH:1, hull:[], imgs:{} };
  const bounds = { w:1, h:1, k:1 };
  const st = { x:0, y:0, vx:0, vy:0, placed:false, swing:0, swingV:0, peel:0.3, peelV:0, lift:1.5, liftV:0, dir:0.6, hover:false, local:{ x:0, y:0 },
    press:null, pivotV:{ x:0, y:0 }, light:{ x:0, y:0, z:SP_LIGHT }, pointer:{ x:0, y:0, inside:false }, intro:reduce ? 1 : 0, blink:0, nextBlink:2.5, last:0 };
  if(reduce){ st.peel = 0; st.lift = 0; st.dir = 0; }
  const rot0 = opt.rotate * Math.PI / 180; let rot = rot0;
  const W = () => st.size || Math.min(bounds.w * opt.widthFrac, bounds.h * (opt.heightFrac || 0.62) / sticker.aspect), Hs = () => W() * sticker.aspect;
  let ok = !!gl, prog = null, post = null, U = {}, PU = {}, vao = null, texOpen = null, texClosed = null, targets = [];
  const compile = (type, s) => { const sh = gl.createShader(type); gl.shaderSource(sh, s); gl.compileShader(sh); return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null; };
  const link = (vs, fs) => {
    const v = compile(gl.VERTEX_SHADER, vs), f = compile(gl.FRAGMENT_SHADER, fs), p = gl.createProgram(); if(!v || !f) return null;
    gl.attachShader(p, v); gl.attachShader(p, f); gl.bindAttribLocation(p, 0, 'aGrid'); gl.linkProgram(p);
    if(!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    const u = {}; for(let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++){ const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  };
  /* the GPU side; run again if the browser drops the WebGL context (sleep, GPU reset, too many tabs) */
  function setupGL(){
  if(ok){
    prog = link(SP_VERTEX, SP_FRAGMENT); post = link(SP_POST_VERTEX, SP_POST_FRAGMENT);
    ok = !!(prog && post);
  }
  if(ok){
    U = prog.u; PU = post.u;
    const N = SP_GRID, verts = new Float32Array((N + 1) * (N + 1) * 2), idx = new Uint16Array(N * N * 6);
    for(let y = 0; y <= N; y++) for(let x = 0; x <= N; x++){ const i = (y * (N + 1) + x) * 2; verts[i] = x / N; verts[i + 1] = y / N; }
    let c = 0; for(let y = 0; y < N; y++) for(let x = 0; x < N; x++){ const a = y * (N + 1) + x, b = a + 1, cc = a + N + 1, d = cc + 1; idx.set([a, b, d, a, d, cc], c); c += 6; }
    vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    targets = [0, 1].map(() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(p => gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR));
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(p => gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE));
      return { tex:t, fb:gl.createFramebuffer(), w:0, h:0 }; });
  }
  }
  setupGL();
  if(gl){
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; });
    canvas.addEventListener('webglcontextrestored', () => {
      ok = true; texOpen = texClosed = null; setupGL();
      if(ok && sticker.imgs.open){ texOpen = gl.createTexture(); texClosed = gl.createTexture(); upload(sticker.imgs.open, texOpen); upload(sticker.imgs.closed, texClosed); }
    });
  }
  const scratch = document.createElement('canvas'), sx = scratch.getContext('2d', { willReadFrequently:true });
  function upload(img, tex){
    const iw = img.naturalWidth, ih = img.naturalHeight, fit = Math.min(1, SP_MAXTEX / (Math.max(iw, ih) * (1 + 2 * SP_PAD)));
    const w = Math.round(iw * fit), h = Math.round(ih * fit), px = Math.round(w * SP_PAD), py = Math.round(h * SP_PAD);
    scratch.width = w + px * 2; scratch.height = h + py * 2; sx.clearRect(0, 0, scratch.width, scratch.height); sx.drawImage(img, px, py, w, h);
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scratch); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    sticker.meshX = scratch.width / w; sticker.meshY = scratch.height / h; sticker.texel = scratch.width;
  }
  function measure(img){
    const iw = img.naturalWidth, ih = img.naturalHeight; sticker.aspect = ih / iw;
    const mw = Math.max(8, Math.round(SP_MASK * Math.min(1, iw / ih))), mh = Math.max(8, Math.round(SP_MASK * Math.min(1, ih / iw)));
    scratch.width = mw; scratch.height = mh; sx.clearRect(0, 0, mw, mh); sx.drawImage(img, 0, 0, mw, mh);
    const px = sx.getImageData(0, 0, mw, mh).data, mask = new Uint8Array(mw * mh), pts = [];
    for(let y = 0; y < mh; y++) for(let x = 0; x < mw; x++){ const a = px[(y * mw + x) * 4 + 3]; mask[y * mw + x] = a > 100 ? 255 : 0; if(a > 127) pts.push([(x + 0.5) / mw - 0.5, (y + 0.5) / mh - 0.5]); }
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], hi = [];
    pts.forEach(p => { while(lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); });
    for(let i = pts.length - 1; i >= 0; i--){ const p = pts[i]; while(hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
    sticker.hull = lo.slice(0, -1).concat(hi.slice(0, -1)); sticker.mask = mask; sticker.maskW = mw; sticker.maskH = mh;
  }
  let srcKey = '';
  function setImages(open, closed){
    if(srcKey === open) return; srcKey = open;
    const a = new Image(), b = new Image(); let n = 0;
    const done = () => { if(++n < 2 || srcKey !== open) return;
      sticker.imgs = { open:a, closed:b }; measure(a);
      if(ok){ texOpen = texOpen || gl.createTexture(); texClosed = texClosed || gl.createTexture(); upload(a, texOpen); upload(b, texClosed); }
      if(!sticker.ready && !reduce){ st.intro = 0; st.lift = 1.5; st.peel = 0.3; st.dir = 0.6; }
      sticker.ready = true; };
    a.onload = b.onload = done;
    a.onerror = b.onerror = () => { if(srcKey === open) srcKey = ''; };
    a.src = open; b.src = closed;
  }
  function resize(w, h, k){
    k = Math.min(k || 1, 2);
    if(w === bounds.w && h === bounds.h && k === bounds.k) return;
    const fx = bounds.w > 1 ? st.x / bounds.w : 0.5, fy = bounds.h > 1 ? st.y / bounds.h : 0.5;
    bounds.w = w; bounds.h = h; bounds.k = k;
    canvas.width = Math.max(2, Math.round(w * k)); canvas.height = Math.max(2, Math.round(h * k));
    if(!st.placed){ st.x = w / 2; st.y = h * opt.y; st.placed = true; } else { st.x = fx * w; st.y = fy * h; }
    st.home = { x:w / 2, y:h * opt.y };
  }
  const extent = (dx, dy) => {
    const w = W(), h = Hs(); if(!sticker.hull.length){ const s = (Math.abs(dx) * w + Math.abs(dy) * h) / 2; return [-s, s]; }
    let a = Infinity, b = -Infinity; sticker.hull.forEach(([px, py]) => { const v = px * w * dx + py * h * dy; if(v < a) a = v; if(v > b) b = v; }); return [a, b];
  };
  const toLocal = p => { const an = -(rot + st.swing), sc = 1 + 0.07 * Math.max(0, st.lift), dx = p.x - st.x, dy = p.y - st.y; return { x:(Math.cos(an) * dx - Math.sin(an) * dy) / sc, y:(Math.sin(an) * dx + Math.cos(an) * dy) / sc }; };
  const solid = l => { if(!sticker.mask) return false; const mx = Math.floor((l.x / W() + 0.5) * sticker.maskW), my = Math.floor((l.y / Hs() + 0.5) * sticker.maskH);
    return mx >= 0 && my >= 0 && mx < sticker.maskW && my < sticker.maskH && sticker.mask[my * sticker.maskW + mx] > 100; };
  function confine(){
    if(st.anchor && !st.free) return;
    const an = rot + st.swing, g = 1 + 0.07 * Math.max(0, st.lift), w = W() / 2 * g, h = Hs() / 2 * g, c = Math.abs(Math.cos(an)), s = Math.abs(Math.sin(an));
    const hx = w * c + h * s, hy = w * s + h * c, b = opt.bounce;
    const loose = opt.loose ? 0 : 1;
    const minX = loose ? Math.min(hx, bounds.w / 2) : bounds.w * 0.04, maxX = loose ? Math.max(bounds.w - hx, bounds.w / 2) : bounds.w * 0.96, minY = loose ? Math.min(hy, bounds.h / 2) : 90, maxY = loose ? Math.max(bounds.h - hy, bounds.h / 2) : bounds.h * 0.96;
    if(st.x < minX){ st.x = minX; if(st.vx < 0) st.vx = -st.vx * b; } else if(st.x > maxX){ st.x = maxX; if(st.vx > 0) st.vx = -st.vx * b; }
    if(st.y < minY){ st.y = minY; if(st.vy < 0) st.vy = -st.vy * b; } else if(st.y > maxY){ st.y = maxY; if(st.vy > 0) st.vy = -st.vy * b; }
  }
  function draw(){
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if(!sticker.ready) return;
    const w = W(), h = Hs(), dx = -Math.sin(st.dir), dy = Math.cos(st.dir), [s0, s1] = extent(dx, dy), peel = clamp(st.peel, 0, 1);
    const fold = s0 + peel * (s1 - s0), lift = Math.max(0, st.lift), angle = rot + st.swing, scale = 1 + 0.07 * lift, count = SP_GRID * SP_GRID * 6, peeled = peel > 0.001;
    gl.useProgram(prog.p); gl.bindVertexArray(vao); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, st.blink > 0 ? texClosed : texOpen);
    gl.uniform1i(U.uImage, 0); gl.uniform2f(U.uCanvas, bounds.w, bounds.h); gl.uniform2f(U.uMesh, w * sticker.meshX, h * sticker.meshY);
    gl.uniform2f(U.uCenter, st.x, st.y); gl.uniform2f(U.uDir, dx, dy); gl.uniform1f(U.uFold, fold); gl.uniform1f(U.uRadius, opt.curlRadius);
    gl.uniform1f(U.uAngle, angle); gl.uniform1f(U.uScale, scale); gl.uniform1f(U.uLift, lift * 26);
    gl.uniform2f(U.uShadowOffset, 1.2, 2.4); gl.uniform2f(U.uShadowSlope, 0.28, 0.55); gl.uniform1i(U.uFinish, opt.finish);
    gl.uniform3fv(U.uBack, opt.backColor); gl.uniform3f(U.uLight, st.light.x, st.light.y, st.light.z);
    gl.uniform1f(U.uShine, opt.lighting); gl.uniform1f(U.uShadow, opt.shadow * 0.55);
    gl.uniform1f(U.uTexel, sticker.texel / (w * sticker.meshX)); gl.uniform1f(U.uLod, Math.max(0, Math.log2(sticker.texel / (w * sticker.meshX * scale * bounds.k))));
    const gp = toLocal(st.light); gl.uniform2f(U.uGlint, gp.x / (w * sticker.meshX) + 0.5, gp.y / (h * sticker.meshY) + 0.5);
    gl.disable(gl.DEPTH_TEST);
    if(peeled){
      const tw = Math.max(1, canvas.width >> 1), th = Math.max(1, canvas.height >> 1);
      targets.forEach(t => { if(t.w === tw && t.h === th) return; t.w = tw; t.h = th; gl.bindTexture(gl.TEXTURE_2D, t.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, tw, th, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0); });
      gl.bindTexture(gl.TEXTURE_2D, st.blink > 0 ? texClosed : texOpen);
      const [a, b] = targets;
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.fb); gl.viewport(0, 0, a.w, a.h); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.BLEND);
      gl.uniform1i(U.uPass, 2); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      gl.useProgram(post.p); gl.uniform1i(PU.uSource, 1); gl.uniform1i(PU.uMode, 0); gl.uniform1f(PU.uSigma, Math.min(4, (2.5 + opt.curlRadius * 0.15) / 2));
      gl.activeTexture(gl.TEXTURE1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.bindTexture(gl.TEXTURE_2D, a.tex); gl.uniform2f(PU.uStep, 1 / a.w, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.fb); gl.bindTexture(gl.TEXTURE_2D, b.tex); gl.uniform2f(PU.uStep, 0, 1 / a.h); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(prog.p); gl.activeTexture(gl.TEXTURE0);
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1i(U.uPass, 0); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    gl.uniform1i(U.uPass, 1); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    if(peeled){
      gl.useProgram(post.p); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, targets[0].tex);
      gl.uniform1i(PU.uMode, 1); gl.uniform1f(PU.uStrength, opt.shadow * 0.6); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.useProgram(prog.p); gl.activeTexture(gl.TEXTURE0);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.uniform1i(U.uPass, 3); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0); gl.disable(gl.DEPTH_TEST);
    }
  }
  /* integrate in small steps so the springs stay stable on slow frames */
  function step(dt){ const n = Math.max(1, Math.ceil(dt * 120)); for(let i = 0; i < n; i++) step1(dt / n); }
  function step1(dt){
    if(!sticker.ready) return;
    const h = Hs();
    if(st.intro < 1) st.intro = Math.min(1, st.intro + dt / 1.1);
    /* blinking: every few seconds, now and then twice */
    st.nextBlink -= dt; if(st.blink > 0) st.blink -= dt;
    if(st.nextBlink <= 0){ st.blink = 0.13; st.nextBlink = Math.random() < 0.25 ? 0.22 : 2.2 + Math.random() * 3.2; }
    if(st.anchor && !st.free){ const a = st.anchor; st.x = a.x; st.y = a.y; st.vx = st.vy = 0; }
    const press = st.press, drag = press && press.moving ? press : null;
    if(drag){
      const t = drag.pointer, prev = drag.pivot, sm = 1 - Math.exp(-dt / 0.045);
      const vx = st.pivotV.x + ((t.x - prev.x) / dt - st.pivotV.x) * sm, vy = st.pivotV.y + ((t.y - prev.y) / dt - st.pivotV.y) * sm;
      const ax = (vx - st.pivotV.x) / dt, ay = (vy - st.pivotV.y) / dt; st.pivotV = { x:vx, y:vy }; drag.pivot = { x:t.x, y:t.y };
      const an = rot + st.swing, rx = -(Math.cos(an) * drag.grab.x - Math.sin(an) * drag.grab.y), ry = -(Math.sin(an) * drag.grab.x + Math.cos(an) * drag.grab.y);
      const inertia = (W() * W() + h * h) / 12 + rx * rx + ry * ry, torque = (rx * -clamp(ay, -24000, 24000) - ry * -clamp(ax, -24000, 24000)) / inertia, om = 2 * Math.PI * 1.5;
      st.swingV += (torque * 1.1 * opt.swing - om * om * st.swing - 2 * 0.45 * om * st.swingV) * dt; st.swing = clamp(st.swing + st.swingV * dt, -1.2, 1.2);
      const tu = rot + st.swing, g = 1 + 0.07 * Math.max(0, st.lift);
      st.x = t.x - (Math.cos(tu) * drag.grab.x - Math.sin(tu) * drag.grab.y) * g; st.y = t.y - (Math.sin(tu) * drag.grab.x + Math.cos(tu) * drag.grab.y) * g; confine();
    } else {
      spring(st, 'swing', 0, 1.4, 0.32, dt);
      const decay = Math.exp(-dt * (1.5 + 9 * opt.friction)); st.vx *= decay; st.vy *= decay;
      if(Math.hypot(st.vx, st.vy) < 4){ st.vx = 0; st.vy = 0; }
      st.x += st.vx * dt; st.y += st.vy * dt;
      st.idle = (st.idle || 0) + dt;
      if(opt.homeAfter && st.home && st.idle > opt.homeAfter && !st.vx && !st.vy){ const k = 1 - Math.exp(-dt * 3.2); st.x += (st.home.x - st.x) * k; st.y += (st.home.y - st.y) * k; }
      confine();
    }
    const hold = st.intro < 0.2, target = hold ? 0.3 : press ? opt.peelActive : st.hover ? opt.peelHover : 0;
    spring(st, 'peel', target, press || st.hover ? 3 : 3.6, press || st.hover ? 0.7 : 0.62, dt);
    spring(st, 'lift', drag ? 1 : 0, 3.2, 0.55, dt);
    let dirT = 0;
    if(press && Math.hypot(press.grab.x, press.grab.y) > Math.min(W(), h) * 0.12) dirT = Math.atan2(press.grab.x, -press.grab.y);
    else if(opt.followPointer && st.hover && Math.hypot(st.local.x, st.local.y) > Math.min(W(), h) * 0.12) dirT = Math.atan2(st.local.x, -st.local.y);
    if(!hold) st.dir += wrap(dirT - st.dir) * (1 - Math.exp(-dt / 0.12));
    const lt = st.pointer.inside ? { x:st.pointer.x, y:st.pointer.y, z:SP_LIGHT } : { x:st.x - W() * 0.45, y:st.y - h * 0.9, z:SP_LIGHT * 1.6 }, f = 1 - Math.exp(-dt / 0.08);
    st.light.x += (lt.x - st.light.x) * f; st.light.y += (lt.y - st.light.y) * f; st.light.z += (lt.z - st.light.z) * f;
  }
  /* flat fallback for browsers without WebGL2 */
  const c2 = ok ? null : canvas.getContext('2d');
  function drawFlat(){
    c2.setTransform(bounds.k, 0, 0, bounds.k, 0, 0); c2.clearRect(0, 0, bounds.w, bounds.h);
    const img = st.blink > 0 ? sticker.imgs.closed : sticker.imgs.open; if(!img) return;
    c2.save(); c2.translate(st.x, st.y); c2.rotate(rot + st.swing); c2.shadowColor = 'rgba(0,0,0,.25)'; c2.shadowBlur = 12; c2.shadowOffsetY = 6;
    c2.drawImage(img, -W() / 2, -Hs() / 2, W(), Hs()); c2.restore();
  }
  return {
    canvas, get ok(){ return ok; }, get ready(){ return sticker.ready; }, setImages, resize,
    tick(now){ const dt = st.last ? clamp((now - st.last) / 1000, 0.001, 0.05) : 1 / 60; st.last = now; step(dt); },
    render(now){
      const dt = st.last ? clamp((now - st.last) / 1000, 0.001, 0.05) : 1 / 60; st.last = now;
      step(dt); if(ok) draw(); else if(c2) drawFlat();
      return canvas;
    },
    move(x, y){
      st.pointer = { x, y, inside:true };
      if(st.press){ st.press.pointer = { x, y }; if(!st.press.moving && !st.noDrag && Math.hypot(x - st.press.origin.x, y - st.press.origin.y) > 3){ st.press.moving = true; st.free = true; }
        if(st.press.moving){ const tu = rot + st.swing, g = 1 + 0.07 * Math.max(0, st.lift), gr = st.press.grab; st.x = x - (Math.cos(tu) * gr.x - Math.sin(tu) * gr.y) * g; st.y = y - (Math.sin(tu) * gr.x + Math.cos(tu) * gr.y) * g; } st.press.samples.push({ x, y, t:performance.now() }); if(st.press.samples.length > 8) st.press.samples.shift(); return; }
      st.local = toLocal({ x, y }); st.hover = solid(st.local);
    },
    leave(){ st.pointer.inside = false; if(!st.press) st.hover = false; },
    over(x, y){ return solid(toLocal({ x, y })); },
    down(x, y){
      if(!sticker.ready) return false; st.local = toLocal({ x, y }); st.hover = solid(st.local); if(!st.hover) return false;
      st.idle = 0; const p = { x, y }; st.press = { grab:toLocal(p), origin:p, pointer:p, pivot:p, moving:false, samples:[] }; st.pivotV = { x:0, y:0 }; st.vx = st.vy = 0;
      st.blink = 0.18; return true;
    },
    up(){
      const pr = st.press; if(!pr) return; st.press = null; st.idle = 0;
      const now = performance.now(), r = pr.samples.filter(s => now - s.t < 90);
      if(pr.moving) st.free = true;
      if(pr.moving && r.length > 1 && !reduce){ const a = r[0], b = r[r.length - 1], sp = Math.max(b.t - a.t, 16) / 1000; st.vx = clamp((b.x - a.x) / sp, -2600, 2600); st.vy = clamp((b.y - a.y) / sp, -2600, 2600); }
      return pr.moving;
    },
    size(){ return { w:W(), h:Hs(), x:st.x, y:st.y, angle:rot + st.swing, scale:1 + 0.07 * Math.max(0, st.lift) }; },
    /* follow a box on screen (the About poster's slot) until someone picks the sticker up */
    anchor(cx, cy, w, h, angle){
      st.anchor = { x:cx, y:cy };
      if(!st.free && sticker.ready){ st.size = Math.min(w * opt.widthFrac, h * (opt.heightFrac || 0.94) / sticker.aspect); rot = rot0 + (angle || 0); }
      if(!st.placed){ st.x = cx; st.y = cy; st.placed = true; }
    },
    image(){ return sticker.ready ? (st.blink > 0 ? sticker.imgs.closed : sticker.imgs.open) : null; },
    setDraggable(b){ st.noDrag = !b; if(!b) st.free = false; },
    get free(){ return !!st.free; }, release(){ st.free = false; },
    debug(){ return { x:st.x, y:st.y, peel:st.peel, press:!!st.press, moving:st.press && st.press.moving, hover:st.hover, b:{ ...bounds } }; },
    cursor(){ return st.press ? 'grabbing' : st.hover ? 'grab' : ''; },
    blinkNow(){ st.blink = 0.15; }
  };
}
/* ================= SCENES: the four interactive posters ================= */
/* Each scene draws into its own 2D canvas. The same canvas becomes a WebGL texture in the circular gallery,
   sits inside an accordion panel, or fills the screen in its section, so one artwork works in all three places.
   Modes: poster (texture, hover only) · panel (collapsed accordion) · panel-on (open accordion, playable)
          full (section page, playable) · bare (About page character, no background) */
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const clampN = (v, a, b) => Math.min(b, Math.max(a, v));
const FUN = '"Bagel Fat One","Arial Rounded MT Bold","Arial Black",sans-serif';
const UI = 'Inter,Helvetica,Arial,sans-serif';
function shade(hex, amt){
  const n = parseInt(hex.slice(1), 16), ch = [n >> 16, (n >> 8) & 255, n & 255];
  const f = v => amt < 0 ? Math.round(v * (1 + amt)) : Math.round(v + (255 - v) * amt);
  return `rgb(${ch.map(f).join(',')})`;
}
function rrect(c, x, y, w, h, r){
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath(); c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function star4(c, x, y, r){
  c.beginPath(); c.moveTo(x, y - r);
  c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
}

class Scene{
  constructor(){
    /* two canvases: one is read into WebGL as a gallery texture, the other is only ever shown on the page,
       so the browser keeps the displayed one GPU-accelerated */
    this.cvPoster = document.createElement('canvas');
    this.cvLive = document.createElement('canvas');
    this.canvas = this.cvPoster; this.ctx = this.canvas.getContext('2d'); this.dirty = false;
    this.w = 0; this.h = 0; this.dpr = 1; this.t = 0; this.idleT = 99;
    this.mode = 'poster'; this.style = 'flat'; this.toys = [];
    this.p = { x:-9999, y:-9999, in:false, down:false };
    this.reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  get playable(){ return this.mode === 'full' || this.mode === 'panel-on' || this.mode === 'bare'; }
  resize(w, h, dpr = 1){
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
    if(!this.dirty && w === this.w && h === this.h && dpr === this.dpr) return;
    this.dirty = false; this.w = w; this.h = h; this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.onResize();
  }
  /* shrink a canvas nobody is looking at, so only the visible artwork holds graphics memory */
  free(kind){ const cv = kind === 'poster' ? this.cvPoster : this.cvLive; if(cv.width > 1){ cv.width = 1; cv.height = 1; } if(cv === this.canvas) this.dirty = true; }
  use(kind){ const cv = kind === 'poster' ? this.cvPoster : this.cvLive; if(cv === this.canvas) return; this.canvas = cv; this.ctx = cv.getContext('2d'); this.dirty = true; }
  setMode(m){ if(m === this.mode) return; this.use(m === 'poster' ? 'poster' : 'live'); this.mode = m; if(this.p.down) this.up(this.p.x, this.p.y, true); this.p.in = false; this.onMode(); }
  frame(dt){ this.t += dt; this.idleT += dt; this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); this.render(this.ctx, dt); }
  move(x, y){ this.p.x = x; this.p.y = y; this.p.in = true; if(this.playable) this.idleT = 0; this.onMove(x, y); }
  leave(){ if(this.p.down) this.up(this.p.x, this.p.y, true); this.p.in = false; this.onLeave(); }
  down(x, y){ if(!this.playable) return false; this.move(x, y); this.p.down = true; const took = this.onDown(x, y); if(!took) this.p.down = false; return took; }
  up(x, y, cancel){ if(!this.p.down) return; this.p.down = false; this.onUp(x, y, cancel); }
  onResize(){} onMode(){} onMove(){} onLeave(){} onDown(){ return false; } onUp(){} onStyle(){}
  get is3d(){ return this.style === '3d'; }
  setStyle(s){ if(s === this.style) return; this.style = s; this.onStyle(); }
  /* 3D portfolio: blue ground with the glowing word, corner type and stickers on posters */
  back(c, word, num, name){ c.drawImage(back3D(this.w, this.h, this.dpr, word, num, name, this.mode !== 'full'), 0, 0, this.w, this.h); }
  /* clay toys that bob, watch the pointer and squash when poked; positions are fractions of the scene */
  setToys(list){ this.toys = list.map(t => ({ ...t, sq:0, sqv:0, ph:Math.random() * 6 })); }
  toyAt(x, y){ const m = Math.min(this.w, this.h), full = this.mode === 'full'; return this.toys.find(t => { const p = full && t.full ? t.full : [t.x, t.y]; return Math.hypot(x - p[0] * this.w, y - p[1] * this.h) < t.s * m * 0.55; }); }
  pokeToy(t){ t.sqv += 0.09; }
  drawToys(c, dt){
    const m = Math.min(this.w, this.h), f = Math.min(dt * 60, 2.5);
    this.toys.forEach(t => {
      t.sqv += (-t.sq * 0.2 - t.sqv * 0.12) * f; t.sq += t.sqv * f;
      const fx = this.mode === 'full' && t.full ? t.full[0] : t.x, fy = this.mode === 'full' && t.full ? t.full[1] : t.y;
      const x = fx * this.w, y = fy * this.h + (this.reduce ? 0 : Math.sin(this.t * 1.6 + t.ph) * m * 0.008);
      let lx = Math.sin(this.t * 0.5 + t.ph) * 0.5, ly = 0.2;
      if(this.p.in){ const dx = this.p.x - x, dy = this.p.y - y, d = Math.hypot(dx, dy) || 1; lx = dx / d; ly = dy / d; }
      drawToy(c, t.kind, x, y, t.s * m, lx, ly, t.sq, this.t + t.ph);
    });
  }
  label(c, num, name, color){
    if(this.mode !== 'poster' || this.is3d) return;
    const k = this.w / 640;
    c.save(); c.font = `700 ${Math.round(13 * k)}px ${UI}`; c.fillStyle = color; c.textBaseline = 'top';
    c.textAlign = 'left'; c.fillText('lolo', 26 * k, 24 * k);
    c.textAlign = 'right'; c.fillText(`${num}  ${name.toUpperCase()}`, this.w - 26 * k, 24 * k);
    c.restore();
  }
}

/* ---------- 01 About: Laura's character looks at you ---------- */

let PORTRAIT = null;
/* the latest pointer position on screen, read by the About sticker (see app.js) */
const STICKER_PTR = { client:null, overlay:false };
class AboutScene extends Scene{
  constructor(){
    super();
    PORTRAIT = PORTRAIT || createPortrait();
    /* the 3D portrait still lives here (the About page and the design board use it); the poster itself shows
       Laura as a peelable, blinking sticker whose hairstyle follows the look picked on the character */
    this.pt = PORTRAIT;
    this.stk = createStickerPeel({ y:0.5, widthFrac:0.94, heightFrac:0.94, rotate:-3, loose:true });
    this.clouds = [0, 1, 2, 3].map(i => ({ x:Math.random(), y:0.08 + i * 0.13 + Math.random() * 0.05, s:0.6 + Math.random() * 0.6, v:0.01 + Math.random() * 0.012 }));
  }
  hair(){
    const looks = DATA.lolo && DATA.lolo.looks, i = this.pt.look ? this.pt.look() : -1;
    const h = looks && looks[i] ? looks[i].hair : (() => { try{ const id = localStorage.getItem('lolo-look'); const l = looks && looks.find(x => x.id === id); return l ? l.hair : 'buns'; }catch(e){ return 'buns'; } })();
    return DATA.sticker[h] ? h : 'buns';
  }
  onMove(x, y){ if(!STICKER_PTR.overlay) this.stk.move(x, y); }
  onLeave(){ if(!STICKER_PTR.overlay) this.stk.leave(); }
  render(c, dt){
    /* no backdrop. On the home views the sticker floats above the page on its own layer (see app.js), so the
       poster is left empty; where a poster is used as a picture (the design board, the 3D viewport) it is drawn flat */
    const W = this.w, H = this.h, now = performance.now();
    c.clearRect(0, 0, W, H);
    this.pt.tick(now);
    if(STICKER_PTR.overlay) return;
    /* elsewhere (the design board, the 3D viewport) the same peelable sticker is drawn into the poster itself */
    const s = DATA.sticker[this.hair()];
    this.stk.setImages(s.open, s.closed);
    this.stk.resize(W, H, this.canvas.width / W);
    this.stk.anchor(W / 2, H / 2, W, H, 0);
    c.drawImage(this.stk.render(now), 0, 0, W, H);
  }


}

/* ---------- 02 Selected Works: the Tumble Wall ---------- */
const CATS = ['UX & Interaction', 'Creative Technology', '3D & Animation', 'Motion & Visual Design'];
/* ---------- 02 Selected Works: a pit of glossy 3D balls ----------
   Every project is a big sphere with its cover printed on it; smaller smiley spheres fill out the pile.
   Each ball keeps a 3D orientation (yaw, pitch and the physics spin), so the printed face or cover turns
   with the surface, foreshortens near the edge and disappears round the back. */
/* a face in its own flat units (radius 1), drawn debossed: a light lip below a dark groove */
/* the four folder slots of the home (Selected Works, Research, Student Samples, Press) show a folder, not artwork */
class BlankScene extends Scene{ render(c){ c.clearRect(0, 0, this.w, this.h); } }



/* ---------- 04 Get in Touch: inflatable HELLO ---------- */
class HelloScene extends Scene{
  constructor(){
    super();
    const cols = ['#ff6b35', '#3a86ff', '#ffbe0b', '#06d6a0', '#ef476f'];
    this.L = [...'HELLO'].map((ch, i) => ({ ch, col:cols[i], dx:0, dy:0, vx:0, vy:0, s:1, sv:0, q:0, qv:0, r:0, rv:0, img:document.createElement('canvas') }));
    this.msgs = ['say hi on behance ↗', 'artstation · lala_londono', 'based in atlanta, ga', 'open to freelance & full-time'];
    this.mi = 0; this.bubble = null; this.pokeT = 1.2; this.pokeI = 0; this.fs = 100;
    this.dots = Array.from({ length:16 }, () => ({ x:Math.random(), y:Math.random(), r:rnd(0.008, 0.03), v:rnd(0.01, 0.035) }));
    if(document.fonts) document.fonts.load(`200px "Bagel Fat One"`).then(() => { if(this.w) this.layout(); }).catch(() => {});
  }
  onResize(){ this.layout(); }
  onMode(){ this.layout(); this.bubble = null; }
  onStyle(){
    const cols = this.is3d ? ['#ff8a2a', '#8b5cff', '#ffcc33', '#2fd4c4', '#ff6fae'] : ['#ff6b35', '#3a86ff', '#ffbe0b', '#06d6a0', '#ef476f'];
    this.L.forEach((l, i) => l.col = cols[i]);
    this.setToys(this.is3d ? [{ kind:'puff', x:0.2, y:0.83, s:0.22, full:[0.84, 0.8] }, { kind:'bean', x:0.52, y:0.82, s:0.16 }, { kind:'sprout', x:0.82, y:0.27, s:0.13 }] : []);
    if(this.w) this.layout();
  }
  layout(){
    const W = this.w, H = this.h, c = this.ctx;
    c.font = `100px ${FUN}`;
    const adv = this.L.map(l => c.measureText(l.ch).width), gap = 12;
    const total = adv.reduce((a, b) => a + b, 0) + gap * 4;
    const fs = Math.min(H * (this.mode === 'full' ? 0.34 : 0.3), W * 0.84 / (total / 100));
    this.fs = fs;
    let x = W / 2 - total / 100 * fs / 2;
    const y = H * (this.mode === 'full' ? 0.42 : 0.48);
    this.L.forEach((l, i) => { const a = adv[i] / 100 * fs; l.cx = x + a / 2; l.cy = y; l.adv = a; x += a + gap / 100 * fs; this.pre(l); });
  }
  pre(l){
    // bake one puffy letter: drop shadow, thick rounded outline, glossy highlight clipped to the letter
    const fs = this.fs, d = this.dpr, Wc = Math.ceil(l.adv + fs * 0.4), Hc = Math.ceil(fs * 1.3), o = l.img;
    o.width = Wc * d; o.height = Hc * d; l.iw = Wc; l.ih = Hc;
    const g = o.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, Wc, Hc);
    g.font = `${fs}px ${FUN}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const bx = Wc / 2, by = Hc / 2 + fs * 0.04;
    if(this.is3d){
      /* clay: a deep extrusion down and to the right, then a softly lit face */
      const depth = Math.max(4, Math.round(fs * 0.09));
      g.lineJoin = 'round'; g.lineWidth = fs * 0.05;
      for(let d0 = depth; d0 > 0; d0--){ g.fillStyle = shade(l.col, -0.38 - d0 / depth * 0.12); g.strokeStyle = g.fillStyle; g.fillText(l.ch, bx + d0 * 0.45, by + d0); g.strokeText(l.ch, bx + d0 * 0.45, by + d0); }
      const fg = g.createLinearGradient(bx - fs * 0.3, by - fs * 0.4, bx + fs * 0.3, by + fs * 0.4);
      fg.addColorStop(0, shade(l.col, 0.45)); fg.addColorStop(0.5, l.col); fg.addColorStop(1, shade(l.col, -0.15));
      g.fillStyle = fg; g.strokeStyle = fg; g.strokeText(l.ch, bx, by); g.fillText(l.ch, bx, by);
    } else {
    g.fillStyle = shade(l.col, -0.5); g.fillText(l.ch, bx, by + fs * 0.07);
    g.lineJoin = 'round'; g.lineWidth = fs * 0.09; g.strokeStyle = shade(l.col, -0.32); g.strokeText(l.ch, bx, by);
    g.fillStyle = l.col; g.fillText(l.ch, bx, by);
    }
    g.globalCompositeOperation = 'source-atop';
    let gr = g.createRadialGradient(bx - fs * 0.15, by - fs * 0.28, fs * 0.02, bx - fs * 0.1, by - fs * 0.2, fs * 0.7);
    gr.addColorStop(0, 'rgba(255,255,255,.62)'); gr.addColorStop(0.45, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, Wc, Hc);
    gr = g.createLinearGradient(0, by, 0, by + fs * 0.5);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.22)');
    g.fillStyle = gr; g.fillRect(0, 0, Wc, Hc);
    g.fillStyle = 'rgba(255,255,255,.75)';
    g.beginPath(); g.ellipse(bx - fs * 0.14, by - fs * 0.26, fs * 0.07, fs * 0.03, -0.5, 0, TAU); g.fill();
    g.globalCompositeOperation = 'source-over';
  }
  hitLetter(x, y){ return this.L.findIndex(l => Math.abs(x - (l.cx + l.dx)) < l.adv * 0.6 && Math.abs(y - (l.cy + l.dy)) < this.fs * 0.5); }
  poke(i, quiet){
    const l = this.L[i];
    l.qv += 0.16; l.sv += 0.06; l.rv += rnd(-0.06, 0.06);
    this.L.forEach((m, j) => { if(j === i) return; const fall = 1 / Math.abs(j - i); m.vx += Math.sign(j - i) * this.fs * 0.05 * fall; m.qv += 0.05 * fall; });
    if(!quiet) this.bubble = { i, text:this.msgs[this.mi++ % this.msgs.length], t:0 };
  }
  onDown(x, y){ const t = this.is3d && this.toyAt(x, y); if(t){ this.pokeToy(t); return true; } const i = this.hitLetter(x, y); if(i < 0) return false; this.poke(i); return true; }
  render(c, dt){
    const W = this.w, H = this.h, fs = this.fs, f = Math.min(dt * 60, 2.5);
    if(this.is3d) this.back(c, 'SAY\nHI', '06', 'get in touch');
    else { c.fillStyle = '#ffc6da'; c.fillRect(0, 0, W, H); }
    c.fillStyle = this.is3d ? 'rgba(255,255,255,.2)' : 'rgba(255,255,255,.45)';
    this.dots.forEach(d => { if(!this.reduce) d.y = (d.y - d.v * dt + 1.1) % 1.1; c.beginPath(); c.arc(d.x * W, (d.y - 0.05) * H, d.r * Math.min(W, H), 0, TAU); c.fill(); });
    if(!this.reduce && (!this.playable || this.idleT > 4)){
      this.pokeT -= dt;
      if(this.pokeT <= 0){ this.poke(this.pokeI % 5, true); this.pokeI++; this.pokeT = this.pokeI % 5 === 0 ? 2.4 : 0.16; }
    }
    const P = this.p.in && this.mode !== 'panel' ? this.p : null;
    this.L.forEach((l, i) => {
      let tdx = 0, tdy = 0, ts = 1, tr = 0;
      if(P){
        const dx = l.cx + l.dx - P.x, dy = l.cy + l.dy - P.y, d = Math.hypot(dx, dy) || 1, q = Math.max(0, 1 - d / (fs * 1.05));
        tdx = dx / d * q * fs * 0.2; tdy = dy / d * q * fs * 0.14; ts = 1 + q * 0.18; tr = dx / d * q * 0.12;
      }
      const left = this.L[i - 1], right = this.L[i + 1];
      if(left) tdx += (left.s - 1) * fs * 0.55;
      if(right) tdx -= (right.s - 1) * fs * 0.55;
      if(!this.reduce) ts += Math.sin(this.t * 2 + i * 0.9) * 0.012;
      l.vx += ((tdx - l.dx) * 0.1 - l.vx * 0.2) * f; l.dx += l.vx * f;
      l.vy += ((tdy - l.dy) * 0.1 - l.vy * 0.2) * f; l.dy += l.vy * f;
      l.sv += ((ts - l.s) * 0.14 - l.sv * 0.16) * f; l.s += l.sv * f;
      l.qv += (-l.q * 0.18 - l.qv * 0.07) * f; l.q += l.qv * f;
      l.rv += ((tr - l.r) * 0.1 - l.rv * 0.18) * f; l.r += l.rv * f;
      c.save(); c.translate(l.cx + l.dx, l.cy + l.dy); c.rotate(l.r); c.scale(l.s * (1 + l.q), l.s * (1 - l.q * 0.8));
      c.drawImage(l.img, -l.iw / 2, -l.ih / 2, l.iw, l.ih); c.restore();
    });
    if(this.is3d) this.drawToys(c, dt);
    if(this.bubble){
      const b = this.bubble; b.t += dt;
      const a = Math.min(1, b.t * 6) * (b.t > 2.4 ? Math.max(0, 1 - (b.t - 2.4) * 4) : 1);
      if(b.t > 2.7) this.bubble = null;
      else {
        const l = this.L[b.i], size = Math.max(12, fs * 0.085);
        c.font = `700 ${size}px ${UI}`;
        const tw = c.measureText(b.text).width, bw = tw + size * 1.8, bh = size * 2.3;
        const x = clampN(l.cx + l.dx, bw / 2 + 8, W - bw / 2 - 8), y = l.cy + l.dy - fs * 0.78;
        c.globalAlpha = a; c.fillStyle = '#ffffff';
        rrect(c, x - bw / 2, y - bh / 2, bw, bh, bh / 2); c.fill();
        c.beginPath(); c.moveTo(l.cx + l.dx - size * 0.5, y + bh / 2 - 1); c.lineTo(l.cx + l.dx, y + bh / 2 + size * 0.6); c.lineTo(l.cx + l.dx + size * 0.5, y + bh / 2 - 1); c.fill();
        c.fillStyle = '#1f1b1b'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b.text, x, y + 1);
        c.globalAlpha = 1;
      }
    }
    this.label(c, '06', 'get in touch', '#7a2e4e');
  }
}

/* ================= 3D PORTFOLIO LOOK: clay toys on electric blue ================= */
/* The 3D portfolio posters: an electric blue ground, an oversized glowing lime word, tiny corner typography and a
   round sticker (all baked once per size), plus a cast of original clay toys drawn with soft shading. */
const T3 = {
  blueTop:'#4560ff', blueBot:'#1c2bd0', lime:'#c4ff2e', ink:'#0d1340',
  toyCols:['#ff6fae', '#8b5cff', '#ff8a2a', '#2fd4c4', '#ffcc33', '#f3e3d0']
};
/* a canvas kept in plain memory: rasterized once, then cheap to draw every frame */
function bakeCanvas(w, h, dpr, paint){
  const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * dpr)); cv.height = Math.max(1, Math.round(h * dpr));
  const g = cv.getContext('2d', { willReadFrequently:true }); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  paint(g); g.getImageData(0, 0, 1, 1);
  return cv;
}
const BACK3D = new Map();
/* blue ground + glowing word (+ corner typography and stickers on posters) */
function back3D(W, H, dpr, word, num, name, framed){
  /* re-bake once the display face has loaded, so the glow never keeps a fallback font */
  const fontIn = !document.fonts || document.fonts.check('40px "Bagel Fat One"');
  const key = [W, H, dpr, word, num, framed, fontIn].join('|');
  if(BACK3D.has(key)) return BACK3D.get(key);
  if(BACK3D.size > 24) BACK3D.clear();
  const cv = bakeCanvas(W, H, dpr, g => {
    const gr = g.createLinearGradient(0, 0, W * 0.3, H);
    gr.addColorStop(0, T3.blueTop); gr.addColorStop(1, T3.blueBot);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const vg = g.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.2, W / 2, H * 0.5, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(120,150,255,.18)'); vg.addColorStop(1, 'rgba(5,10,80,.35)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    // the glowing word: a blurred halo under a crisp, slightly soft core
    const lines = word.split('\n'), fs = Math.min(W * 0.92 / Math.max(...lines.map(l => l.length)) * 1.45, H * 0.8 / lines.length);
    g.font = `${fs}px ${FUN}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const y0 = H * 0.42 - (lines.length - 1) * fs * 0.42;
    g.save(); g.filter = `blur(${Math.round(fs * 0.12)}px)`; g.fillStyle = 'rgba(196,255,46,.85)';
    lines.forEach((l, i) => g.fillText(l, W / 2, y0 + i * fs * 0.84)); g.restore();
    g.save(); g.filter = `blur(${Math.max(1, Math.round(fs * 0.012))}px)`; g.fillStyle = T3.lime;
    lines.forEach((l, i) => g.fillText(l, W / 2, y0 + i * fs * 0.84)); g.restore();
    if(!framed) return;
    // corner typography
    const k = W / 640;
    g.fillStyle = '#ffffff'; g.textBaseline = 'top';
    g.font = `800 ${11 * k}px ${UI}`; g.textAlign = 'left';
    ['LAURA', 'LONDOÑO', '3D'].forEach((t, i) => g.fillText(t, 24 * k, (22 + i * 13) * k));
    g.font = `600 ${7 * k}px ${UI}`; g.fillStyle = 'rgba(255,255,255,.8)';
    ['CHARACTERS', 'TOYS & WORLDS'].forEach((t, i) => g.fillText(t, 24 * k, (64 + i * 9) * k));
    g.textAlign = 'center'; g.font = `800 ${12 * k}px ${UI}`; g.fillStyle = '#ffffff';
    g.fillText('SOFT THINGS · BRIGHT WORLDS', W / 2, 24 * k);
    g.font = `600 ${7 * k}px ${UI}`; g.fillStyle = 'rgba(255,255,255,.75)';
    g.fillText('a clay-colored corner of the lolo portfolio', W / 2, 41 * k);
    g.textAlign = 'right'; g.font = `800 ${22 * k}px ${FUN}`; g.fillStyle = T3.lime;
    g.fillText(num, W - 24 * k, 18 * k);
    g.font = `800 ${9 * k}px ${UI}`; g.fillStyle = '#ffffff';
    g.fillText(name.toUpperCase(), W - 24 * k, 46 * k);
    g.save(); g.translate(W - 20 * k, H * 0.42); g.rotate(Math.PI / 2); g.textAlign = 'center';
    g.font = `700 ${7 * k}px ${UI}`; g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText('LOLO · 3D PORTFOLIO · ALL TOYS ORIGINAL', 0, 0); g.restore();
    g.textAlign = 'left'; g.textBaseline = 'bottom'; g.font = `800 ${16 * k}px ${FUN}`; g.fillStyle = '#ffffff';
    g.fillText('lolo', 24 * k, H - 34 * k);
    g.font = `700 ${7 * k}px ${UI}`; g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText('PORTFOLIO 2026', 24 * k, H - 22 * k);
    // tilted "3D" sticker
    g.save(); g.translate(64 * k, H * 0.36); g.rotate(-0.22);
    rrect(g, -38 * k, -17 * k, 76 * k, 34 * k, 17 * k); g.fillStyle = '#ffffff'; g.fill();
    g.lineWidth = 3 * k; g.strokeStyle = T3.blueBot; rrect(g, -33 * k, -12 * k, 66 * k, 24 * k, 12 * k); g.stroke();
    g.font = `${20 * k}px ${FUN}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = T3.blueBot; g.fillText('3D', 0, 1 * k); g.restore();
    // round sticker with text around it
    const sx = W - 62 * k, sy = H - 66 * k, sr = 38 * k;
    g.fillStyle = 'rgba(0,0,40,.25)'; g.beginPath(); g.arc(sx + 2 * k, sy + 4 * k, sr, 0, TAU); g.fill();
    g.fillStyle = T3.lime; g.beginPath(); g.arc(sx, sy, sr, 0, TAU); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(sx, sy, sr * 0.62, 0, TAU); g.fill();
    g.fillStyle = T3.blueBot; star4(g, sx, sy, sr * 0.36);
    g.font = `800 ${7.5 * k}px ${UI}`; g.fillStyle = T3.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    const ring = 'LOLO · 3D · SOFT TOYS · LOLO · 3D · SOFT TOYS · ';
    [...ring].forEach((ch, i) => { const a = -Math.PI / 2 + i / ring.length * TAU; g.save(); g.translate(sx + Math.cos(a) * sr * 0.81, sy + Math.sin(a) * sr * 0.81); g.rotate(a + Math.PI / 2); g.fillText(ch, 0, 0); g.restore(); });
  });
  BACK3D.set(key, cv);
  return cv;
}

/* ---- clay primitives ---- */
function clayBall(c, x, y, r, col){
  const g = c.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.05, x, y, r * 1.02);
  g.addColorStop(0, shade(col, 0.55)); g.addColorStop(0.3, shade(col, 0.18)); g.addColorStop(0.72, col); g.addColorStop(1, shade(col, -0.32));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(x - r * 0.4, y - r * 0.48, r * 0.2, r * 0.11, -0.6, 0, TAU); c.fill();
}
function clayCapsule(c, x1, y1, x2, y2, r, col){
  const a = Math.atan2(y2 - y1, x2 - x1), L = Math.hypot(x2 - x1, y2 - y1);
  c.save(); c.translate(x1, y1); c.rotate(a);
  const g = c.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, shade(col, 0.4)); g.addColorStop(0.45, col); g.addColorStop(1, shade(col, -0.3));
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, Math.PI / 2, Math.PI * 1.5); c.lineTo(L, -r); c.arc(L, 0, r, -Math.PI / 2, Math.PI / 2); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = r * 0.22; c.lineCap = 'round';
  c.beginPath(); c.moveTo(r * 0.1, -r * 0.5); c.lineTo(L - r * 0.1, -r * 0.5); c.stroke();
  c.restore();
}
function contactShadow(c, x, y, rx){ c.fillStyle = 'rgba(5,12,90,.32)'; c.beginPath(); c.ellipse(x, y, rx, rx * 0.22, 0, 0, TAU); c.fill(); }
function toyEye(c, x, y, r, lx, ly, ring){
  if(ring){ c.fillStyle = ring; c.beginPath(); c.ellipse(x, y, r * 1.18, r * 1.3, 0, 0, TAU); c.fill(); }
  c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(x, y, r, r * 1.12, 0, 0, TAU); c.fill();
  const px = x + lx * r * 0.38, py = y + ly * r * 0.38;
  c.fillStyle = '#111426'; c.beginPath(); c.arc(px, py, r * 0.56, 0, TAU); c.fill();
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(px - r * 0.2, py - r * 0.22, r * 0.17, 0, TAU); c.fill();
}

/* ---- the cast ---- */
/* draw toy `kind` centred at (x, y), about `s` across; look is the direction to the pointer (-1..1), sq a squash amount */
function drawToy(c, kind, x, y, s, lx = 0, ly = 0, sq = 0, t = 0){
  const r = s / 2;
  c.save(); c.translate(x, y); c.scale(1 + sq, 1 - sq);
  contactShadow(c, 0, r * 0.98, r * 0.8);
  if(kind === 'sprout'){
    c.strokeStyle = '#3aa35c'; c.lineWidth = r * 0.09; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, -r * 0.85); c.quadraticCurveTo(r * 0.05, -r * 1.1, 0, -r * 1.2); c.stroke();
    [[-1, -0.5], [1, 0.5]].forEach(([s1, rot]) => { const g = c.createLinearGradient(0, -r * 1.4, 0, -r * 1.1); g.addColorStop(0, '#9be86a'); g.addColorStop(1, '#3aa35c'); c.fillStyle = g;
      c.beginPath(); c.ellipse(s1 * r * 0.22, -r * 1.25, r * 0.26, r * 0.12, rot, 0, TAU); c.fill(); });
    clayBall(c, 0, 0, r * 0.95, '#f3e3d0');
    toyEye(c, -r * 0.32, -r * 0.08, r * 0.13, lx, ly); toyEye(c, r * 0.32, -r * 0.08, r * 0.13, lx, ly);
    c.fillStyle = 'rgba(255,120,150,.6)'; [-1, 1].forEach(s1 => { c.beginPath(); c.ellipse(s1 * r * 0.5, r * 0.18, r * 0.13, r * 0.07, 0, 0, TAU); c.fill(); });
    c.strokeStyle = '#4a2b2b'; c.lineWidth = r * 0.06; c.beginPath(); c.arc(0, r * 0.14, r * 0.12, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke();
  } else if(kind === 'cyclops'){
    [-1, 1].forEach(s1 => clayCapsule(c, s1 * r * 0.38, -r * 0.7, s1 * r * 0.55, -r * 1.05, r * 0.12, '#ffd23f'));
    clayBall(c, 0, 0, r * 0.95, '#ff8a2a');
    toyEye(c, 0, -r * 0.12, r * 0.34, lx, ly, '#ffd9b8');
    c.fillStyle = '#5a1e0a'; c.beginPath(); c.ellipse(0, r * 0.45, r * 0.16, r * 0.1, 0, 0, Math.PI); c.fill();
  } else if(kind === 'tv'){
    clayCapsule(c, r * 0.1, -r * 0.8, r * 0.35, -r * 1.25, r * 0.05, '#3d4466');
    clayBall(c, r * 0.37, -r * 1.3, r * 0.12, '#ff4d6d');
    const g = c.createLinearGradient(-r, -r, r, r); g.addColorStop(0, shade('#2fd4c4', 0.35)); g.addColorStop(0.6, '#2fd4c4'); g.addColorStop(1, shade('#2fd4c4', -0.35));
    c.fillStyle = g; rrect(c, -r, -r * 0.82, r * 2, r * 1.64, r * 0.42); c.fill();
    c.fillStyle = '#16204a'; rrect(c, -r * 0.72, -r * 0.56, r * 1.44, r * 1.02, r * 0.26); c.fill();
    c.fillStyle = T3.lime;
    [-1, 1].forEach(s1 => { c.beginPath(); c.arc(s1 * r * 0.28 + lx * r * 0.08, -r * 0.12 + ly * r * 0.06, r * 0.09, 0, TAU); c.fill(); });
    c.strokeStyle = T3.lime; c.lineWidth = r * 0.07; c.lineCap = 'round'; c.beginPath(); c.arc(0, r * 0.08, r * 0.18, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.18)'; rrect(c, -r * 0.66, -r * 0.5, r * 0.6, r * 0.22, r * 0.11); c.fill();
  } else if(kind === 'jelly'){
    const g = c.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.05, 0, 0, r * 1.1);
    g.addColorStop(0, '#ffe0ef'); g.addColorStop(0.35, '#ff9cc8'); g.addColorStop(0.8, '#ff6fae'); g.addColorStop(1, '#d9407f');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, -r * 1.2);
    c.bezierCurveTo(r * 0.5, -r * 0.6, r * 0.98, -r * 0.2, r * 0.95, r * 0.25);
    c.bezierCurveTo(r * 0.9, r * 0.9, -r * 0.9, r * 0.9, -r * 0.95, r * 0.25);
    c.bezierCurveTo(-r * 0.98, -r * 0.2, -r * 0.5, -r * 0.6, 0, -r * 1.2); c.fill();
    c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(-r * 0.4, -r * 0.3, r * 0.14, r * 0.26, 0.5, 0, TAU); c.fill();
    toyEye(c, -r * 0.3, r * 0.15, r * 0.15, lx, ly, '#7a5cff'); toyEye(c, r * 0.3, r * 0.15, r * 0.15, lx, ly, '#7a5cff');
  } else if(kind === 'bean'){
    clayCapsule(c, -r * 0.62, r * 0.2, -r * 0.92, r * 0.42, r * 0.1, '#7a4cff');
    clayCapsule(c, r * 0.62, r * 0.2, r * 0.92, r * 0.05 + Math.sin(t * 5) * r * 0.12, r * 0.1, '#7a4cff');
    const g = c.createRadialGradient(-r * 0.3, -r * 0.5, r * 0.05, 0, 0, r * 1.15);
    g.addColorStop(0, '#d7c7ff'); g.addColorStop(0.35, '#a98bff'); g.addColorStop(0.8, '#8b5cff'); g.addColorStop(1, '#5b33c9');
    c.fillStyle = g; rrect(c, -r * 0.65, -r, r * 1.3, r * 1.95, r * 0.65); c.fill();
    c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(-r * 0.3, -r * 0.6, r * 0.12, r * 0.07, -0.6, 0, TAU); c.fill();
    toyEye(c, -r * 0.22, -r * 0.3, r * 0.15, lx, ly); toyEye(c, r * 0.22, -r * 0.3, r * 0.15, lx, ly);
    c.fillStyle = '#ff8a2a'; c.beginPath(); c.moveTo(-r * 0.08, -r * 0.02); c.lineTo(r * 0.08, -r * 0.02); c.lineTo(0, r * 0.1); c.fill();
  } else if(kind === 'puff'){
    [[-0.5, 0.1, 0.5], [0.5, 0.12, 0.48], [0, -0.3, 0.62], [-0.25, 0.35, 0.45], [0.28, 0.36, 0.44]].forEach(([dx, dy, rr]) => clayBall(c, dx * r, dy * r, rr * r, '#ffcc33'));
    c.strokeStyle = '#6b4a00'; c.lineWidth = r * 0.06; c.lineCap = 'round';
    [-1, 1].forEach(s1 => { c.beginPath(); c.arc(s1 * r * 0.24, -r * 0.12, r * 0.1, 0.1 * Math.PI, 0.9 * Math.PI); c.stroke(); });
    c.fillStyle = 'rgba(255,120,80,.55)'; [-1, 1].forEach(s1 => { c.beginPath(); c.ellipse(s1 * r * 0.44, r * 0.08, r * 0.1, r * 0.06, 0, 0, TAU); c.fill(); });
    c.fillStyle = '#6b4a00'; c.beginPath(); c.arc(0, r * 0.12, r * 0.05, 0, TAU); c.fill();
  }
  c.restore();
}
/* ---------- 03 Research: a methods board ----------
   Index cards for her two theses, pinned and tied with red yarn: the question in the middle, each project's
   concepts and methods around it. Cards spring back to their place; drag one and the yarn stretches and
   wobbles, hover one and its connections light up, tap the "?" and the whole board gets a shake. */



/* ================= LAURA'S FACE PICTURES ================= */
/* Every expression, gaze direction and blink is its own whole picture of the character, drawn once into a
   transparent square (pixel-aligned: the head sits in the same place in all of them). The living-portrait engine
   only chooses which picture to show and moves the skin; it never layers parts of faces on top of each other.
   Layout inside the square (u, v in 0..1): head centre (.5, .5), eyes at v .55, nose .593, mouth .63. */
const FACE_INK = '#151313';
const HAIR_COLORS = { pink:'#ff7eb6', blue:'#4f8cff', blonde:'#f2c14e' };
const RING16 = ['e', 'ene', 'ne', 'nne', 'n', 'nnw', 'nw', 'wnw', 'w', 'wsw', 'sw', 'ssw', 's', 'sse', 'se', 'ese'];
const FACES = (() => {
  const f = {
    rest:{}, half:{ eyes:'half' }, closed:{ eyes:'closed' },
    shock:{ eyes:'wide', brows:'up', mouth:'O', o:.7 },
    ouch:{ eyes:'squeeze', brows:'worried', mouth:'teeth', sweat:1 },
    scared:{ eyes:'dots', brows:'worried', mouth:'wobble', sweat:1, chill:1 },
    angry:{ eyes:'angry', brows:'angry', mouth:'frown', vein:1 },
    scrunch:{ eyes:'squeeze', mouth:'wobble', blush:1 },
    dizzy:{ eyes:'spiral', mouth:'wobble' },
    deadpan:{ eyes:'flat', mouth:'flat' },
    cry:{ eyes:'squeeze', brows:'worried', mouth:'wail', tears:1 },
    kiss:{ eyes:'happy', mouth:'kiss', blush:1, heart:1 },
    cross:{ cross:1, mouth:'o' },
    winkl:{ eyes:'winkL', mouth:'grin' }, winkr:{ eyes:'winkR', mouth:'grin' },
    tongue:{ eyes:'winkL', mouth:'tongue' },
    puff:{ mouth:'puff', puff:1, blush:1 },
    laugh:{ eyes:'happy', mouth:'laugh', blush:1 },
    grin:{ eyes:'happy', mouth:'grin', blush:.6 },
    hearts:{ eyes:'hearts', mouth:'laugh', blush:1 },
    stars:{ eyes:'stars', mouth:'laugh' },
    sick:{ eyes:'half', gy:.5, mouth:'wobble', green:1, sweat:1 },
    wind:{ eyes:'squeeze', mouth:'o', wind:1 },
    snore:{ eyes:'closed', mouth:'o', o:.45, zzz:1 },
    smug:{ eyes:'half', gx:.9, mouth:'smirk' },
    shy:{ gx:-.7, gy:.7, mouth:'smile', blush:1.5 },
    raised:{ gy:-.6, brows:'worried', mouth:'frown' },
    yawn1:{ eyes:'half', mouth:'O', o:.5 }, yawn2:{ eyes:'closed', mouth:'O', o:.85 },
    yawn:{ eyes:'squeeze', brows:'up', mouth:'O', o:1.25, tears:.5 }, yawn4:{ eyes:'half', mouth:'O', o:.3 },
    whistle1:{ gx:.7, gy:-.7, mouth:'whistle', note:1 }, whistle2:{ gx:.7, gy:-.7, mouth:'whistle', note:2 },
    sneeze1:{ eyes:'half', brows:'up', mouth:'aah', wrinkle:1 }, sneeze2:{ eyes:'squeeze', mouth:'choo', spray:1 },
    gum1:{ gx:-.4, gy:.6, mouth:'gum', gum:.05 }, gum2:{ cross:1, mouth:'gum', gum:.1 }, gum3:{ cross:1, eyes:'wide', mouth:'gum', gum:.17 },
    gumpop:{ eyes:'squeeze', mouth:'o', splat:1 },
    fish:{ cross:1, mouth:'fish', suck:1 },
    pink:{ hair:HAIR_COLORS.pink }, blue:{ hair:HAIR_COLORS.blue }, blonde:{ hair:HAIR_COLORS.blonde }
  };
  RING16.forEach((d, i) => { const a = i * Math.PI / 8; f['g_' + d] = { gx:Math.cos(a), gy:-Math.sin(a) }; });
  return f;
})();

function drawFacePicture(c, Z, e, style){
  const S = Z * 0.62, ink = FACE_INK, hair = e.hair || ink, TAU = Math.PI * 2;
  const skin = e.green ? '#e3f4cf' : '#ffffff';
  /* 'clay' renders the same picture as a soft 3D toy: shaded balls instead of flat shapes, no swirl lines */
  const clay = style === 'clay';
  const hairLit = hair === ink ? '#6a6680' : shade(hair, 0.5), hairDark = hair === ink ? '#050407' : shade(hair, -0.35);
  const ballFill = (x, y, r, base, lit, dark) => {
    if(!clay) return base;
    const g = c.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.05, x, y, r * 1.05);
    g.addColorStop(0, lit); g.addColorStop(0.55, base); g.addColorStop(1, dark); return g;
  };
  c.save();
  c.translate(Z / 2, Z / 2);
  c.lineCap = 'round'; c.lineJoin = 'round';
  const W = e.wind ? 1 : 0;
  const ell = (x, y, rx, ry, r = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, r, 0, TAU); };

  // collar
  c.fillStyle = clay ? ballFill(0, S * 0.4, S * 0.16, '#c4c4c4', '#f2f2f2', '#7d7d86') : '#c4c4c4'; c.strokeStyle = ink; c.lineWidth = S * 0.022;
  rrect(c, -S * 0.16, S * 0.36, S * 0.32, S * 0.11, S * 0.05); c.fill(); if(!clay) c.stroke();

  // curly hair (blown to the right when it is windy)
  c.fillStyle = ballFill(W * S * 0.05, 0, S * 0.5, hair, hairLit, hairDark);
  ell(W * S * 0.05, 0, S * 0.48, S * 0.45); c.fill();
  const curls = [];
  for(let k = 0; k < 18; k++){
    const a = Math.PI * 0.8 + k / 17 * Math.PI * 1.4;
    let x = Math.cos(a) * S * 0.5, y = Math.sin(a) * S * 0.45;
    if(y > 0) y += S * 0.06;
    if(W) x += S * (0.04 + 0.05 * (1 - Math.cos(a))) * (x > 0 ? 1 : 0.5);
    curls.push([x, y, S * (0.14 + 0.035 * Math.sin(k * 2.3))]);
  }
  [[-0.5, 0.3, 0.13], [0.5, 0.3, 0.13], [-0.4, 0.43, 0.11], [0.4, 0.43, 0.11]].forEach(([x, y, r]) => curls.push([(x + W * (x > 0 ? 0.08 : 0.04)) * S, y * S, r * S]));
  curls.forEach(([x, y, r]) => { c.fillStyle = ballFill(x, y, r, hair, hairLit, hairDark); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    if(clay){ c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(x - r * 0.38, y - r * 0.45, r * 0.22, r * 0.11, -0.6, 0, TAU); c.fill(); } });
  c.strokeStyle = hair === ink ? '#ffffff' : 'rgba(255,255,255,.85)'; c.lineWidth = S * 0.012;
  if(!clay) curls.forEach(([x, y, r], k) => {
    if(k % 2) return;
    const a0 = k * 1.3;
    c.beginPath(); c.arc(x, y, r * 0.52, a0, a0 + 3.7); c.stroke();
    c.beginPath(); c.arc(x + r * 0.08, y, r * 0.24, a0 + 1, a0 + 4.3); c.stroke();
  });
  if(W){
    c.strokeStyle = 'rgba(21,19,19,.35)'; c.lineWidth = S * 0.014;
    [[-0.78, -0.25, 0.2], [-0.86, 0.02, 0.26], [-0.78, 0.28, 0.18]].forEach(([x, y, l]) => { c.beginPath(); c.moveTo(x * S, y * S); c.lineTo((x + l) * S, y * S); c.stroke(); });
  }

  // face (sucked-in for the fish face, puffed for the cheeks)
  c.fillStyle = clay ? ballFill(0, S * 0.06, S * 0.36, skin, '#ffffff', e.green ? '#a9cf8f' : '#d6d8ea') : skin;
  ell(0, S * 0.06, S * (e.suck ? 0.3 : 0.33), S * 0.35); c.fill();
  if(e.puff){ ell(-S * 0.21, S * 0.2, S * 0.17, S * 0.15); c.fill(); ell(S * 0.21, S * 0.2, S * 0.17, S * 0.15); c.fill(); }
  if(e.suck){ c.strokeStyle = 'rgba(21,19,19,.45)'; c.lineWidth = S * 0.012;
    [-1, 1].forEach(s => { c.beginPath(); c.arc(s * S * 0.24, S * 0.2, S * 0.07, s > 0 ? Math.PI * 0.6 : -Math.PI * 0.4, s > 0 ? Math.PI * 1.3 : Math.PI * 0.3); c.stroke(); }); }
  if(e.chill){ const g = c.createLinearGradient(0, -S * 0.2, 0, S * 0.15); g.addColorStop(0, 'rgba(110,150,255,.35)'); g.addColorStop(1, 'rgba(110,150,255,0)'); c.fillStyle = g; ell(0, S * 0.02, S * 0.31, S * 0.25); c.fill(); }

  // bangs and the pointy forelock
  c.fillStyle = hair;
  [[-0.2, -0.25, 0.17], [0.0, -0.31, 0.19], [0.21, -0.24, 0.16]].forEach(([x, y, r]) => { c.fillStyle = ballFill((x + W * 0.05) * S, y * S, r * S, hair, hairLit, hairDark); c.beginPath(); c.arc((x + W * 0.05) * S, y * S, r * S, 0, TAU); c.fill(); });
  c.fillStyle = hair;
  c.beginPath(); c.moveTo(-S * 0.13, -S * 0.17); c.quadraticCurveTo(-S * 0.03 + W * S * 0.06, -S * 0.11, -S * 0.01 + W * S * 0.08, -S * 0.02);
  c.quadraticCurveTo(S * 0.04 + W * S * 0.06, -S * 0.13, S * 0.13, -S * 0.17); c.closePath(); c.fill();
  c.strokeStyle = hair === ink ? '#ffffff' : 'rgba(255,255,255,.85)'; c.lineWidth = S * 0.012;
  if(!clay){ c.beginPath(); c.arc(-S * 0.04, -S * 0.27, S * 0.08, Math.PI * 0.9, Math.PI * 1.7); c.stroke(); }
  if(e.vein){ c.strokeStyle = '#e8304f'; c.lineWidth = S * 0.016;
    const vx = S * 0.17, vy = -S * 0.06, q = S * 0.03;
    [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([a, b]) => { c.beginPath(); c.moveTo(vx + a * q * 0.4, vy + b * q * 1.2); c.quadraticCurveTo(vx + a * q * 0.3, vy + b * q * 0.3, vx + a * q * 1.2, vy + b * q * 0.4); c.stroke(); }); }

  // brows
  if(e.brows){
    c.strokeStyle = ink; c.lineWidth = S * 0.026;
    [-1, 1].forEach(s => {
      const x = s * S * 0.14, y = -S * 0.035;
      const tilt = e.brows === 'angry' ? 0.05 : e.brows === 'worried' ? -0.045 : 0;
      const lift = e.brows === 'up' ? -S * 0.03 : 0;
      c.beginPath(); c.moveTo(x - s * S * 0.06, y + lift + tilt * S * 0.5); c.lineTo(x + s * S * 0.05, y + lift - tilt * S * 0.5); c.stroke();
    });
  }

  // eyes
  const gx = e.cross ? null : (e.gx || 0), gy = e.gy || 0;
  const eyeType = e.eyes || 'open';
  [-1, 1].forEach(side => {
    let type = eyeType;
    if(type === 'winkL') type = side < 0 ? 'happy' : 'open';
    if(type === 'winkR') type = side > 0 ? 'happy' : 'open';
    const ex = gx === null ? -side * 0.9 : gx, ey = gx === null ? 0.25 : gy;
    c.save(); c.translate(side * S * 0.135, S * 0.08);
    const rx = S * 0.075, ry = S * 0.11;
    c.fillStyle = ink; c.strokeStyle = ink;
    if(type === 'open' || type === 'half' || type === 'flat' || type === 'wide' || type === 'angry'){
      c.rotate(side * 0.32);
      const sc = type === 'wide' ? 1.14 : 1;
      const px = ex * S * 0.05, py = ey * S * 0.05;
      c.save();
      if(type === 'half' || type === 'flat'){ c.beginPath(); c.rect(-rx * 2, type === 'flat' ? -ry * 0.05 : -ry * 0.25, rx * 4, ry * 3); c.clip(); }
      if(type === 'angry'){ c.beginPath(); c.moveTo(-rx * 2, -ry * 0.25 - side * ry * 0.5); c.lineTo(rx * 2, -ry * 0.25 + side * ry * 0.5); c.lineTo(rx * 2, ry * 2); c.lineTo(-rx * 2, ry * 2); c.closePath(); c.clip(); }
      ell(px * 0.55, py * 0.45, rx * sc, ry * sc); c.fill();
      c.rotate(-side * 0.32);
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(px - S * 0.012, py - S * 0.03, S * 0.026 * sc, 0, TAU); c.fill();
      c.beginPath(); c.arc(px + S * 0.02, py + S * 0.03, S * 0.011 * sc, 0, TAU); c.fill();
      c.restore();
      c.lineWidth = S * 0.018;
      if(type === 'half' || type === 'flat'){ const ly = type === 'flat' ? -ry * 0.05 : -ry * 0.25; c.beginPath(); c.moveTo(-rx * 1.15, ly); c.quadraticCurveTo(0, ly - S * 0.012, rx * 1.15, ly); c.stroke(); }
      else if(type === 'angry'){ c.beginPath(); c.moveTo(-rx * 1.2, -ry * 0.25 - side * ry * 0.6); c.lineTo(rx * 1.2, -ry * 0.25 + side * ry * 0.6); c.stroke(); }
      else { c.beginPath(); c.moveTo(side * rx * 0.75, -ry * 0.72 * sc); c.lineTo(side * (rx + S * 0.035), -ry * 0.98 * sc); c.stroke(); }
    } else if(type === 'closed'){
      c.rotate(side * 0.2); c.lineWidth = S * 0.026;
      c.beginPath(); c.arc(0, -S * 0.02, S * 0.065, Math.PI * 0.15, Math.PI * 0.85); c.stroke();
      c.lineWidth = S * 0.016; c.beginPath(); c.moveTo(side * S * 0.06, S * 0.012); c.lineTo(side * S * 0.09, S * 0.0); c.stroke();
    } else if(type === 'happy'){
      c.rotate(side * 0.25); c.lineWidth = S * 0.03;
      c.beginPath(); c.arc(0, S * 0.035, S * 0.06, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    } else if(type === 'squeeze'){
      c.lineWidth = S * 0.028;
      c.beginPath(); c.moveTo(-side * S * 0.06, -S * 0.04); c.lineTo(side * S * 0.04, 0); c.lineTo(-side * S * 0.06, S * 0.04); c.stroke();
    } else if(type === 'dots'){
      c.beginPath(); c.arc(0, 0, S * 0.03, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(21,19,19,.5)'; c.lineWidth = S * 0.01; c.beginPath(); c.arc(0, 0, S * 0.07, 0, TAU); c.stroke();
    } else if(type === 'spiral'){
      c.lineWidth = S * 0.016; c.beginPath();
      for(let t = 0; t < 14; t += 0.2){ const r = S * 0.006 * t, a = t * side; t === 0 ? c.moveTo(0, 0) : c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      c.stroke();
    } else if(type === 'hearts'){
      const r = S * 0.07; c.fillStyle = '#ff3d6e';
      c.beginPath(); c.moveTo(0, r * 1.1); c.bezierCurveTo(-r * 1.6, -r * 0.1, -r * 0.7, -r * 1.3, 0, -r * 0.45); c.bezierCurveTo(r * 0.7, -r * 1.3, r * 1.6, -r * 0.1, 0, r * 1.1); c.fill();
      c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(-r * 0.45, -r * 0.35, r * 0.18, 0, TAU); c.fill();
    } else if(type === 'stars'){
      const r = S * 0.085; c.fillStyle = '#ffcf1f'; c.strokeStyle = ink; c.lineWidth = S * 0.012;
      c.beginPath(); for(let k = 0; k < 10; k++){ const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill(); c.stroke();
    }
    c.restore();
  });

  // nose
  c.strokeStyle = ink; c.lineWidth = S * 0.013;
  c.beginPath(); c.arc(0, S * 0.14, S * 0.018, Math.PI * 0.15, Math.PI * 0.85); c.stroke();
  if(e.wrinkle){ c.lineWidth = S * 0.009; [-1, 1].forEach(s => { c.beginPath(); c.moveTo(s * S * 0.035, S * 0.1); c.lineTo(s * S * 0.06, S * 0.115); c.stroke(); }); }

  // cheeks
  const blush = e.blush || 0;
  if(blush){ c.fillStyle = `rgba(255,120,150,${Math.min(0.85, 0.55 * blush)})`;
    [-1, 1].forEach(s => { ell(s * S * 0.21, S * 0.19, S * 0.055 * (0.8 + blush * 0.25), S * 0.028 * (0.8 + blush * 0.25)); c.fill(); }); }

  // mouth
  const my = S * 0.21, m = e.mouth || 'smile';
  c.fillStyle = ink; c.strokeStyle = ink; c.lineWidth = S * 0.02;
  if(m === 'smile'){ c.beginPath(); c.arc(S * 0.01, S * 0.16, S * 0.06, Math.PI * 0.2, Math.PI * 0.8); c.stroke(); }
  else if(m === 'grin' || m === 'laugh'){
    const w = S * (m === 'laugh' ? 0.095 : 0.09), h = S * (m === 'laugh' ? 0.12 : 0.085);
    c.beginPath(); c.moveTo(-w, my - S * 0.02); c.quadraticCurveTo(0, my - S * 0.04, w, my - S * 0.02); c.quadraticCurveTo(w * 0.8, my + h, 0, my + h); c.quadraticCurveTo(-w * 0.8, my + h, -w, my - S * 0.02); c.closePath(); c.fill();
    c.save(); c.clip();
    c.fillStyle = '#ffffff'; c.fillRect(-w, my - S * 0.04, w * 2, S * 0.035);
    if(m === 'laugh'){ c.fillStyle = '#ff7a93'; ell(0, my + h, w * 0.6, h * 0.45); c.fill(); }
    c.restore();
  }
  else if(m === 'O' || m === 'o'){ const k = m === 'o' ? 0.4 : (e.o || 0.7); ell(0, my + S * 0.01 * k, S * 0.04 * (0.6 + k * 0.6), S * 0.05 * (0.5 + k)); c.fill();
    if(k > 0.6){ c.fillStyle = '#ff7a93'; ell(0, my + S * 0.035 * k, S * 0.025 * k, S * 0.015 * k); c.fill(); } }
  else if(m === 'kiss' || m === 'whistle'){
    c.fillStyle = '#ff6f8f'; c.lineWidth = S * 0.014;
    const x0 = m === 'whistle' ? S * 0.025 : 0;
    ell(x0, my, S * 0.03, S * 0.032); c.fill(); c.stroke();
    c.fillStyle = ink; ell(x0, my, S * 0.01, S * 0.012); c.fill();
  }
  else if(m === 'tongue'){
    c.beginPath(); c.arc(0, S * 0.15, S * 0.07, Math.PI * 0.18, Math.PI * 0.82); c.stroke();
    c.fillStyle = '#ff6f8f'; c.lineWidth = S * 0.012;
    c.beginPath(); c.moveTo(-S * 0.035, S * 0.2); c.lineTo(-S * 0.035, S * 0.25); c.arc(0, S * 0.25, S * 0.035, Math.PI, 0, true); c.lineTo(S * 0.035, S * 0.2); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(0, S * 0.205); c.lineTo(0, S * 0.25); c.stroke();
  }
  else if(m === 'frown'){ c.beginPath(); c.arc(0, S * 0.27, S * 0.06, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); }
  else if(m === 'flat'){ c.beginPath(); c.moveTo(-S * 0.05, my); c.lineTo(S * 0.05, my); c.stroke(); }
  else if(m === 'wobble'){ c.beginPath(); for(let k = 0; k <= 8; k++){ const x = -S * 0.07 + k * S * 0.0175, y = my + (k % 2 ? -1 : 1) * S * 0.012; k ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
  else if(m === 'smirk'){ c.beginPath(); c.moveTo(-S * 0.05, my); c.quadraticCurveTo(S * 0.02, my + S * 0.02, S * 0.07, my - S * 0.035); c.stroke(); }
  else if(m === 'teeth'){
    rrect(c, -S * 0.07, my - S * 0.025, S * 0.14, S * 0.05, S * 0.02); c.fillStyle = '#ffffff'; c.fill(); c.stroke();
    c.lineWidth = S * 0.01; c.beginPath(); c.moveTo(-S * 0.07, my); c.lineTo(S * 0.07, my);
    [-0.035, 0, 0.035].forEach(x => { c.moveTo(x * S, my - S * 0.025); c.lineTo(x * S, my + S * 0.025); }); c.stroke();
  }
  else if(m === 'wail'){
    c.beginPath(); c.moveTo(-S * 0.07, my + S * 0.03); c.quadraticCurveTo(0, my - S * 0.06, S * 0.07, my + S * 0.03); c.quadraticCurveTo(0, my + S * 0.05, -S * 0.07, my + S * 0.03); c.fill();
  }
  else if(m === 'puff'){ c.lineWidth = S * 0.018; c.beginPath(); c.moveTo(-S * 0.025, my); c.lineTo(S * 0.025, my); c.stroke(); }
  else if(m === 'fish'){ c.fillStyle = '#ff6f8f'; c.lineWidth = S * 0.014; ell(0, my, S * 0.022, S * 0.04); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-S * 0.015, my); c.lineTo(S * 0.015, my); c.stroke(); }
  else if(m === 'aah'){ ell(0, my + S * 0.005, S * 0.045, S * 0.035, 0); c.fill(); }
  else if(m === 'choo'){ c.lineWidth = S * 0.022; c.beginPath(); c.moveTo(-S * 0.08, my); c.quadraticCurveTo(0, my + S * 0.05, S * 0.08, my); c.stroke(); }
  else if(m === 'gum'){ c.beginPath(); c.arc(0, S * 0.16, S * 0.05, Math.PI * 0.25, Math.PI * 0.75); c.stroke(); }

  // extras
  if(e.gum){ const r = S * e.gum * 1.6; c.fillStyle = 'rgba(255,120,175,.92)'; c.strokeStyle = '#e0508a'; c.lineWidth = S * 0.01;
    ell(0, my + r * 0.55, r, r * 0.92); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.7)'; ell(-r * 0.35, my + r * 0.2, r * 0.22, r * 0.14, -0.5); c.fill(); }
  if(e.splat){ c.fillStyle = 'rgba(255,120,175,.95)';
    [[0, 0.22, 0.12], [-0.17, 0.15, 0.08], [0.18, 0.12, 0.09], [-0.08, 0.02, 0.06], [0.1, 0.0, 0.05], [0.24, 0.28, 0.05], [-0.22, 0.3, 0.05], [0.0, 0.33, 0.07]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x * S, y * S, r * S, 0, TAU); c.fill(); }); }
  if(e.tears){ c.fillStyle = 'rgba(90,170,255,.85)';
    [-1, 1].forEach(s => { c.beginPath(); c.moveTo(s * S * 0.16, S * 0.12); c.quadraticCurveTo(s * S * 0.2, S * (0.2 + e.tears * 0.12), s * S * 0.16, S * (0.24 + e.tears * 0.14)); c.quadraticCurveTo(s * S * 0.12, S * (0.2 + e.tears * 0.12), s * S * 0.16, S * 0.12); c.fill(); }); }
  if(e.sweat){ c.fillStyle = 'rgba(120,190,255,.9)'; c.beginPath(); c.moveTo(S * 0.27, -S * 0.08); c.quadraticCurveTo(S * 0.33, S * 0.0, S * 0.29, S * 0.03); c.quadraticCurveTo(S * 0.24, S * 0.03, S * 0.27, -S * 0.08); c.fill(); }
  if(e.heart){ const r = S * 0.045, x = S * 0.2, y = S * 0.08; c.fillStyle = '#ff3d6e'; c.beginPath(); c.moveTo(x, y + r); c.bezierCurveTo(x - r * 1.6, y - r * 0.1, x - r * 0.7, y - r * 1.3, x, y - r * 0.45); c.bezierCurveTo(x + r * 0.7, y - r * 1.3, x + r * 1.6, y - r * 0.1, x, y + r); c.fill(); }
  if(e.zzz){ c.fillStyle = ink; c.font = `700 ${S * 0.1}px ${UI}`; c.fillText('z', S * 0.3, -S * 0.2); c.font = `700 ${S * 0.14}px ${UI}`; c.fillText('Z', S * 0.38, -S * 0.34); }
  if(e.note){ c.fillStyle = ink; const nx = e.note === 1 ? S * 0.18 : S * 0.26, ny = e.note === 1 ? S * 0.08 : -S * 0.02;
    c.beginPath(); c.ellipse(nx, ny, S * 0.025, S * 0.018, -0.4, 0, TAU); c.fill(); c.fillRect(nx + S * 0.017, ny - S * 0.09, S * 0.009, S * 0.09); c.fillRect(nx + S * 0.017, ny - S * 0.09, S * 0.04, S * 0.012); }
  if(e.spray){ c.fillStyle = 'rgba(120,190,255,.8)'; for(let k = 0; k < 14; k++){ const a = Math.PI * 0.35 + k * 0.17, r = S * (0.1 + (k * 37 % 11) * 0.012); c.beginPath(); c.arc(Math.cos(a) * r, my + Math.sin(a) * r * 0.6 + S * 0.03, S * 0.008, 0, TAU); c.fill(); } }
  c.restore();
}

/* ================= LIVING PORTRAIT ================= */
/* Adapted from the "living portrait" engine: Laura's head sits on a soft sheet (a damped wave equation on a
   73x73 grid, stepped at a fixed 1/240 s, untangled every frame so it never folds). Only ONE whole picture is
   ever shown, with crossfades of 70 ms at most. Gaze is 16 direction pictures plus half and closed lids.
   One engine renders into its own WebGL canvas; the About poster and the About page draw that canvas.
   Input arrives in picture coordinates (u, v in 0..1 over the face square). */
function createPortrait(){
  const OVER = 1.7, N = 72, M = N + 1, SPAN = OVER / N, ORIGIN = .5 - OVER / 2;
  const WOBBLE = 2.3 * 2 * Math.PI, REACH = .085 / SPAN, C = REACH * WOBBLE, GAMMA = 2 * .14 * WOBBLE, NU = .2 * C;
  const PIC = 448, OUT = 900;
  const EYEFILE = { half:'half', closed:'closed' };
  RING16.forEach(d => EYEFILE[d] = 'g_' + d);
  const HAIRS = ['pink', 'blue', 'blonde'];

  const canvas = document.createElement('canvas'); canvas.width = canvas.height = OUT;
  let gl = null, glFailed = false, pr, U, dynBuf;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* each picture is drawn once into a canvas (the WebGL upload source), then frozen into an ImageBitmap for the
     flat poster views: a canvas full of curves is far slower to draw from every frame than a finished image */
  let pics = {}, bitmaps = {}, style = 'flat';
  /* figure mode: one supplied picture of the character stands in for every expression */
  let FIG = null, FIGBM = null;
  /* character mode: her 3D renders as a few whole looks (hairstyles), each a body plus a face patch per expression.
     Any expression the engine asks for resolves to the nearest face she actually has. */
  let FX = null, BLANK = null;
  const RES16 = { e:'g_e', ene:'g_e', ne:'g_ne', nne:'g_n', n:'g_n', nnw:'g_n', nw:'g_nw', wnw:'g_nw', w:'g_nw', wsw:'g_sw', sw:'g_sw', ssw:'g_s', s:'g_s', sse:'g_s', se:'g_se', ese:'g_e' };
  const FIGMAP = { angry:'squint', ouch:'squint', scrunch:'squint', wind:'squint', cry:'squint', sneeze1:'squint', yawn2:'squint',
    sick:'dizzy', scared:'shock', stars:'shock', raised:'shock', gumpop:'shock', yawn:'shock',
    tongue:'cross', fish:'kiss', puff:'kiss', hearts:'kiss', whistle1:'kiss', whistle2:'kiss', gum1:'kiss', gum2:'kiss', gum3:'kiss',
    laugh:'winkr', smug:'winkr', grin:'winkl', shy:'g_s', deadpan:'half', yawn1:'half', yawn4:'half', snore:'closed', sneeze2:'closed' };
  const resolve = n => {
    if(!FX) return n;
    if(n.startsWith('g_')) return RES16[n.slice(2)] || 'rest';
    return FX.looks[FX.look].patches[n] ? n : (FIGMAP[n] || 'rest');
  };
  const source = name => {
    if(FX){
      const r = resolve(name), key = FX.look + ':' + r;
      if(pics[key]) return pics[key];
      const lk = FX.looks[FX.look], cv = document.createElement('canvas'); cv.width = cv.height = FX.size;
      const g = cv.getContext('2d', { willReadFrequently:true });
      g.drawImage(lk.base, 0, 0);
      if(r !== 'rest'){ const [im, x, y] = lk.patches[r]; g.drawImage(im, x, y); }
      g.getImageData(0, 0, 1, 1);
      const look = FX.look;
      if(window.createImageBitmap) createImageBitmap(cv).then(bm => { if(FX && FX.look === look) bitmaps[key] = bm; }).catch(() => {});
      return pics[key] = cv;
    }
    if(FIG) return FIG;
    /* her 3D pictures are still on the way: show nothing rather than the old drawn cartoon */
    if(typeof DATA !== 'undefined' && DATA.lolo){ if(!BLANK){ BLANK = document.createElement('canvas'); BLANK.width = BLANK.height = 4; } return BLANK; }
    if(pics[name]) return pics[name];
    const cv = document.createElement('canvas'); cv.width = cv.height = PIC;
    /* willReadFrequently keeps the canvas in plain memory: rasterized once, cheap to draw from right away */
    const g = cv.getContext('2d', { willReadFrequently:true });
    drawFacePicture(g, PIC, FACES[name], style); g.getImageData(0, 0, 1, 1);
    const st = style;
    if(window.createImageBitmap) createImageBitmap(cv).then(bm => { if(st === style) bitmaps[name] = bm; }).catch(() => {});
    return pics[name] = cv;
  };
  const picture = name => FX ? (bitmaps[FX.look + ':' + resolve(name)] || source(name)) : FIG ? (FIGBM || FIG) : (bitmaps[name] || source(name));
  /* warm the most-used pictures in the background */
  const warm = ['rest', 'closed', 'half', ...RING16.map(d => 'g_' + d)];
  const warmStep = () => { const n = warm.shift(); if(n){ source(n); setTimeout(warmStep, 30); } };
  setTimeout(warmStep, 300);
  const api = { ok:false, canvas, OVER, picture,
    props:{ fly:{ u:1.4, v:0, a:0 }, hand:{ u:1.3, v:.86, a:0, shut:false } },
    tick(){}, move(){}, down(){ return false; }, up(){}, leave(){}, mood(){}, scrolled(){}, wake(){}, isSolid(){ return false; },
    cursor(){ return ''; }, state(){ return { a:'rest', b:'rest', fade:1, leanX:0, leanY:0 }; }, toUv(){ return [-1, -1, 1]; } };
  if(!window.WebGLRenderingContext) return api;


  // ---- the sheet ----
  const count = M * M, ux = new Float32Array(count), uy = new Float32Array(count), vx = new Float32Array(count), vy = new Float32Array(count);
  const rest = new Float32Array(count * 2), dyn = new Float32Array(count * 3), sx = new Float32Array(count), sy = new Float32Array(count);
  for(let j = 0, k = 0; j < M; j++) for(let i = 0; i < M; i++){ rest[k++] = ORIGIN + i * SPAN; rest[k++] = ORIGIN + j * SPAN; }
  const idx = new Uint16Array(N * N * 6);
  for(let j = 0, k = 0; j < N; j++) for(let i = 0; i < N; i++){ const a = j * M + i, b = a + 1, c = a + M, d = c + 1; idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d; }

  /* the WebGL side is only created the first time she is actually shown on the page */
  function initGL(){
    gl = canvas.getContext('webgl', { alpha:true, premultipliedAlpha:true, antialias:false });
    if(!gl) return false;
    const VS = `attribute vec2 a, d; attribute float s; varying vec2 vUv; varying float vS;
      uniform vec2 lean; uniform float overS;
      void main(){ vUv = a; vS = s; vec2 p = a + d + lean; gl_Position = vec4(vec2(p.x-.5, .5-p.y)*2./overS, 0., 1.); }`;
    const FS = `precision highp float; varying vec2 vUv; varying float vS;
      uniform sampler2D faceA, faceB; uniform float fade;
      void main(){
        if(vUv.x<0.||vUv.y<0.||vUv.x>1.||vUv.y>1.){ gl_FragColor = vec4(0.); return; }
        vec4 c = mix(texture2D(faceA,vUv), texture2D(faceB,vUv), fade);
        if(c.a<.004){ gl_FragColor = vec4(0.); return; }
        gl_FragColor = vec4(c.rgb*vS, c.a);
      }`;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
    gl.useProgram(pr);
    U = {};
    for(const n of ['lean', 'faceA', 'faceB', 'fade', 'overS']) U[n] = gl.getUniformLocation(pr, n);
    gl.uniform1f(U.overS, OVER); gl.uniform1i(U.faceA, 0); gl.uniform1i(U.faceB, 1);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const restBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, restBuf); gl.bufferData(gl.ARRAY_BUFFER, rest, gl.STATIC_DRAW);
    const aa = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(aa); gl.vertexAttribPointer(aa, 2, gl.FLOAT, false, 0, 0);
    dynBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf); gl.bufferData(gl.ARRAY_BUFFER, dyn, gl.DYNAMIC_DRAW);
    const ad = gl.getAttribLocation(pr, 'd'), as = gl.getAttribLocation(pr, 's');
    gl.enableVertexAttribArray(ad); gl.vertexAttribPointer(ad, 2, gl.FLOAT, false, 12, 0);
    gl.enableVertexAttribArray(as); gl.vertexAttribPointer(as, 1, gl.FLOAT, false, 12, 8);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);

    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    return true;
  }

  let brush = null;
  function takeHold(u, v, radius = .22){
    const list = [];
    for(let k = 0; k < count; k++){
      const dx = rest[k * 2] + ux[k] - u, dy = rest[k * 2 + 1] + uy[k] - v, w = Math.exp(-(dx * dx + dy * dy) / (radius * radius));
      if(w > .02) list.push([k, w, ux[k], uy[k]]);
    }
    brush = { u, v, list, px:0, py:0 };
  }
  const GAP = SPAN * .34, lineA = new Float32Array(M), lineB = new Float32Array(M), lineP = new Float32Array(M);
  function order(start, stride, field, base){
    for(let i = 0; i < M; i++){ const k = start + i * stride; lineP[i] = base[k] + field[k]; }
    lineA[0] = lineP[0]; for(let i = 1; i < M; i++) lineA[i] = Math.max(lineP[i], lineA[i - 1] + GAP);
    lineB[N] = lineP[N]; for(let i = N - 1; i >= 0; i--) lineB[i] = Math.min(lineP[i], lineB[i + 1] - GAP);
    for(let i = 0; i < M; i++){ const k = start + i * stride; field[k] = (lineA[i] + lineB[i]) / 2 - base[k]; }
  }
  const restX = new Float32Array(count), restY = new Float32Array(count);
  for(let k = 0; k < count; k++){ restX[k] = rest[k * 2]; restY[k] = rest[k * 2 + 1]; }
  function untangle(){
    for(let pass = 0; pass < 2; pass++){
      for(let j = 0; j < M; j++) order(j * M, 1, sx, restX);
      for(let i = 0; i < M; i++) order(i, M, sy, restY);
    }
  }
  const H = 1 / 240; let simLeft = 0;
  function step(dt){
    const c2 = C * C, wo2 = WOBBLE * WOBBLE;
    for(let j = 1; j < N; j++) for(let i = 1; i < N; i++){
      const k = j * M + i, l = k - 1, r = k + 1, t = k - M, b = k + M;
      const lx = ux[l] + ux[r] + ux[t] + ux[b] - 4 * ux[k], ly = uy[l] + uy[r] + uy[t] + uy[b] - 4 * uy[k];
      const lvx = vx[l] + vx[r] + vx[t] + vx[b] - 4 * vx[k], lvy = vy[l] + vy[r] + vy[t] + vy[b] - 4 * vy[k];
      vx[k] += (c2 * lx - wo2 * ux[k] - GAMMA * vx[k] + NU * lvx) * dt;
      vy[k] += (c2 * ly - wo2 * uy[k] - GAMMA * vy[k] + NU * lvy) * dt;
    }
    if(brush) for(const [k, w, u0, v0] of brush.list){
      const K = 3000 * w, D = 90 * w;
      vx[k] += ((u0 + brush.px * w - ux[k]) * K - vx[k] * D) * dt;
      vy[k] += ((v0 + brush.py * w - uy[k]) * K - vy[k] * D) * dt;
    }
    for(let k = 0; k < count; k++){ ux[k] += vx[k] * dt; uy[k] += vy[k] * dt; }
  }
  function poke(u, v, dx, dy, radius = .09){
    for(let k = 0; k < count; k++){
      const ax = rest[k * 2] - u, ay = rest[k * 2 + 1] - v, w = Math.exp(-(ax * ax + ay * ay) / (radius * radius));
      vx[k] += dx * w; vy[k] += dy * w;
    }
  }

  // ---- pictures → textures, built a few per frame so the page never stalls ----
  let tex = {};
  function upload(name){
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source(name));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    tex[name] = t;
  }
  let queue = Object.keys(FACES).filter(n => !['rest', 'closed', 'half'].includes(n));
  let uploadedBase = false;
  let alphaMap = null;
  { const a = document.createElement('canvas'); a.width = a.height = 128; const ac = a.getContext('2d', { willReadFrequently:true }); ac.drawImage(source('rest'), 0, 0, 128, 128); alphaMap = ac.getImageData(0, 0, 128, 128).data; }

  // ---- what she does ----
  let SPOT = { nose:[.5, .593], brow:[.5, .45], cheekR:[.624, .63], cheekL:[.376, .63], mouth:[.5, .63] }, EYEV = .55;
  const ACTS = {
    yawn: [['yawn1', 140, 240], ['yawn2', 140, 200], ['yawn', 170, 900], ['yawn2', 150, 130], ['yawn4', 180, 700]],
    whistle: [['whistle1', 150, 700], ['whistle2', 100, 700], ['whistle1', 100, 620], ['whistle2', 100, 620]],
    shifty: [['eye:w', 60, 520], ['eye:e', 60, 600], ['eye:w', 60, 400], ['eye:rest', 60, 260]],
    roll: [['eye:w', 70, 200], ['eye:wnw', 50, 55], ['eye:nw', 50, 55], ['eye:nnw', 50, 60], ['eye:n', 50, 140], ['eye:nne', 50, 60], ['eye:ne', 50, 55], ['eye:ene', 50, 55], ['eye:e', 50, 240], ['eye:rest', 90, 200], ['deadpan', 120, 700]],
    sneeze: [['sneeze1', 130, 380], ['half', 90, 120], ['sneeze1', 90, 560], ['sneeze2', 50, 300, { jolt:[.5, .62, 0, 1.5, .34], lean:[0, .03] }], ['dizzy', 110, 620], ['shy', 140, 650]],
    gum: [['gum1', 130, 800], ['gum2', 180, 460], ['gum3', 200, 760], ['gumpop', 40, 1300, { jolt:[.5, .63, 0, -1.1, .3] }], ['deadpan', 200, 700], ['laugh', 130, 700]],
    doze: [['half', 450, 700, { lean:[.006, .006] }], ['closed', 320, 500, { lean:[.012, .012] }], ['half', 200, 340], ['closed', 400, 1100, { lean:[.02, .02] }], ['snore', 260, 3400, { lean:[.03, .03] }], ['shock', 50, 650, { jolt:[.5, .5, 0, -.9, .3] }]],
    flirt: [['smug', 130, 520], ['winkr', 80, 420], ['kiss', 120, 560], ['hearts', 120, 900], ['shy', 160, 620]],
    cheeky: [['winkl', 90, 340], ['tongue', 110, 900], ['grin', 120, 620]],
    cross: [['cross', 140, 800], ['fish', 130, 800], ['puff', 120, 700, { jolt:[.5, .63, 0, -.25, .3] }], ['laugh', 90, 800]],
    sad: [['raised', 140, 500], ['cry', 240, 1500], ['shy', 200, 520]],
    wow: [['stars', 130, 1000], ['grin', 140, 640]],
    /* let go after being dragged: shock, a squint, a dizzy spell, then back to herself */
    dragged: [['shock', 50, 420, { jolt:[.5, .3, 0, -.6, .3] }], ['squint', 70, 520], ['dizzy', 90, 1500, { lean:[.006, 0] }]],
    fly:'fly', tug:'tug', hair:'hair'
  };
  let ROTATION = ['yawn', 'shifty', 'gum', 'fly', 'flirt', 'roll', 'sneeze', 'hair', 'tug', 'cross', 'whistle', 'doze', 'cheeky', 'wow', 'sad'];
  const ZONES = {
    hover:{ eyeL:'winkl', eyeR:'winkr', nose:'cross', mouth:'kiss' },
    tap:{ brow:'angry', eyeL:'ouch', eyeR:'ouch', nose:'act:sneeze', mouth:'tongue', cheek:'puff', chin:'laugh' }
  };
  let zoneAt = (u, v) => {
    const a = (u - .5) / .205, b = (v - .537) / .217;
    if(a * a + b * b > 1) return 'hair';
    if(v < .49) return 'brow';
    if(Math.abs(v - .55) < .05 && Math.abs(u - .416) < .05) return 'eyeL';
    if(Math.abs(v - .55) < .05 && Math.abs(u - .584) < .05) return 'eyeR';
    if(Math.abs(u - .5) < .03 && v > .575 && v < .607) return 'nose';
    if(v > .607 && v < .67 && Math.abs(u - .5) < .075) return 'mouth';
    return v > .68 ? 'chin' : 'cheek';
  };

  let tStart = 0, last = 0, lastTick = -1, sizedAt = -1e9;
  let pu = .5, pv = .5, onHead = false, zone = null, zoneSince = 0;
  let lastInput = -1e9, awake = false, pressed = false, downAt = 0, downU = 0, downV = 0, speed = 0, shake = 0;
  let moodFace = null, moodUntil = 0, pulls = [], lookAt = null;
  let act = null, actI = 0, actT = 0, rotation = [], nextIdle = 30000;
  let faceA = 'rest', faceB = 'rest', fadeT = 0, fadeMs = 1;
  let logical = 'rest', logicalMs = 70, eyeNow = 'closed', eyeNowMs = 40;
  let nextBlink = 0, blinkStep = -1, blinkT = 0, wakeAt = 0;
  let leanX = 0, leanY = 0, lvX = 0, lvY = 0, wantLean = [0, 0];
  let hairI = -1, wantEyes = null, handHeld = false, handGrip = false;
  let handFrom = [1.3, .86], handTo = [1.3, .86], flyFrom = [1.4, 0], flyTo = [1.4, 0], moveT = 0, moveMs = 1, flyPos = [1.4, 0];
  let scrollUntil = 0;

  const fileOf = cell => cell === 'rest' ? 'rest' : EYEFILE[cell];
  const setFace = (n, ms) => { logical = n; logicalMs = ms; };
  /* on the page every picture must be uploaded first; as a flat poster any picture can be drawn straight away */
  const avail = n => FX ? (!!tex[resolve(n)] || !canvas.isConnected) : FIG ? (n === 'rest' || !canvas.isConnected) : (!!tex[n] || !canvas.isConnected);
  const setEye = (cell, ms) => { if(avail(fileOf(cell))){ eyeNow = cell; eyeNowMs = ms; } };
  function show(n, ms, now){
    n = resolve(n);
    if(!avail(n) || n === faceB) return;
    faceA = (now - fadeT) / fadeMs > .5 ? faceB : faceA; faceB = n; fadeT = now; fadeMs = Math.min(70, Math.max(1, ms));
  }
  function compose(now){
    if(logical !== 'rest') show(logical, logicalMs, now);
    else if(hairI >= 0) show(HAIRS[hairI], 70, now);
    else show(fileOf(eyeNow), eyeNowMs, now);
  }
  const ringFor = (dx, dy) => RING16[Math.round(((Math.atan2(-dy, dx) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 8)) % 16];

  function startAct(name, now){
    endAct();
    const a = ACTS[name];
    act = a === 'fly' ? flyAct() : a === 'tug' ? tugAct() : a === 'hair' ? hairAct() : a;
    actI = -1; actT = now; advance(now);
  }
  function endAct(){
    act = null; api.props.fly.a = 0; api.props.hand.a = 0; lookAt = null; wantEyes = null; wantLean = [0, 0];
    if(handHeld){ handHeld = false; brush = null; }
  }
  function advance(now){
    actI++;
    if(!act || actI >= act.length){ endAct(); return; }
    const [pic, fade, , x] = act[actI]; actT = now;
    if(pic.startsWith('eye:')){ setFace('rest', fade); setEye(pic.slice(4), fade); wantEyes = pic.slice(4); }
    else if(pic === 'half' || pic === 'closed'){ setFace('rest', fade); setEye(pic, fade); wantEyes = pic; }
    else { wantEyes = null; setFace(pic, fade); }
    if(x){ if(x.jolt) poke(...x.jolt); wantLean = x.lean || [0, 0]; if(x.call) x.call(now); }
    else wantLean = [0, 0];
  }
  const moveHand = (u, v, ms) => now => { handFrom = handTo; handTo = [u, v]; moveT = now; moveMs = ms; };
  const moveFly = (u, v, ms) => now => { flyFrom = flyTo; flyTo = [u, v]; moveT = now; moveMs = ms; };
  function flyAct(){
    flyTo = [1.35, .02]; api.props.fly.a = 1; lookAt = () => flyPos;
    const hop = (u, v, ms) => ['rest', 40, ms, { call:moveFly(u, v, ms * .9) }];
    return [hop(.9, .2, 620), hop(.12, .32, 680), hop(.88, .66, 640), hop(.18, .62, 600), hop(...SPOT.nose, 520),
      ['cross', 110, 950, { jolt:[.5, .593, 0, .28, .05] }],
      ['whistle1', 90, 340, { call:moveFly(.5, .3, 280) }], ['deadpan', 110, 480, { call:moveFly(...SPOT.nose, 320) }],
      ['cross', 90, 560, { jolt:[.5, .593, 0, .28, .05] }],
      ['whistle2', 90, 620, { call:moveFly(1.5, -.35, 600) }], ['smug', 120, 600]];
  }
  function tugAct(){
    handTo = [1.3, .86]; api.props.hand.a = 1; api.props.hand.shut = false;
    const g = (u, v, ms, face, grip) => [face, 90, ms, { call:now => { moveHand(u, v, ms * .8)(now); handGrip = grip; } }];
    return [g(...SPOT.cheekR, 760, 'eye:se', false), g(...SPOT.cheekR, 240, 'shock', 'on'),
      g(.95, .55, 620, 'ouch', 'pull'), g(.86, .6, 240, 'ouch', 'pull'), g(.98, .53, 240, 'ouch', 'pull'), g(.9, .57, 260, 'ouch', 'pull'),
      g(1.4, .22, 1000, 'dizzy', 'off'), ['angry', 120, 620]];
  }
  function hairAct(){ return [['pink', 70, 950], ['blue', 70, 850], ['blonde', 70, 950], ['rest', 70, 200]]; }

  // ---- input (picture coordinates) ----
  const solid = (u, v) => alphaMap && u >= 0 && v >= 0 && u < 1 && v < 1 && alphaMap[((v * 128 | 0) * 128 + (u * 128 | 0)) * 4 + 3] > 40;
  function wake(now){
    lastInput = now;
    if(!awake){ awake = true; nextBlink = now + 1600; setEye('half', 90); wakeAt = now + 110; }
    nextIdle = 30000 + Math.random() * 15000;
  }
  api.isSolid = solid;
  api.move = (u, v, du = 0, dv = 0) => {
    const now = performance.now();
    pu = u; pv = v;
    speed += Math.hypot(du, dv) * 2.4;
    wake(now);
    if(act && !pressed && act !== ACTS.doze && act !== ACTS.dragged) endAct(); else if(act === ACTS.doze){ actI = act.length - 2; advance(now); }
    onHead = solid(pu, pv);
    const z = onHead ? zoneAt(pu, pv) : null;
    if(z !== zone){ zone = z; zoneSince = now; }
    if(onHead && !pressed) poke(pu, pv, du * .21, dv * .21, .07);
    if(pressed && brush){
      let px = pu - brush.u, py = pv - brush.v; const L = Math.hypot(px, py), lim = .24;
      if(L > 0){ const k = lim * (1 - Math.exp(-L / lim)) / L; px *= k; py *= k; }
      brush.px = px; brush.py = py;
    }
    return onHead;
  };
  api.down = (u, v) => {
    const now = performance.now();
    if(!solid(u, v)) return false;
    wake(now); endAct(); pressed = true; downAt = now; downU = u; downV = v; takeHold(u, v);
    moodFace = null;
    return true;
  };
  api.up = () => {
    if(!pressed) return;
    const now = performance.now(), L = brush ? Math.hypot(brush.px, brush.py) : 0, z = zoneAt(downU, downV), held = now - downAt;
    pressed = false; brush = null;
    pulls = pulls.filter(t => now - t < 14000);
    if(L < .03 && held < 380){
      if(FX && (z === 'hair' || z === 'body')){
        const changed = z === 'hair' ? cycle('hair', 'outfit') : cycle('outfit', 'hair');
        poke(downU, downV, 0, changed ? .9 : .5, .14);
        moodFace = changed ? 'winkr' : 'squint'; moodUntil = now + (changed ? 900 : 650);
        if(!changed && api.onNote) api.onNote(z);
        return;
      }
      if(FIG && !FX) poke(downU, downV, 0, .6, .08);
      else if(z === 'hair') hairI = hairI + 1 >= HAIRS.length ? -1 : hairI + 1;
      else if(FIG && !FX) poke(downU, downV, 0, .5, .06);
      else { const r = ZONES.tap[z]; if(r.startsWith('act:')) startAct(r.slice(4), now); else { moodFace = r; moodUntil = now + 1100; } poke(downU, downV, 0, .5, .06); }
      return;
    }
    pulls.push(now);
    moodFace = null; startAct('dragged', now);
  };
  api.leave = () => { zone = null; onHead = false; };
  api.mood = (face, ms) => { moodFace = face; moodUntil = performance.now() + ms; };
  api.scrolled = () => { const n = performance.now(); scrollUntil = n + 500; wake(n); };
  api.wake = () => wake(performance.now());
  /* switch every picture between the flat drawing and the clay toy look (3D portfolio) */
  /* swap in a single supplied picture (a canvas) with its own face layout */
  api.setFigure = (cv, L) => {
    FIG = cv; FIGBM = null;
    if(window.createImageBitmap) createImageBitmap(cv).then(bm => { if(FIG === cv) FIGBM = bm; }).catch(() => {});
    pics = {}; bitmaps = {}; queue = [];
    if(gl){ Object.values(tex).forEach(t => gl.deleteTexture(t)); }
    tex = {}; uploadedBase = false;
    const a = document.createElement('canvas'); a.width = a.height = 128; const ac = a.getContext('2d', { willReadFrequently:true }); ac.drawImage(cv, 0, 0, 128, 128); alphaMap = ac.getImageData(0, 0, 128, 128).data;
    SPOT = L.spot; EYEV = L.eyeV;
    zoneAt = (u, v) => {
      const hx = (u - L.head[0]) / L.head[2], hy = (v - L.head[1]) / L.head[3];
      if(hx * hx + hy * hy > 1) return 'body';
      const fx = (u - L.face[0]) / L.face[2], fy = (v - L.face[1]) / L.face[3];
      if(fx * fx + fy * fy > 1) return 'hair';
      return 'cheek';
    };
    /* with one picture her acts are physical: a fly on her nose, sneezes and jolts, dozing off */
    ROTATION = ['fly', 'sneeze', 'doze', 'gum', 'fly', 'cross'];
    rotation = [];
    endAct();
  };
  /* data: { size, looks:[{ id, base:Image, patches:{ name:[Image, x, y] } }], layout:{ spot, eyeV, face, heads:{ id:[u,v,rx,ry] } } } */
  api.setCharacter = (data, look = 0) => {
    FX = { size:data.size, looks:data.looks, look:-1, L:data.layout };
    SPOT = data.layout.spot; EYEV = data.layout.eyeV;
    zoneAt = (u, v) => {
      const L = FX.L, h = L.heads[(FX.looks[FX.look] || {}).hair] || L.heads.buns;
      const hx = (u - h[0]) / h[2], hy = (v - h[1]) / h[3];
      const fx = (u - L.face[0]) / L.face[2], fy = (v - L.face[1]) / L.face[3];
      if(fx * fx + fy * fy > 1) return hx * hx + hy * hy > 1 ? 'body' : 'hair';
      if(fy < -.45) return 'brow';
      if(fy < .08 && Math.abs(fx) > .1) return fx < 0 ? 'eyeL' : 'eyeR';
      if(fy < .3 && Math.abs(fx) < .25) return 'nose';
      if(fy < .66 && Math.abs(fx) < .5) return 'mouth';
      return fy >= .66 ? 'chin' : 'cheek';
    };
    ROTATION = ['shifty', 'fly', 'flirt', 'sneeze', 'roll', 'doze', 'cross', 'wow', 'cheeky', 'gum'];
    rotation = []; endAct();
    api.setLook(look);
  };
  api.setLook = i => {
    if(!FX || i === FX.look || !FX.looks[i]) return;
    FX.look = i; FIG = FX.looks[i].base;
    pics = {}; bitmaps = {};
    if(gl){ Object.values(tex).forEach(t => gl.deleteTexture(t)); }
    tex = {}; uploadedBase = false; faceA = faceB = 'rest';
    queue = Object.keys(FX.looks[i].patches).filter(n => !['rest', 'closed', 'half'].includes(n));
    const a = document.createElement('canvas'); a.width = a.height = 128; const ac = a.getContext('2d', { willReadFrequently:true }); ac.drawImage(FIG, 0, 0, 128, 128); alphaMap = ac.getImageData(0, 0, 128, 128).data;
    ['rest', 'half', 'closed'].forEach(source);
    if(api.onLook) api.onLook(i, FX.looks[i].id);
  };
  api.look = () => FX ? FX.look : -1;
  /* hair taps change the hairstyle within the current outfit; clothes taps change the outfit, keeping her hairstyle
     when that outfit has it (otherwise the hairstyle she last wore with it) */
  const lastWith = {};
  function cycle(key, keep){
    const L = FX.looks, cur = L[FX.look];
    const ready = L.map((l, i) => l ? i : -1).filter(i => i >= 0);
    if(key === 'hair'){
      const same = ready.filter(i => L[i].outfit === cur.outfit);
      if(same.length < 2) return false;
      api.setLook(same[(same.indexOf(FX.look) + 1) % same.length]); return true;
    }
    const outfits = [...new Set(ready.map(i => L[i].outfit))];
    if(outfits.length < 2) return false;
    lastWith[cur.outfit] = FX.look;
    const o = outfits[(outfits.indexOf(cur.outfit) + 1) % outfits.length];
    const pick = ready.find(i => L[i].outfit === o && L[i].hair === cur.hair);
    api.setLook(pick !== undefined ? pick : lastWith[o] !== undefined ? lastWith[o] : ready.find(i => L[i].outfit === o));
    return true;
  }
  api.hasFigure = () => !!FIG;
  api.setStyle = s => {
    if(FIG){ style = s; return; }
    if(s === style) return;
    style = s; pics = {}; bitmaps = {};
    if(gl){ Object.values(tex).forEach(t => gl.deleteTexture(t)); }
    tex = {}; uploadedBase = false;
    queue = Object.keys(FACES).filter(n => !['rest', 'closed', 'half'].includes(n));
    warm.push('rest', 'closed', 'half', ...RING16.map(d => 'g_' + d)); setTimeout(warmStep, 30);
  };
  api.cursor = () => pressed ? 'grabbing' : onHead ? 'grab' : '';
  /* for views that show her as a flat image: the two whole pictures being crossfaded, and the head's lean */
  api.state = now => ({ a:faceA, b:faceB, fade:Math.min(1, (now - fadeT) / fadeMs), leanX, leanY });
  api.toUv = (x, y) => { const r = canvas.getBoundingClientRect(); return [((x - r.left) / r.width - .5) * OVER + .5, ((y - r.top) / r.height - .5) * OVER + .5, r.width / OVER]; };

  // ---- one render per animation frame, whoever asks first ----
  api.tick = now => {
    if(now === lastTick) return;
    const dt = Math.min(.04, last ? (now - last) / 1000 : 0); last = now; lastTick = now;
    if(!tStart) tStart = now;
    if(canvas.isConnected && !gl && !glFailed && !glLost && !initGL()){ glFailed = true; gl = null; api.ok = false; if(api.onFail) setTimeout(api.onFail, 0); return; }
    if(canvas.isConnected && gl){
      if(!uploadedBase){ ['rest', 'closed', 'half'].forEach(upload); uploadedBase = true; }
      for(let k = 0; k < 4 && queue.length; k++) upload(queue.shift());
    }
    const f = r => 1 - Math.exp(-dt * r);
    if(wakeAt && now > wakeAt){ wakeAt = 0; if(awake) setEye('rest', 100); }
    speed *= Math.exp(-dt * 6); shake += ((speed > 1.5 ? 1 : 0) - shake) * f(speed > 1.5 ? 1.2 : .9);

    if(act){ if(now - actT > act[actI][2]) advance(now); }
    else if(!reduced && !pressed && now - Math.max(lastInput, tStart) > nextIdle){
      if(!rotation.length) rotation = [...ROTATION];
      startAct(rotation.shift(), now); lastInput = now; nextIdle = 30000 + Math.random() * 15000;
      if(!awake) wake(now);
    }

    const mk = Math.min(1, (now - moveT) / moveMs), me = mk * mk * (3 - 2 * mk);
    flyPos = [flyFrom[0] + (flyTo[0] - flyFrom[0]) * me + Math.sin(now * .02) * .012 * (mk >= 1 ? .15 : 1), flyFrom[1] + (flyTo[1] - flyFrom[1]) * me + Math.cos(now * .027) * .012 * (mk >= 1 ? .15 : 1)];
    api.props.fly.u = flyPos[0]; api.props.fly.v = flyPos[1];
    const hp = [handFrom[0] + (handTo[0] - handFrom[0]) * me, handFrom[1] + (handTo[1] - handFrom[1]) * me];
    api.props.hand.u = hp[0]; api.props.hand.v = hp[1];
    if(handGrip === 'on' && !handHeld){ takeHold(hp[0], hp[1], .22); handHeld = true; api.props.hand.shut = true; handGrip = 'pull'; }
    if(handHeld && brush){ brush.px = hp[0] - brush.u; brush.py = hp[1] - brush.v; }
    if(handGrip === 'off' && handHeld){ handHeld = false; brush = null; api.props.hand.shut = false; handGrip = false; }

    let want = 'rest';
    const pull = brush ? Math.hypot(brush.px, brush.py) : 0;
    if(act) want = null;
    else if(pressed) want = pull > .24 ? 'scared' : pull > .1 ? 'ouch' : pull > .02 || zoneAt(downU, downV) !== 'hair' ? 'shock' : 'rest';
    else if(moodFace && now < moodUntil) want = moodFace;
    else if(shake > .55) want = shake > .92 ? 'sick' : 'wind';
    else if(zone && now - zoneSince > 80 && ZONES.hover[zone]) want = ZONES.hover[zone];
    if(want) setFace(want, want === 'rest' ? 110 : 90);

    if(logical === 'rest'){
      if(wantEyes) setEye(wantEyes, 60);
      else if(!awake) setEye('closed', 200);
      else if(blinkStep >= 0){
        const s = (now - blinkT) / 62 | 0;
        if(s !== blinkStep){ blinkStep = s; if(s === 0) setEye('half', 20); else if(s === 1) setEye('closed', 20); else if(s === 2) setEye('half', 20); else blinkStep = -1; }
      } else if(!wakeAt){
        let target;
        if(lookAt){ const p = lookAt(); target = [p[0] - .5, p[1] - EYEV]; }
        else if(now < scrollUntil) target = [0, 1];
        else target = [pu - .5, pv - EYEV];
        setEye(Math.hypot(target[0], target[1]) < .13 ? 'rest' : ringFor(target[0], target[1]), 50);
        if(now > nextBlink){ blinkStep = 0; blinkT = now; setEye('half', 20); nextBlink = now + 2200 + Math.random() * 3400; }
      }
    }
    compose(now);

    const tx = (pressed || handHeld ? (brush ? brush.px * .16 : 0) : awake ? (pu - .5) * .012 : 0) + wantLean[0] + Math.sin(now * .0009) * .0015;
    const ty = (pressed || handHeld ? (brush ? brush.py * .16 : 0) : awake ? (pv - EYEV) * .008 : 0) + wantLean[1] + Math.sin(now * .0013) * .0022;
    lvX += ((tx - leanX) * 70 - lvX * 8) * dt; lvY += ((ty - leanY) * 70 - lvY * 8) * dt;
    leanX += lvX * dt; leanY += lvY * dt;

    if(!canvas.isConnected || !gl){ simLeft = 0; return; }
    /* match the drawing buffer to the size she is shown at (sharp, and no wasted pixels) */
    if(now - sizedAt > 500){
      sizedAt = now;
      const want = Math.max(256, Math.min(1400, Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1, 2))));
      if(want && Math.abs(want - canvas.width) > 8){ canvas.width = canvas.height = want; gl.viewport(0, 0, want, want); }
    }   // shown as flat pictures: no skin to simulate or draw
    simLeft += dt;
    let steps = 0;
    while(simLeft >= H && steps < 9){ step(H); simLeft -= H; steps++; }
    if(steps === 9) simLeft = 0;
    for(let j = 0; j < M; j++) for(let i = 0; i < M; i++){
      const k = j * M + i, edge = i === 0 || j === 0 || i === N || j === N;
      sx[k] = edge ? ux[k] : (ux[k] * 4 + ux[k - 1] + ux[k + 1] + ux[k - M] + ux[k + M]) / 8;
      sy[k] = edge ? uy[k] : (uy[k] * 4 + uy[k - 1] + uy[k + 1] + uy[k - M] + uy[k + M]) / 8;
    }
    untangle();
    for(let k = 0, o = 0; k < count; k++){
      dyn[o++] = sx[k]; dyn[o++] = sy[k];
      const r = k % M, c = k / M | 0;
      let s = 1;
      if(r > 0 && r < N && c > 0 && c < N) s = Math.max(.86, Math.min(1.16, 1 - ((sx[k + 1] - sx[k - 1]) + (sy[k + M] - sy[k - M])) * 1.8));
      dyn[o++] = s;
    }
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dyn);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[faceA] || tex.rest);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[faceB] || tex.rest);
    gl.uniform1f(U.fade, Math.min(1, (now - fadeT) / fadeMs));
    gl.uniform2f(U.lean, leanX, leanY);
    gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
  };
  /* if the browser drops the WebGL context, rebuild it and re-upload her pictures once it comes back */
  let glLost = false;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); glLost = true; gl = null; tex = {}; uploadedBase = false;
    queue = Object.keys(FACES).filter(n => !['rest', 'closed', 'half'].includes(n)); });
  canvas.addEventListener('webglcontextrestored', () => { glLost = false; glFailed = false; });
  api.ok = true;
  return api;
}

/* ================= PROJECT ================= */
/* A project reads top to bottom: a framed hero, the title with its token, an info card, two text cards and the
   gallery, whose images brighten as they reach the middle of the screen. A sticky index on the left follows along.
   On the right is a dotted-paper rail with Laura and a glossy token for every project in the current portfolio,
   gently bobbing. Hover a token for a preview; click to switch. */

/* the eight steps of every case study, and what is known about each project so far (from its brief); steps
   without notes show a short placeholder until Laura writes them */
/* Project logos for the side menu; a project without one shows its cover */
const PJ_LOGO = { '3d-bemine':() => 'art/bemine/thumb.webp', 'monuks':() => 'art/games/monuks.webp', 'etherea':() => DATA.eth.logo, 'cook-book':() => DATA.eth.cb_logo, 'tcpa':() => DATA.eth.tc_logo };
const PJ_ICON = {
  focus:'<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="10" cy="10" r="2.6" fill="currentColor"/></svg>',
  challenge:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.2 7.4a2.9 2.9 0 0 1 5.6 1c0 1.9-2.8 2.3-2.8 4.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="10" cy="15.4" r="1.1" fill="currentColor"/></svg>',
  approach:'<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="4.5" cy="10" r="2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="15.5" cy="5" r="2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="15.5" cy="15" r="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6.4 9.1l7.2-3.3M6.4 10.9l7.2 3.3" stroke="currentColor" stroke-width="1.6"/></svg>',
  outcome:'<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="6.2" r="2.8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4.5 17c.6-3.4 2.8-5.2 5.5-5.2s4.9 1.8 5.5 5.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  strength:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3l2.1 4.4 4.8.6-3.5 3.3.9 4.8L10 13.8 5.7 16.1l.9-4.8L3.1 8l4.8-.6z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  role:'<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="6.5" r="3.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M3.5 17c.8-3.3 3.4-5 6.5-5s5.7 1.7 6.5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  time:'<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4.5" width="14" height="12.5" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M3 8.5h14M7 3v3M13 3v3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  platform:'<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="5.5" y="2.5" width="9" height="15" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8.6 14.6h2.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  tools:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.3 3.2a4 4 0 00-4.8 5.4L3 13.1a1.6 1.6 0 002.3 2.3l4.5-4.5a4 4 0 005.4-4.8l-2.3 2.3-2.2-.6-.6-2.2z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>'
};
/* logos for tools, added as Laura sends them: lower-case tool name → image */
const PJ_LOGOS = (typeof DATA !== 'undefined' && DATA.logos) || {};
/* each tool as a small chip with a plain monogram (not the makers' logos) */
const pjTools = list => `<span class="pjb-tools">${String(list).split(/,\s*/).filter(Boolean).map(t => {
  const w = t.replace(/^(Adobe|Autodesk|Maxon)\s+/i, '').split(/[\s-]+/).filter(x => /^[A-Za-z0-9]/.test(x));
  const m = (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 2)); const mono = m[0].toUpperCase() + (m[1] || '').toLowerCase();
  const logo = PJ_LOGOS[t.toLowerCase()];
  return `<span class="pjb-tool" title="${escH(t)}"><i aria-hidden="true">${logo ? `<img loading="lazy" decoding="async" src="${logo}" alt="">` : escH(mono)}</i><span class="sr">${escH(t)}</span></span>`; }).join('')}</span>`;
/* the process timeline: an icon for each step, and a short line taken from the step's own text */
/* step text: one paragraph per line; a short label before a colon ("Hypothesis: …") is set in bold */
const pjText = t => t.split('\n').map(l => { const col = l[0] === '|'; if(col) l = l.slice(1); const m = /^([^:]{2,48})::\s*(.+)$/.exec(l) || /^([^:.]{2,28}):\s*(.+)$/.exec(l); return (col ? '\u0001' : '') + (m ? `<p class="pj-lab"><b>${escH(m[1])}</b>${escH(m[2])}</p>` : `<p>${escH(l)}</p>`); }).join('').replace(/(?:\u0001<p class="pj-lab">.*?<\/p>)+/g, s => `<div class="pj-split pj-cols">${s.replace(/\u0001/g, '')}</div>`);
const pjShort = t => { if(!t) return 'Coming soon.'; t = t.split('\n')[0].replace(/^[^:]{2,48}::\s*/, '').replace(/^[^:.]{2,28}:\s*/, ''); const w = t.replace(/\s+/g, ' ').split(' '); return w.length <= 7 ? t : w.slice(0, 7).join(' ').replace(/[,;:.]$/, '') + '…'; };
const PJ_STEP_ICON = {
  concept:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 17h6M10 20h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z"/></svg>',
  blockout:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/></svg>',
  sculpt:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4.5l5 5-8.5 8.5H6v-5z"/><path d="M12.5 6.5l5 5M4 21h16"/></svg>',
  retopo:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16"/></svg>',
  hairtopo:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 20c0-6 2-10 6-16M11 20c0-5 1.5-9 5-14M16 20c0-4 1-7 3-10"/></svg>',
  uv:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="6" rx="1"/><rect x="3" y="9" width="6" height="6" rx="1"/><rect x="9" y="9" width="6" height="6" rx="1"/><rect x="15" y="9" width="6" height="6" rx="1"/><rect x="9" y="15" width="6" height="6" rx="1"/></svg>',
  bake:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v10M8 9l4 4 4-4"/><path d="M4 15v4a1 1 0 001 1h14a1 1 0 001-1v-4"/></svg>',
  texture:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c4.5 0 8.5 3.4 8.5 7.6 0 2.6-2 4.2-4.3 4.2H14a1.6 1.6 0 00-1.2 2.7 1.6 1.6 0 01-1.2 2.6C6.9 20.1 3.5 16.4 3.5 12 3.5 7 7.4 3 12 3z"/><circle cx="8" cy="10" r="1.2" fill="currentColor"/><circle cx="12" cy="7.2" r="1.2" fill="currentColor"/><circle cx="16" cy="10" r="1.2" fill="currentColor"/></svg>',
  material:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M8 8.5a5 5 0 014-2"/><ellipse cx="12" cy="12" rx="8.5" ry="3"/></svg>',
  xgen:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20c3-2 4-6 4-16M9 20c2-3 3-7 3-16M14 20c1.5-3 2-7 2-16M19 20c.5-3 1-7 0-16"/></svg>',
  render:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5l3.5 6M20.4 11l-6.9.6M16.5 19.2l-3.6-6M7.5 19.2l3.4-6.2M3.6 13l7-1M7.5 4.8l3.5 6"/></svg>',
  info:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>',
  soon:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  brief:'<svg viewBox="0 0 24 24"><path d="M4 5h16v10H9l-5 4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 9h8M8 12h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  research:'<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15 15l5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  define:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg>',
  ideate:'<svg viewBox="0 0 24 24"><path d="M9 17h6M10 20h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  prototype:'<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 9h16M9 9v11" stroke="currentColor" stroke-width="1.8"/></svg>',
  build:'<svg viewBox="0 0 24 24"><path d="M8.5 7L4 12l4.5 5M15.5 7L20 12l-4.5 5M13.5 5l-3 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  test:'<svg viewBox="0 0 24 24"><path d="M9 3h6M10 3v6l-5 9a2 2 0 001.8 3h10.4A2 2 0 0019 18l-5-9V3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M7.5 15h9" stroke="currentColor" stroke-width="1.8"/></svg>',
  ship:'<svg viewBox="0 0 24 24"><path d="M12 3c3 2 5 5.5 5 10l-2.5 3h-5L7 13c0-4.5 2-8 5-10z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="10" r="1.8" fill="currentColor"/><path d="M9.5 16l-2 4M14.5 16l2 4M12 17v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
};

/* diagrams drawn into a step, per project; each animates in when its step scrolls into view */
const pjFlow = (title, start, boxes, arrows) => {
  const W = 1200, H = 560, pc = (v, t) => (v / t * 100).toFixed(3) + '%';
  return `<figure class="pj-flow" role="img" aria-label="${escH(title)}: ${escH(boxes.map(b => b.t.replace(/<[^>]+>/g, '')).join('; '))}">
    <figcaption>${escH(title)}</figcaption>
    <div class="pj-flow-stage">
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${arrows.map(a => `<g style="--d:${a.d}s"><path class="pf-line" d="${a.p}" pathLength="1"/><path class="pf-run" d="${a.p}" pathLength="1"/><path class="pf-head" d="${a.h}"/></g>`).join('')}</svg>
      <div class="pj-flow-start" style="left:${pc(start.x, W)};top:${pc(start.y, H)}"><i></i><span>${escH(start.t)}</span><i></i></div>
      ${boxes.map(b => `<div class="pj-flow-box" style="left:${pc(b.x, W)};top:${pc(b.y, H)};width:${pc(b.w, W)};height:${pc(b.h, H)};--d:${b.d}s">${b.t}</div>`).join('')}
    </div></figure>`;
};
/* a YouTube video: embedded once the site is on its own host; inside the Claude preview (which blocks other sites'
   players) it is a card that opens the video on YouTube */
/* YouTube refuses to play embeds on pages opened straight from a computer (file://), so there they show as link cards too */
const PJ_PREVIEW = /claudeusercontent|claude\.ai/.test(location.hostname) || location.protocol === 'file:';
const pjVideo = v => PJ_PREVIEW
  ? `<a class="pj-video pj-video-link" href="https://www.youtube.com/watch?v=${v.id}${v.start ? '&t=' + v.start + 's' : ''}" target="_blank" rel="noopener"><span class="pj-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg></span><span class="pj-video-t"><b>${escH(v.title)}</b><small>${v.note ? escH(v.note) + ' · ' : ''}watch on YouTube ↗</small></span><span class="sr"> (opens in a new tab)</span></a>`
  : `<figure class="pj-video"><div class="pj-video-frame"><iframe referrerpolicy="strict-origin-when-cross-origin" src="https://www.youtube-nocookie.com/embed/${v.id}${v.start ? '?start=' + v.start + (v.end ? '&end=' + v.end : '') : ''}" title="${escH(v.title)}" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div><figcaption>${escH(v.title)}${v.note ? ' · ' + escH(v.note) : ''}</figcaption></figure>`;

/* A clickable Marvel prototype. Inside Claude's preview other sites can't be framed, so it shows a card that opens it;
   on the self-hosted site the prototype plays right on the page, inside a phone. */
const pjMarvel = (id, title) => `<div class="cbx pj-marvel"><div class="pj-screens-head"><b>Try the prototype</b><span>Click through the wireframes</span></div>
  ${PJ_PREVIEW
    ? `<a class="pj-video pj-video-link pj-mv-link" href="https://marvelapp.com/prototype/${id}" target="_blank" rel="noopener"><span class="pj-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM11 18h2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span><span class="pj-video-t"><b>${escH(title)}</b><small>Interactive prototype · opens on Marvel ↗</small></span></a>`
    : `<div class="pj-mv-phone"><iframe src="https://marvelapp.com/prototype/${id}?emb=1&iosapp=false&frameless=false" title="${escH(title)}" loading="lazy" allowtransparency="true"></iframe></div>
       <p class="pj-mv-alt"><a href="https://marvelapp.com/prototype/${id}" target="_blank" rel="noopener">Open the prototype on Marvel ↗</a></p>`}</div>`;

/* Etherea: the "try it yourself" sheet, animated as a five-step walkthrough. The stage on the left acts each step out
   with Laura's drawings and posters; the list on the right plays through by itself and can be clicked or arrowed. */
const ETH_STEPS = [
  ['Download', 'Get the Etherea app on your Android phone: look for "Etherea" by Lemapps.'],
  ['Find the posters', 'Press Map in the menu to see La Tertulia Museum and where the posters are.'],
  ['Collect', 'Press Explore, scan the target on each poster and pick up the cube that appears in AR.'],
  ['Create', 'Press Create artwork, scan the target on the Etherea Cube and build your masterpiece with your cubes.'],
  ['View & keep', 'Save it and press View artwork: see it on the Etherea Cube, or on the Etherea Card you take home.']
];
const pjExperience = () => {
  const E = DATA.eth, pins = [[30, 40], [44, 28], [58, 36], [66, 54], [40, 58], [52, 70]];
  return `<div class="eth" data-step="0">
    <div class="eth-head"><b>Etherea experience</b><span>Try it yourself</span></div>
    <div class="eth-body">
      <div class="eth-stage" aria-hidden="true">
        <div class="eth-scene s0"><img loading="lazy" decoding="async" class="eth-cube" src="${E.cube}" alt=""><div class="eth-bits">${'<i></i>'.repeat(8)}</div><span class="eth-badge">Android · “Etherea” by Lemapps</span></div>
        <div class="eth-scene s1"><div class="eth-map"><img loading="lazy" decoding="async" src="${E.map}" alt="">${pins.map((q, k) => `<i style="left:${q[0]}%;top:${q[1]}%;--k:${k}"></i>`).join('')}</div></div>
        <div class="eth-scene s2"><div class="eth-posters">${[1, 2, 3, 4, 5, 6].map(k => `<div style="--k:${k - 1}"><img loading="lazy" decoding="async" src="${E['p' + k]}" alt=""><b></b></div>`).join('')}</div><span class="eth-count">cubes <em>0</em>/6</span></div>
        <div class="eth-scene s3"><div class="eth-build"><img loading="lazy" decoding="async" class="eth-target" src="${E.target}" alt=""><div class="eth-blocks">${Array.from({ length:9 }, (_, k) => `<i style="--k:${k}"></i>`).join('')}</div></div><img loading="lazy" decoding="async" class="eth-photo" src="${E.photo}" alt=""></div>
        <div class="eth-scene s4"><div class="eth-card"><img loading="lazy" decoding="async" class="f" src="${E.front}" alt=""><img loading="lazy" decoding="async" class="b" src="${E.back}" alt=""></div><span class="eth-badge">Etherea Card · take it home</span></div>
      </div>
      <ol class="eth-steps">${ETH_STEPS.map(([t, d], k) => `<li><button type="button" data-k="${k}" aria-current="${k ? 'false' : 'step'}"><em>${k + 1}</em><span><b>${t}</b><small>${d}</small></span><i class="eth-bar"></i></button></li>`).join('')}</ol>
    </div></div>`;
};
function initExperience(sec){
  const root = sec.querySelector('.eth'); if(!root) return;
  const btns = [...root.querySelectorAll('.eth-steps button')], n = btns.length, DUR = 5200;
  const count = root.querySelector('.eth-count em');
  let k = 0, timer = 0, paused = false, seen = false, countT = 0;
  const show = i => {
    k = (i + n) % n; root.dataset.step = k;
    btns.forEach((b, j) => { b.setAttribute('aria-current', j === k ? 'step' : 'false'); b.classList.toggle('done', j < k); });
    root.classList.remove('play'); void root.offsetWidth; root.classList.add('play');
    clearInterval(countT); count.textContent = 0;
    if(k === 2){ let c = 0; countT = setInterval(() => { count.textContent = ++c; if(c >= 6) clearInterval(countT); }, 640); }
    schedule();
  };
  const schedule = () => { clearTimeout(timer); if(!paused && seen && !pjReduce) timer = setTimeout(() => show(k + 1), DUR); };
  btns.forEach((b, j) => b.addEventListener('click', () => show(j)));
  root.addEventListener('keydown', e => { if(e.key === 'ArrowDown' || e.key === 'ArrowRight'){ e.preventDefault(); show(k + 1); btns[k].focus(); } if(e.key === 'ArrowUp' || e.key === 'ArrowLeft'){ e.preventDefault(); show(k - 1); btns[k].focus(); } });
  root.addEventListener('pointerenter', () => { paused = true; root.classList.add('hold'); clearTimeout(timer); });
  root.addEventListener('pointerleave', () => { paused = false; root.classList.remove('hold'); schedule(); });
  root.addEventListener('focusin', () => { paused = true; root.classList.add('hold'); clearTimeout(timer); });
  root.addEventListener('focusout', e => { if(!root.contains(e.relatedTarget)){ paused = false; root.classList.remove('hold'); schedule(); } });
  new IntersectionObserver(es => es.forEach(e => { const was = seen; seen = e.isIntersecting; if(seen && !was) show(k); if(!seen) clearTimeout(timer); }), { threshold:0.35 }).observe(root);
}

/* Etherea: the user flow, rebuilt from Laura's wireframes. Each phone pops in along the path a visitor takes,
   the connectors draw themselves between them, and the notes fade in beside the screens they describe. */
const pjUserFlow = () => {
  const E = DATA.eth, OX = 360, OY = 345, W = 1150, H = 805, pc = (v, t) => (v / t * 100).toFixed(3) + '%';
  const phones = [['home', 721, 382, .2], ['tutorial', 1014, 382, .7], ['explore', 422, 546, 1.5], ['camera', 723, 546, 2], ['create', 422, 744, 2.4], ['createar', 723, 744, 2.8], ['plan', 1216, 744, 3.3], ['view', 422, 963, 3.7], ['map', 1224, 963, 4.1]];
  const labels = [['Home', 843, 368, .2], ['Tutorial', 1135, 368, .7], ['Explore', 547, 532, 1.5], ['Create', 545, 730, 2.4], ['View', 540, 948, 3.7], ['Map', 1345, 948, 4.1], ['Change to AR mode', 770, 730, 2.8]];
  const notes = [['End of the video', 987, 406, 54, 1.1, 'c'], ['When the AR target is found', 693, 606, 60, 2, 'c'], ['Go to the Etherea pedestal to start creating', 693, 800, 60, 2.6, 'c'],
    ['Touch the item that appears on screen to pick it up.', 1016, 612, 220, 2.3], ['Inventory of collected items.', 1016, 651, 220, 2.4],
    ['Touch one side of a cube to add a new one.', 1018, 772, 180, 3.0], ['Load an old piece.', 1018, 799, 180, 3.1], ['Delete a cube.', 1018, 818, 180, 3.2], ['Touch to change item.', 1018, 850, 180, 3.3],
    ['To see your artwork, approach the Etherea pedestal or project it on the back of the Etherea card.', 716, 1008, 180, 3.9]];
  const lines = [
    [1.2, 'M362 48 H13 V793 H682 V687 H858', 'M850 681 L862 687 L850 693'],
    [1.3, 'M13 260 H58', 'M50 254 L62 260 L50 266'], [2.2, 'M13 458 H58', 'M50 452 L62 458 L50 464'], [3.5, 'M13 683 H58', 'M50 677 L62 683 L50 689'],
    [1.7, 'M257 202 V110 H357', 'M349 104 L361 110 L349 116'],
    [.5, 'M483 125 H650', 'M642 119 L654 125 L642 131'], [1, 'M655 72 H604', 'M612 66 L600 72 L612 78'],
    [1.8, 'M303 298 H359', 'M351 292 L363 298 L351 304'], [2.6, 'M303 497 H359', 'M351 491 L363 497 L351 503'],
    [3, 'M401 472 V539 H895 V524', 'M889 532 L895 520 L901 532']];
  return `<figure class="pj-uflow" role="img" aria-label="User flow: the home screen opens a video tutorial; Explore turns on the camera, and when an AR target is found you touch the item to pick it up; Create starts at the Etherea pedestal, where you add, load or delete cubes in AR or plan view; View shows your artwork on the pedestal or the back of the Etherea card; Map shows the La Tertulia Museum.">
    <figcaption><b>User flow</b><span>Wireframes · first steps of our app</span></figcaption>
    <div class="pj-uflow-stage">
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${lines.map(([d, p, h]) => `<g style="--d:${d}s"><path class="pf-line" d="${p}" pathLength="1"/><path class="pf-run" d="${p}" pathLength="1"/><path class="pf-head" d="${h}"/></g>`).join('')}</svg>
      ${phones.map(([k, x, y, d]) => `<img loading="lazy" decoding="async" class="uf-phone" src="${E['uf_' + k]}" alt="" style="left:${pc(x - OX, W)};top:${pc(y - OY, H)};width:${pc(241, W)};--d:${d}s">`).join('')}
      ${labels.map(([t, x, y, d]) => `<span class="uf-label" style="left:${pc(x - OX, W)};top:${pc(y - OY, H)};--d:${d}s">${t}</span>`).join('')}
      ${notes.map(([t, x, y, w, d, c]) => `<span class="uf-note${c ? ' c' : ''}" style="left:${pc(x - OX, W)};top:${pc(y - OY, H)};width:${pc(w, W)};--d:${d}s">${t}</span>`).join('')}
    </div></figure>`;
};
/* Etherea: the final screens, shown one at a time in a frame that plays through them; the tabs underneath pick one */
const ETH_SCREENS = [['uHome', 'Home', 'How to use Etherea'], ['uMenu', 'Menu', 'Explore, create, gallery and map'], ['uExplore', 'Explore', 'Scan the posters around La Tertulia'], ['uExplore2', 'Explore', 'Cubes collected and the mini map'],
  ['uWork', 'Create', 'The workspace and its tools'], ['uGallery', 'Gallery', 'Every artwork you have made'], ['uMap', 'Map', 'Find your way around the museum']];
const pjScreens = () => `<div class="pj-screens" data-i="0">
    <div class="pj-screens-head"><b>Screen designs</b><span>The app interface and its main screens</span></div>
    <div class="pj-screens-stage">${ETH_SCREENS.map(([k, t, d], i) => `<img loading="lazy" decoding="async" src="${DATA.eth['uf_' + k]}" alt="${t}: ${d}" class="${i ? '' : 'on'}">`).join('')}<div class="pj-screens-cap"><b>${ETH_SCREENS[0][1]}</b><span>${ETH_SCREENS[0][2]}</span></div></div>
    <div class="pj-screens-tabs" role="tablist" aria-label="Screens">${ETH_SCREENS.map(([k, t], i) => `<button type="button" role="tab" aria-selected="${!i}" data-i="${i}"><img loading="lazy" decoding="async" src="${DATA.eth['uf_' + k]}" alt=""><span>${t}</span><i></i></button>`).join('')}</div>
  </div>`;
function initScreens(sec){
  const root = sec.querySelector('.pj-screens'); if(!root) return;
  const imgs = [...root.querySelectorAll('.pj-screens-stage > img')], tabs = [...root.querySelectorAll('.pj-screens-tabs button')], cap = root.querySelector('.pj-screens-cap');
  let i = 0, t = 0, seen = false, hold = false;
  const show = n => { i = (n + imgs.length) % imgs.length;
    imgs.forEach((im, k) => im.classList.toggle('on', k === i)); tabs.forEach((b, k) => b.setAttribute('aria-selected', k === i));
    cap.innerHTML = `<b>${ETH_SCREENS[i][1]}</b><span>${ETH_SCREENS[i][2]}</span>`; root.classList.remove('play'); void root.offsetWidth; root.classList.add('play'); go(); };
  const go = () => { clearTimeout(t); if(seen && !hold && !pjReduce) t = setTimeout(() => show(i + 1), 3400); };
  tabs.forEach((b, k) => b.addEventListener('click', () => show(k)));
  root.addEventListener('pointerenter', () => { hold = true; root.classList.add('hold'); clearTimeout(t); });
  root.addEventListener('pointerleave', () => { hold = false; root.classList.remove('hold'); go(); });
  new IntersectionObserver(es => es.forEach(e => { const was = seen; seen = e.isIntersecting; if(seen && !was) show(i); if(!seen) clearTimeout(t); }), { threshold:0.35 }).observe(root);
}
/* Etherea: cube design. The three textures wipe in; each strip splits into two squares, which gives the six faces
   of a turning cube. Every few seconds the faces swap and turn, to show how many different cubes the set can make. */
const pjCube = () => { const E = DATA.eth;
  return `<div class="pj-cube">
    <div class="pj-screens-head"><b>Cube design</b><span>Infinite combinations</span></div>
    <div class="pj-cube-body">
      <div class="pj-cube-tex">${[0, 1, 2].map(i => `<figure style="--d:${.2 + i * .25}s"><img loading="lazy" decoding="async" src="${E['tex' + i]}" alt="Cube texture ${i + 1}"><i></i></figure>`).join('')}</div>
      <div class="pj-cube-stage" aria-hidden="true"><div class="pj-cube-3d">${['f', 'b', 'r', 'l', 't', 'u'].map(s => `<div class="cf cf-${s}"></div>`).join('')}</div><div class="pj-cube-shadow"></div></div>
      <div class="pj-cube-txt"><p>Each target, or station, gave visitors a digital cube. Every cube had its own texture, so people could combine them in countless ways and end up with a digital sculpture that was theirs alone.</p>
        <button type="button" class="pj-cube-btn">Shuffle the faces</button><small class="pj-cube-n">Combination 1</small></div>
    </div></div>`; };
function initCube(sec){
  const root = sec.querySelector('.pj-cube'); if(!root) return;
  const faces = [...root.querySelectorAll('.cf')], btn = root.querySelector('.pj-cube-btn'), n = root.querySelector('.pj-cube-n'), E = DATA.eth;
  let count = 0, t = 0, seen = false;
  const set = (f, k) => { const tex = k >> 1, half = k & 1, rot = (Math.random() * 4 | 0) * 90;
    f.style.setProperty('--img', `url("${new URL(E['tex' + tex], document.baseURI).href}")`); f.style.setProperty('--pos', half ? '0 100%' : '0 0'); f.style.setProperty('--rot', rot + 'deg'); };
  faces.forEach((f, i) => set(f, i));
  const shuffle = () => { count++; n.textContent = 'Combination ' + (count + 1);
    faces.forEach((f, i) => setTimeout(() => { f.classList.remove('swap'); void f.offsetWidth; f.classList.add('swap'); setTimeout(() => set(f, Math.random() * 6 | 0), 220); }, i * 70)); go(); };
  const go = () => { clearTimeout(t); if(seen && !pjReduce) t = setTimeout(shuffle, 2800); };
  btn.addEventListener('click', shuffle);
  new IntersectionObserver(es => es.forEach(e => { seen = e.isIntersecting; seen ? go() : clearTimeout(t); }), { threshold:0.3 }).observe(root);
}
/* Etherea: the identity applied — posters, card, standing poster and the app — revealed one after another */
const ETH_MOCKS = [['mk_wall', 'Posters', 'How to play, the projection pedestal and the project, on the museum wall', 'w'], ['mk_card', 'Business card', 'Explore the art of the future'],
  ['mk_poster', 'Poster', 'The Etherea type, turned around a square'], ['mk_phones', 'The app', 'Start screen and the cube workspace']];
const pjMockups = () => `<div class="pj-mocks">
    <div class="pj-screens-head"><b>Mockups</b><span>The identity out in the world</span></div>
    <div class="pj-mocks-grid">${ETH_MOCKS.map(([k, t, d, w], i) => `<figure class="${w || ''}" style="--d:${.15 + i * .22}s"><div><img src="${DATA.eth[k]}" alt="${t}: ${d}" loading="lazy"></div><figcaption><b>${t}</b><span>${d}</span></figcaption></figure>`).join('')}</div>
  </div>`;
/* Cook Book: what we learned about how young adults eat. The findings spark out of the lunch-time scene one by one,
   then the study's conclusion leads, arrow by arrow, to the health risks. */
const CB_FIND = [
  [225, 92, 290, 'More and more parents buy frozen food for teens just to heat it up and have a fast, problem-free meal.', [375, 235, 376, 283]],
  [530, 205, 290, 'Young people even believe that putting a pizza in the oven or making ramen is actually cooking.', [475, 337, 520, 310]],
  [635, 405, 300, 'They eat anything when they get home, heating up or ordering food to their taste. Many confess they order over the phone, usually fast food.', [557, 490, 617, 488]],
  [585, 665, 230, 'College students have no fixed eating times.', [552, 622, 577, 650]],
  [250, 715, 250, 'They also think physical exercise makes up for the ravages of a fast-food diet.', [375, 655, 376, 700]]];
const pjCookResearch = () => {
  const P_ = (x, y, w, extra = '') => `left:${x / 17.2}%;top:${y / 9.62}%;width:${w / 17.2}%;${extra}`;
  return `<div class="pj-cbr">
    <div class="pj-screens-head"><b>What we found</b><span>Literature review, confirmed by our survey</span></div>
    <div class="cbr-stage">
      <svg class="cbr-lines" viewBox="0 0 1720 962" aria-hidden="true">
        ${CB_FIND.map(([, , , , l], i) => `<line x1="${l[0]}" y1="${l[1]}" x2="${l[2]}" y2="${l[3]}" pathLength="1" style="--d:${.5 + i * .35}s"/>`).join('')}
        <g class="cbr-arw" style="--d:3s"><path d="M958 450H1006M990 434l16 16-16 16" pathLength="1"/></g>
        <g class="cbr-arw" style="--d:3.7s"><path d="M1337 513V560M1321 544l16 16 16-16" pathLength="1"/></g>
      </svg>
      <img loading="lazy" decoding="async" class="cbr-ill" src="${DATA.eth.cb_ill}" alt="A student eating takeout noodles at a laptop, under a speech bubble that says Lunch time" style="${P_(80, 300, 465)}">
      ${CB_FIND.map(([x, y, w, t], i) => `<p class="cbr-f cbr-find" style="${P_(x, y, w)}--d:${.75 + i * .35}s">${t}</p>`).join('')}
      <div class="cbr-study" style="--d:2.4s"><p>Young people increasingly say they don't know how to cook. A British study published in the Journal of Public Health, which interviewed several dozen people aged 16 to 25, concluded:</p></div>
      <p class="cbr-f cbr-t" style="${P_(1050, 398, 560)}--d:3.35s">Fast food is an easy, cheap, fast and tasty option for them, yet bad eating habits carry many health risks.</p>
      <svg class="cbr-warn" viewBox="0 0 380 350" style="${P_(895, 515, 380)}--d:4.05s" aria-hidden="true"><path d="M157 18c14-20 34-20 48 2l158 250c12 20 4 38-20 41L44 340c-26 3-38-14-27-37z" fill="#f6d6a2"/><path d="M146 103l50-5-6 135-34 3z M163 252l40-4 4 50-40 4z" fill="#8f8e9c"/></svg>
      <p class="cbr-f cbr-risk cbr-r1" style="${P_(1130, 590, 500)}--d:4.6s">A poor diet can lead to a lack of fiber, vitamins and minerals, antioxidant plant substances and anti-inflammatory fatty acids (such as fish omega-3s), and an excess of "empty" calories, like refined carbohydrates, sugars, and saturated and trans fats.</p>
      <p class="cbr-f cbr-risk cbr-r2" style="${P_(1150, 790, 450)}--d:5s"><b>This can increase the risk of obesity and chronic diseases.</b></p>
      <p class="cbr-f cbr-src" style="--d:5.4s">Source: Journal of Public Health</p>
    </div></div>`; };
/* Cook Book: the design question, the goals and the target user */
const CB_GOALS = ['Access different types of recipes, sorted by cuisine.', 'Learn a full recipe, step by step.',
  'Learn through recipes that teach cooking gradually, by level of difficulty.', 'Have all the information about each recipe, its process and its nutritional values: calories, preparation time, difficulty, ingredients and more.'];
const pjCookDefine = () => { let w = 0;
  const q = 'How might we motivate college students to improve their health while learning how to cook nutritious food at home?';
  return `<div class="pj-cbd">
    <div class="cbd-main">
      <h3 class="cbd-q">${q.split(' ').map(t => `<span style="--d:${.15 + (w++) * .05}s">${t}</span>`).join(' ')}</h3>
      <div class="cbd-box">
        <div class="cbd-goals"><b class="cbd-tag">Goals</b><ul>${CB_GOALS.map((g, i) => `<li style="--d:${1.2 + i * .3}s"><i aria-hidden="true"></i>Users must ${g.charAt(0).toLowerCase() + g.slice(1)}</li>`).join('')}</ul></div>
        <div class="cbd-target"><dl>${[['Age range', '16 to 25'], ['Education level', 'High school / higher education'], ['Tech comfort', 'Minimal knowledge of smartphone use']].map(([k, v], i) => `<div style="--d:${2.5 + i * .2}s"><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><b class="cbd-tag">Target</b></div>
      </div>
    </div>
    <div class="cbd-art" aria-hidden="true"><img loading="lazy" decoding="async" src="${DATA.eth.cb_food}" alt=""></div>
  </div>`; };
/* Cook Book: our questionnaire, with the results drawn as charts that fill in */
const pjCookSurvey = () => {
  const rows = [['Process', 'We made a survey in Google Forms and shared the link with college students, from those just starting college to graduate students.'],
    ['Location & time', 'An online survey that took only 15 minutes to answer, sent to the target audience in the evening. Three people answered it face to face.'],
    ['Audience', 'College students between 17 and 25 years old'], ['Sample', '15 college students (12 online and 3 face to face)']];
  const bars = [[1, 2, '16.7%'], [2, 4, '33.3%'], [3, 4, '33.3%'], [4, 2, '16.7%'], [5, 0, '0%']];
  return `<div class="pj-cbq">
    <div class="pj-screens-head"><b>Questionnaires</b><span>What college students told us</span></div>
    <div class="cbq-body">
      <div class="cbq-art"><img loading="lazy" decoding="async" src="${DATA.eth.cb_qill}" alt="A student answering a survey at a computer, with a cat on the desk"></div>
      <div class="cbq-table">
        ${rows.map(([k, v], i) => `<div class="cbq-row" style="--d:${.3 + i * .2}s"><b>${k}</b><p>${v}</p></div>`).join('')}
        <div class="cbq-res" style="--d:1.2s"><b>Answers & results</b>
          <div class="cbq-res-grid">
            <figure class="cbq-notes"><img loading="lazy" decoding="async" src="${DATA.eth.cb_notes}" alt="A wall of orange sticky notes sorting the survey answers"><figcaption>Sorting the answers</figcaption></figure>
            <figure class="cbq-chart"><figcaption>Do you cook? <small>12 answers</small></figcaption>
              <div class="cbq-pie-wrap"><svg class="cbq-pie" viewBox="0 0 42 42" aria-hidden="true"><circle r="15.915" cx="21" cy="21" class="cbq-no"/><circle r="15.915" cx="21" cy="21" class="cbq-yes"/></svg>
              <ul><li><i style="background:#3c6fc4"></i>Yes <b>41.7%</b></li><li><i style="background:#e0452a"></i>No <b>58.3%</b></li></ul></div></figure>
            <figure class="cbq-chart"><figcaption>How much do you cook? <small>1 = very little, 5 = a lot</small></figcaption>
              <div class="cbq-bars">${bars.map(([n, v, pc], i) => `<div style="--h:${v / 4};--bd:${1.8 + i * .12}s"><span>${pc}</span><i></i><em>${n}</em></div>`).join('')}</div></figure>
          </div></div>
      </div>
    </div></div>`; };
/* Cook Book: user personas — switch between them; the sliders and motivation bars fill in each time */
const CB_PERSONAS = [
  { name:'Andrea', img:'cb_andrea', facts:[['Age', '24'], ['Occupation', 'Film and television graduate student'], ['Income', 'Moderate, part-time job'], ['Education', 'Bachelor\'s degree in film'], ['Location', 'Savannah, Georgia']],
    traits:[.77, .36, .83, .65], motiv:[.94, .45, .92, .27, .39],
    bg:'Andrea is a graduate student studying film and television. She knows the basics of cooking. She lives alone and cooks to get through the day and stay healthy, making one or two meals at home at least three times a week and eating out or having leftovers the rest of the time. Between classes, filming and her part-time job, she rarely has time to cook every day, so she eats out or cooks in bulk for the whole week. She isn\'t an expert but likes trying new recipes she sees on Tasty, although not all of them turn out well. She prefers cooking because buying ingredients is cheaper than eating out. She is allergic to peanuts and gluten.',
    why:'Recipes sorted by difficulty, ingredients, time and average cost give Andrea plenty of options for exactly what she needs. When school leaves her little time, she can find nutritious recipes that are quick to make. The app also gives her coupon points she can use later.',
    goals:['Find recipes that are quick to prepare and save her money.', 'Have the measurements to cook in bulk for several days.', 'Try new recipes that suit her taste and avoid her allergies.'],
    frus:['Eating the same thing all the time.', 'Grocery shopping.', 'Allergies to peanuts and gluten.'] },
  { name:'Sam', img:'cb_sam', facts:[['Age', '18'], ['Occupation', 'College freshman, new cook'], ['Income', 'None, his parents support him'], ['Education', 'High school']],
    traits:[.33, .78, .39, .27], motiv:[.92, .17, .51, .89, .78],
    bg:'Sam just left his parents\' house to start college. He has no idea how to cook, since his mom always did it. He believes putting a pizza in the oven is cooking, and he orders food, eats at the cafeteria or eats frozen meals. He eats poorly and has gained weight since starting college. He gets closest to cooking when friends or roommates cook and include him. Even when he wants to cook, he doesn\'t know what to make or where to start. He rarely buys fresh food because it goes bad fast and he doesn\'t want to go to the store often. For him, cooking and grocery shopping are time-consuming chores, and school and entertainment come first.',
    why:'Recipes are sorted by difficulty, and the more Sam uses the app and learns, the more recipes with harder techniques unlock, from basic to difficult. Since cooking with friends motivates him, the app can offer group challenges, and winning points, coupons and good feedback help him gain confidence in the kitchen little by little.',
    goals:['Have a good time with friends and beat them at cooking.', 'Graduate from college.', 'Lose some weight.', 'Feel more confident cooking.'],
    frus:['Grocery shopping is a long, boring chore.', 'He is scared of the kitchen and doesn\'t know where to start.', 'None of the apps out there teaches him at his level.'] }];
const CB_TRAITS = [['Introvert', 'Extrovert'], ['Thinking', 'Feeling'], ['Sensing', 'Intuition'], ['Judging', 'Perceiving']];
const CB_MOTIV = ['Incentive', 'Fear', 'Growth', 'Power', 'Social'];
const pjPersona = (q, on) => `<article class="cbp-card${on ? ' on' : ''}" aria-hidden="${!on}">
    <header><h4>${q.name}</h4></header>
    <div class="cbp-grid">
      <div class="cbp-side"><img loading="lazy" decoding="async" src="${DATA.eth[q.img]}" alt="Photo representing ${q.name}"><dl>${q.facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
        <h5>Personality</h5>${CB_TRAITS.map(([a, b], i) => `<div class="cbp-trait" style="--v:${q.traits[i]};--d:${.3 + i * .1}s"><span>${a}</span><span>${b}</span><i><b></b></i></div>`).join('')}</div>
      <div class="cbp-mid"><h5>Background</h5><p>${q.bg}</p><h5>Why Cook Book</h5><p>${q.why}</p></div>
      <div class="cbp-side"><h5>Goals</h5><ul>${q.goals.map(g => `<li>${g}</li>`).join('')}</ul><h5>Frustrations</h5><ul>${q.frus.map(g => `<li>${g}</li>`).join('')}</ul>
        <h5>Motivation</h5>${CB_MOTIV.map((m, i) => `<div class="cbp-mot" style="--v:${q.motiv[i]};--d:${.4 + i * .1}s"><span>${m}</span><i><b></b></i></div>`).join('')}</div>
    </div></article>`;
const pjCookPersonas = () => `<div class="pj-cbp">
    <div class="pj-screens-head"><b>User personas</b><span>Who we designed for</span></div>
    <div class="cbp-tabs" role="tablist">${CB_PERSONAS.map((q, i) => `<button type="button" role="tab" aria-selected="${!i}" data-i="${i}"><img loading="lazy" decoding="async" src="${DATA.eth[q.img]}" alt="">${q.name}</button>`).join('')}</div>
    <div class="cbp-stack">${CB_PERSONAS.map((q, i) => pjPersona(q, !i)).join('')}</div>
  </div>`;
function initPersonas(sec){
  const root = sec.querySelector('.pj-cbp'); if(!root) return;
  const tabs = [...root.querySelectorAll('.cbp-tabs button')], cards = [...root.querySelectorAll('.cbp-card')];
  tabs.forEach((t, i) => t.addEventListener('click', () => { tabs.forEach((x, k) => x.setAttribute('aria-selected', k === i));
    cards.forEach((c, k) => { c.classList.toggle('on', k === i); c.setAttribute('aria-hidden', k !== i); }); }));
}
/* Cook Book: user flow, sketches and paper prototype, initial wireframes. Click any of them to see it large. */
const pjCookProto = () => `
  ${pjCookFlow()}
  <div class="cbx cbx-sketch"><div class="pj-screens-head"><b>Sketches and paper prototype</b><span>Testing the structure on paper</span></div>
    <div class="cbx-sk-grid">
      <button type="button" class="cbx-zoom cbx-photo" data-lb="cb_sketch" aria-label="Enlarge the photo"><img loading="lazy" decoding="async" src="${DATA.eth.cb_sketch}" alt="Laura testing the paper prototype on the floor, pointing at a sketched screen"></button>
      <button type="button" class="cbx-zoom cbx-wall" data-lb="cb_wall" aria-label="Enlarge the paper prototype"><img loading="lazy" decoding="async" src="${DATA.eth.cb_wall}" alt="The full set of hand-drawn paper prototype screens laid out on the floor"><span class="cbx-hint">Click to enlarge</span></button>
    </div></div>
  ${pjCookWire()}
  ${pjMarvel('23af689g', 'Cook Book wireframe prototype')}`;
document.addEventListener('click', e => { const b = e.target.closest('[data-lb]'); if(!b) return;
  $('#lbImg').src = DATA.eth[b.dataset.lb]; $('#lbImg').alt = b.querySelector('img').alt; $('#lightbox').classList.add('show'); });
/* Cook Book: usability tests and the five pieces of feedback, as speech bubbles that pop up one by one */
const CB_FEED = [['ux', 'high', 'Explain the basics', 'New users found it difficult to understand some of the app\'s functions, such as the difference between experience points and coupon points. Introductory screens or tutorials could help explain the basic features and guide users through the experience.'],
  ['ux', 'high', 'Personalize the search', 'Users wanted more control over their food searches. Additional filters for calories, ingredients, cost, difficulty, and cooking time could make it easier to find suitable recipes. Organizing results into categories and offering personalized recommendations could further improve the experience.'],
  ['ux', 'med', 'Build on the competition', 'The competitive features were among the most interesting aspects of the app. Users suggested separating challenges from the social feed, introducing individual and group challenges, and adding leaderboards to encourage friendly competition.'],
  ['ux', 'med', 'Hands-free cooking', 'Voice commands could allow users to navigate recipes and control the app while cooking. Users could also submit photos or videos as proof of completing a recipe, with a verification system to help ensure the content is authentic.'],
  ['ui', 'low', 'Polish the details', 'Some smaller design improvements were also identified, including refining the progress bar, using more recognizable checkboxes, improving button visibility, and making certain labels clearer.']];
const CB_GOOD = [['Learning through play', 'Users enjoyed the game-like approach to learning how to cook. Levels and missions made the process feel more fun and less intimidating for beginners.'],
  ['Progression and achievement', 'The gradual progression through recipes gave users a sense of achievement, allowing them to develop their cooking skills as they advanced.'],
  ['Friendly competition', 'Users liked being able to compete with friends through challenges, adding a social element that made the experience more engaging.'],
  ['Cooking together', 'The possibility of collaborating with friends and completing group challenges made cooking feel like a shared activity rather than an individual task.'],
  ['Real-life rewards', 'Users loved earning points through cooking that could be redeemed for discounts on groceries and cooking utensils, giving them a tangible incentive to keep learning.']];
const CB_GOOD_IC = ['<path d="M6 9h12a3 3 0 0 1 3 3v2a3 3 0 0 1-5.4 1.8L14.5 14h-5l-1.1 1.8A3 3 0 0 1 3 14v-2a3 3 0 0 1 3-3zM8 11v3M6.5 12.5h3M16 12h.01M18 13.5h.01" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  '<path d="M4 20h4v-6H4zM10 20h4V9h-4zM16 20h4V4h-4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  '<path d="M8 4h8v4a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 3M16 6h3a3 3 0 0 1-3 3M12 12v4M9 20h6M10 16h4v4h-4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  '<path d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 11a2.5 2.5 0 1 0 0-5M18 14c1.8.6 3 2.3 3 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  '<path d="M4 8h16v4H4zM5 12h14v8H5zM12 8v12M12 8c-1.5-3-5-3-5-1s3 1 5 1c2 0 5 1 5-1s-3.5-2-5 1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'];
const pjCookTest = () => `<div class="cbx pj-cbt">
    <div class="cbt-top">
      <div class="cbt-art"><img loading="lazy" decoding="async" src="${DATA.eth.cb_test}" alt="A student talking to a participant on a video call"><img loading="lazy" decoding="async" class="cbt-zoom" src="${DATA.eth.cb_zoom}" alt="Screenshot of a usability test on Zoom, with Laura and a participant"></div>
      <dl class="cbt-facts">${[['Sessions', '5 usability tests'], ['Format', 'One by one, over Zoom'], ['Participants', 'College students'], ['Prototype', 'Clickable wireframes']].map(([k, v], i) => `<div style="--d:${.3 + i * .15}s"><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    </div>
    <h4 class="pj-sub"><i>2</i>What users appreciated</h4>
    <ul class="cbt-good">${CB_GOOD.map(([h, t], i) => `<li style="--d:${.8 + i * .2}s"><span class="cbt-good-ic" aria-hidden="true"><svg viewBox="0 0 24 24">${CB_GOOD_IC[i]}</svg></span><div><h5>${h}</h5><p>${t}</p></div></li>`).join('')}</ul>
    <h4 class="pj-sub"><i>3</i>Opportunities for improvement</h4>
    <div class="cbt-key"><span><i class="cbt-dot cbt-p-high"></i>High priority</span><span><i class="cbt-dot cbt-p-med"></i>Medium</span><span><i class="cbt-dot cbt-p-low"></i>Low</span>
      <span class="cbt-key-sep"></span><span><b class="cbt-tag">UX</b>Reviewing the experience</span><span><b class="cbt-tag">UI</b>Interface corrections</span></div>
    <ul class="cbt-good cbt-fix">${CB_FEED.map(([c, pr, h, t], i) => `<li class="cbt-p-${pr}" style="--d:${.8 + i * .2}s"><span class="cbt-good-ic" aria-hidden="true">${i + 1}</span><div><h5>${h}<span class="cbt-chips"><b class="cbt-tag">${c.toUpperCase()}</b><em>${{ high:'High priority', med:'Medium priority', low:'Low priority' }[pr]}</em></span></h5><p>${t}</p></div></li>`).join('')}</ul>
  </div>`;
/* TCPA: the AR research as counters that run up, and the project boards in moving windows */
const pjTcStats = () => `<div class="cbx tc-stats">
    ${[[95, 'increase in visual attention'], [70, 'uplift in memory encoding'], [80, 'more information retained']].map(([n, t], i) => `<div class="tc-stat" style="--d:${.2 + i * .25}s"><b data-n="${n}">0</b><span>%</span><p>${t}</p></div>`).join('')}
    <p class="tc-src">Source: Neuro-Insight and Zappar</p></div><p class="tc-after">These findings suggested an opportunity to move beyond passive instruction and make technical training more visual, interactive, and memorable.</p>`;
const pjTcShip = () => `<div class="cbx tc-ship"><div class="tc-ship-ph"><img loading="lazy" decoding="async" src="${DATA.eth.tc_phone}" alt="The TCPA app splash screen on a phone: TCPA Pipe and Products, slide to begin"></div>
    <div class="tc-ship-txt"><p><b>A first in the concrete pipe industry</b></p><a class="tc-play" href="https://play.google.com/store/apps/details?id=com.AIS.TCPA.PipeComparison&amp;hl=es_419" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3.5v17l9-8.5z" fill="#34a853"/><path d="M5 3.5l9 8.5 3-2.8-10.6-6z" fill="#4285f4"/><path d="M5 20.5l9-8.5 3 2.8-10.6 6z" fill="#ea4335"/><path d="M17 9.2l3.2 1.8c.8.5.8 1.5 0 2L17 14.8 14 12z" fill="#fbbc04"/></svg><span><small>Get it on</small>Google Play</span><i aria-hidden="true">↗</i></a></div></div>`;
function initTcStats(sec){ const root = sec.querySelector('.tc-stats'); if(!root) return;
  const io = new IntersectionObserver(es => es.forEach(e => { if(!e.isIntersecting) return; io.disconnect();
    root.querySelectorAll('b[data-n]').forEach((b, i) => { const n = +b.dataset.n, t0 = performance.now() + i * 250;
      const tick = t => { const k = Math.min(1, Math.max(0, (t - t0) / 1400)); b.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))); if(k < 1) requestAnimationFrame(tick); };
      pjReduce ? b.textContent = n : requestAnimationFrame(tick); }); }), { threshold:0.4 }); io.observe(root); }
const pjTcHmw = () => `<div class="pj-split tc-split">${pjText('Problem statement: How might we help engineers better understand the pipe installation process and the differences between concrete and plastic pipes through a clear, engaging, and easy-to-follow training experience?')}</div>`;
const pjTcVideo = () => `<figure class="cbx tc-vid"><div class="tc-vid-phone"><span class="tc-vid-notch" aria-hidden="true"></span>
    <video src="video/tcpa.mp4" poster="video/tcpa.jpg" controls playsinline preload="metadata" aria-label="The final TCPA AR training experience, with voice-over"></video></div>
    <figcaption><b>The final experience</b>The AR construction site in action. Press play to watch with sound.<span class="tc-vid-more">The final experience brought together the interface, 3D models, animations, voice-overs, and interactive AR elements into a guided training tool. The final implementation also evolved beyond the initial UI designs, with refinements to the interface and interactions to better accommodate the AR experience.</span></figcaption></figure>`;
/* Monuks: the "Try it yourself" insert from the notebook, rebuilt so the four steps play in order around the forest */
const MK_STEPS = [['mk_s1', 'Download the Monuks app', 'From Google Play or the App Store'], ['mk_s2', 'Select "Play"', 'Tap the big play button'],
  ['mk_s3', 'Point here', 'Aim the camera at the notebook cover'], ['mk_s4', 'Play!', 'The book turns into a house to defend']];
const pjMkHow = () => `<div class="cbx mk-how"><div class="pj-screens-head"><b>What is Monuks?</b><span>The how-to-play insert in every notebook</span></div>
  <div class="mk-how-stage">
    <p class="mk-what">Monuks is an augmented reality mobile game for Android and iOS, linked to a special marker printed on the covers of Unics notebooks, each with its own design, so you can carry the fun and your ideas wherever you go.</p>
    <ol class="mk-steps">${MK_STEPS.map(([k, t, sub], i) => `<li data-i="${i}" style="--d:${.5 + i * .55}s" tabindex="0" role="button" aria-label="Step ${i + 1}: ${escH(t)}. ${escH(sub)}">
        <div class="mk-card"><img loading="lazy" decoding="async" class="mk-num" src="${DATA.eth['mk_n' + (i + 1)]}" alt=""><span class="mk-pic"><img loading="lazy" decoding="async" src="${DATA.eth['mk_d' + (i + 1)]}" alt=""></span></div>
        <b>${escH(t)}</b><small>${escH(sub)}</small></li>`).join('')}
      <li class="mk-forest"><span class="mk-scan" aria-hidden="true"></span><img loading="lazy" decoding="async" src="${DATA.eth.mk_target}" alt="The target code: purple trees with three monsters, printed on the notebook cover"><b>Target code</b><small>Printed on every notebook cover</small></li></ol>
    <img loading="lazy" decoding="async" class="mk-arrow" src="${DATA.eth.mk_arrow}" alt="" aria-hidden="true">
  </div>
  <div class="mk-ctrl"><button type="button" class="mk-play" aria-pressed="true" aria-label="Pause the walkthrough"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="mk-i-pause" d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path class="mk-i-play" d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg></button>
    <p class="mk-say" aria-live="polite"></p><span class="mk-dots">${MK_STEPS.map((x, i) => `<button type="button" aria-label="Go to step ${i + 1}"><i></i></button>`).join('')}</span></div></div>`;
/* the walkthrough: each step lights up in turn, a dot travels the path between them, the target code is scanned on
   step 3 and comes alive on step 4. Hover or click a step to jump to it; the button pauses the tour. */
const MK_SAY = ['Download Monuks from Google Play or the App Store.', 'Open the app and tap the big play button.', 'Point the camera at the target code on your notebook cover.', 'The notebook turns into a house. Defend it from the monsters!'];
function initMkHow(sec){
  const root = sec.querySelector('.mk-how'); if(!root) return;
  const stage = root.querySelector('.mk-how-stage'), steps = [...root.querySelectorAll('.mk-steps li[data-i]')], dots = [...root.querySelectorAll('.mk-dots button')];
  const say = root.querySelector('.mk-say'), playB = root.querySelector('.mk-play'), arrow = root.querySelector('.mk-arrow'), target = root.querySelector('.mk-forest img');
  let at = -1, t = 0, playing = !pjReduce, seen = false;
  /* the dashed arrow from step 3 always points at the target code, wherever the layout puts the two */
  const aim = () => { const b = stage.getBoundingClientRect(), p = steps[2].querySelector('.mk-pic').getBoundingClientRect(), q = target.getBoundingClientRect();
    const c = steps[2].getBoundingClientRect(), tx = q.left + q.width / 2 - b.left, ty = q.top + q.height / 2 - b.top;
    /* sit in the space between the step 3 card and the target code, on the side facing it */
    const cx = c.left + c.width / 2 - b.left, cy = c.top + c.height / 2 - b.top, dx = tx - cx, dy = ty - cy, d = Math.hypot(dx, dy) || 1;
    const edge = Math.min(c.width / 2 / Math.abs(dx / d || 1e-6), c.height / 2 / Math.abs(dy / d || 1e-6));
    const sx = cx + dx / d * (edge - 26), sy = cy + dy / d * (edge - 26);
    const ang = Math.atan2(ty - sy, tx - sx) * 180 / Math.PI, w = arrow.offsetWidth, h = arrow.offsetHeight;
    arrow.style.transform = `translate(${sx - w / 2}px,${sy - h / 2}px) rotate(${ang + 105}deg)`; };
  const show = i => { at = (i + 4) % 4;
    steps.forEach((s, k) => s.classList.toggle('on', k === at)); dots.forEach((d, k) => d.classList.toggle('on', k === at));
    root.dataset.at = at; say.textContent = MK_SAY[at]; go(); };
  const go = () => { clearTimeout(t); if(playing && seen) t = setTimeout(() => show(at + 1), at === 3 ? 4200 : 3000); };
  const setPlay = v => { playing = v; playB.setAttribute('aria-pressed', v); playB.setAttribute('aria-label', v ? 'Pause the walkthrough' : 'Play the walkthrough'); root.classList.toggle('paused', !v); go(); };
  steps.forEach((s, i) => { s.addEventListener('click', () => { setPlay(false); show(i); });
    s.addEventListener('keydown', e => { if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); setPlay(false); show(i); } });
    s.addEventListener('pointerenter', () => { if(!playing) show(i); }); });
  dots.forEach((d, i) => d.addEventListener('click', () => { setPlay(false); show(i); }));
  playB.addEventListener('click', () => { setPlay(!playing); if(playing) show(at + 1); });
  root.querySelector('.mk-forest').addEventListener('click', () => { setPlay(false); show(2); });
  new ResizeObserver(aim).observe(stage); [arrow, target].forEach(im => im.complete ? aim() : im.addEventListener('load', aim));
  new IntersectionObserver(es => es.forEach(e => { const was = seen; seen = e.isIntersecting; if(seen && !was){ aim(); setTimeout(() => show(at < 0 ? 0 : at), at < 0 ? 2600 : 0); } else if(!seen) clearTimeout(t); }), { threshold:0.35 }).observe(stage);
}
/* Monuks: logo design — sketch, vector, and the logo with the monsters, then the animated logo, type and colours */
const MK_COLS = ['#80c911', '#877186', '#81507e', '#6f4069', '#72a124', '#84c900', '#7b9000', '#618100'];
const pjMkLogo = () => `<div class="cbx mk-logo"><div class="pj-screens-head"><b>Logo Design</b><span>The design team developed the Monuks logo, establishing the visual identity of the product.</span></div>
  <ol class="mk-evo">${[['mkl_sketch', 'Sketch', 'Hand-drawn lettering'], ['mkl_logo', 'Vector', 'Inked, coloured and shaded'], ['mkl_full', 'Final logo', 'With the Monuks and the handle']].map(([k, t, sub], i) => `<li style="--d:${.2 + i * .45}s"><span class="mk-evo-img"><img loading="lazy" decoding="async" src="${DATA.eth[k]}" alt="Monuks logo, ${t.toLowerCase()} stage"></span><b>${t}</b><small>${sub}</small></li>`).join('')}</ol>
  <div class="mk-id">
    <figure class="mk-id-anim"><video src="video/monuks_logo.mp4" autoplay muted loop playsinline aria-label="The animated Monuks logo building itself"></video><figcaption>Animated logo</figcaption></figure>
    <div class="mk-id-type"><h5>Typography</h5><p><b class="mk-f1">Russo One</b><span>Titles</span></p><p><b class="mk-f2">Petita Bold</b><span>Text 1</span></p><p><b class="mk-f3">Petita Medium</b><span>Text 2</span></p><p><b class="mk-f4">PaperCuts</b><span>Complementary</span></p></div>
    <div class="mk-id-cols"><h5>Colour palette</h5><div>${MK_COLS.map((c, i) => `<span style="--c:${c};--d:${1.4 + i * .08}s" title="${c}"><i></i><small>${c}</small></span>`).join('')}</div></div>
  </div></div>`;
/* Monuks: character design — sketches, vectors and 3D models, one stage at a time */
const MK_CHAR = [['sketch', 'Sketches', 'Painted concept sketches', ['mkc_s1', 'mkc_s2', 'mkc_s3', 'mkc_s4']], ['vector', 'Vectors', 'Clean flat versions for print and the app', ['mkc_v1', 'mkc_v2', 'mkc_v3']], ['3d', '3D models', 'Modelled and textured for the AR game', ['mkc_m']]];
const pjMkChar = () => `<div class="cbx mk-char"><div class="pj-screens-head"><b>Character Design</b><span>We designed the game's monsters and characters, giving the virtual world its own visual personality.</span></div>
  <div class="mk-char-tabs" role="tablist">${MK_CHAR.map(([k, t], i) => `<button type="button" role="tab" aria-selected="${!i}" data-i="${i}">${t}</button>`).join('')}</div>
  <div class="mk-char-stage">${MK_CHAR.map(([k, t, sub, imgs], i) => `<div class="mk-char-set mk-cs-${k}${i ? '' : ' on'}" role="tabpanel" aria-label="${t}">
    <div class="mk-char-row">${imgs.map((m, j) => `<img loading="lazy" decoding="async" src="${DATA.eth[m]}" alt="${t}: Monuks character${imgs.length > 1 ? ' ' + (j + 1) : 's'}" style="--j:${j}">`).join('')}</div><p>${sub}</p></div>`).join('')}</div>
</div>`;
function initMkChar(sec){
  const root = sec.querySelector('.mk-char'); if(!root) return;
  const tabs = [...root.querySelectorAll('.mk-char-tabs button')], sets = [...root.querySelectorAll('.mk-char-set')];
  let at = 0, t = 0, seen = false, auto = !pjReduce;
  const show = i => { at = i; tabs.forEach((b, k) => b.setAttribute('aria-selected', k === i)); sets.forEach((s, k) => s.classList.toggle('on', k === i)); go(); };
  const go = () => { clearTimeout(t); if(auto && seen) t = setTimeout(() => show((at + 1) % sets.length), 3600); };
  tabs.forEach((b, i) => b.addEventListener('click', () => { auto = false; show(i); }));
  root.addEventListener('pointerenter', () => clearTimeout(t)); root.addEventListener('pointerleave', go);
  new IntersectionObserver(es => es.forEach(e => { seen = e.isIntersecting; seen ? go() : clearTimeout(t); }), { threshold:0.4 }).observe(root);
}
/* Monuks: game interface kit + screen flow */
const MK_UI = [['Menu', [['gi_back', 'Back'], ['gi_info', 'How to play'], ['gi_play', 'Play'], ['gi_rank', 'Rankings']]],
  ['Powers', [['gi_shoot', 'Shoot'], ['gi_bomb', 'Bomb'], ['gi_run', 'Distract'], ['gi_freeze', 'Freeze']]],
  ['Game info', [['gi_life', 'Life bar'], ['gi_score', 'Score'], ['gi_aim', 'Aim'], ['gi_cont', 'Continue']]]];
const pjMkUI = () => `<div class="cbx mk-ui"><div class="pj-screens-head"><b>Game Interface</b><span>We developed the game interface, including its visual elements and gameplay information, to make the experience intuitive and engaging.</span></div>
  <div class="mk-ui-kit">${MK_UI.map(([g, items], gi) => `<section class="mk-ui-g mk-ui-g${gi}"><h4>${g}</h4><ul>${items.map(([m, t], j) => `<li style="--j:${gi * 4 + j}"><img loading="lazy" decoding="async" src="${DATA.eth[m]}" alt="${t} element"><span>${t}</span></li>`).join('')}</ul></section>`).join('')}</div>
  ${pjMkIcon()}
</div>`;
const MK_ICON = [['Android', 'a', ['Keyline grid', 'Stone shape', 'Final icon']], ['iOS', 'i', ['Keyline grid', 'Rounded square', 'Final icon']]];
const pjMkIcon = () => `<div class="mk-icon"><h4>App icon process</h4><div class="mk-icon-line">${MK_ICON.map(([p, k, steps], r) => `<div class="mk-icon-row"><b>${p}</b><ol>${steps.map((t, j) => `<li style="--j:${r * 3 + j}"><img loading="lazy" decoding="async" src="${DATA.eth['gic_' + k + (j + 1)]}" alt="${p} app icon, step ${j + 1}: ${t}"><span>${t}</span></li>`).join('')}</ol></div>`).join('')}</div></div>`;
const MK_SCR = [['gs_1', 'Home', 'Play, see the rankings or learn how to play'], ['gs_2', 'How to play', 'Shown while loading: aim, shoot, use powers, stay alive'], ['gs_3', 'Gameplay', 'Monsters appear in AR around the scanned target'], ['gs_4', 'Game over', 'Final score and new record']];
const pjMkScr = () => `<div class="cbx mk-scr"><div class="pj-screens-head"><b>Instructions &amp; Screen Design</b><span>We also designed introductory screens explaining what Monuks was and how to play, helping users understand the experience before starting the game.</span></div>
  <div class="mk-scr-phone"><div class="mk-scr-view">${MK_SCR.map(([m, t], i) => `<img loading="lazy" decoding="async" src="${DATA.eth[m]}" alt="Monuks ${t} screen"${i ? '' : ' class="on"'}>`).join('')}</div></div>
  <p class="mk-scr-cap" aria-live="polite"><b>${MK_SCR[0][1]}</b> ${MK_SCR[0][2]}</p>
  <ol class="mk-scr-thumbs">${MK_SCR.map(([m, t], i) => `<li><button type="button" aria-pressed="${!i}" data-i="${i}"><img loading="lazy" decoding="async" src="${DATA.eth[m]}" alt=""><span><i>${i + 1}</i>${t}</span></button></li>`).join('')}</ol>
</div>`;
function initMkScr(sec){
  const root = sec.querySelector('.mk-scr'); if(!root) return;
  const btn = [...root.querySelectorAll('.mk-scr-thumbs button')], big = [...root.querySelectorAll('.mk-scr-view img')], cap = root.querySelector('.mk-scr-cap');
  let at = 0, t = 0, seen = false, auto = !pjReduce;
  const show = i => { at = i; btn.forEach((b, k) => b.setAttribute('aria-pressed', k === i)); big.forEach((g, k) => g.classList.toggle('on', k === i)); cap.innerHTML = `<b>${MK_SCR[i][1]}</b> ${MK_SCR[i][2]}`; go(); };
  const go = () => { clearTimeout(t); if(auto && seen) t = setTimeout(() => show((at + 1) % big.length), 3800); };
  btn.forEach((b, i) => b.addEventListener('click', () => { auto = false; show(i); }));
  root.addEventListener('pointerenter', () => clearTimeout(t)); root.addEventListener('pointerleave', go);
  new IntersectionObserver(es => es.forEach(e => { seen = e.isIntersecting; seen ? go() : clearTimeout(t); }), { threshold:0.4 }).observe(root);
}
/* Monuks: game in action + book design */
const pjMkPlay = () => `<div class="cbx mk-act"><div class="pj-screens-head"><b>Game in Action</b><span>The game incorporated a leaderboard feature that allowed players to compare their scores and compete against each other.</span></div>
  <div class="mk-act-row"><figure><div class="mk-scr-phone"><div class="mk-scr-view"><img loading="lazy" decoding="async" class="on" src="${DATA.eth.gs_3}" alt="Monuks gameplay: monsters around the scanned target, with score and powers"></div></div><figcaption>Every monster hit adds to the score</figcaption></figure>
  <figure><div class="mk-scr-phone"><div class="mk-scr-view"><img loading="lazy" decoding="async" class="on" src="${DATA.eth.gs_4}" alt="Monuks game over screen showing 385 points and a new record"></div></div><figcaption>Beat the top score and set a new record</figcaption></figure></div>
</div>`;
const MK_BOOK = ['bk_f1', 'bk_f2', 'bk_f3', 'bk_p1', 'bk_p2', 'bk_p3'];
const pjMkBook = () => `<div class="cbx mk-book"><div class="pj-screens-head"><b>Book Design</b><span>Finally, we designed the physical book, connecting the everyday academic object with its digital counterpart and bringing the overall product identity together.</span></div>
  <h4>Covers</h4><ul class="mk-book-covers">${MK_BOOK.map((m, i) => `<li style="--i:${i};--r:${(i - 2.5) * 3}deg"><img loading="lazy" decoding="async" src="${DATA.eth[m]}" alt="Monuks notebook cover ${i + 1}"></li>`).join('')}</ul>
  <h4>Inside</h4><div class="mk-book-in"><figure><img loading="lazy" decoding="async" src="${DATA.eth.bk_p5}" alt="Monuks notebook grid paper page"><figcaption>Grid paper pages</figcaption></figure><figure><img loading="lazy" decoding="async" src="${DATA.eth.bk_p6}" alt="Monuks notebook back page with steps to download the app and play"><figcaption>Back page: download the app, aim at the target and play</figcaption></figure></div>
</div>`;
/* Monuks: muted looping clips that play only while on screen */
const mkVid = (k, alt, cls) => `<video class="mk-vid ${cls}" src="video/${k}.mp4" poster="video/${k}.jpg" muted loop playsinline preload="none" aria-label="${alt}"></video>`;
function initMkVids(sec){
  const vs = [...sec.querySelectorAll('video.mk-vid')]; if(!vs.length) return;
  if(pjReduce){ vs.forEach(v => { v.controls = true; }); return; }
  const io = new IntersectionObserver(es => es.forEach(e => { const v = e.target; if(e.isIntersecting){ const p = v.play(); if(p) p.catch(() => {}); } else v.pause(); }), { threshold:0.35 });
  vs.forEach(v => io.observe(v));
}
const MK_AWARDS = [['Most Innovative Project', 'Originality of the concept'], ['Best Management', 'Developing and managing the product as a business']];
const pjMkResults = () => `<div class="cbx mk-res">
  <div class="mk-awards">${MK_AWARDS.map(([t, sub], i) => `<div class="mk-award" style="--i:${i}"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M16 4h16l-4 14h-8z" fill="#a98cb6"/><path d="M20 4h8l-2 14h-4z" fill="#80c911"/><circle cx="24" cy="30" r="13" fill="#f4c542"/><circle cx="24" cy="30" r="9" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/><path d="M24 23.5l2 4.1 4.5.6-3.3 3.1.8 4.5-4-2.2-4 2.2.8-4.5-3.3-3.1 4.5-.6z" fill="#fff"/></svg><div><small>University entrepreneurship competition</small><b>${t}</b><span>${sub}</span></div></div>`).join('')}</div>
</div>`;
/* Monuks: business strategy, from the team's final competition presentation */
const MK_VOTES = [3, 10, 11, 10, 15, 7, 4, 3, 4, 12, 3, 4, 15, 8, 7];
const MK_MONEY = [['Total sales', 5856000], ['Production cost', 3356900], ['Non-operating costs', 325000], ['Net profit', 2174100]];
const pjMkBiz = () => `<div class="cbx mk-biz">
  <div class="mk-biz-grid">
    <section class="mk-biz-card mk-biz-study"><h4>Product study</h4><p>We surveyed <b>34 students</b> on <b>15 cover options</b> to choose which notebooks to produce.</p>
      <ol class="mk-biz-bars" aria-label="Votes per cover option">${MK_VOTES.map((v, i) => `<li style="--v:${v / 15};--i:${i}" class="${v === 15 ? 'mk-hi' : ''}" title="Option ${i + 1}: ${v} votes (${(v / 34 * 100).toFixed(1).replace('.0', '')}%)"><span>${i + 1}</span><i></i></li>`).join('')}</ol>
      <small>Favourite covers: options 5 and 13, chosen by 44% of students</small></section>
    <section class="mk-biz-card mk-biz-money"><h4>Costs &amp; profit</h4>
      <div class="mk-biz-big"><b data-n="390">390</b><span>notebooks</span></div><div class="mk-biz-big"><b data-n="42.7" data-d="1">42.7</b><span>% operating margin</span></div>
      <dl>${MK_MONEY.map(([k, v]) => `<div><dt>${k}</dt><dd>$<span data-n="${v}">${v.toLocaleString('en-US')}</span></dd></div>`).join('')}</dl><small>Figures in Colombian pesos</small></section>
    <section class="mk-biz-card mk-biz-mkt"><h4>Marketing</h4><img loading="lazy" decoding="async" src="${DATA.eth.bz_mkt}" alt="Campaign photos of students posing with Monuks monsters, the notebooks on display and teaser posts">
      <ul><li><b data-n="2000">2,000</b><span>users reached</span></li><li><b data-n="319">319</b><span>likes</span></li><li><b data-n="186">186</b><span>followers</span></li></ul></section>
    <section class="mk-biz-card mk-biz-part"><h4>Partners</h4><p class="mk-biz-k">Sponsors</p><p class="mk-biz-chips"><span>Alexander Alternativas Plásticas</span><span>Valle Bordados</span></p>
      <p class="mk-biz-k">Companies interested in the project</p><p class="mk-biz-chips"><span>Carvajal</span><span>Red Point Office Supplies</span><span>Sinergia</span><span>Fabrifolder S.A.S.</span></p></section>
  </div>
  <div class="mk-biz-tail">${pjText(PJ_PROCESS.monuks.business_tail)}</div>
  ${pjVideo({ id:'mYzPKBiP9dQ', title:'Happy customers playing Monuks', note:'' })}
  <figure class="mk-mosaic mk-mos-biz">
    <img loading="lazy" decoding="async" class="m-team" src="${DATA.eth.bzp_team}" alt="#EquipoMonuks: the team in matching polo shirts beside the product stand">
    ${mkVid('mkv_try', 'Two students playing Monuks on a phone over the notebook', 'm-try')}
    <img loading="lazy" decoding="async" class="m-stand" src="${DATA.eth.bzp_stand}" alt="Team member at the campus sales table with Monuks notebooks">
    <img loading="lazy" decoding="async" class="m-talk" src="${DATA.eth.bzp_talk}" alt="Team members showing the notebooks to a student at the sales table">
    <img loading="lazy" decoding="async" class="m-booth" src="${DATA.eth.bzp_booth}" alt="A student holding the app and a notebook in front of the Monuks booth">
    <img loading="lazy" decoding="async" class="m-booth2" src="${DATA.eth.bzp_booth2}" alt="Two students with Monuks notebooks and the app at the competition booth">
    <figcaption>Presenting and selling Monuks on campus and at the competition fair</figcaption></figure>
  <div class="pj-screens-head mk-kids-head"><b>Beyond university students</b><span>School students and children trying Monuks</span></div>
  <figure class="mk-mosaic mk-mos-res">
    ${mkVid('mkv_school', 'Young school children in uniform pointing a phone at the notebook', 'm-school')}
    ${mkVid('mkv_kids', 'Children playing Monuks on two phones over the notebook', 'm-kids')}
    ${mkVid('mkv_home', 'A boy playing Monuks on a tablet at home', 'm-home')}
    <img loading="lazy" decoding="async" class="m-girl" src="${DATA.eth.rsp_girl}" alt="A school student smiling with a Monuks notebook and the app on her phone">
    <img loading="lazy" decoding="async" class="m-child" src="${DATA.eth.rsp_child}" alt="A child laughing while holding two Monuks notebooks">
  </figure>
</div>`;
function initMkBiz(sec){
  const root = sec.querySelector('.mk-biz'); if(!root || pjReduce) return;
  const nums = [...root.querySelectorAll('[data-n]')];
  const fmt = (el, v) => { const d = +el.dataset.d || 0; el.textContent = d ? v.toFixed(d) : Math.round(v).toLocaleString('en-US'); };
  nums.forEach(el => fmt(el, 0));
  const io = new IntersectionObserver(es => es.forEach(e => { if(!e.isIntersecting) return; io.unobserve(e.target); const el = e.target, to = +el.dataset.n, t0 = performance.now();
    const tick = t => { const k = Math.min(1, (t - t0) / 1400); fmt(el, to * (1 - Math.pow(1 - k, 3))); if(k < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }), { threshold:0.6 });
  nums.forEach(el => io.observe(el));
}
const PJ_IMGS = {}, PJ_FLOW = {}, PJ_SIDE = {}, PJ_PAIR = {}, PJ_TRIO = {};
const PJ_EXTRA = { 'monuks':{ business:() => pjMkBiz(), ship:() => pjMkResults(), prototype:() => pjMkHow() + pjMkLogo() + pjMkChar() + pjMkUI() + pjMkScr() + pjMkPlay() + pjMkBook() },
  'tcpa':{ test:() => pjTcVideo(), research:() => pjTcStats(), define:() => pjTcHmw(),
    prototype:() => pjTcFlow() + pjTour('tc', 'Wireframes', 'Every screen, sketched', 'TCPA wireframes for the splash, options, instructions, AR camera, menu, about, credits, licences and contact screens') + pjTour('tc2', 'Screen designs', 'The final interface', 'TCPA final screen designs: splash, options, AR instructions, the training menu, about, credits, licences, contact and share screens'),
        ship:() => pjTcShip() },
  'cook-book':{ test:() => pjCookTest(), research:() => pjCookResearch() + pjCookSurvey() + pjCookPersonas(), define:() => pjCookDefine(), prototype:() => pjCookProto() }, 'etherea':{ prototype:() => pjUserFlow() + pjScreens() + pjCube() + pjExperience() + pjMockups() } };
/* Cook Book: the cooking apps we studied, one card each */
const CB_APPS = [
  ['app_tender', 'Tender', '#ee5f45', '#fff', 'Quick, playful browsing', 'The "Tinder of the kitchen world". Users swipe through recipes from different places and swipe right to save one to their cookbook, so they can plan meals from anywhere.'],
  ['app_sidechef', 'SideChef', '#ffffff', '#4a4545', 'Step-by-step guidance', 'Over 2,500 recipes from food bloggers and chefs, made to help new cooks whatever their experience. Every recipe has step-by-step instructions, photos, videos, voice commands and timers, and users can share photos of their dishes with the community.'],
  ['app_fng', 'Food Network GO', '#000000', '#e6e6e6', 'Learning from chefs', 'Thousands of recipes, with new ones every month, plus videos from featured chefs and Food Network shows. Users can search by chef or ingredient, add their own notes and substitutions, and convert units.'],
  ['app_yummly', 'Yummly', '#1d1d1d', '#e6e6e6', 'Personalized recommendations', 'Its strength is search: results adapt to each person\'s needs and lifestyle, and the app learns what you like to recommend recipes that suit you. Ingredients go straight to an in-app shopping list.']];
const pjCookApps = () => `<div class="pj-apps">
    <div class="pj-screens-head"><b>Apps we studied</b><span>How others teach people to cook</span></div>
    <div class="pj-apps-row">${CB_APPS.map(([k, name, bg, ink, tag, txt], i) => `<article class="pj-app" style="--bg:${bg};--ink2:${ink};--d:${.15 + i * .2}s">
      <div class="pj-app-art"><img src="${DATA.eth[k]}" alt="${escH(name)} app screens" loading="lazy"></div>
      <div class="pj-app-txt"><h4>${escH(name)}</h4><span class="pj-app-tag">${escH(tag)}</span><p>${escH(txt)}</p></div></article>`).join('')}</div>
  </div>`;
const PJ_DIAGRAM = {
  'cook-book':{ ideate:() => pjCookApps() },
  'etherea':{ ideate:() => pjFlow('Interaction flow', { x:230, y:58, t:'Use Etherea app' }, [
    { x:110, y:170, w:260, h:105, d:.5, t:'Exploration of the museum space through the map in the app.' },
    { x:420, y:170, w:250, h:105, d:.9, t:'Search for and collect the material items (cubes in augmented reality).' },
    { x:715, y:125, w:270, h:200, d:1.3, t:'<span>The items collected in the real space are stored in the app, turned virtual through the targets.</span><hr><span>The work the user creates with the collected pieces is stored too.</span>' },
    { x:1025, y:55, w:165, h:100, d:1.7, t:'A button in the app opens the ArtBoard.' },
    { x:1025, y:180, w:165, h:100, d:2.1, t:'The user creates their artwork by gathering the collected cubes.' },
    { x:1025, y:385, w:165, h:110, d:2.5, t:'The user can interact with the artwork: rotate, zoom, add, delete…' },
    { x:715, y:390, w:270, h:100, d:2.9, t:'Press the button to view the work.' },
    { x:420, y:390, w:250, h:100, d:3.3, t:'The camera detects the target and shows the artwork in augmented reality.' }
  ], [
    { d:.3, p:'M240 80 V160', h:'M233 152 L240 164 L247 152' },
    { d:.7, p:'M370 222 H410', h:'M402 215 L414 222 L402 229' },
    { d:1.1, p:'M670 222 H705', h:'M697 215 L709 222 L697 229' },
    { d:1.5, p:'M985 150 H1003 V105 H1015', h:'M1007 98 L1019 105 L1007 112' },
    { d:1.9, p:'M1025 230 H995', h:'M1003 223 L991 230 L1003 237' },
    { d:2.3, p:'M1107 280 V375', h:'M1100 367 L1107 379 L1114 367' },
    { d:2.7, p:'M850 325 V380', h:'M843 372 L850 384 L857 372' },
    { d:3.1, p:'M715 440 H680', h:'M688 433 L676 440 L688 447' }
  ]) }
};
/* steps that sit side by side on wide screens (columns out of 4) */
const PJ_SPAN = { 'tcpa':{ define:2, ideate:2 }, 'repair':{ build:4, define:4 } };
/* an animated hero in place of the cover image */
const PJ_HERO = { 'monuks':() => `<div class="mk-hero" style="background-image:url(${DATA.eth.mk_bg})" role="img" aria-label="Monuks: the game on a phone, the monsters and the Monuks logo, available on Google Play and the App Store"></div>` };
/* steps a project renames */
/* a smaller line under a step's name */
/* split steps where the first column takes two thirds */
const PJ_SPLIT21 = { 'monuks':['define'] };
const PJ_SUBNAME = { 'monuks':{ brief:'Project Overview', research:'Understanding the Audience', define:'The Product Opportunity', ideate:'From HCI Experiment to Product Concept', prototype:'Designing the Product Experience', build:'Bringing Monuks to Life', business:'Taking the Product to Market' } };
const PJ_RENAME = { 'tcpa':{ test:'Review & Refinement' }, 'monuks':{ research:'Empathize', ship:'Results & Recognition' } };
/* steps a project leaves out */
const PJ_SKIP = { 'cook-book':['build', 'ship'], 'monuks':['test'] };
/* steps a project adds after its own */
const PJ_ADD = { 'cook-book':[['soon', 'Coming soon']], 'monuks':[['business', 'Business Strategy', 'build']] };
const PJ_STEPS = [['brief', 'Brief'], ['research', 'Empathize'], ['define', 'Define'], ['ideate', 'Ideate'], ['prototype', 'Prototype'], ['build', 'Build'], ['test', 'Test'], ['ship', 'Ship']];
const PJ_INFO = {
  'cook-book':{ lede:'Level up your cooking skills with healthy recipes, one step at a time.', role:'UX researcher and UI designer', timeline:'Spring 2022 (personal project)', platform:'Gamified mobile app', tools:'Marvel, Illustrator' }, 'play-ponshot':{ platform:'Game' }, 'tcpa':{ lede:'AR Cement VS. Plastic pipe engineer training program', role:'UX / UI / Product design', timeline:'2022 (Company: Augmented Island)', platform:'Training augmented reality app' },
  'etherea':{ lede:'An augmented reality experience that transforms museum visitors into digital creators.', role:'UX designer and developer', timeline:'Winter 2018 (4-month project)', platform:'Mobile application / Augmented reality', tools:'Unity, Illustrator, After Effects, Vuforia' }, 'repair':{ platform:'Local multiplayer game', timeline:'2020 · Global Game Jam' },
  'horroroid':{ platform:'Two-player game' },
 
  'monuks':{ lede:'An award-winning product that transforms your books into a whole new world.', role:'Product Designer, Game Design & AR Development', timeline:'2017', platform:'Android & iOS | Augmented Reality', tools:'Adobe Illustrator, 3ds Max, Unity, Vuforia' }
};
const PJ_PROCESS = {
  'cook-book':{ soon:'We are working on the next version of Cook Book, bringing in what we learned from the usability tests. The final designs are coming soon.', test_title:'Usability testing', test:'We conducted five individual usability tests with college students over Zoom. Participants explored the prototype using the think-aloud method, sharing their thoughts as they navigated the app. We also asked about their overall experience and which features they found most useful. The feedback revealed five key areas for improvement.', prototype:'We began by sketching ideas and exploring different layouts for the cookbook. We organized the content and mapped out the user flows to define how users would navigate the experience. From there, we created paper prototypes and initial wireframes to test the structure, explore the interactions, and establish the foundation for the final design.', ideate:'We began by researching existing cooking apps to explore how they guide users through recipes, teach cooking techniques, and make the learning process more accessible. This helped us identify different approaches to presenting recipes and engaging beginner cooks.', ideate_after:'From there, we combined ideas and drew inspiration from other fields, particularly game design, to make learning to cook more engaging. We explored ways to gamify the experience, turning cooking into a gradual journey where young people could start with simple recipes, develop their skills, and progressively take on more challenging dishes.', brief:'Many young adults enter college without the knowledge or confidence to prepare their own meals. As they become more independent, many turn to takeout and fast food instead of cooking healthy meals for themselves. This project aims to make cooking more approachable through a collection of accessible recipes that gradually increase in complexity, helping beginners develop their skills, build confidence, and discover an interest in cooking along the way.', research:'We began with a review of existing literature on how young adults eat, and then ran a small survey of our own, which corroborated what the literature described.',
    define:'We turned what we learned into one guiding question, then set the goals the app had to meet and defined who it was for.', build:'An app that teaches recipes step by step, sorted by cuisine and difficulty, with nutrition and prep time on every dish.' },
  'play-ponshot':{ brief:'A fast, fiery ball game built around its characters.', define:'Game rules, story and inspirations, collected in a game design document.', build:'UI and character design for the full concept.' },
  'tcpa':{ build_noimg:true, test:'Throughout development, we reviewed the experience internally and collaborated with AmeriTex engineers and product professionals to refine the application. This process helped ensure that the installation procedures and technical information were clearly communicated and that the experience supported the project\'s training objectives.', test_noimg:true, brief:'AmeriTex and the Texas Concrete Pipe Association (TCPA) wanted an interactive educational tool to train engineers, trade partners, and other industry stakeholders. At Augmented Island Studios, we developed an augmented reality training application that allows users to explore and compare concrete and plastic pipes.',
    research:'Training engineers and industry stakeholders on large-scale infrastructure can be challenging. Traditional formats, such as videos and presentations, may not fully communicate the scale, structure, and differences between materials. Research by Neuro-Insight and Zappar highlighted the potential of augmented reality as a learning tool, reporting:',
    define:'The challenge was to create an accessible training experience that would help engineers and industry stakeholders understand the differences between concrete and plastic pipes through the different stages of pipe installation. Rather than relying on videos or static presentations, the application needed to make technical information easier to visualize, explore, compare and remember.',
    ideate:'We explored how augmented reality could transform pipe installation training into an interactive, hands-on experience. The concept was to recreate a construction site in AR, allowing engineers to explore the installation process from a different perspective. We envisioned a guided experience where users could follow each stage, observe the equipment and procedures involved, and compare concrete and plastic pipes through 3D visualizations and contextual information.',
    prototype:'While the 3D modeling and development teams worked on building the AR prototype in Unity, I was responsible for designing the user experience and interface. I mapped the user flows to define how engineers would navigate the training and move through each stage of pipe installation. I then developed wireframes to establish the screen layouts, information hierarchy, and navigation before translating them into the final UI design. The goal was to create a clear and intuitive interface that complemented the 3D AR experience and made technical information easy to follow.',
    build:'Working closely with AmeriTex engineers and product professionals, our team brought the training experience to life in Unity. We developed an interactive AR construction site where users could follow each stage of the pipe installation process through 3D animations, voice-overs, and on-screen prompts. An interactive menu allowed users to navigate the different stages and explore the procedures in real-time 3D, highlighting the differences between concrete and plastic pipes along the way.',
    ship:'The project was successfully delivered and published on Google Play, making the AR training application available for engineers, contractors, and other industry stakeholders to download and use on their mobile devices. The final product brings together interactive 3D visualizations, narrated instructions, and step-by-step installation modules to make pipe installation methods easier to explore and understand.' },
  'etherea':{ prototype_points:'User flows: How visitors navigate through the experience of the app.\nScreen designs: The app interface and its main screens.\nCube design: Visual development of the collectible materials.\nExperience map: How all the interactions connect the indoor and outdoor museum spaces.', brief:'The project aimed to encourage visitors to explore the outdoor spaces of La Tertulia Museum in Cali, Colombia, which were often overlooked in favour of its indoor exhibitions. The challenge was to create an engaging experience that would motivate visitors to venture outside and interact with the museum\'s surroundings.', define:'Problem statement: Visitors primarily explored indoor exhibitions, overlooking the museum\'s outdoor spaces and displays.\nHypothesis: Creating a treasure-hunt-style experience could encourage visitors to explore the museum\'s outdoor spaces by turning discovery into a fun and engaging activity.', ideate:'We explored how game mechanics could transform the museum into an interactive world. Inspired by games like Pokémon GO and Minecraft, we experimented with world-building, geolocated discovery points, collection mechanics, and exploration-based challenges.\nAfter several brainstorming sessions and creative exercises, we brought the ideas together and pitched the final concept: an AR app that encourages visitors to explore the museum\'s outdoor spaces, scan and collect virtual materials, and return to the exhibition to create their own artwork using the Etherea pedestal. The goal was to transform visitors from passive spectators into active artists while encouraging them to discover the museum beyond its galleries.', prototype:'We worked on translating the concept into an interactive experience by designing the app screens, mapping the user flows, and developing the visual design of the collectible cubes. We also conducted initial trials in Unity to explore and validate the main interactions, including scanning materials, collecting digital elements, and creating artwork at the Etherea pedestal.', research:'We began by exploring the museum\'s objective of encouraging visitors to discover its outdoor exhibition spaces. Through extensive user research and engagement, we identified a key behavioural challenge: visitors primarily focused on the indoor exhibitions, with little awareness of the outdoor displays or motivation to explore beyond the galleries.',
    test:'We tested the experience with users to evaluate how easily they could navigate the journey and interact with its features. Most participants understood the main interactions, found and scanned the materials with ease, and naturally moved between exploration and artwork creation, approaching the experience as a series of game-like missions. Interestingly, some also discovered sculptures in the museum\'s outdoor spaces that they had never noticed before. While users enjoyed creating their own artwork, testing revealed some challenges: the instructions felt too lengthy, the scale of the creation interface made interaction difficult for some, and participants less familiar with technology needed additional guidance.', test_noimg:true,
    ship:'On exhibition day, we set up Etherea at La Tertulia Museum: the posters went up around the museum and the Etherea pedestal was installed. The app was published on the App Store and Google Play, so visitors could install it on their own phones or borrow one of the phones we had ready with the app.', ship_noimg:true,
    build_video:{ id:'rYWoaz7D9Gk', title:'Etherea build' },
    build:'While the design team worked on the visuals, the development team was responsible for bringing Etherea to life using Unity and Vuforia. We developed the AR tracking and interaction systems, implemented the material collection mechanics, and built the artwork creation system within the Etherea pedestal. We also developed a feature to save visitors\' creations and generate personalized cards they could take home as keepsakes.' },
  'repair':{ brief:'Global Game Jam 2020, with the theme "Repair", in a three-person team.', define:'We split the theme into "Re" and "Pair" and made a co-op local multiplayer puzzle game.',
    build:'Players control two halves of one robot, separated by a door, and fix a broken circuit together to become one robot again.' },
  'horroroid':{ brief:'A two-player game about trust.', build:'A girl and a boy take shelter in a house, end up in different rooms, and only one of them can leave before the monster eats the other.',
    test:'Compared a frightening graphic interface with one that shows the same information as numbers, tested with 16 students at ICESI University.' },
  'monuks':{ prototype:'We began developing the visual identity and experience of Monuks, considering both the physical book and its digital counterpart.', ideate_video:{ id:'PIaWLAaz58I', title:'Concept video for Monuks', note:'', start:26, end:67 }, ideate:'The concept evolved from a small augmented reality experiment we had previously developed for an HCI project. Seeing the potential of the interaction, we decided to take the idea further and turn it into a product for university students.\nWe explored ways to make everyday academic objects more interactive and entertaining. This led us to combine a familiar object, a book, with an augmented reality game. Using a mobile device, students could scan the book and see it transform into a virtual house that they had to protect from waves of attacking monsters. By bringing together a familiar physical product and a playful digital experience, we aimed to create something that would stand out from traditional academic essentials.', define:'Opportunity: We identified an opportunity to create an original product for university students by rethinking something they already used in their everyday lives. Rather than developing another conventional academic accessory, we wanted to explore how we could combine a familiar physical product with an interactive experience that would make it more engaging and memorable.\nProblem statement: How might we transform an everyday academic essential into an engaging product that offers university students something beyond its traditional purpose?', research:'As university students ourselves, we started by looking at the environment we knew best: our own campus. Surrounded by students with similar routines and interests, we had a good understanding of the things they used every day. We began thinking about how ordinary academic essentials could become more interesting and engaging, and how we could create something that would naturally fit into student life.', brief:'Monuks was an entrepreneurial project developed for a university competition in which we were challenged to create, produce, market, and sell an original product.\nThe project brought together product design and business strategy, taking an idea from initial concept through implementation and commercialization.', build:'We brought the concept to life by developing the augmented reality game using Unity and Vuforia. I was directly involved in the development process, implementing the game interactions and helping translate the designed experience into a playable application.\nThe final experience allowed players to interact with the game through their mobile device, bringing the virtual house and attacking monsters into their physical surroundings. The game incorporated different abilities, a health system, and score tracking, giving players a clear objective as they progressed through the gameplay.', ship:'Monuks attracted interest beyond its initial market, drawing the attention of established companies such as Redpoint and Carvajal. The project also received two awards at the university entrepreneurship competition: Most Innovative Project and Best Management, recognizing both the originality of the concept and our team\'s ability to develop and manage the product as a business.', build_video:{ id:'0un-op7rn9I', title:'Monuks gameplay', note:'', start:3 }, business:'Beyond designing and developing the product, we had to consider how Monuks could become a viable commercial proposition. As part of the competition, we developed a business plan that explored how the product could be positioned, promoted, and sold to its target audience.', business_tail:'Although we initially focused on university students, we discovered that the concept also appealed to younger audiences. School students and children were particularly interested in the interactive game, allowing us to reach a broader audience than we had originally anticipated.' }
};
/* RePair: the game's systems, each with its clip from the game (text from the RePair slides) */
const RP_MECH = [
  ['plug', 'The plug-socket system', 'Power can flow through a cable only when the circuit is closed. To close the circuit, a plug has to be fit into an open socket of the same color. This closes the circuit and allows the power to flow through the power cables for that section.'],
  ['launchpad', 'The launchpad', 'The Launchpad is capable of launching a plug or an insulator in a particular direction. The launchpad will be active when power flows into it through the power cable. It gave a means for players to cooperate with each other to solve puzzles together despite being apart. In this case, the red plug is on the other side of the red socket and Player 2 is required to send it across to Player 1 using the LaunchPad.'],
  ['insulator', 'The insulator', 'The insulator, shown in the form of a black box, is able to block the flow of power through the power cable in a closed circuit. The existence of the insulator block provides interesting puzzle opportunities and can serve to both deter and assist the player depending on how they use it.'],
  ['power', 'Player-power interaction', "The player instantly dies when they come in contact with flowing power. This system requires the player to plan out their movement and the order in which the sockets are closed so that they don't get trapped from accessing the door."],
  ['win', 'Player win', "The players win and the level is complete once they are able to meet and 'Re-Pair' themselves."]];
/* RePair systems: each clip beside its card from the Behance page, alternating sides the way the cards' arrows point */
const rpSys = () => `<div class="rp-sys">${RP_MECH.map(([k, t, d], i) => `<div class="rp-sys-row${i % 2 ? ' flip' : ''}" style="--i:${i}"><video src="art/repair/${k}.mp4" poster="art/repair/${k}-poster.webp" autoplay muted loop playsinline preload="metadata" aria-label="${escH(t)}, in the game"></video><img class="rp-sys-card" src="art/repair/card-${k}.webp" alt="${escH(t)}. ${escH(d)}" loading="lazy"></div>`).join('')}</div>`;
/* RePair characters: the three robots, then Part 1 + Part 2 = the full robot, in color when the players win and without color when they lose */
const rpChars = () => `<div class="rp-chars"><button type="button" class="cba-pg rp-trio" data-src="art/repair/chars-trio.webp"><img src="art/repair/chars-trio.webp" alt="Part 1, the full robot and Part 2" loading="lazy"></button>
  <div class="rp-eq"><figure class="rp-p rp-p1"><img src="art/repair/char-part1.webp" alt="Part 1" loading="lazy"><figcaption>Part 1</figcaption></figure><span class="rp-op" aria-hidden="true">+</span><figure class="rp-p rp-p2"><img src="art/repair/char-part2.webp" alt="Part 2" loading="lazy"><figcaption>Part 2</figcaption></figure><span class="rp-op rp-op-eq" aria-hidden="true">=</span>
  <figure class="rp-full" data-state="win"><div class="rp-full-stage"><img class="rp-win" src="art/repair/char-win.webp" alt="The full robot in color: the players won" loading="lazy"><img class="rp-lose" src="art/repair/char-lose.webp" alt="The full robot without color: the players lost" loading="lazy"></div><figcaption>Full robot</figcaption></figure></div>
  <div class="rp-wl" role="group" aria-label="Show the full robot when the players"><button type="button" data-wl="win" aria-pressed="true">Win</button><button type="button" data-wl="lose" aria-pressed="false">Lose</button></div>
  <p class="rp-wl-note">In color when the players win; without color when they lose.</p></div>`;
const rpWL = (box, st) => { const f = box.querySelector('.rp-full'); f.dataset.state = st; box.querySelectorAll('[data-wl]').forEach(b => b.setAttribute('aria-pressed', b.dataset.wl === st)); };
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.rp-wl [data-wl]'); if(!b) return; const box = b.closest('.rp-chars'); box.dataset.manual = 1; rpWL(box, b.dataset.wl); });
setInterval(() => document.querySelectorAll('.rp-chars:not([data-manual])').forEach(box => { const r = box.getBoundingClientRect(); if(r.bottom < 0 || r.top > innerHeight) return; rpWL(box, box.querySelector('.rp-full').dataset.state === 'win' ? 'lose' : 'win'); }), 2800);
PJ_EXTRA['repair'] = Object.assign(PJ_EXTRA['repair'] || {}, { define:rpSys, prototype:rpChars });
/* RePair: the main image is a looping gameplay video (the five system clips, one after another) */
/* TCPA: the main image is the phone mockup from Review & Refinement, playing the AR clip from the moment the 3D site is placed
   (TC_HERO_T, in seconds), with the program's name and a tapping hand beside it */
const TC_HERO_T = 0, TC_HERO_END = 31;
document.addEventListener('timeupdate', e => { const v = e.target; if(v.closest && v.closest('.tc-hero') && v.currentTime >= TC_HERO_END){ v.currentTime = TC_HERO_T; v.play().catch(() => {}); } }, true);
document.addEventListener('loadedmetadata', e => { const v = e.target; if(v.closest && v.closest('.tc-hero') && v.currentTime < TC_HERO_T - 1) v.currentTime = TC_HERO_T; }, true);
PJ_HERO['tcpa'] = () => `<div class="tc-hero"><div class="tc-hero-float"><b class="tc-hero-ar">AR experience</b><div class="tc-vid-phone tc-hero-phone"><span class="tc-vid-notch" aria-hidden="true"></span><video src="video/tcpa-hero.mp4" loop poster="video/tcpa.jpg" muted autoplay playsinline preload="auto" aria-label="The TCPA AR construction site placed in the room, with a trainee looking around it"></video></div></div>
  <div class="tc-hero-t"><h2>TCPA</h2><p>Engineer training program</p></div></div>`;
document.addEventListener('ended', e => { const v = e.target; if(!v.closest || !v.closest('.tc-hero')) return; v.currentTime = TC_HERO_T; v.play().catch(() => {}); }, true);
/* Etherea: the main image is the clip of a hand scanning the Etherea poster with the app */
PJ_HERO['etherea'] = () => `<div class="et-hero"><video src="art/etherea/hero.mp4" poster="img/485efb5dc483.webp" autoplay muted loop playsinline preload="auto" aria-label="A hand using the Etherea app on a phone over the Etherea poster"></video></div>`;
/* Cook Book: the main image is the animated key art (the still shows while it loads) */
PJ_HERO['cook-book'] = () => `<div class="rp-hero-vid"><video src="art/cookbook/hero.mp4" poster="art/cookbook/hero.webp" autoplay muted loop playsinline preload="auto" aria-label="Cook Book key art: the app on a phone over a world of food"></video></div>`;
PJ_HERO['repair'] = () => `<div class="rp-hero-vid"><video src="art/repair/gameplay.mp4" poster="art/repair/title.webp" autoplay muted loop playsinline preload="auto" aria-label="RePair gameplay"></video></div>`;
/* Ponshot and RePair, from the Work Samples PDF: its text word for word, with its pictures added to each game's gallery */
const PDF_GAMES = {
  'play-ponshot':{
    info:{ lede:'A fast-paced dodgeball party game featuring parkour movement and amazing physics. Use your skills to move, dodge, aim, and hit opponents in this exhilarating game. Warning: it might cost you some friendships.', role:'UX/UI Design / Environment Design (Ongoing) / Game Mechanics Development / Documentation', tools:'Maya, Unity, Illustrator, Substance Painter',
      facts:[['Studio', 'Abduction Games', 'outcome'], ['My role', 'Lead UX/UI Designer, Game Designer & 3D Environment Artist', 'role'], ['Project type', 'Indie Game Development', 'focus'], ['Genre', 'Multiplayer Action, Sports & Fighting', 'challenge'],
        ['Platform', 'PC', 'platform'], ['Team size', '9 members', 'strength'], ['Timeline', '2 years (while I was there; the game is still in development)', 'time'], ['Tools', 'Maya, Unity, Illustrator, Substance Painter', 'tools']] },
    flow:[['brief', 'Project Overview'], ['concept', 'Concept & Design Opportunity'], ['gdd', 'Game Design Document'], ['test', 'Playtesting Findings'], ['blockout', '3D Environment Design'], ['ship', 'Recognition']],
    text:{ brief:'Modeling:: ZBrush / Maya\nTexturing:: Substance Painter\nUX/UI:: Illustrator / Figma\nGame development:: Unity',
      build:'Images Captured from the Game’s Trailer. Get a glimpse of the chaos and fun of Ponshot! Watch the full gameplay/trailer here: https://vimeo.com/793113451',
      define:'This document outlines the core mechanics, gameplay loop, and design philosophy of Ponshot. It served as the blueprint for the game’s development, detailing everything from character concept, abilities and physics-based interactions to level design and user experience elements.\nThe GDD was a collaborative effort, ensuring all team members worked toward a unified vision.\nA glimpse into the creative process: The Ponshot Game Design Document lays the foundation for its fast-paced gameplay and dynamic mechanics.\nCheck all the details of Ponshot in the Game Design Document: https://online.fliphtml5.com/kkgig/djsb/',
      ship:'Best Game - Liga Indie Colombia 2019:: Recognized for its innovative gameplay and engaging multiplayer experience.\nDevelopment Grant - Javeriana University, Colombia:: Secured funding to support further development and refinement of the game.\nPresented at SOFA Colombia 2025::\nPresented at Xsolla 2025::' },
    pics:[] },
  'repair':{
    info:{ role:'Character Design, Character Modeling and UI Design', lede:'RePair is a collaborative puzzle game created during a 2020 Game Jam by a team of three passionate developers. Designed and built within a matter of hours, the game challenges players to repair a broken robot by solving interconnected puzzles, promoting teamwork and problem-solving skills.', tools:'Maya, Substance Painter, Illustrator, Unreal' },
    flow:[['brief', 'Role and contributions'], ['build', 'Gameplay'], ['define', 'Systems'], ['prototype', 'Characters']],
    text:{ brief:'Conceptualization & Game Design:: The whole team collaborated on the core mechanics and gameplay experience, developing the narrative and structure of the game.\nCharacter Design:: I created the characters, ensuring they matched when put together as one.\nArt & UI Design:: Designed the overall art direction, UI elements, and visual style to make the game intuitive and visually appealing.\nDevelopment & Prototyping:: Worked closely with the team to implement assets and refine mechanics during the jam\'s rapid prototyping phase.',
      build:'Repair challenges players to solve intricate puzzles by fixing broken objects, promoting teamwork and creative problem-solving in a fun, engaging environment.',
      define:'The game was designed as a modular system, allowing us to adapt its core mechanics into a variety of puzzles, enabling the creation of diverse levels and enhancing replayability.' },
    video:{ build:{ id:'_4uSwbZq7CQ', title:'RePair gameplay' } }, cover:'art/repair/title.webp',
    pics:[] }
};
Object.entries(PDF_GAMES).forEach(([slug, g]) => { const p = P.find(x => x.slug === slug); if(!p) return;
  if(g.cover) p.cover = g.cover;
  PJ_INFO[slug] = Object.assign({}, PJ_INFO[slug] || {}, g.info); PJ_FLOW[slug] = g.flow; PJ_PROCESS[slug] = Object.assign({}, g.text); PJ_SKIP[slug] = [];
  Object.entries(g.video || {}).forEach(([k, v]) => { PJ_PROCESS[slug][k + '_video'] = v; });
  p.gallery = (p.gallery || []).slice(); PJ_IMGS[slug] = {};
  g.pics.forEach(([k, src, cap, wide]) => { (PJ_IMGS[slug][k] = PJ_IMGS[slug][k] || []).push(p.gallery.length); p.gallery.push({ src, cap, wide:!!wide }); }); });
/* RePair, Role and contributions: the team picture first with the four contributions floating around it, then the full text */
delete PJ_PROCESS['repair'].brief;
/* RePair, Gameplay: the robot-and-level picture first, its words, arrows and the joined robot animated, then the text and the gameplay video */
const RP_BUILD_TEXT = PJ_PROCESS['repair'].build; delete PJ_PROCESS['repair'].build; delete PJ_PROCESS['repair'].build_video;
PJ_EXTRA['repair'].build = () => (RP_BUILD_TEXT ? pjText(RP_BUILD_TEXT) : '') + `<div class="rp-orbit"><button type="button" class="cba-pg rp-orbit-img" data-src="art/repair/gameplay.webp"><img src="art/repair/gp-base.webp" alt="Part 1, Part 2 and the full robot, and the level. The players played as two parts of single robot that are sperated by a door. The two robots needed to fix a broken circuit to power the door on both sides to open it and rejoin to become one robot." loading="lazy">${['full', 'part1', 'arrowL', 'arrowR', 'part2', 'oops', 'no', 'curl', 'text1', 'squig', 'robot', 'arrow2', 'text2'].map(n => `<span class="rp-t rp-g rp-g-${n}" aria-hidden="true"></span>`).join('')}</button></div>` +
  (PJ_PREVIEW ? `<a class="ps-hero-play rp-yt" href="https://www.youtube.com/watch?v=_4uSwbZq7CQ" target="_blank" rel="noopener"><img loading="lazy" decoding="async" src="art/repair/title.webp" alt="RePair gameplay video"><span class="pj-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg></span><span class="ps-hero-t">Watch the gameplay on YouTube ↗</span><span class="sr"> (opens in a new tab)</span></a>`
    : `<div class="ps-hero-vid rp-yt"><iframe referrerpolicy="strict-origin-when-cross-origin" src="https://www.youtube-nocookie.com/embed/_4uSwbZq7CQ" title="RePair gameplay" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div>`);
PJ_EXTRA['repair'].brief = () => { const items = PDF_GAMES['repair'].text.brief.split('\n').map(l => l.split('::'));
  return `<div class="rp-orbit"><button type="button" class="cba-pg rp-orbit-img" data-src="art/repair/team.webp"><img src="art/repair/team-base.webp" alt="The RePair team. Working in a small 3 man team in our first ever Game Jam, we decided to break down the theme 'Repair' into 'Re' and 'Pair' to create a cooperative local multiplayer puzzle game. Kick-ass team. Game concept and basic mechanics, Character Design, UI Design, Environment Design, Lighting, System Design, Unreal Developper." loading="lazy">${['intro', 'kick', 'concept', 'char', 'ui', 'env', 'light', 'system', 'unreal'].map(n => `<span class="rp-t rp-t-${n}" aria-hidden="true"></span>`).join('')}</button></div>` +
    `<div class="rp-spread"></div><div class="rp-cs-detail" aria-live="polite"></div>`; };
/* RePair contributions: a fan of small cards like the About credits; pointing at a card (or tabbing to it) shows its text below */
/* the same fan for Ponshot's My role and responsibilities */
const PS_ROLE_SET = [['Game Design', 'Conceptualization, gameplay mechanics, power-ups and game design documentation.', '#d9481c', '<rect x="2.5" y="7" width="19" height="11" rx="5.5"/><path d="M7.5 10.5v4M5.5 12.5h4"/><circle cx="15.5" cy="11" r="1.2" fill="currentColor"/><circle cx="17.8" cy="13.6" r="1.2" fill="currentColor"/>'], ['UX/UI Design', 'Information architecture, user flows, wireframes, visual interfaces and implementation.', '#e8a31f', '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 8.5h18M9 8.5V20"/>'], ['3D Environment Art', 'Environment development, 3D production and game engine integration.', '#7d7a24', '<path d="M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4z"/><path d="M4 7.4l8 4.6 8-4.6M12 12v9.2"/>']];
const initRpSpread = sec => sec.querySelectorAll('.rp-spread:not([data-on])').forEach(root => { root.dataset.on = 1;
  const ps = root.dataset.set === 'ponshot';
  const items = ps ? PS_ROLE_SET.map(([t, d]) => [t, d]) : PDF_GAMES['repair'].text.brief.split('\n').map(l => l.split('::')), det = root.nextElementSibling;
  const RP_ROLE_C = ps ? PS_ROLE_SET.map(x => x[2]) : RP_ROLE_CS, RP_ROLE_IC = ps ? PS_ROLE_SET.map(x => x[3]) : RP_ROLE_ICS;
  const show = i => { const [t, d] = items[i]; det.style.setProperty('--rc', RP_ROLE_C[i]); det.innerHTML = `<b>${escH(t)}</b><p>${escH((d || '').trim())}</p>`; det.classList.remove('pop'); void det.offsetWidth; det.classList.add('pop'); };
  createCardSpread(root, { cards:items.map(([t], i) => ({ label:t, html:`<span class="rp-cs-art" style="background:${RP_ROLE_C[i]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${RP_ROLE_IC[i]}</svg></span><span class="cs-cap" style="background:color-mix(in srgb,${RP_ROLE_C[i]} 62%,#000)"><b>${escH(t)}</b><small>0${i + 1}</small></span>` })),
    cardWidth:150, cardHeight:212, cardRadius:13, radius:560, arc:ps ? 26 : 34, lift:24, push:5, pushReach:2, shadow:0.3, onFocus:i => { if(i >= 0) show(i); } });
  show(0); });
const RP_ROLE_CS = ['#2f8fc9', '#e8891c', '#c2366b', '#2aa198'];
const RP_ROLE_ICS = ['<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>', '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 20.5c.8-3.8 3.6-6 7-6s6.2 2.2 7 6"/>', '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 8.5h18M9 8.5V20"/>', '<path d="M8.5 7L3.5 12l5 5M15.5 7l5 5-5 5M13.5 4.5l-3 15"/>'];
/* Ponshot: six chapters, each with its subsections; the PDF's words fill the ones they cover, the rest are marked as coming */
const PS_IMG = (src, alt) => `<button type="button" class="cba-pg ps-img" data-src="${src}"><img src="${src}" alt="${escH(alt)}" loading="lazy"></button>`;
/* Ponshot: the trailer is the hero. Claude's preview can't frame other sites, so there it is the key art with a play button that opens Vimeo; on the self-hosted site the trailer plays right here */
PJ_HERO['play-ponshot'] = () => PJ_PREVIEW
  ? `<a class="ps-hero-play" href="https://vimeo.com/793113451/f82bf023f7" target="_blank" rel="noopener"><img loading="lazy" decoding="async" src="${(P.find(x => x.slug === 'play-ponshot') || {}).cover}" alt="Ponshot trailer"><span class="pj-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg></span><span class="ps-hero-t">Watch the trailer on Vimeo ↗</span><span class="sr"> (opens in a new tab)</span></a>`
  : `<div class="ps-hero-vid"><iframe src="https://player.vimeo.com/video/793113451?h=f82bf023f7" title="Ponshot trailer" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media; web-share" allowfullscreen></iframe></div>`;
const PS_FINDINGS = [['Aiming needed a guide', 'Players could not tell where they were sending the ball. The controls needed a guide showing the direction of each throw.', '#e8a31f', '<circle cx="12" cy="12" r="7.5"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>'], ['The balls were too fast', 'The balls moved so fast that players quickly lost track of them.', '#d9481c', '<circle cx="16" cy="12" r="4.5"/><path d="M2.5 9h6M4 12h5.5M2.5 15h6"/>'], ['Too many balls at once', 'Spawning many balls at the same time made it hard to keep track of them, of the other players, and of every ball being thrown and caught.', '#c2366b', '<circle cx="7" cy="8" r="3.5"/><circle cx="17" cy="7" r="3"/><circle cx="12" cy="16.5" r="4"/>']];
/* Recognition, shown like the Monuks awards: label, title, and the line from the Work Samples PDF where there is one */
const PS_AWARDS = [['Liga Indie Colombia 2019', 'Best Game', 'Recognized for its innovative gameplay and engaging multiplayer experience.'], ['Javeriana University, Colombia', 'Development Grant', 'Secured funding to support further development and refinement of the game.'], ['Presented at', 'SOFA Colombia 2025', 'Presented at the Indie Games Pavilion during SOFA 2025 in Bogotá, Colombia.'], ['Selected for', 'Xsolla 2025', 'Chosen to take part in an incubator program for indie games in Brazil.']];
const PS_CH = {
  brief:[['Project introduction', () => `<h5 class="ps-h5">PonShot — Reimagining the Playground</h5><p>PonShot is a fast-paced 2.5D multiplayer action game inspired by ponchado, a traditional childhood game similar to dodgeball. Combining platforming, strategic combat, character-specific abilities, and unpredictable power-ups, PonShot transforms a familiar playground activity into a dynamic and competitive digital experience.</p><p>Set within a stylized, cartoon-inspired universe, the game encourages players to explore different strategies, adapt to changing gameplay conditions, and compete to become the last player standing.</p>${PS_IMG('art/ponshot/key.webp', 'Ponshot key art')}<div class="ps-pair">${PS_IMG('art/ponshot/shot1.webp', 'Ponshot gameplay')}${PS_IMG('art/ponshot/shot2.webp', 'Ponshot trailer')}</div><div class="ps-links"><a class="ps-gdd-link" href="https://store.steampowered.com/app/3793920/Ponshot/" target="_blank" rel="noopener">PonShot on Steam ↗</a></div>`],
    ['My role and responsibilities', () => `<div class="rp-spread" data-set="ponshot"></div><div class="rp-cs-detail" aria-live="polite"></div><p>As a Game Designer, Lead UX/UI Designer, and 3D Environment Artist, I collaborated in the conceptualization and development of PonShot, contributing to the design of gameplay mechanics and power-up systems.</p><p>I led the UX/UI design and creation of the Game Design Document (GDD), defining the game's information architecture, user flows, wireframes, interaction systems, and visual interfaces. My contributions also extended to 3D environment production, and gameplay testing.</p>`]],
  concept:[['Inspiration & Ideation', () => `<h5 class="ps-h5">From Playground to Digital Arena</h5><p>PonShot originated from a collaborative brainstorming process in which we explored different game concepts, mechanics, and interactive experiences.</p><p>Inspired by ponchado, a traditional childhood game centered around throwing a ball to eliminate opponents, we identified an opportunity to reinterpret its familiar mechanics within a digital environment.</p><div class="ps-mid">${PS_IMG('art/ponshot/playground.webp', 'Children playing a ball game in the street')}</div><p>Our vision was to preserve the simplicity, excitement, and nostalgia of the original game while introducing platforming, character-specific abilities, and unpredictable power-ups to create a more dynamic and strategic multiplayer experience.</p><div class="ps-vpair"><video class="ps-vid" src="art/ponshot/gameplay-loop.mp4" autoplay muted loop playsinline preload="metadata" aria-label="PonShot gameplay"></video><video class="ps-vid" src="art/ponshot/sketches.mp4" autoplay muted loop playsinline preload="metadata" aria-label="Character pose and expression sketches"></video></div>`], ['Target audience', () => `<p>PonShot was designed for casual and competitive gamers who enjoy fast-paced multiplayer experiences, strategic combat, and friendly competition.</p><p>The game aims to appeal to both newcomers through its familiar premise and accessible core mechanics, and experienced players through character-specific abilities, tactical opportunities, competitive rankings, and progression systems.</p><div class="ps-aud"><video class="ps-vid ps-aud-v" src="art/ponshot/players.mp4" autoplay muted loop playsinline controls preload="auto" aria-label="People playing PonShot at a gaming expo"></video><div class="ps-profiles">${[['Casual Players', ['Social interaction', 'Entertainment', 'Nostalgia', 'Accessible gameplay'], '#e8a31f', '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="9" cy="10" r="1.2" fill="currentColor"/><circle cx="15" cy="10" r="1.2" fill="currentColor"/><path d="M8 14.2a4.6 4.6 0 0 0 8 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'], ['Competitive Players', ['Mastery and progression', 'Strategic gameplay', 'Rankings and achievements', 'Challenging opponents'], '#d9481c', '<svg viewBox="0 0 24 24"><path d="M7.5 4h9v5a4.5 4.5 0 0 1-9 0z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M7.5 6H4.5a3 3 0 0 0 3 4M16.5 6h3a3 3 0 0 1-3 4M12 13.5V17M8.5 20h7M9.5 17h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>']].map(([t, l, c, ic]) => `<article class="ps-prof" style="--rc:${c}"><span class="ps-prof-ic">${ic}</span><h5>${t}</h5><small>Player motivations</small><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul></article>`).join('')}</div></div>`], ['Design challenge', () => `<blockquote class="ps-hmw"><p><em>How might we</em> transform a traditional childhood game into an accessible, strategic, and replayable multiplayer experience while preserving the excitement and simplicity of its original mechanics?</p></blockquote>`], ['Game design pillars', () => `<h5 class="ps-h5">Establishing the Game's Identity</h5><p>To establish a cohesive vision for PonShot, we defined five core design pillars that guided the development of its gameplay systems, player interactions, visual identity, and potential for future expansion.</p><div class="ps-pillars">${[['Simplicity', 'Establish intuitive rules, accessible controls, and a clear objective, allowing players to quickly understand the fundamentals of the game.', '#e8a31f', '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3"/>'], ['Strategy', 'Encourage tactical decision-making through character attributes, unique abilities, power-ups, and environmental opportunities.', '#d9481c', '<circle cx="6" cy="6" r="2.2"/><circle cx="18" cy="18" r="2.2"/><path d="M8 7.5c5 1 1 7 8 9M15 4.5l3 3m0-3l-3 3"/>'], ['Dynamism', 'Create energetic and unpredictable gameplay through rapid movement, interactive mechanics, and expressive visual feedback.', '#c2366b', '<path d="M13.5 2.8L5.5 13.5h6l-1 7.7 8-10.7h-6z" stroke-linejoin="round"/>'], ['Expandability', 'Develop a flexible game framework capable of supporting new characters, environments, abilities, and game modes.', '#3a8fd0', '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><path d="M17 14v6M14 17h6"/>'], ['Brand Identity', 'Establish a distinctive and recognizable universe through cohesive characters, environments, storytelling, and visual communication.', '#9a9630', '<path d="M12 3.2l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.5l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z" stroke-linejoin="round"/>']].map(([t, d, c, ic], i) => `<article class="ps-pillar" style="--rc:${c};--i:${i}"><span class="ps-pillar-n">${i + 1}</span><span class="ps-pillar-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">${ic}</svg></span><h5>${t}</h5><p>${d}</p></article>`).join('')}</div>`],
  ],
  blockout:[['Modular kit', () => PS_IMG('art/ponshot/env-modular.webp', 'Modular pieces: a normal kit and a granular kit of walls, windows, doors, stairs, railings, props and a bridge, beside a street reference photo')],
    ['From blockout to textures', () => PS_IMG('art/ponshot/env-process.webp', 'The stage in four steps: modular pieces, blockout, clay render and textures in progress')],
    ['Final environment', () => PS_IMG('art/ponshot/env-final.webp', 'The finished street environment with Piro throwing the ball')],
    /* Integration: the gameplay video. Claude's preview can't frame Vimeo, so there it is a picture with a play button that opens Vimeo; on the self-hosted site it plays here */
    ['Gameplay', () => PJ_PREVIEW
      ? `<a class="ps-hero-play" href="https://vimeo.com/793113451/f82bf023f7" target="_blank" rel="noopener"><img loading="lazy" decoding="async" src="art/ponshot/shot1.webp" alt="PonShot gameplay"><span class="pj-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg></span><span class="ps-hero-t">Watch the gameplay on Vimeo ↗</span><span class="sr"> (opens in a new tab)</span></a>`
      : `<div class="ps-hero-vid"><iframe src="https://player.vimeo.com/video/793113451?h=f82bf023f7" title="PonShot gameplay" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media; web-share" allowfullscreen loading="lazy"></iframe></div>`]],
  test:[['Playtesting findings', () => `<div class="ps-pillars ps-finds">${PS_FINDINGS.map(([t, d, c, ic], i) => `<article class="ps-pillar" style="--rc:${c};--i:${i}"><span class="ps-pillar-n">${i + 1}</span><span class="ps-pillar-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">${ic}</svg></span><h5>${t}</h5><p>${d}</p></article>`).join('')}</div>`]],
  ship:[['Recognition', () => `<div class="mk-awards ps-awards">${PS_AWARDS.map(([s, t, d], i) => `<div class="mk-award" style="--i:${i}"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M16 4h16l-4 14h-8z" fill="#d9481c"/><path d="M20 4h8l-2 14h-4z" fill="#e8a31f"/><circle cx="24" cy="30" r="13" fill="#f4c542"/><circle cx="24" cy="30" r="9" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/><path d="M24 23.5l2 4.1 4.5.6-3.3 3.1.8 4.5-4-2.2-4 2.2.8-4.5-3.3-3.1 4.5-.6z" fill="#fff"/></svg><div><small>${s}</small><b>${t}</b>${d ? `<span>${d}</span>` : ''}</div></div>`).join('')}</div>`]]
};
const psChapter = k => () => PS_CH[k].length === 1 && PS_CH[k][0][1] ? PS_CH[k][0][1]() : `<nav class="ps-subnav" aria-label="In this chapter">${PS_CH[k].map(([t, f], i) => `<button type="button" data-ps="ps-${k}-${i}" class="${f ? '' : 'soon'}">${escH(t)}</button>`).join('')}</nav>` +
  PS_CH[k].map(([t, f], i) => `<section class="ps-sub" id="ps-${k}-${i}"><h4 class="pj-sub"><i>${i + 1}</i>${escH(t)}</h4>${f ? f() : '<p class="ps-soon">Coming soon</p>'}</section>`).join('');
PJ_PROCESS['play-ponshot'] = {};
PJ_EXTRA['play-ponshot'] = Object.fromEntries(Object.keys(PS_CH).map(k => [k, psChapter(k)]));
/* Ponshot GDD: a chapter of its own, the whole document as a book like the research ones (pages packed 16 to a sheet), with an AI English translation of every page */
const psGddBook = () => ({ ratio:900 / 1274, en:'book/ponshot-gdd/en.json',
  pages:Array.from({ length:43 }, (_, k) => { const ref = `book/ponshot-gdd/hi/${String(k + 1).padStart(3, '0')}.webp`; return { src:ref, hi:ref, thumb:ref }; }) });
PJ_STEP_ICON.gdd = '<svg viewBox="0 0 24 24"><path d="M4 5.5c2.7-1 5.3-1 8 .8 2.7-1.8 5.3-1.8 8-.8v13c-2.7-1-5.3-1-8 .8-2.7-1.8-5.3-1.8-8-.8z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 6.3v13.5" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>';
PJ_EXTRA['play-ponshot'].gdd = () => `<p class="ps-gdd-me">I led the UX/UI design and creation of the Game Design Document (GDD), defining the game's information architecture, user flows, wireframes, interaction systems, and visual interfaces.</p><p>The Game Design Document (GDD) establishes the creative, functional, and technical foundation of PonShot. It defines the game's vision, core mechanics, player experience, interface design, and visual direction, serving as a shared reference to guide and align the multidisciplinary team throughout development.</p><p class="ps-book-note">The GDD is written in Spanish. Use <b>Read in English</b> under the book for an AI translation of every page.</p><nav class="ps-gdd-jump" aria-label="Go to a part of the GDD"><small>Go to</small>${PS_GDD_JUMP.map(([t, p]) => `<button type="button" data-gdd-page="${p}">${t}<i>p. ${p}</i></button>`).join('')}</nav><div class="ps-book">${rsFlipbook({ title:'PonShot Game Design Document', pdf:'book/ponshot-gdd/ponshot-gdd.pdf' }).replace('<div class="fb"', '<div class="fb" data-ps-book')}</div>`;
/* buttons above the book: each opens the book at that part of the GDD, with the English translation showing */
const PS_GDD_JUMP = [['Concept', 6], ['Story & genre', 7], ['Main features', 10], ['Scope & team', 11], ['Flowchart', 12], ['User flow', 13], ['Visual design', 14], ['Interfaces', 16], ['Camera', 30], ['Controls', 31], ['Scoring', 32], ['Progression', 33], ['Stages', 34], ['Balls', 37], ['Characters', 38], ['Sketches', 43]];
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-gdd-page]'); if(!b) return;
  const fb = document.querySelector('.fb[data-ps-book]'); if(!fb) return; const k = +b.dataset.gddPage;
  const t = fb.querySelectorAll('.fb-thumbs button')[k - 1]; if(t) t.click();
  const en = fb.querySelector('.fb-en-btn'); if(en && !en.hidden && !fb.classList.contains('fb-en')) en.click();
  b.parentElement.querySelectorAll('[data-gdd-page]').forEach(x => x.classList.toggle('on', x === b));
  fb.scrollIntoView({ behavior:pjReduce ? 'auto' : 'smooth', block:'start' }); });
const initPsBook = sec => { sec.querySelectorAll('.fb[data-ps-book]:not([data-on])').forEach(el => { el.dataset.on = 1; el.parentElement.addEventListener('pointerdown', e => e.stopPropagation()); flipbook(el, psGddBook()); }); initRpSpread(sec); };
/* role cards: a click, a tap or pointing at a card opens it */
const psRoleOn = r => r.parentElement.querySelectorAll('.ps-role').forEach(x => { const on = x === r; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
document.addEventListener('click', e => { const r = e.target.closest && e.target.closest('.ps-role'); if(r) psRoleOn(r); });
document.addEventListener('pointerover', e => { if(e.pointerType !== 'mouse') return; const r = e.target.closest && e.target.closest('.ps-role'); if(r && !r.classList.contains('on')) psRoleOn(r); });
document.addEventListener('click', e => { const b = e.target.closest('.ps-subnav [data-ps]'); if(!b) return; const t = document.getElementById(b.dataset.ps); t && t.scrollIntoView({ behavior:pjReduce ? 'auto' : 'smooth', block:'start' }); });
PJ_SUBNAME['play-ponshot'] = Object.fromEntries(Object.entries(PS_CH).map(([k, v]) => [k, v.map(x => x[0] === 'GDD' ? 'GDD' : x[0]).join(' · ')]));
PJ_SUBNAME['play-ponshot'].gdd = 'The full document · English translation';
const proj = { slug:null, pool:null };
const pjReduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const escH = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
/* in the 3D portfolio the game pages share one side menu, one "next" ring and one way back */
const GAME3D = slug => typeof GAMES !== 'undefined' && pfKey === '3d' && GAMES.some(g => g.slug === slug);
const gamePoolItems = slug => GAMES.map(g => ({ href:'#' + g.slug, title:g.title, color:g.color, img:g.src, cover:g.src, sub:g.kind, on:g.slug === slug }));
const gameNext = slug => GAMES[(GAMES.findIndex(g => g.slug === slug) + 1) % GAMES.length];
/* videos further down a project page wait to download until they are near the screen, so the top of the page loads first */
const pjLazyVids = sec => { if(!('IntersectionObserver' in window)) return;
  const vs = [...sec.querySelectorAll('video[src]')].filter(v => !v.closest('#pj-top, .pjb-hero, .vw'));
  if(!vs.length) return;
  const io = new IntersectionObserver(es => es.forEach(e => { if(!e.isIntersecting) return; const v = e.target; io.unobserve(v); v.setAttribute('src', v.dataset.lsrc); if('lauto' in v.dataset){ v.autoplay = true; const pr = v.play(); if(pr) pr.catch(() => {}); } }), { root:sec, rootMargin:'300px 0px' });
  vs.forEach(v => { v.dataset.lsrc = v.getAttribute('src'); if(v.hasAttribute('autoplay')){ v.dataset.lauto = ''; v.removeAttribute('autoplay'); } v.removeAttribute('src'); io.observe(v); });
};
function openProject(slug){
  let i = P.findIndex(p => p.slug === slug), p, nx;
  const a3 = i < 0 && typeof A3P !== 'undefined' ? A3P.findIndex(q => q.slug === slug) : -1;
  if(i < 0 && a3 < 0) return go('#');
  if(a3 >= 0){ p = A3P[a3]; const g = MY_GROUP(ART3D.find(x => '3d-' + x.key === slug)), ring = ART3D.filter(x => MY_GROUP(x) === g), at = ring.findIndex(x => '3d-' + x.key === slug), n = ring[(at + 1) % ring.length];
    nx = n.project ? P.find(z => z.slug === n.project) : A3P.find(z => z.slug === '3d-' + n.key); }
  else if(GAME3D(slug)){ p = P[i]; nx = P.find(z => z.slug === gameNext(slug).slug); }
  else { const list = PF().ids, at = list.indexOf(i); p = P[i]; nx = P[at >= 0 ? list[(at + 1) % list.length] : list[0]]; }
  const sec = $('#project');
  sec.style.setProperty('--c', p.color);
  const words = ((typeof A3_FLOW !== 'undefined' && (A3_FLOW[slug.replace(/^3d-/, '')] || {}).pageTitle) || p.title).split(' '), last = words.pop();
  const info = Object.assign({}, PJ_INFO[p.slug] || {});
  const base = (PJ_FLOW[p.slug] || PJ_STEPS).filter(([key]) => !(PJ_SKIP[p.slug] || []).includes(key));
  (PJ_ADD[p.slug] || []).forEach(a => { const at = a[2] ? base.findIndex(([k]) => k === a[2]) : -1; at < 0 ? base.push(a) : base.splice(at + 1, 0, a); });
  const steps = base.map(([key, name]) => [key, (PJ_RENAME[p.slug] || {})[key] || name]).map(([key, name]) => ({ key, name, text:(PJ_PROCESS[p.slug] || {})[key] || '', diagram:((PJ_DIAGRAM[p.slug] || {})[key] || null) }));
  /* the gallery images sit with the later steps, where the work becomes visible */
  const homes = ['prototype', 'build', 'test', 'ship', 'ideate', 'define'];
  if(PJ_IMGS[p.slug]) steps.forEach(st => { if(PJ_IMGS[p.slug][st.key]) st.imgs = PJ_IMGS[p.slug][st.key]; });
  else p.gallery.forEach((g, k) => { const st = steps.find(x => x.key === homes[k % homes.length]); if(!st || (PJ_EXTRA[p.slug] || {})[st.key] || (PJ_PROCESS[p.slug] || {})[st.key + '_video'] || (PJ_PROCESS[p.slug] || {})[st.key + '_noimg']) return; (st.imgs = st.imgs || []).push(k); });
  /* pack the steps into rows of four, in reading order: steps with pictures (and the brief) take two columns,
     and when the next one would not fit, the one before stretches to close the gap */
  { let col = 0; steps.forEach((st, n) => { st.split = st.text.split('\n').length > 1 && st.text.split('\n').every(l => /^[^:.]{2,28}:/.test(l) || /^[^:]{2,48}::/.test(l)); st.span = (PJ_SPAN[p.slug] || {})[st.key] || (st.split || st.diagram || (PJ_EXTRA[p.slug] || {})[st.key] ? 4 : st.imgs || st.key === 'brief' || st.text.length > 160 ? 2 : 1);
      if(col + st.span > 4){ steps[n - 1].span += 4 - col; col = 0; }
      col = (col + st.span) % 4; });
    if(col) steps[steps.length - 1].span += 4 - col; }
  /* a picture with a looping clip beside it, sharing one frame (Metal Slug Tank references) */
  const pairShot = k => { const g = p.gallery[k]; return `<figure class="pj-shot pj-reveal pj-shot-wide pj-shot-pair"><div class="pj-pair"><button type="button" data-zoom="${k}" aria-label="Enlarge image ${k + 1} of ${p.gallery.length}"><img src="${g.src}" alt="${escH(p.title)}, ${g.cap ? escH(g.cap) : 'image ' + (k + 1)}" loading="lazy"></button><div class="pj-pair-vid"><video src="${g.pair.video}" poster="${g.pair.poster}" muted loop playsinline ${pjReduce ? 'controls' : 'autoplay'} preload="metadata" aria-label="${escH(g.pair.label || 'video')}"></video></div></div>${g.cap ? `<figcaption>${escH(g.cap)}</figcaption>` : ''}</figure>`; };
  const shot = k => p.gallery[k].pair ? pairShot(k) : p.gallery[k].video ? `<figure class="pj-shot pj-reveal pj-shot-vid${p.gallery[k].tall ? ' pj-shot-tall' : ''}${p.gallery[k].wide ? ' pj-shot-wide' : ''}"><div class="pj-vidbox"><video src="${p.gallery[k].video}" poster="${p.gallery[k].src}" muted loop playsinline ${pjReduce || p.gallery[k].controls ? 'controls' : ''} ${pjReduce ? '' : 'autoplay'} preload="metadata" aria-label="${escH(p.title)}: ${escH(p.gallery[k].cap || 'video')}"></video>${p.gallery[k].strip ? `<img class="pj-vidstrip" src="${p.gallery[k].strip}" alt="" loading="lazy">` : ''}</div>${p.gallery[k].cap ? `<figcaption>${escH(p.gallery[k].cap)}</figcaption>` : ''}</figure>` : `<figure class="pj-shot pj-reveal${p.gallery[k].wide ? ' pj-shot-wide' : ''}${p.gallery[k].small ? ' pj-shot-sm' : ''}${p.gallery[k].tall ? ' pj-shot-tall' : ''}"><button type="button" data-zoom="${k}" aria-label="Enlarge image ${k + 1} of ${p.gallery.length}"><img src="${p.gallery[k].src}" alt="${escH(p.title)}, ${p.gallery[k].cap ? escH(p.gallery[k].cap) : 'image ' + (k + 1)}" loading="lazy"></button>${p.gallery[k].cap ? `<figcaption>${escH(p.gallery[k].cap)}</figcaption>` : ''}</figure>`;
  const idx = [['pj-top', 'Overview'], ...steps.map((st, n) => [`pj-s-${st.key}`, `${String(n + 1).padStart(2, '0')} ${st.name}`]), ['pj-next', 'Next']];
  sec.innerHTML = `
    <div class="pj-wrap">
      <nav class="pj-index" aria-label="On this page">${RESEARCH_PJ.includes(slug) || GAME3D(slug) ? '<a class="pj-back" href="#">← home</a>' : p.art3d ? (g => g === 'anim' ? '<a class="pj-back" href="#">← home</a>' : `<a class="pj-back" href="#3d-${g}">← 3D ${g}</a>`)(MY_GROUP(ART3D.find(x => '3d-' + x.key === slug))) : '<a class="pj-back" href="#">← home</a>'}${((GAMES.find(g => g.slug === slug) || {}).src || (PJ_LOGO[slug] || (() => p.cover))()) ? `<a class="pj-index-logo" href="#${slug}" aria-label="${escH(p.title)}: back to the top"><img decoding="async" src="${((GAMES.find(g => g.slug === slug) || {}).src || (PJ_LOGO[slug] || (() => p.cover))())}" alt=""></a>` : ''}<ol>${idx.map(([id, t], k) => `<li><a href="#${slug}" data-to="${id}"${k ? '' : ' class="on"'}>${t}</a></li>`).join('')}</ol></nav>
      <article class="pj-main pjb-grid">
        <div class="pjb pjb-hero pj-reveal in" id="pj-top">${PJ_HERO[slug] ? PJ_HERO[slug]() : `<img loading="lazy" decoding="async" src="${p.cover}" alt="${escH(p.title)} cover">`}<span class="pjb-fx" aria-hidden="true"></span></div>
        <header class="pjb pjb-title pj-reveal">
          <h1>${words.length ? escH(words.join(' ')) + ' ' : ''}<em>${escH(last)}</em></h1>
          <p class="pj-lede">${escH(info.lede || p.desc)}</p>
          <a class="pjb-behance" href="${p.url}" target="_blank" rel="noopener">${/artstation/.test(p.url) ? 'See it on ArtStation' : /max\.com/.test(p.url) ? 'Watch it on Max' : /imdb/.test(p.url) ? 'See my credits on IMDb' : 'Full case study on Behance'} ↗<span class="sr"> (opens in a new tab)</span></a>
          <span class="pjb-fx" aria-hidden="true"></span>
        </header>
        <dl class="pjb pjb-facts pj-reveal${(info.hide || []).length ? ' pjb-n' + (4 - info.hide.length) : ''}${info.facts && info.facts.length > 4 ? ' pjb-many' : ''}">${(info.facts || [['My role', info.role || p.role, 'role'], ['Timeline', info.timeline || p.year, 'time'], ['Platform', info.platform || '', 'platform'], ['Tools', info.tools || p.tools, 'tools']]).filter(f => !(info.hide || []).includes(f[2])).map(f => p.art3d && !f[1] ? [f[0], 'To be added', f[2]] : f).map(([k, v, ic]) => `<div class="pjb-fact"><dt class="pjb-k">${PJ_ICON[ic]}${k}</dt><dd>${ic === 'tools' && v !== 'To be added' ? pjTools(v) : escH(v)}</dd></div>`).join('')}<span class="pjb-fx" aria-hidden="true"></span></dl>
        ${info.noHow ? '' : `<h2 class="pjb pjb-how pj-reveal">${info.how || (p.art3d ? 'How I made it' : 'How we worked')}<span class="pjb-fx" aria-hidden="true"></span></h2>
        <nav class="pjb pjb-tl pj-reveal${steps.length > 8 ? ' pjb-tl-long' : steps.length < 8 ? ' pjb-tl-fit' : ''}" style="--n:${steps.length}" aria-label="Process timeline"><ol>${steps.map((st, n) => `<li style="--i:${n}"><a href="#${slug}" data-to="pj-s-${st.key}"><span class="pjb-tl-ic" aria-hidden="true">${PJ_STEP_ICON[st.key]}</span><span class="pjb-tl-t"><em>${n + 1}</em> ${st.name}</span><span class="pjb-tl-d">${escH(!st.text && p.art3d && (PJ_EXTRA[p.slug] || {})[st.key] ? 'Images' : !st.text && p.art3d && st.imgs && st.imgs.length ? (p.gallery[st.imgs[0]].cap || 'Images') : pjShort(st.text))}</span></a></li>`).join('')}</ol><span class="pjb-fx" aria-hidden="true"></span></nav>`}
        ${steps.map((st, n) => `
          <section class="pjb pj-step pj-reveal sp${st.span}${p.art3d ? ' a3' : ''}${(PJ_SIDE[p.slug] || []).includes(st.key) ? ' a3-side' : ''}${(PJ_PAIR[p.slug] || []).includes(st.key) ? ' a3-pair' : ''}${(PJ_TRIO[p.slug] || []).includes(st.key) ? ' a3-trio' : ''}" id="pj-s-${st.key}">
            <div class="pj-step-head"><span class="pj-step-n">${String(n + 1).padStart(2, '0')}</span><h3>${st.name}${(PJ_SUBNAME[p.slug] || {})[st.key] ? `<small class="pj-step-sub">${PJ_SUBNAME[p.slug][st.key]}</small>` : ''}</h3></div>
            ${(PJ_PROCESS[p.slug] || {})[st.key + '_title'] ? `<h4 class="pj-sub"><i>1</i>${escH(PJ_PROCESS[p.slug][st.key + '_title'])}</h4>` : ''}
            ${st.text ? (st.split ? `<div class="pj-split${(PJ_SPLIT21[p.slug] || []).includes(st.key) ? ' pj-split-21' : ''}">${pjText(st.text)}</div>` : pjText(st.text)) : (p.art3d && st.imgs && st.imgs.length) || (PJ_EXTRA[p.slug] || {})[st.key] ? '' : `<p class="pj-todo">Notes for this step are on their way.</p>`}
            ${(PJ_PROCESS[p.slug] || {})[st.key + '_points'] ? `<div class="pj-split pj-points">${pjText(PJ_PROCESS[p.slug][st.key + '_points'])}</div>` : ''}
            ${st.diagram ? st.diagram() : ''}
            ${(PJ_PROCESS[p.slug] || {})[st.key + '_after'] ? pjText(PJ_PROCESS[p.slug][st.key + '_after']) : ''}
            ${(PJ_PROCESS[p.slug] || {})[st.key + '_video'] ? pjVideo(PJ_PROCESS[p.slug][st.key + '_video']) : ''}
            ${(PJ_EXTRA[p.slug] || {})[st.key] ? PJ_EXTRA[p.slug][st.key]() : ''}
            ${(PJ_SIDE[p.slug] || []).includes(st.key) ? (st.imgs || []).filter(k => p.gallery[k].small).map(shot).join('') + `<div class="a3-media">${(st.imgs || []).filter(k => !p.gallery[k].small).map(shot).join('')}</div>` : (st.imgs || []).map(shot).join('')}
            <span class="pjb-fx" aria-hidden="true"></span>
          </section>`).join('')}
        <a class="pjb pj-next pj-reveal" id="pj-next" href="#${nx.slug}"><span class="pj-k">${p.art3d ? 'Next piece' : GAME3D(p.slug) ? 'Next game' : 'Next project'}</span><span class="pj-next-row"><span class="pj-token" style="--tc:${nx.color}" aria-hidden="true"><img loading="lazy" decoding="async" src="${(PJ_LOGO[nx.slug] || (() => nx.thumb || nx.cover))()}" alt=""></span><b>${escH(nx.title)}</b><i>${escH(nx.kind)}</i><span class="pj-arrow" aria-hidden="true">→</span></span><span class="pjb-fx" aria-hidden="true"></span></a>
      </article>
    </div>
    <aside class="pj-pool" aria-label="Projects in this portfolio"><div class="pj-water"><div class="pj-floats"></div><div class="pj-pool-rim" aria-hidden="true"></div></div><div class="pj-peek" aria-hidden="true"></div></aside>`;
  pjLazyVids(sec);
  proj.slug = slug; proj.scrolled = false;
  sec.scrollTop = 0;
  sec.querySelectorAll('[data-zoom]').forEach(b => b.addEventListener('click', () => {
    const g = p.gallery[+b.dataset.zoom]; $('#lbImg').src = g.src; $('#lbImg').alt = b.querySelector('img').alt; $('#lightbox').classList.add('show');
  }));
  /* reveal + index tracking */
  { const tl = sec.querySelector('.pjb-tl ol'); if(tl) new ResizeObserver(() => tl.style.setProperty('--tlw', tl.clientWidth + 'px')).observe(tl); }
  const rev = new IntersectionObserver(es => es.forEach(e => { if(e.isIntersecting) e.target.classList.add('in'); }), { root:sec, threshold:0, rootMargin:'0px 0px -15% 0px' });
  sec.querySelectorAll('.pj-reveal').forEach(el => rev.observe(el));
  const links = [...sec.querySelectorAll('.pj-index a[data-to]')];
  const lg = sec.querySelector('.pj-index-logo'); lg && lg.addEventListener('click', e => { e.preventDefault(); sec.scrollTo({ top:0, behavior:pjReduce ? 'auto' : 'smooth' }); window.scrollTo({ top:0, behavior:pjReduce ? 'auto' : 'smooth' }); });
  links.forEach(a => a.addEventListener('click', e => { e.preventDefault(); const t = document.getElementById(a.dataset.to); t && t.scrollIntoView({ behavior:pjReduce ? 'auto' : 'smooth', block:'center' }); }));
  sec.querySelectorAll('.pjb-tl a[data-to]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const t = document.getElementById(a.dataset.to); t && t.scrollIntoView({ behavior:pjReduce ? 'auto' : 'smooth', block:'center' }); }));
  initExperience(sec); initScreens(sec); initCube(sec); initPersonas(sec); initWire(sec); initTcStats(sec); initMkHow(sec); initMkChar(sec); initMkScr(sec); initMkBiz(sec); initMkVids(sec); initRdSeq(sec); if(typeof initPsBook === 'function') initPsBook(sec); if(typeof initViewer === 'function') initViewer(sec);
  proj.shots = [...sec.querySelectorAll('.pj-shot')]; proj.links = links; proj.ids = idx.map(x => x[0]);
  /* in the 3D portfolio the side menu lists the pieces of this piece's category (Characters or Assets) */
  const a3g = typeof ART3D === 'undefined' ? null : p.art3d ? MY_GROUP(ART3D.find(x => '3d-' + x.key === p.slug)) : pfKey === '3d' && ART3D.some(x => x.project === p.slug) ? MY_GROUP(ART3D.find(x => x.project === p.slug)) : null;
  { const fp = typeof folderPool === 'function' && folderPool('#' + p.slug); if(fp) buildPool(sec.querySelector('.pj-pool'), -1, fp); else
  if(GAME3D(p.slug)) buildPool(sec.querySelector('.pj-pool'), -1, gamePoolItems(p.slug));
  else if(a3g) buildPool(sec.querySelector('.pj-pool'), -1, ART3D.filter(x => MY_GROUP(x) === a3g).map(x => { const s = x.project || '3d-' + x.key, q = A3P.find(z => z.slug === s); return { href:'#' + s, title:x.title, color:x.color, img:x.thumb || x.img || (q && q.cover), cover:x.img || (q && q.cover), sub:x.kind, on:s === p.slug }; }));
  else buildPool(sec.querySelector('.pj-pool'), i); }
}
/* the gallery brightens towards the middle of the screen; the index follows the section nearest the middle */
function projectScroll(){
  const sec = $('#project'); if(!proj.shots) return;
  const mid = innerHeight / 2;
  proj.shots.forEach(f => { const r = f.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - mid) / (innerHeight * 0.7); f.style.setProperty('--lit', Math.max(0, 1 - d * d).toFixed(3)); });
  let best = 0, bd = 1e9;
  proj.ids.forEach((id, k) => { const el = document.getElementById(id); if(!el) return; const r = el.getBoundingClientRect(), d = Math.abs(r.top + Math.min(r.height, innerHeight) / 2 - mid); if(r.top < innerHeight && d < bd){ bd = d; best = k; } });
  if(sec.scrollTop + sec.clientHeight >= sec.scrollHeight - 4) best = proj.ids.length - 1;
  const pk = sec.querySelector('.pj-peek'); pk && pk.classList.remove('on');
  proj.links.forEach((a, k) => a.classList.toggle('on', k === best));
}
$('#project').addEventListener('scroll', projectScroll, { passive:true });
/* MagicBento light: each card glows where the cursor is and its edge lights up as the cursor comes near;
   a click sends a ring of light through the card */
(() => {
  const sec = $('#project'); let raf = 0, px = -1e4, py = -1e4;
  const paint = () => { raf = 0;
    sec.querySelectorAll('.pjb:not(.rs-book)').forEach(c => { const r = c.getBoundingClientRect(); if(r.bottom < -200 || r.top > innerHeight + 200) return;
      const x = px - r.left, y = py - r.top, dx = Math.max(r.left - px, 0, px - r.right), dy = Math.max(r.top - py, 0, py - r.bottom);
      c.style.setProperty('--mx', x.toFixed(0) + 'px'); c.style.setProperty('--my', y.toFixed(0) + 'px');
      c.style.setProperty('--near', Math.max(0, 1 - Math.hypot(dx, dy) / 220).toFixed(3));
      c.classList.toggle('hot', dx === 0 && dy === 0); }); };
  const ask = () => { if(!raf) raf = requestAnimationFrame(paint); };
  sec.addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; ask(); }, { passive:true });
  sec.addEventListener('pointerleave', () => { px = py = -1e4; ask(); });
  sec.addEventListener('scroll', ask, { passive:true });
  sec.addEventListener('pointerdown', e => { const c = e.target.closest('.pjb'); if(!c || pjReduce || c.classList.contains('rs-book')) return; const r = c.getBoundingClientRect();
    const w = document.createElement('i'); w.className = 'pjb-wave'; w.style.left = (e.clientX - r.left) + 'px'; w.style.top = (e.clientY - r.top) + 'px';
    c.appendChild(w); setTimeout(() => w.remove(), 900); });
})();
addEventListener('resize', () => view === 'project' && projectScroll());

/* ---- the pool ---- */
function buildPool(pool, current, items){
  const floats = pool.querySelector('.pj-floats'), peek = pool.querySelector('.pj-peek');
  const list = items || PF().ids.map(k => ({ href:'#' + P[k].slug, title:P[k].title, color:P[k].color, img:(PJ_LOGO[P[k].slug] || (() => P[k].cover))(), cover:P[k].cover, sub:`${P[k].cat} · ${P[k].year}`, on:k === current }));
  /* every project page shows its own button above the left menu, the same picture as in the side menu */
  { const cur = list.find(q => q.on), view = pool.closest('#project'), nav = view && view.querySelector('.pj-index');
    const old = nav && nav.querySelector('.pj-index-logo img'); if(cur && cur.img && old){ old.src = cur.img; }
    else if(cur && cur.img && nav && !nav.querySelector('.pj-index-logo')){
      const a = document.createElement('a'); a.className = 'pj-index-logo'; a.href = location.hash || '#'; a.setAttribute('aria-label', cur.title + ': back to the top');
      a.innerHTML = `<img decoding="async" src="${cur.img}" alt="">`; const bk = nav.querySelector('.pj-back'); bk ? bk.after(a) : nav.prepend(a);
      a.addEventListener('click', e => { e.preventDefault(); view.scrollTo({ top:0, behavior:pjReduce ? 'auto' : 'smooth' }); window.scrollTo({ top:0, behavior:pjReduce ? 'auto' : 'smooth' }); }); } }
  const stk = (() => { try{ return DATA.sticker[SECTIONS[0].scene.hair()] || DATA.sticker.buns; }catch(e){ return DATA.sticker.buns; } })();
  floats.innerHTML = `<a class="pj-me pj-me-stk" href="#about" aria-label="About Laura"><img loading="lazy" decoding="async" src="${stk.open}" alt=""></a>`
    + list.map((q, k) => `<a class="pj-float${q.on ? ' on' : ''}" href="${q.href}"${/^https?:/.test(q.href) ? ' target="_blank" rel="noopener"' : ''} data-k="${k}" aria-label="${escH(q.title)}${q.on ? ' (current)' : ''}"><span class="pj-token" style="--tc:${q.color}"><img loading="lazy" decoding="async" src="${q.img}" alt=""></span></a>`).join('');
  { const im = floats.querySelector('.pj-me img'); clearTimeout(window.__pjBlink);
    const blink = () => { if(!im.isConnected) return; im.src = stk.closed; setTimeout(() => { im.src = stk.open; }, 140); window.__pjBlink = setTimeout(blink, 2600 + Math.random() * 2600); };
    if(!pjReduce) window.__pjBlink = setTimeout(blink, 1800); }
  [...floats.children].forEach((el, n) => { el.style.setProperty('--n', n); el.style.setProperty('--ph', (n * 0.83).toFixed(2) + 's'); el.style.setProperty('--sw', ((n % 2 ? 1 : -1) * (2 + n % 3)) + 'deg'); });
  const show = el => {
    const q = list[+el.dataset.k], r = el.getBoundingClientRect(), pr = pool.getBoundingClientRect();
    peek.innerHTML = `<img loading="lazy" decoding="async" src="${q.cover}" alt=""><b>${escH(q.title)}</b><span>${escH(q.sub)}</span>`;
    peek.style.top = (r.top - pr.top + r.height / 2) + 'px'; peek.classList.add('on');
  };
  { const me = floats.querySelector('.pj-me'), r0 = () => { const r = me.getBoundingClientRect(), pr = pool.getBoundingClientRect();
      peek.innerHTML = '<b>About me</b><span>Laura Londoño</span>'; peek.style.top = (r.top - pr.top + r.height / 2) + 'px'; peek.classList.add('on'); };
    me.addEventListener('pointerenter', r0); me.addEventListener('focus', r0);
    me.addEventListener('pointerleave', () => peek.classList.remove('on')); me.addEventListener('blur', () => peek.classList.remove('on')); }
  floats.querySelectorAll('.pj-float').forEach(el => {
    el.addEventListener('pointerenter', () => show(el)); el.addEventListener('focus', () => show(el));
    el.addEventListener('pointerleave', () => peek.classList.remove('on')); el.addEventListener('blur', () => peek.classList.remove('on'));
  });
}
function tickProject(){
  if(proj.shots && !proj.scrolled){ proj.scrolled = true; projectScroll(); }
}
addEventListener('keydown', e => { if(e.key === 'Escape') $('#lightbox').classList.remove('show'); });
$('#lightbox').addEventListener('click', () => $('#lightbox').classList.remove('show'));

/* ================= ABOUT ================= */
/* About page content, from Laura's CV, work samples and press list. Rows with an href open that project. */
const ABOUT_BIO = "I'm Lolo (Laura Londoño), a product designer, creative technologist and educator based in Dubai. My work explores the intersection of interaction design, game mechanics, animation, and emerging technologies. With a background in UX/UI, 3D, motion design, and interactive media, I enjoy experimenting with ideas, blending disciplines, and transforming concepts into engaging digital experiences.";
const ABOUT_EXP = {
  teaching:[
    { year:'2025–now', what:'Assistant Professor, Digital Animation', where:'The American University in the Emirates', mark:'AU', bg:'#c9b8ef', text:'Studio courses in animation, 3D modeling and character performance, from concept to final production.',
      interests:'Cultural identity and representation in game characters · interactive and audio storytelling · AR for play and learning.' },
    { year:'2023', what:'Guest seminar: “Detrás de las escenas 3D”', where:'Universidad Icesi · UXLab', mark:'UX', bg:'#f7c6dc', text:'The full 3D pipeline for TV production, for design students, with Interaction Design Foundation Colombia.' },
    { year:'2021', what:'Graduate Teaching Assistant', where:'SCAD', mark:'SC', bg:'#f9e3a3', text:'Environment art and 3D modeling: exercises, one-on-one support, critiques and software demos.' },
    { year:'2015–16', what:'Teaching Assistant', where:'Universidad Icesi', mark:'IC', bg:'#f7c6dc', text:'Design basics, photography and interactive media.' }
  ],
  industry:[
    { year:'2023', what:'Freelance 3D Modeler', where:'Radical Point Media', mark:'RP', bg:'#f5cdbf', text:'Toy-like interior design assets for the Barbie Dreamhouse Challenge (Mattel).' },
    { year:'2022', what:'2D/3D Artist', where:'Warner Bros. Discovery', mark:'WB', bg:'#bcd7f5', text:'Visual identities, graphics and animation for HGTV, Magnolia and Food Network shows, including Fix My Flip.' },
    { year:'2018–19', what:'UX/UI Designer', where:'Augmented Island Studios', mark:'AI', bg:'#a7dccd', text:'Interfaces and user research for augmented reality applications, in English and Spanish.' },
    { year:'2017–18', what:'Game Designer', where:'Abduction Games', mark:'AG', bg:'#f5cdbf', text:'UI, concept art, visual assets and the game design document for Ponshot.', href:'#play-ponshot' }
  ],
  edu:[
    { year:'2019–22', what:'M.F.A. Interactive Design & Game Development', where:'SCAD, Savannah', mark:'SC', bg:'#f9e3a3', text:'Thesis: Colombianness in Art, identifying Colombianness through Botero’s perspective for character design.', href:'#research', link:'See the research' },
    { year:'2013–18', what:'B.F.A. Interactive Media Design', where:'Universidad Icesi, Cali', mark:'IC', bg:'#f7c6dc', text:'Thesis: an interactive narrative experience based on the radionovela format.', href:'#research', link:'See the research' }
  ]
};
const ABOUT_MORE = {
  credits:[
    { group:'TV · 3D', show:'Barbie Dreamhouse Challenge', by:'Mattel / Radical Point Media', role:'3D modeling', img:'barbie', bg:'#ff4fa3' },
    { group:'TV · 3D', show:'In With the Old', by:'Warner Bros. Discovery', role:'3D models, animation, lighting', img:'iwto', bg:'#2f6f80' },
    { group:'TV · 3D', show:'Fix My Flip', by:'Warner Bros. Discovery', role:'Visual development, 3D', img:'fmf', bg:'#c9b79c' },
    { group:'TV · 3D', show:'Help! I Wrecked My House', by:'Warner Bros. Discovery', role:'3D', poster:'help', bg:'#34466b' },
    { group:'TV · 2D', show:'Spring Baking Championship: Easter', by:'Warner Bros. Discovery', role:'2D graphics', poster:'spring', bg:'#b9568c' },
    { group:'TV · 2D', show:'Kids Baking Championship', by:'Warner Bros. Discovery', role:'2D graphics', poster:'kids', bg:'#2a9fd6' },
    { group:'TV · 2D', show:'Stab That Cake', by:'Warner Bros. Discovery', role:'2D graphics', poster:'stab', bg:'#d81f26' },
    { group:'Games', show:'Ponshot', by:'Abduction Games', role:'Environment art, UI', img:'ponshot', bg:'#d9481c', href:'#play-ponshot' }
  ],
  press:[
    { kind:'Exhibition', outlet:'World Design Flow', title:'Poster selected for exhibition at Dasom Gallery, Busan, South Korea.', date:'2026', lang:'en' },
    { kind:'Exhibition', outlet:'SOFA, Colombia', title:'PonShot selected for peer-reviewed exhibition.', date:'2025', lang:'en', href:'#play-ponshot' },
    { kind:'Pitch', label:'International exposure', outlet:'PonShot', title:'XSolla pitch, Brazil.', date:'2025', lang:'en', href:'#play-ponshot' },
    { kind:'Feature', label:'Selected press', outlet:'Bacánika', title:'Queen, an editorial 3D character project, featured in Bacánika.', date:'Oct 2023', lang:'en', href:'https://bacanika.com/articulo/8-artistas-3d-colombianos' },
    { kind:'Interview', outlet:'Voyage ATL', title:'Life and Work with Laura Londoño Victoria', date:'Oct 2023', href:'https://voyageatl.com/interview/life-work-with-laura-londono-victoria-of-atlanta/' },
    { kind:'Talk', outlet:'UXLab Icesi', title:'Detrás de las escenas 3D: desafíos, logros y lecciones de la industria 3D', date:'Sep 2023', href:'https://www.facebook.com/photo/?fbid=789185896544054&set=pcb.789185926544051' },
    { kind:'Press', outlet:'El Espectador', title:'Hacer la casa de Barbie, el sueño que cumplió una colombiana', date:'Aug 2023', href:'https://www.elespectador.com/el-magazin-cultural/hacer-la-casa-de-barbie-el-sueno-que-cumplio-una-colombiana/' },
    { kind:'Press', outlet:'Revista Diners', title:'El ascenso de una modeladora 3D colombiana en la industria del entretenimiento', date:'Jul 2023', href:'https://revistadiners.com.co/cultura/cine/129886_el-ascenso-de-una-modeladora-3d-colombiana-en-la-industria-del-entretenimiento-en-ee-uu/' },
    { kind:'Podcast', outlet:'RCN Digital', title:'Laura Londoño, animadora y diseñadora digital colombiana', date:'Jul 2023', href:'https://open.spotify.com/episode/6oKSuvs6tF8Kry4MSdJaoJ' },
    { kind:'Radio', outlet:'Caracol Radio', title:'Artista caleña diseña la casa de los sueños de Barbie', date:'Jul 2023', href:'https://caracol.com.co/2023/07/19/artista-calena-disena-la-casa-de-los-suenos-de-barbie/' },
    { kind:'Press', outlet:'Les Cuento Que', title:'Talento colombiano en el exterior', date:'Jul 2023', href:'https://lescuentoque.com.co/talento-colombiano-en-el-exterior/' },
    { kind:'Press', outlet:'Tolima Online', title:'Laura Londoño, la mujer que une el arte y la tecnología', date:'Jul 2023', href:'https://tolimaonline.com/laura-londono-la-mujer-que-une-el-arte-y-la-tecnologia/' },
    { kind:'Grant', label:'Development grant', outlet:'PonShot', title:'University grant from Pontificia Universidad Javeriana for further game development.', date:'2022', lang:'en', href:'#play-ponshot' },
    { kind:'Award', outlet:'Liga Indie Colombia', title:'Best Game, PonShot (team award).', date:'2019', lang:'en', href:'#play-ponshot' },
    { kind:'Exhibition', outlet:'Museo La Tertulia, Cali', title:'Etherea, a mixed-reality intervention that turns visitors into co-creators of the art', date:'2018', href:'https://www.behance.net/gallery/61931721/Etherea' },
    { kind:'Award', outlet:'Monuks', title:'Innovation Award and Best Management Award, Entrepreneurial Competition; Best Business Plan Award, Pixel Media Awards.', date:'2016', lang:'en' }
  ],
  languages:[['Spanish', 'native'], ['English', 'advanced'], ['French', 'advanced']],
  tools:[['3D', ['Maya', 'ZBrush', 'Cinema 4D', 'Mari', 'Substance Painter', 'Substance Designer', 'XGen', 'Arnold']], ['Interactive', ['Unity', 'Unreal', 'Figma', 'Adobe XD']], ['2D & motion', ['Photoshop', 'Illustrator', 'InDesign', 'After Effects', 'Premiere Pro']]],
  methods:['Qualitative interviews', 'Participant observation', 'Questionnaires', 'User research', 'Usability feedback', 'Iterative prototyping']
};
const ABOUT_PHOTOS = [
  { src:'art/about/me.webp', note:'About me', caption:'The face behind LOLO! a Colombian designer, researcher, and educator.', alt:'Portrait of Laura smiling, with curly hair', pos:'center 30%' },
  { src:'art/about/gamejam.webp', note:'Game Jam', caption:'Making games and embracing creative chaos! 🎮', alt:'Laura and her RePair teammates in a selfie at the game jam', pos:'center' },
  { src:'art/about/graduation.webp', note:'Graduation', caption:'Celebrating an important milestone in my academic journey with my loved ones.', alt:'Laura in her graduation gown and cap, celebrating with family', pos:'center 30%' },
  { src:'art/about/teaching.webp', note:'Teaching', caption:'Guiding my Character Modeling students through the process of creating their own 3D characters.', alt:'Laura teaching a 3D character modeling class, pointing at a sculpt on a large screen', pos:'75% center' },
  { src:'art/about/aue.webp', note:'Life at AUE', caption:'Sharing my academic journey with the wonderful people I have met at AUE.', alt:'Laura and a colleague holding AUE brochures in a university hallway', pos:'center 25%' },
  { src:'art/about/studio.webp', note:'Behind the scenes', caption:'At my creative workspace, bringing characters to life through 3D art and experimentation.', alt:'Laura at her desk, sculpting a character on her computer', pos:'center' },
  { src:'art/about/culture.webp', note:'Cultural exchange', caption:'Celebrating local traditions and sharing cultural experiences with my colleagues in Dubai.', alt:'Laura with colleagues in traditional dress at a cultural celebration in Dubai', pos:'center 35%' }
];
const ARROW = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3.5 8.5 8.5 3.5M4.5 3.5h4v4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const extA = href => /^https?:/.test(href) ? ' target="_blank" rel="noopener"' : '';
const newTab = href => /^https?:/.test(href) ? '<span class="sr"> (opens in a new tab)</span>' : '';
function buildAbout(){
  const M = ABOUT_MORE;
  $('#aboutBio').textContent = ABOUT_BIO;
  const tl = list => list.map(t => `<li tabindex="0"><span class="ab-year">${t.year}</span><div class="ab-exp-row"><span class="ab-logo" style="background:${t.bg}" aria-hidden="true">${t.mark}</span><span class="ab-exp-txt"><b>${esc(t.what)}</b><small>${esc(t.where)}</small></span></div><div class="ab-exp-more"><p>${esc(t.text)}</p>${t.interests ? `<p class="ab-interests"><b>Research interests</b>${esc(t.interests)}</p>` : ''}${t.href ? `<a class="ab-more-link" href="${t.href}">${esc(t.link || 'Open project')} →</a>` : ''}</div></li>`).join('');
  $('#abTeach').innerHTML = tl(ABOUT_EXP.teaching);
  $('#abIndustry').innerHTML = tl(ABOUT_EXP.industry);
  $('#abEdu').innerHTML = tl(ABOUT_EXP.edu);
  /* credits: a fanned deck of show cards, with the full list in text underneath */
  const crImg = { barbie:DATA.cr.barbie, iwto:DATA.cr.iwto, fmf:DATA.cr.fmf, help:DATA.cr.help, spring:DATA.cr.spring, kids:DATA.cr.kids, stab:DATA.cr.stab, ponshot:(P.find(p => p.slug === 'play-ponshot') || {}).cover };
  const cards = M.credits.map(c => ({
    label:`${c.show}, ${c.by}: ${c.role}`, href:c.href || 'https://www.imdb.com/name/nm14965233/',
    html: `<span class="cs-img"><img loading="lazy" decoding="async" src="${crImg[c.poster || c.img]}" alt="" draggable="false"></span><span class="cs-cap" style="background:${c.bg}"><b>${esc(c.show)}</b><small>${esc(c.group)}</small></span>`
  }));
  const cols = [['TV · 3D'], ['TV · 2D', 'Games']];
  const item = (c, i) => `<li data-i="${i}" title="${esc(c.show)} · ${esc(c.by)} · ${esc(c.role)}"><b>${esc(c.show)}</b><span>${esc(c.role)}</span></li>`;
  $('#abCredits').innerHTML = `<div class="ab-spread" id="abSpread"></div><div class="ab-credit-list">${cols.map(gs => `<div>${gs.map(g => `<p class="ab-sub-h">${esc(g)}</p><ul>${M.credits.map((c, i) => c.group === g ? item(c, i) : '').join('')}</ul>`).join('')}</div>`).join('')}</div>`;
  const head = document.querySelector('.ab-p-credits .ab-sec-h');
  head.insertAdjacentHTML('beforeend', `<a class="ab-pill-link ab-head-link" href="https://www.imdb.com/name/nm14965233/" target="_blank" rel="noopener">IMDb ${ARROW}<span class="sr"> credits (opens in a new tab)</span></a>`);
  const lis = [...document.querySelectorAll('.ab-credit-list li')];
  const spread = createCardSpread($('#abSpread'), { cards, cardWidth:118, cardHeight:168, cardRadius:10, radius:430, arc:62, lift:22, push:4, pushReach:2, shadow:0.3,
    onFocus:i => lis.forEach(li => li.classList.toggle('on', +li.dataset.i === i)) });
  lis.forEach(li => { li.addEventListener('pointerenter', () => spread.focus(+li.dataset.i)); li.addEventListener('pointerleave', () => spread.focus(-1)); });
  const KIND = { Talk:'mic', Interview:'chat', Feature:'star', Press:'news', Podcast:'wave', Radio:'radio', Exhibition:'frame', Award:'trophy', Grant:'grant', Pitch:'mic' };
  const GLYPH = {
    mic:'<path d="M8 1.8a2.2 2.2 0 0 1 2.2 2.2v3.6a2.2 2.2 0 0 1-4.4 0V4A2.2 2.2 0 0 1 8 1.8zM3.8 7.4a4.2 4.2 0 0 0 8.4 0M8 11.6v2.6"/>',
    chat:'<path d="M2.5 4.5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v4.5a2 2 0 0 1-2 2H7l-3 2.5V11h.5a2 2 0 0 1-2-2z"/>',
    star:'<path d="m8 2 1.8 3.8 4.2.5-3.1 2.9.8 4.1L8 11.3l-3.7 2 .8-4.1L2 6.3l4.2-.5z"/>',
    news:'<rect x="2" y="2.5" width="10" height="11" rx="1.5"/><path d="M12 5.5h1.5a.5.5 0 0 1 .5.5v6a1.5 1.5 0 0 1-3 0M4.5 5.5h5M4.5 8h5M4.5 10.5h3"/>',
    wave:'<path d="M2 8h1.5M5 5v6M8 3v10M11 5.5v5M14 8h-1"/>',
    radio:'<rect x="1.8" y="5" width="12.4" height="8.5" rx="1.6"/><circle cx="10.5" cy="9.3" r="1.9"/><path d="M4 8h2.5M4 10.5h2.5M4.5 5 11 2"/>',
    trophy:'<path d="M5 2.5h6v3.2a3 3 0 0 1-6 0zM5 3.5H2.8v.8A2.2 2.2 0 0 0 5 6.5M11 3.5h2.2v.8A2.2 2.2 0 0 1 11 6.5M8 8.7v2.6M5.5 13.5h5M6.3 11.3h3.4l.3 2.2H6z"/>',
    grant:'<circle cx="8" cy="8" r="5.8"/><path d="M9.8 6.2c-.3-.6-1-1-1.8-1-1 0-1.8.6-1.8 1.4 0 1.9 3.7 1 3.7 2.9 0 .8-.8 1.4-1.9 1.4-.9 0-1.6-.4-1.9-1.1M8 4.2v1M8 10.9v1"/>',
    frame:'<rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="m2.5 11.5 3.5-3.5 3 3 2-2 2.5 2.5"/><circle cx="10.5" cy="5.5" r="1.1"/>'
  };
  const lead = k => `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GLYPH[KIND[k]]}</svg>`;
  createAnimatedList($('#abPress'), {
    items:M.press.map(p => ({ lead:lead(p.kind), title:`${esc(p.outlet)} <span class="al-kind">${p.label || p.kind}</span>`, description:`<span lang="${p.lang || (p.outlet === 'Voyage ATL' || p.kind === 'Exhibition' ? 'en' : 'es')}">${esc(p.title)}</span>`, meta:p.date, href:p.href })),
    onItemSelect:it => { if(!it.href) return; if(it.href[0] === '#') location.hash = it.href; else window.open(it.href, '_blank', 'noopener'); },
    label:'Awards, press, interviews and exhibitions. Arrow keys move, Enter opens the link in a new tab.', animation:'pop', radius:14, gap:8, maxHeight:'100%', stagger:0.05
  });
  /* languages: rows like education, a flag badge, and proficiency dots that fill in when the row is seen or hovered */
  const FLAG = {
    Spanish:'<svg viewBox="0 0 30 20"><rect width="30" height="10" fill="#FCD116"/><rect y="10" width="30" height="5" fill="#003893"/><rect y="15" width="30" height="5" fill="#CE1126"/></svg>',
    English:'<svg viewBox="0 0 30 20"><rect width="30" height="20" fill="#fff"/>' + [0,2,4,6,8,10,12].map(k => `<rect y="${k * 20 / 13}" width="30" height="${20 / 13}" fill="#B22234"/>`).join('') + '<rect width="13" height="10.77" fill="#3C3B6E"/>' + [[2,2],[5,2],[8,2],[11,2],[3.5,4.5],[6.5,4.5],[9.5,4.5],[2,7],[5,7],[8,7],[11,7],[3.5,9.4],[6.5,9.4],[9.5,9.4]].filter(([,y]) => y < 10).map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".6" fill="#fff"/>`).join('') + '</svg>',
    French:'<svg viewBox="0 0 30 20"><rect width="10" height="20" fill="#0055A4"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#EF4135"/></svg>'
  };
  const FLAGNAME = { Spanish:'Colombia', English:'United States', French:'France' };
  const LEVEL = { native:5, advanced:4 };
  const LCOL = { Spanish:'#c9b8ef', English:'#a7dccd', French:'#f5cdbf' };
  $('#abLang').innerHTML = M.languages.map(([l, v]) => `<li tabindex="0"><span class="ab-year">${v}</span><div class="ab-exp-row"><span class="ab-logo ab-flag" title="${FLAGNAME[l]}" aria-hidden="true">${FLAG[l]}</span><span class="ab-exp-txt"><b>${l}</b></span><span class="ab-dots" style="--c:${LCOL[l]}" role="img" aria-label="${LEVEL[v]} out of 5">${[1,2,3,4,5].map(k => `<i class="${k <= LEVEL[v] ? 'on' : ''}" style="--k:${k}"></i>`).join('')}</span></div></li>`).join('');
  new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('lit', e.isIntersecting)), { threshold:0.4 }).observe($('#abLang'));
  createPillWall($('#abToolWall'), { groups:[
    { name:'3D Modeling, Sculpting & Rendering', color:'#c9b8ef', items:['XGen', 'Adobe Substance 3D Painter', 'Adobe Substance 3D Designer', 'Mari', 'Autodesk Maya', 'Arnold Renderer', 'Maxon ZBrush', 'Autodesk 3ds Max'] },
    { name:'Visual Communication & Graphic Design', color:'#f7c6dc', items:['Adobe Photoshop', 'Adobe Illustrator', 'Adobe InDesign'] },
    { name:'Motion Graphics, Animation & Video Production', color:'#f9e3a3', items:['Adobe After Effects', 'Animate', 'Adobe Premiere Pro', 'Adobe Media Encoder'] },
    { name:'UX/UI & Interaction Design', color:'#a7dccd', items:['Figma', 'FigJam', 'Adobe XD', 'Miro'] },
    { name:'Game Development & Emerging Media', color:'#bcd7f5', items:['Unity', 'Unreal Engine', 'Vuforia'] },
    { name:'Productivity & Collaboration', color:'#f5cdbf', items:['Microsoft Office Suite', 'Trello', 'Google Workspace', 'GitHub'] },
    { name:'Programming & Scripting', color:'#e2dfda', items:['C#', 'HTML', 'CSS', 'JavaScript'] }
  ] });
  createPillWall($('#abSkillWall'), { groups:[
    { name:'3D hard skills', color:'#c9b8ef', items:['3D modeling', 'Texturing', 'Shading', 'Digital sculpting', 'Rendering', 'Lighting', 'Animation basics', 'Character design', 'Environment design'] },
    { name:'2D hard skills', color:'#f7c6dc', items:['2D illustration', 'UX design', 'UI design', 'Graphic design', 'Visual design', 'Motion graphics'] },
    { name:'Research skills', color:'#a7dccd', items:['Qualitative interviews', 'Participant observation', 'Questionnaires', 'User research', 'Usability feedback', 'Iterative prototyping'] },
    { name:'Soft skills', color:'#f9e3a3', items:['Communication', 'Mentorship', 'Patience', 'Empathy', 'Adaptability', 'Time management', 'Creativity', 'Problem-solving', 'Lifelong learning', 'Organization', 'Collaboration', 'Curiosity'] }
  ] });
  /* behind the scenes: Laura's photos, each with a one-line caption */
  const PHOTOS = ABOUT_PHOTOS;
  const ph = (p, i) => {
    if(p.src) return `<div class="pola"><img loading="lazy" decoding="async" src="${p.src}" alt="${esc(p.alt || p.caption)}" draggable="false"${p.pos ? ` style="object-position:${p.pos}"` : ''}><span class="pola-note">${esc(p.note || '')}</span></div>`;
    const cols = ['#c9b8ef', '#f5cdbf', '#a7dccd', '#f7c6dc', '#bcd7f5', '#f9e3a3'];
    return `<div class="pola"><span class="pola-ph" style="background:${cols[i % cols.length]}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h1.8l1.2-1.6h5l1.2 1.6h1.8A2.5 2.5 0 0 1 20 7.5v9A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5z"/><circle cx="12" cy="12" r="3.4"/></svg><b>Photo ${i + 1}</b><small>coming soon</small></span><span class="pola-note">${esc(p.note || '')}</span></div>`;
  };
  const showCap = i => { $('#abPhotoN').textContent = `${String(i + 1).padStart(2, '0')} / ${String(PHOTOS.length).padStart(2, '0')}`; const c = $('#abPhotoCap'); c.classList.remove('in'); void c.offsetWidth; c.textContent = PHOTOS[i].caption; c.classList.add('in'); };
  createStack($('#abStack'), { cards:PHOTOS.map(ph), layout:'pile', spread:0.7, visible:4, label:'Photos behind the scenes. Press Enter or the arrow keys for the next photo.', onChange:showCap });
  showCap(0);
  /* shoot me a text: a slingshot send that opens the visitor's email app with the note written to Laura */
  $('#abTalk').innerHTML = talkHTML(); startTalk($('#abTalk .ct-talk'));
  { const msg = $('#abMsg'), from = $('#abFrom'), note = $('#abShootNote'), form = $('#abShoot');
    form.addEventListener('submit', e => e.preventDefault());
    createSlingButton($('#abSling'), { ariaLabel:'Send message', size:56, padColor:'#1f1b1b', iconColor:'#fff', accentColor:'#c9b8ef', wellColor:'#ece8f4', bandColor:'#b9b1ca',
      canSend:() => { const ok = msg.value.trim().length > 0; if(!ok){ note.textContent = 'Write a few words first, then let it fly.'; msg.focus(); } return ok; },
      onSend:() => {
        const body = msg.value.trim() + (from.value.trim() ? `\n\n— ${from.value.trim()}` : '');
        const subject = 'Hello from your portfolio' + (from.value.trim() ? ` (${from.value.trim()})` : '');
        form.classList.add('flying');
        const href = `mailto:lala_londono@hotmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        /* let the "Sent!" moment play first, then hand the draft to the email app in a new window so this page never reloads */
        setTimeout(() => { const a = document.createElement('a'); a.href = href; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); try{ a.click(); }catch(e){} a.remove(); }, 2000);
        setTimeout(() => { form.classList.remove('flying'); note.innerHTML = `Your email app should open with the message. Nothing happened? <a href="${href}" target="_blank" rel="noopener">Open the email draft</a>.`; }, 900);
      } });
  }
}
/* CV: downloads the PDF (inside Claude through the downloads capability, elsewhere as a normal download) */
const CV_PDF = 'art/about/laura-londono-cv.pdf', CV_NAME = 'Laura-Londono-Academic-CV.pdf';
$('#cvBtn').addEventListener('click', async () => {
  const t = $('#toast'), say = (m, ms) => { t.textContent = m; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms); };
  try{
    const dl = window.claude && window.claude.use ? await window.claude.use('downloads').catch(() => null) : null;
    if(dl){ say('Preparing the CV…', 4000); const blob = await (await fetch(CV_PDF)).blob(); await dl.save({ filename:CV_NAME, data:blob }); t.classList.remove('show'); return; }
    const a = document.createElement('a'); a.href = CV_PDF; a.download = CV_NAME; document.body.appendChild(a); a.click(); a.remove();
  }catch(e){ window.open(CV_PDF, '_blank', 'noopener'); }
});
document.documentElement.style.setProperty('--logo-as', `url("${new URL(DATA.eth.ic_artstation, document.baseURI).href}")`);
function aboutTiles(pf, count){
  const icon = {
    mail:'<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="3" width="13" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="m2 4.5 6 4.5 6-4.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    in:'<b class="ab-glyph" aria-hidden="true">in</b>', be:'<b class="ab-glyph" aria-hidden="true">Bē</b>',
    as:'<i class="ic-mask ic-as" aria-hidden="true"></i>',
    imdb:'<b class="ab-glyph ab-glyph-sm" aria-hidden="true">IMDb</b>',
    works:'<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="1.5" width="5.5" height="5.5" rx="1.4" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="9" y="1.5" width="5.5" height="5.5" rx="1.4" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="1.5" y="9" width="5.5" height="5.5" rx="1.4" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="11.75" cy="11.75" r="2.9" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>'
  };
  const tiles = [
    { icon:icon.mail, name:'Email', sub:'lala_londono@hotmail.com', href:'mailto:lala_londono@hotmail.com' },
    { icon:icon.in, name:'LinkedIn', sub:'lala-londono', href:'https://www.linkedin.com/in/lala-londono/' },
    { icon:icon.be, name:'Behance', sub:'lala_londono', href:'https://www.behance.net/lala_londono' },
    { icon:icon.as, name:'ArtStation', sub:'lala_londono', href:'https://www.artstation.com/lala_londono' },
    { icon:icon.imdb, name:'IMDb', sub:'TV credits', href:'https://www.imdb.com/name/nm14965233/' }
  ];
  $('#abTiles').innerHTML = tiles.map(t => `<a class="ab-tile" href="${t.href}"${extA(t.href)}><span class="ab-ico">${t.icon}</span><span class="ab-arrow">${ARROW}</span><b>${t.name}</b><small>${t.sub}${newTab(t.href)}</small></a>`).join('');
}

/* ================= COOK BOOK USER FLOW =================
   Laura's user flow, redrawn as a live diagram. Shapes and arrows appear in the order a visitor
   would meet them, and the dashed arrows keep flowing in their direction. Coordinates follow her
   original artboard (x 615–1665, y 35–945). */
const CBF_C = { o:'#6c3f7d', a:'#3f8f94', y:'#4f8a2f', n:'#b23b4b', l:'#5aa3a6' };
/* nodes: [x, y, kind, label, step]; kind o = object (purple box), a = action (teal box), e = decision (ellipse) */
const CBF_N = [
  [837, 367, 'phone', '', 0], [837, 308, 'person', '', 0],
  [920, 422, 'e', 'App User?', 1], [921, 363, 'store', '', 2], [920, 306, 'o', 'SEARCH', 3], [921, 250, 'o', 'Cooking app page|in the app store', 4],
  [922, 192, 'e', 'Buy?', 5], [922, 133, 'o', 'App|downloading', 6], [1032, 133, 'o', 'App Installing', 7], [1141, 133, 'e', 'Open?', 8],
  [1141, 190, 'o', 'Splash Screen', 9], [1141, 249, 'e', 'Have an account?', 10], [1033, 363, 'a', 'Log in in the|cooking app', 11],
  [1280, 249, 'a', 'Sign in in the|cooking app', 11], [1141, 309, 'o', 'Home', 12], [1141, 370, 'e', 'Recipe of the day?', 13],
  [1141, 435, 'e', 'Profile?', 14], [1254, 435, 'o', 'General info|of user', 15], [1368, 435, 'o', 'Nutritional info|of user', 16],
  [1141, 499, 'e', 'Social?', 15], [1254, 500, 'o', 'Feed', 16], [1141, 563, 'e', 'Cook Book?', 16],
  [1254, 576, 'o', 'List of Challenges', 17], [1368, 577, 'e', 'Accept challenge?', 18], [1368, 644, 'e', 'Create challenge?', 19],
  [1482, 644, 'a', 'Invite Friends', 20], [1596, 644, 'a', 'Assign Recipes', 21], [1597, 580, 'o', 'Challenge created', 22],
  [718, 562, 'o', 'List of Recipes|type 1', 17], [821, 562, 'o', 'List of Recipes|type 2', 17], [924, 562, 'o', 'List of Recipes|type 3', 17], [1026, 562, 'o', 'List of Recipes|type 4', 17],
  [873, 633, 'e', 'Chosen recipe?', 18], [873, 700, 'e', 'Start recipe?', 19],
  [716, 762, 'a', 'Step 1:|Find ingredients', 20], [829, 762, 'a', 'Step 2:|Video / Instructions', 21], [940, 762, 'a', 'Step 3:|Share recipe', 22], [940, 881, 'a', 'New recipes|unlocked', 24],
  [1141, 628, 'e', 'Search?', 17], [1072, 705, 'a', 'Scan', 18], [1209, 705, 'a', 'Search', 18], [1141, 775, 'o', 'List of Recipes', 19], [1141, 832, 'e', 'Interested in|a recipe?', 20]];
/* notes: [x, y, text, step, anchor] */
const CBF_T = [
  [1067, 171, 'Sign in', 9], [1392, 249, 'Connection to|platform', 12], [1495, 249, 'Message to user|"Connected"', 13],
  [1391, 304, 'Access to the user|information', 13], [1501, 301, 'Top left tag with|user information', 14],
  [1335, 500, 'Shared recipes, nutritional info, upgrades of users…', 17, 'start'], [1557, 611, 'Send invitation|to friends', 22],
  [830, 817, 'Gestures and voice|commands', 22], [939, 822, 'Recipe is|acknowledged by|others (likes)', 23], [1020, 886, 'New experience points and|money earned by the user.', 25, 'start']];
/* arrows: [points, colour, step, label, label x, label y] — y = yes (green), n = no (red), l = plain flow */
const CBF_E = [
  ['810,322 803,338 820,352', 'l', 0], ['850,388 850,422 876,422', 'l', 1],
  ['920,405 920,378', 'n', 1, 'No', 931, 393], ['920,348 920,321', 'l', 2], ['920,293 920,265', 'l', 3], ['921,237 921,210', 'l', 4],
  ['922,175 922,148', 'y', 5, 'Yes', 934, 163], ['965,192 1033,192 1033,250 965,250', 'n', 5, 'No', 999, 241],
  ['965,133 988,133', 'l', 6], ['1075,133 1097,133', 'l', 7],
  ['1185,133 1208,133 1208,93 838,93 838,250 780,250 780,366 820,366', 'n', 8, 'No', 1218, 113],
  ['1141,151 1141,176', 'y', 8, 'Yes', 1153, 162], ['1141,204 1141,230', 'l', 9],
  ['1185,249 1236,249', 'n', 10, 'No', 1207, 241], ['1098,249 1052,249 1052,348', 'y', 10, 'Yes', 1066, 259],
  ['962,422 1033,422 1033,378', 'y', 2, 'Yes', 997, 416], ['1033,349 1068,349 1068,310 1097,310', 'l', 11],
  ['1323,249 1348,249', 'l', 12], ['1435,249 1453,249', 'l', 13], ['1392,264 1392,289', 'l', 13], ['1430,304 1453,304', 'l', 14],
  ['1280,263 1280,276 1167,276 1167,295', 'l', 12], ['1141,267 1141,295', 'l', 11], ['1141,323 1141,351', 'l', 12],
  ['1183,370 1655,370 1655,933 622,933 622,698 829,698', 'l', 13],
  ['1141,388 1141,416', 'n', 13, 'No', 1154, 401], ['1184,431 1210,431', 'y', 14, 'Yes', 1193, 424], ['1210,441 1184,441', 'n', 14, 'No', 1199, 451],
  ['1297,435 1324,435', 'l', 15], ['1141,453 1141,480', 'n', 14, 'No', 1154, 467],
  ['1184,495 1210,495', 'y', 15, 'Yes', 1193, 489], ['1210,505 1184,505', 'n', 15, 'No', 1199, 513], ['1297,500 1324,500', 'l', 16],
  ['1141,517 1141,544', 'n', 15, 'No', 1154, 531], ['1232,514 1232,562', 'y', 16], ['1224,562 1224,520', 'n', 16, 'No', 1214, 533],
  ['1297,576 1324,576', 'l', 17], ['1411,577 1436,577 1436,540 1252,540 1252,562', 'y', 18, 'Yes', 1453, 559],
  ['1597,567 1597,540 1436,540', 'y', 22], ['1368,595 1368,625', 'n', 18, 'No', 1380, 610],
  ['1325,644 1252,644 1252,591', 'n', 19, 'No', 1285, 636], ['1411,644 1438,644', 'y', 19, 'Yes', 1421, 632],
  ['1525,644 1552,644', 'l', 20], ['1596,630 1596,595', 'l', 21],
  ['1098,563 1080,563 1080,503 873,503 873,527', 'y', 16, 'Yes', 851, 518], ['714,527 1026,527', 'y', 16],
  ['714,527 714,548', 'y', 16], ['822,527 822,548', 'y', 16], ['924,527 924,548', 'y', 16], ['1026,527 1026,548', 'y', 16],
  ['714,576 714,597 1026,597 1026,576', 'l', 17], ['873,597 873,617', 'l', 17],
  ['722,591 1020,591', 'n', 18], ['863,617 863,604', 'n', 18, 'No', 855, 606],
  ['873,648 873,684', 'y', 18, 'Yes', 885, 667], ['863,684 863,650', 'n', 19, 'No', 849, 667],
  ['831,708 714,708 714,747', 'y', 19, 'Yes', 757, 716], ['916,700 1010,700 1010,832 1098,832', 'y', 20, 'Yes', 1025, 823],
  ['760,763 785,763', 'l', 20], ['873,763 897,763', 'l', 21], ['829,778 829,802', 'l', 21], ['940,778 940,805', 'l', 22], ['940,846 940,866', 'l', 23],
  ['984,881 1008,881', 'l', 24], ['897,883 646,883 646,527 714,527', 'l', 25],
  ['1141,581 1141,609', 'n', 16, 'No', 1155, 595], ['1141,646 1141,675 1072,675 1072,690', 'y', 17, 'Yes', 1158, 660], ['1141,675 1209,675 1209,690', 'y', 17],
  ['1072,720 1072,738 1209,738 1209,720', 'l', 18], ['1141,738 1141,760', 'l', 18], ['1141,790 1141,815', 'l', 19],
  ['1184,832 1283,832 1283,670 1228,670 1228,628 1185,628', 'n', 20, 'No', 1266, 823]];
const cbfLabel = (x, y, t, cls = '', anchor = 'middle') => { const L = t.split('|'), h = 11.5;
  return `<text x="${x}" y="${y - (L.length - 1) * h / 2 + 3.5}" text-anchor="${anchor}" class="${cls}">${L.map((l, i) => `<tspan x="${x}" dy="${i ? h : 0}">${escH(l)}</tspan>`).join('')}</text>`; };
const cbfNode = ([x, y, k, t, s]) => {
  const g = (inner) => `<g class="cbf-n" style="--d:${s * .2}s;transform-origin:${x}px ${y}px">${inner}</g>`;
  if(k === 'e'){ const rx = Math.max(43, ...t.split('|').map(l => l.length * 2.95 + 12)); return g(`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${t.includes('|') ? 19 : 17}" class="cbf-e"/>${cbfLabel(x, y, t, 'cbf-te')}`); }
  if(k === 'phone') return g(`<rect x="${x - 13}" y="${y - 21}" width="26" height="42" rx="4" class="cbf-ic"/><line x1="${x - 13}" y1="${y - 14}" x2="${x + 13}" y2="${y - 14}" class="cbf-ic"/><line x1="${x - 13}" y1="${y + 14}" x2="${x + 13}" y2="${y + 14}" class="cbf-ic"/>`);
  if(k === 'person') return g(`<circle cx="${x}" cy="${y - 8}" r="9" fill="${CBF_C.a}"/><path d="M${x - 15} ${y + 18}c0-12 7-17 15-17s15 5 15 17z" fill="${CBF_C.a}"/>`);
  if(k === 'store') return g(`<rect x="${x - 22}" y="${y - 10}" width="20" height="20" rx="4" fill="#fff" stroke="${CBF_C.a}" stroke-width="1.5"/><path d="M${x - 16} ${y - 5}l9 5-9 5z" fill="${CBF_C.a}"/><rect x="${x + 3}" y="${y - 10}" width="20" height="20" rx="4" fill="${CBF_C.a}"/><circle cx="${x + 13}" cy="${y + 1}" r="5" fill="#fff"/>`);
  const w = Math.max(80, ...t.split('|').map(l => l.length * 4.9 + 12)), h = t.includes('|') ? 28 : 24;
  return g(`<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${k === 'a' ? 3 : 2}" class="cbf-${k}"/>${cbfLabel(x, y, t, 'cbf-t' + k)}`);
};
const cbfSvg = () => `<svg class="cbf-svg" viewBox="615 35 1050 915" role="img" aria-label="Cook Book user flow. A visitor downloads and installs the app, signs in or creates an account, and reaches Home. From Home they can see the recipe of the day, their profile, a social feed with cooking challenges they can accept, create and send to friends, their cook book of recipe lists, or search and scan for recipes. Choosing a recipe starts it: step 1 find ingredients, step 2 video and instructions with gestures and voice commands, step 3 share the recipe, which unlocks new recipes, experience points and money.">
    <defs>${Object.entries(CBF_C).map(([k, c]) => `<marker id="cbf-ar-${k}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M1 1L9 5L1 9" fill="none" stroke="${c}" stroke-width="2"/></marker>`).join('')}</defs>
    <g class="cbf-legend"><path d="M1295 42H1565V202H1412V127H1295Z" transform="translate(0 0)"/>
      <rect x="1331" y="59" width="86" height="27" rx="3" class="cbf-a"/><text x="1374" y="104">Action involved</text>
      <ellipse cx="1497" cy="74" rx="43" ry="18" class="cbf-e"/><text x="1497" y="108">Executed action?</text>
      <rect x="1455" y="133" width="85" height="26" rx="2" class="cbf-o"/><text x="1497" y="174">Object involved</text></g>
    ${CBF_E.map(([p, c, s]) => `<polyline points="${p}" class="cbf-l cbf-k-${c}" marker-end="url(#cbf-ar-${c})" style="--d:${s * .2 + .1}s"/>`).join('')}
    ${CBF_E.filter(e => e[3]).map(([, c, s, t, x, y]) => `<text x="${x}" y="${y}" class="cbf-yn cbf-yn-${c}" style="--d:${s * .2 + .25}s">${t}</text>`).join('')}
    ${CBF_N.map(cbfNode).join('')}
    ${CBF_T.map(([x, y, t, s, a]) => `<g class="cbf-n" style="--d:${s * .2}s">${cbfLabel(x, y, t, 'cbf-note', a || 'middle')}</g>`).join('')}
  </svg>`;
const pjCookFlow = () => `<div class="cbx cbx-flow"><div class="pj-screens-head"><b>User flow</b><span>How people move through Cook Book</span></div>
    <div class="cbf-box">${cbfSvg()}<button type="button" class="cbf-max" aria-label="See the user flow full screen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>Full screen</button></div></div>`;
/* full screen: the diagram fills the window so the small labels can be read */
document.addEventListener('click', e => {
  const b = e.target.closest('.cbf-max'); if(!b) return;
  const box = b.closest('.cbf-box'), on = !box.classList.contains('cbf-full');
  /* lifted out to the page body while full screen, so nothing around it can clip it */
  if(on){ box._spot = document.createComment('cbf'); box.before(box._spot); document.body.appendChild(box); }
  else if(box._spot){ box._spot.replaceWith(box); box._spot = null; }
  box.classList.toggle('cbf-full', on); document.documentElement.classList.toggle('fb-lock', on);
  b.lastChild.textContent = on ? 'Close' : 'Full screen'; b.setAttribute('aria-label', on ? 'Close full screen' : 'See the user flow full screen');
});
addEventListener('keydown', e => { if(e.key !== 'Escape') return; const box = document.querySelector('.cbf-box.cbf-full'); if(box) box.querySelector('.cbf-max').click(); });

/* ================= COOK BOOK INITIAL WIREFRAMES =================
   The wireframe board starts as a faint ghost; each screen then lights up in the order of the flow,
   and once all are in, the arrows between them come up too. */
const CBW_S = [[31,50,120,205],[129,50,217,205],[226,50,314,205],[325,48,411,233],[421,78,510,233],[423,246,511,400],[324,246,411,400],
  [20,224,108,487],[116,233,205,388],[116,398,205,555],[116,571,204,727],[116,743,204,942],[216,232,304,388],[216,400,304,554],
  [325,413,411,565],[427,413,512,565],[217,571,304,727],[325,576,411,731],[425,576,513,732],[526,576,613,732],[625,576,712,732],
  [625,743,712,898],[526,743,613,898],[425,743,513,898],[526,413,614,569],[625,413,712,569]];
/* a guided tour: the camera glides from one group of screens to the next, in the order of the flow,
   then pulls back to show the whole board */
const CBW_TOUR = [[[0, 1, 2, 3], 'Sign up and set up a profile'], [[4, 5, 6], 'Welcome, the menu and the recipe of the day'],
  [[7, 8, 9], 'Profile, home and the challenge feed'], [[10, 11, 16], 'Create a challenge and pick a recipe'],
  [[12, 13, 14, 15], 'Recipe groups to cook with friends'], [[24, 25], 'Search, or scan your ingredients'],
  [[17, 18, 19, 20], 'Step 1: get the ingredients · Step 2: follow the instructions'], [[21, 22, 23], 'Step 3: share your dish, and congrats!'],
  [null, 'The whole flow, 26 screens']];
/* TCPA wireframe phones, in Laura's artboard coordinates (the board image is cropped from x 150, y 390 at 1600/1610 scale) */
const TCW_D = { r1:[410, 880, [[168, 395], [447, 673], [727, 951], [980, 1207], [1236, 1462], [1493, 1720]]], r2:[932, 1400, [[175, 401], [449, 675], [726, 952], [982, 1208], [1247, 1473], [1502, 1729]]], r3:[1430, 1898, [[175, 402], [454, 680], , , [985, 1211], [1247, 1474]]] };
const TCW_S = {}; Object.entries(TCW_D).forEach(([r, [y0, y1, xs]]) => xs.forEach((x, i) => { if(x) TCW_S[r + (i + 1)] = [(x[0] - 150) * .9938, (y0 - 390) * .9938, (x[1] - 150) * .9938, (y1 - 390) * .9938]; }));
/* TCPA screen designs, in the slide's coordinates (the board is cropped from x 90, y 180 at 1600/1460 scale) */
const TCD_D = [[200, 640, [103, 395, 688, 981, 1284]], [685, 1122, [103, 395, 688, 982, 1284]], [1180, 1617, [103, 396, 688, 982, 1285]], [1692, 2130, [101, 394]]];
const TCD_S = {}; TCD_D.forEach(([y0, y1, xs], r) => xs.forEach((x, i) => { const k = 1600 / 1460; TCD_S[`d${r + 1}${i + 1}`] = [(x - 90) * k, (y0 - 180) * k, (x + 246 - 90) * k, (y1 - 180) * k]; }));
const TOURS = {
  cb:{ img:'cb_wire', w:735, h:988, S:CBW_S, all:[8, 38, 727, 950], T:CBW_TOUR },
  tc:{ img:'tc_wire', w:1600, h:1520, S:TCW_S, all:[0, 0, 1600, 1520], T:[
    [['r11', 'r12'], 'Splash screen and options: start the experience or learn about TCPA'], [['r13', 'r14', 'r15', 'r16'], 'Instructions: how to place and move the content'],
    [['r25', 'r26'], 'More instructions: help and contacting the sales department'], [['r23', 'r24'], 'The menu with every training stage, and the AR camera view'],
    [['r35', 'r36'], 'Take a picture and share it'], [['r21', 'r22', 'r31', 'r32'], 'About, credits, licences and contact'], [null, 'The whole flow']] },
  tc2:{ img:'tc_design', w:1600, h:2169, S:TCD_S, all:[0, 0, 1600, 2169], T:[
    [['d11', 'd12'], 'Slide to begin, then choose an option'], [['d13', 'd14', 'd15'], 'Choose an AR marker or a flat surface, then place the content'],
    [['d22', 'd23', 'd24', 'd25'], 'Instructions: move and scale, share, contact the sales team and get help'], [['d21', 'd31'], 'The AR view on site and the training menu'],
    [['d32', 'd33', 'd34', 'd35'], 'About, credits, licences and contact'], [['d41', 'd42'], 'Share a picture or ask a question'], [null, 'The whole interface']] } };
/* every tour opens on the whole board, then zooms in group by group */
Object.values(TOURS).forEach(t => { const w = t.T.findIndex(x => !x[0]); if(w > 0) t.T.unshift(...t.T.splice(w, 1)); });
const pjTour = (id, title, sub, alt) => { const t = TOURS[id];
  return `<div class="cbx cbx-wire"><div class="pj-screens-head"><b>${title}</b><span>${sub}</span></div>
    <div class="cbw-tour" data-tour="${id}">
      <div class="cbw-view"><img loading="lazy" decoding="async" src="${DATA.eth[t.img]}" alt="${escH(alt)}" style="width:${t.w}px;height:${t.h}px" draggable="false"><span class="cbw-frame" aria-hidden="true"></span></div>
      <div class="cbw-bar">
        <button type="button" class="cbw-prev" aria-label="Previous screens"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        <p class="cbw-cap" aria-live="polite"></p>
        <button type="button" class="cbw-next" aria-label="Next screens"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      </div>
      <div class="cbw-dots">${t.T.map(x => `<button type="button" aria-label="${escH(x[1])}"><i></i></button>`).join('')}</div>
    </div></div>`; };
const pjCookWire = () => pjTour('cb', 'Initial wireframes', 'The first digital screens', 'Cook Book initial wireframes: 26 numbered screens, from the splash screen and sign-up through home, challenges and recipe groups to cooking a recipe in three steps and a congratulations screen.');
function initWire(sec){ sec.querySelectorAll('.cbw-tour').forEach(root => tourRun(root, TOURS[root.dataset.tour])); }
function tourRun(root, cfg){
  const view = root.querySelector('.cbw-view'), img = view.querySelector('img'), frame = view.querySelector('.cbw-frame');
  const cap = root.querySelector('.cbw-cap'), dots = [...root.querySelectorAll('.cbw-dots button')], T = cfg.T;
  let at = T.length - 1, t = 0, seen = false, hover = false;
  const go = () => { clearTimeout(t); if(seen && !hover && !pjReduce) t = setTimeout(() => show(at + 1), at === T.length - 1 ? 4500 : 3600); };
  const show = i => {
    at = (i + T.length) % T.length;
    const ids = T[at][0], W = view.clientWidth, H = view.clientHeight, pad = cfg.w / 60;
    let [x0, y0, x1, y1] = ids ? ids.reduce((r, k) => { const q = cfg.S[k]; return [Math.min(r[0], q[0]), Math.min(r[1], q[1]), Math.max(r[2], q[2]), Math.max(r[3], q[3])]; }, [1e9, 1e9, -1e9, -1e9]) : cfg.all;
    x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
    const k = Math.min(W / (x1 - x0), H / (y1 - y0)), tx = W / 2 - (x0 + x1) / 2 * k, ty = H / 2 - (y0 + y1) / 2 * k;
    img.style.transform = `translate(${tx}px,${ty}px) scale(${k})`;
    frame.style.cssText = ids ? `left:${x0 * k + tx}px;top:${y0 * k + ty}px;width:${(x1 - x0) * k}px;height:${(y1 - y0) * k}px;opacity:1` : 'opacity:0';
    cap.innerHTML = `<b>${at + 1}/${T.length}</b>${escH(T[at][1])}`;
    dots.forEach((d, n) => d.classList.toggle('on', n === at));
    go(); };
  root.querySelector('.cbw-prev').addEventListener('click', () => show(at - 1));
  root.querySelector('.cbw-next').addEventListener('click', () => show(at + 1));
  dots.forEach((d, i) => d.addEventListener('click', () => show(i)));
  root.addEventListener('pointerenter', () => { hover = true; clearTimeout(t); });
  root.addEventListener('pointerleave', () => { hover = false; go(); });
  new IntersectionObserver(es => es.forEach(e => { const was = seen; seen = e.isIntersecting; if(seen && !was) show(0); else if(!seen) clearTimeout(t); }), { threshold:0.35 }).observe(root);
  new ResizeObserver(() => { img.style.transition = 'none'; frame.style.transition = 'none'; show(at); requestAnimationFrame(() => { img.style.transition = ''; frame.style.transition = ''; }); }).observe(view);
}

/* ================= TCPA USER FLOW =================
   Laura's TCPA user flow redrawn live, in the same style as Cook Book's. Coordinates follow her artboard. */
const TCF_N = [
  [275, 662, 'person', '', 0], [276, 763, 'phone', '', 0], [419, 860, 'e', 'App User ?', 1], [422, 756, 'store', '', 2],
  [420, 657, 'o', 'SEARCH', 3], [423, 560, 'o', 'TCPA app page|in the store', 4], [423, 459, 'e', 'Download?', 5],
  [424, 355, 'o', 'App|downloading', 6], [616, 355, 'o', 'App Installing', 7], [806, 355, 'e', 'Open?', 8],
  [805, 455, 'o', 'Splash Screen', 9], [805, 558, 'e', 'Slide', 10], [805, 662, 'o', 'Options screen', 11], [803, 769, 'e', 'Start experience?', 12],
  [805, 871, 'o', 'Instructions', 13], [1006, 872, 'e', 'Slide x6', 14], [802, 975, 'a', 'Press start button', 15], [805, 1073, 'o', 'AR screen', 16],
  [1006, 1073, 'o', 'Help button', 17], [1004, 1152, 'o', 'Share button', 17], [1006, 1231, 'o', 'Menu button', 17],
  [1208, 1153, 'e', 'Take picture?', 18], [1399, 1153, 'e', 'Share?', 19], [1208, 1232, 'e', 'Start training?', 18],
  [579, 972, 'e', 'About TCPA?', 13], [578, 1073, 'o', 'About screen', 14], [580, 1152, 'o', 'Credit screen', 15], [579, 1230, 'o', 'Licences screen', 16], [580, 1309, 'o', 'Contact screen', 17],
  ...['Trench digging', 'Pipe placement', 'Trench box place.', 'Lift', 'Plastic pipe knifing', 'Overfill', 'Concrete pipe ben.', 'Installation time', 'About', 'CC'].map((t, i) => [1401, 1233 + i * 78.8, 'o', t, 19 + i * .5])];
const TCF_T = [[676, 420, 'Sign In', 9], [1532, 1165, 'Share in|external apps', 20, 'start'], [579, 1405, 'Send external|message to TCPA', 19]];
const TCF_TR = [1312, 1391, 1470, 1548, 1627, 1706, 1785, 1863, 1942];
const TCF_E = [
  ['240,686 216,708 226,735', 'l', 0], ['296,800 296,850 330,862', 'l', 1], ['421,827 421,780', 'n', 1, 'No', 440, 808],
  ['423,735 423,684', 'l', 2], ['423,632 423,587', 'l', 3], ['423,535 423,492', 'l', 4], ['424,426 424,382', 'y', 5, 'Yes', 444, 408],
  ['498,459 617,459 617,560 500,560', 'n', 5, 'No', 558, 545], ['500,355 538,355', 'l', 6], ['692,355 728,355', 'l', 7],
  ['882,355 920,355 920,284 278,284 278,560 176,560 176,762 240,762', 'n', 8, 'No', 940, 320], ['805,388 805,428', 'y', 8, 'Yes', 826, 406],
  ['805,480 805,523', 'l', 9], ['805,592 805,635', 'l', 10], ['805,688 805,734', 'l', 11],
  ['805,802 805,845', 'y', 12, 'Yes', 826, 822], ['722,770 577,770 577,937', 'n', 12, 'No', 590, 757],
  ['880,872 928,872', 'y', 13, 'Yes', 898, 855], ['805,898 805,948', 'n', 13, 'No', 824, 923], ['1008,905 1008,976 880,976', 'l', 14],
  ['805,1001 805,1046', 'l', 15], ['880,1076 928,1076', 'l', 16], ['1083,1076 1131,1076 1131,812 855,812 855,842', 'l', 17],
  ['805,1100 805,1155 928,1155', 'l', 16], ['805,1155 805,1233 928,1233', 'l', 16], ['1082,1155 1130,1155', 'l', 17],
  ['1284,1155 1322,1155', 'y', 18, 'Yes', 1307, 1140], ['1476,1155 1520,1155', 'y', 19, 'Yes', 1496, 1140],
  ['1288,1138 1288,1016 822,1016 822,1046', 'n', 18, 'No', 1248, 1004], ['1402,1120 1402,1016 1288,1016', 'm', 19],
  ['1082,1233 1130,1233', 'l', 17], ['1284,1233 1324,1233', 'l', 18], ['1290,1245 1290,1942', 'm', 18],
  ...TCF_TR.map((y, i) => [`1290,${y} 1324,${y}`, 'l', 19 + i * .5]),
  ...[1326, 1405, 1484, 1562, 1641, 1719, 1797].map((y, i) => [`1290,${y} 786,${y}`, 'm', 20 + i * .5]), ['786,1797 786,1112', 'l', 23],
  ['1324,1885 424,1885 424,975 502,975', 'y', 24, 'Yes', 451, 1867], ['1324,1877 760,1877 760,1112', 'n', 24, 'No', 1228, 1863],
  ['654,968 707,968 707,1075 728,1075', 'n', 14, 'No', 683, 957], ['508,990 480,990 480,1312 503,1312', 'n', 14],
  ...[1074, 1153, 1231].map(y => [`480,${y} 503,${y}`, 'n', 14]), ['457,1152 457,1152', 'm', 14, 'No', 459, 1157],
  ['654,976 683,976 683,1312', 'm', 15], ...[1074, 1153, 1231, 1312].map(y => [`683,${y} 658,${y}`, 'l', 15]),
  ['580,1335 580,1376', 'y', 18, 'Yes', 600, 1356]];
const tcfLabel = (x, y, t, cls = '', anchor = 'middle') => { const L = t.split('|'), h = 18;
  return `<text x="${x}" y="${y - (L.length - 1) * h / 2 + 5}" text-anchor="${anchor}" class="${cls}">${L.map((l, i) => `<tspan x="${x}" dy="${i ? h : 0}">${escH(l)}</tspan>`).join('')}</text>`; };
const tcfNode = ([x, y, k, t, s]) => {
  const g = inner => `<g class="cbf-n" style="--d:${s * .18}s;transform-origin:${x}px ${y}px">${inner}</g>`;
  if(k === 'e') return g(`<ellipse cx="${x}" cy="${y}" rx="74" ry="32" class="cbf-e"/>${tcfLabel(x, y, t, 'cbf-te')}`);
  if(k === 'phone') return g(`<rect x="${x - 23}" y="${y - 37}" width="46" height="74" rx="6" class="cbf-ic"/><line x1="${x - 23}" y1="${y - 25}" x2="${x + 23}" y2="${y - 25}" class="cbf-ic"/><line x1="${x - 23}" y1="${y + 25}" x2="${x + 23}" y2="${y + 25}" class="cbf-ic"/>`);
  if(k === 'person') return g(`<circle cx="${x}" cy="${y - 14}" r="16" fill="#3f8f94"/><path d="M${x - 27} ${y + 32}c0-22 12-30 27-30s27 8 27 30z" fill="#3f8f94"/>`);
  if(k === 'store') return g(`<rect x="${x - 40}" y="${y - 18}" width="36" height="36" rx="7" fill="#fff" stroke="#3f8f94" stroke-width="2.5"/><path d="M${x - 29} ${y - 9}l16 9-16 9z" fill="#3f8f94"/><rect x="${x + 4}" y="${y - 18}" width="36" height="36" rx="7" fill="#fff" stroke="#3f8f94" stroke-width="2.5"/><circle cx="${x + 22}" cy="${y + 2}" r="9" fill="#3f8f94"/>`);
  const h = t.includes('|') ? 50 : 46;
  return g(`<rect x="${x - 74}" y="${y - h / 2}" width="148" height="${h}" rx="4" class="cbf-${k}"/>${tcfLabel(x, y, t, 'cbf-t' + k)}`);
};
const pjTcFlow = () => `<div class="cbx cbx-flow"><div class="pj-screens-head"><b>User flow</b><span>How engineers move through the app</span></div>
  <div class="cbf-box"><svg class="cbf-svg tcf-svg" viewBox="160 270 1480 1700" role="img" aria-label="TCPA user flow. A user finds and downloads the app, opens it and slides through to the options screen. They can start the AR experience, read six instruction slides and press start, or open the about, credits, licences and contact screens. The AR screen has help, share and menu buttons: share takes a picture to share in other apps, and the menu starts training in any stage of installation, from trench digging and pipe placement to overfill and installation time.">
    <defs>${Object.entries(CBF_C).map(([k, c]) => `<marker id="tcf-ar-${k}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M1 1L9 5L1 9" fill="none" stroke="${c}" stroke-width="2"/></marker>`).join('')}</defs>
    <g class="cbf-legend"><path d="M1008 425H1480V705H1212V570H1008Z"/><rect x="1073" y="456" width="147" height="48" rx="4" class="cbf-a"/><text x="1149" y="532">Action involved</text>
      <ellipse cx="1360" cy="483" rx="74" ry="33" class="cbf-e"/><text x="1362" y="538">Executed action?</text><rect x="1289" y="584" width="147" height="48" rx="4" class="cbf-o"/><text x="1364" y="654">Object involved</text></g>
    ${TCF_E.map(([p, c, s]) => `<polyline points="${p}" class="cbf-l cbf-k-${c === 'm' ? 'l' : c}"${c === 'm' ? '' : ` marker-end="url(#tcf-ar-${c})"`} style="--d:${s * .18 + .1}s"/>`).join('')}
    ${TCF_E.filter(e => e[3]).map(([, c, s, t, x, y]) => `<text x="${x}" y="${y}" class="cbf-yn cbf-yn-${c === 'm' ? 'n' : c}" style="--d:${s * .18 + .25}s">${t}</text>`).join('')}
    ${TCF_N.map(tcfNode).join('')}
    ${TCF_T.map(([x, y, t, s, a]) => `<g class="cbf-n" style="--d:${s * .18}s">${tcfLabel(x, y, t, 'cbf-note', a || 'middle')}</g>`).join('')}
  </svg><button type="button" class="cbf-max" aria-label="See the user flow full screen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>Full screen</button></div></div>`;
/* ================= RESEARCH PAGES =================
   Each research item opens a page that looks like a project page, but in place of the process
   it holds the full thesis as a book you can page through. */
const RESEARCH = [
  { slug:'colombianness', title:'Colombianness in Art', kind:'M.F.A. thesis', year:'2022', color:'#e0a21c',
    cover:() => 'art/zarina/o1.webp',
    lede:'A thesis that defines "Colombianness" through Fernando Botero\'s paintings and interviews, then uses it to redesign Zarina from King of Fighters XIV into a game-ready character Colombian players can see themselves in.',
    facts:[['Degree', 'MFA Thesis at SCAD', 'role'], ['Year', '2022', 'time'], ['Research focus', 'Cultural identity & representation', 'focus'], ['Core challenge', 'Defining an abstract cultural concept', 'challenge'],
      ['Research approach', 'Conceptualization and validation', 'approach'], ['Design outcome', 'Character design', 'outcome'], ['Research strength', 'Translating culture into design criteria', 'strength']] },
  { slug:'radio-drama', title:'Recontextualizing the Radionovela as an Interactive Audio Experience for Digital Natives', kind:'B.F.A. thesis', year:'2013', color:'#e2558f',
    cover:() => DATA.radio,
    lede:'A narrative experience based on the radionovela. Our B.F.A. thesis asked how the storytelling of the classic radio drama could live on in technology that opens up new ways to interact. The answer was InStory, an app where young listeners don\'t just hear a story but step into it as one of its characters.',
    facts:[['Degree', 'Undergraduate degree thesis project at Universidad Icesi', 'role'], ['Year', '2013', 'time'], ['Research focus', 'Narrative audio experiences & interaction design', 'focus'], ['Core challenge', 'Keeping digital natives engaged with serialized audio stories', 'challenge'],
      ['Research approach', 'Qualitative, experience-design-driven study', 'approach'], ['Design outcome', 'InStory, an interactive audio-story app', 'outcome'], ['Research strength', 'Turning fieldwork findings into design determinants', 'strength']] },
  { slug:'horroroid', title:'Horroroid', kind:'HCI study', year:'2016', color:'#7b5bc4', doc:'paper',
    cover:() => (P.find(p => p.slug === 'horroroid') || {}).cover,
    lede:'A two-player horror game built as an experiment: can a frightening, picture-based interface make friends trust each other less than one that shows the same information as numbers? We designed the game, ran it with 16 students and compared the results with an earlier study.',
    facts:[['Degree', 'HCI 2 course project at Universidad Icesi', 'role'], ['Year', '2016', 'time'], ['Research focus', 'Interface design & interpersonal trust', 'focus'], ['Core challenge', 'Representing trust graphically without losing clarity', 'challenge'],
      ['Research approach', 'Within-subject experiment with comparative benchmark', 'approach'], ['Design outcome', 'Horroroid, a survival horror trust game', 'outcome'], ['Research strength', 'Demonstrating that visual and narrative framing shifts player trust', 'strength']] },
  { slug:'hermeneutic-ai', title:'Hermeneutic AI for collective meaning making', kind:'Research in progress', year:'2026', color:'#6c4fd8', locked:'book/hermeneutic-ai/locked.txt', ratio:596 / 842,
    cover:() => DATA.eth.hm_cover,
    lede:'',
    facts:[] }
];
/* research behind a password: the pages and the summary are encrypted (AES-GCM, key from the password with PBKDF2),
   so they can only be read once the right password is entered. Unlocked research stays open until the page is reloaded. */
const RS_OPEN = {};
async function rsUnlock(r, pass){
  const b64 = (await (await fetch(r.locked)).text()).trim(), bin = atob(b64), buf = new Uint8Array(bin.length);
  for(let k = 0; k < bin.length; k++) buf[k] = bin.charCodeAt(k);
  const salt = buf.slice(0, 16), iv = buf.slice(16, 28), data = buf.slice(28);
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name:'PBKDF2', salt, iterations:310000, hash:'SHA-256' }, base, { name:'AES-GCM', length:256 }, false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name:'AES-GCM', iv }, key, data);
  RS_OPEN[r.slug] = JSON.parse(new TextDecoder().decode(plain));
  window.__lockPass = pass;
}
const rsDet = slug => (RS_DETAIL[slug] || (RS_OPEN[slug] && RS_OPEN[slug].detail) || []).filter(x => !String(x[0]).startsWith('__'));
const RS_LOCK_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
const rsLockCard = r => `<div class="rs-lock"><img loading="lazy" decoding="async" class="rs-lock-art" src="${r.cover()}" alt=""><form class="rs-lock-form" autocomplete="off">
  <span class="rs-lock-tag">${RS_LOCK_IC}Research in progress</span><b>This paper hasn't been published yet</b><p>Enter the password to read the paper and its summary.</p>
  <div class="rs-lock-row"><label class="vh" for="rs-pass">Password</label><input id="rs-pass" type="password" placeholder="Password" required><button type="submit">Unlock</button></div>
  <p class="rs-lock-msg" role="status" aria-live="polite"></p></form></div>`;
const RS_BOOK_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';

/* the books whose pages are in: each page is its own image file next to the page, loaded as it comes near */
/* a level listed in "sheet" is packed into sheets of cols × rows pages (fewer files): "file#cell@colsxrows" names one page in it */
const RS_BOOKS = { 'colombianness':{ n:102, ratio:595.28 / 771.19, sheet:{ src:[4, 2], hi:[2, 2], thumb:[11, 10] } },
  'radio-drama':{ n:92, ratio:943 / 1220, en:'book/radio-drama/en.json', one:true, sheet:{ thumb:[10, 10] } }, 'horroroid':{ n:17, ratio:596 / 842, en:'book/horroroid/en.json', sheet:{ thumb:[5, 4] } } };
/* a page cut out of its sheet once, then kept as its own small image */
const RS_SHEETS = {}, RS_CUTS = {};
function rsCut(ref){
  if(!ref.includes('@')) return Promise.resolve(ref);
  if(RS_CUTS[ref]) return RS_CUTS[ref];
  const [file, rest] = ref.split('#'), [cell, grid] = rest.split('@'), [cols, rows] = grid.split('x').map(Number), k = +cell;
  const sheet = RS_SHEETS[file] || (RS_SHEETS[file] = new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = file; }));
  return RS_CUTS[ref] = sheet.then(im => new Promise(ok => {
    const w = im.naturalWidth / cols, h = im.naturalHeight / rows, c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h);
    c.getContext('2d').drawImage(im, (k % cols) * w, Math.floor(k / cols) * h, w, h, 0, 0, c.width, c.height);
    c.toBlob(b => ok(b ? URL.createObjectURL(b) : c.toDataURL()), 'image/jpeg', .9);
  }));
}
const rsSet = (im, ref) => { if(im.dataset.cur === ref) return; im.dataset.cur = ref; rsCut(ref).then(u => { if(im.dataset.cur === ref) im.src = u; }); };
/* the pages of a book: the PDF pages once they are in, otherwise a short stand-in book */
function rsPages(r){
  if(r.locked && RS_OPEN[r.slug]) return { ratio:r.ratio, pages:RS_OPEN[r.slug].pages };
  const b = RS_BOOKS[r.slug], nn = k => String(k).padStart(3, '0');
  const at = (lv, pre, k) => { const g = b.sheet && b.sheet[lv]; if(!g) return `book/${r.slug}/${pre}${nn(k + 1)}.webp`; const per = g[0] * g[1];
    return `book/${r.slug}/${lv}/${nn(k + 1)}.webp`; };
  if(b) return { ratio:b.ratio, en:b.en, pages:Array.from({ length:b.n }, (_, k) => ({ src:b.one ? at('hi', 'h', k) : at('src', '', k), hi:at('hi', 'h', k), thumb:at('thumb', 't', k) })) };
  const t = escH(r.title);
  return { ratio:.707, pages:[
    { html:`<div class="fb-ph fb-ph-cover" style="--c:${r.color}"><img loading="lazy" decoding="async" src="${r.cover()}" alt=""><div><small>${escH(r.kind)}</small><b>${t}</b><span>Laura Londoño</span></div></div>` },
    { html:`<div class="fb-ph"><small>${escH(r.kind)}${r.year ? ' · ' + r.year : ''}</small><b>${t}</b><p>${escH(r.lede)}</p></div>` },
    { html:`<div class="fb-ph"><span class="fb-ph-ic">${RS_BOOK_IC}</span><b>The full thesis is on its way</b><p>Every page of the research will be readable right here.</p></div>` },
    { html:`<div class="fb-ph fb-ph-back" style="--c:${r.color}"><b>LOLO</b><span>Laura Londoño</span></div>` }
  ] };
}

/* ---------- the flipbook ----------
   Leaves are stacked on the right half of the book and hinge on the spine. A leaf carries two pages,
   front and back; turned leaves lie on the left. On narrow screens each leaf carries one page and the
   book shows only its right half, so the pages turn away to the left. */
function flipbook(root, book){
  const pages = book.pages, n = pages.length;
  const stage = root.querySelector('.fb-book'), wrap = root.querySelector('.fb-stage');
  const cnt = root.querySelector('.fb-count'), range = root.querySelector('.fb-range'), thumbs = root.querySelector('.fb-thumbs');
  let single = false, leaves = [], at = 0, drag = null, busy = false, shownNow = [];
  /* English: the translation of the pages that are open, beside or below the book */
  const enBtn = root.querySelector('.fb-en-btn'), enBox = root.querySelector('.fb-en-text'), enHead = root.querySelector('.fb-en-pages');
  let en = null, enLoading = null;
  const enFmt = t => { const inl = x => escH(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>');
    return t.split(/\n{2,}/).map(bl => { const lines = bl.split('\n');
      if(lines.every(l => /^- /.test(l))) return `<ul>${lines.map(l => `<li>${inl(l.slice(2))}</li>`).join('')}</ul>`;
      if(lines.every(l => /^\d+\. /.test(l) || /^ {2,}- /.test(l))) return `<ol>${lines.filter(l => /^\d+\. /.test(l)).map(l => `<li>${inl(l.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`;
      if(lines.every(l => /^> /.test(l))) return `<blockquote>${lines.map(l => inl(l.slice(2))).join('<br>')}</blockquote>`;
      const h = bl.match(/^(#{1,3}) (.*)$/m);
      if(h && lines.length === 1) return `<h${h[1].length + 2}>${inl(h[2])}</h${h[1].length + 2}>`;
      return lines.map(l => { const m = l.match(/^(#{1,3}) (.*)$/); return m ? `<h${m[1].length + 2}>${inl(m[2])}</h${m[1].length + 2}>` : `<p>${inl(l)}</p>`; }).join('');
    }).join(''); };
  const enPaint = () => { if(!root.classList.contains('fb-en') || !enBox) return;
    if(!en){ enBox.innerHTML = '<p class="fb-en-wait">Loading the translation…</p>'; return; }
    const ks = shownNow.length ? shownNow : [n];
    enHead.textContent = ks.length > 1 ? `Pages ${ks[0]}–${ks[1]}` : `Page ${ks[0]}`;
    enBox.innerHTML = ks.map(k => `<section><span class="fb-en-k">Page ${k}</span>${en[k] ? enFmt(en[k]) : '<p class="fb-en-wait">No text on this page.</p>'}</section>`).join('');
    enBox.scrollTop = 0; };
  const enToggle = on => { root.classList.toggle('fb-en', on); enBtn.setAttribute('aria-pressed', on);
    if(on && !en && !enLoading) enLoading = fetch(book.en).then(r => r.json()).then(j => { en = j; enPaint(); }).catch(() => { enBox.innerHTML = '<p class="fb-en-wait">The translation could not load. Please try again.</p>'; enLoading = null; });
    enPaint(); requestAnimationFrame(size); };
  if(enBtn){ if(book.en) enBtn.addEventListener('click', () => enToggle(!root.classList.contains('fb-en'))); else enBtn.hidden = true; }
  const face = p => p ? (p.src ? `<img loading="lazy" decoding="async" src="" data-src="${p.src}"${p.hi ? ` data-hi="${p.hi}"` : ''} alt="" draggable="false" decoding="async">` : p.html) : '';
  const build = () => {
    single = wrap.clientWidth < 640;
    root.classList.toggle('fb-single', single);
    const per = single ? 1 : 2, count = Math.ceil((single ? n : n + 1) / per);
    /* in the spread view the cover sits alone on the right, so the first leaf's back is page 1 */
    const pair = j => single ? [pages[j], null] : [pages[j * 2], pages[j * 2 + 1]];
    stage.innerHTML = Array.from({ length:count }, (_, j) => { const [a, b] = pair(j);
      return `<div class="fb-leaf" data-j="${j}"><div class="fb-face fb-front">${face(a)}<i class="fb-shade"></i></div><div class="fb-face fb-back">${face(b)}<i class="fb-shade"></i></div></div>`; }).join('');
    leaves = [...stage.children];
    at = Math.min(at, leaves.length); range.max = leaves.length; size(); paint(); };
  const size = () => {
    const W = wrap.clientWidth, maxed = root.classList.contains('fb-max'), pad = maxed ? 12 : single ? 20 : 28;
    const H = maxed ? wrap.clientHeight : innerHeight * .84;
    const pw = Math.min(single ? W - pad * 2 : (W - pad * 2) / 2, (H - pad * 2) * book.ratio), ph = pw / book.ratio;
    root.style.setProperty('--pw', pw + 'px'); root.style.setProperty('--ph', ph + 'px');
    wrap.style.height = maxed ? '' : (ph + pad * 2) + 'px'; };
  /* pages load as they come near; in full screen the sharper copies are used */
  const load = j => { const l = leaves[j]; if(!l) return; const hi = root.classList.contains('fb-max');
    l.querySelectorAll('img[data-src]').forEach(im => { const want = hi && im.dataset.hi ? im.dataset.hi : im.dataset.src; if(im.dataset.cur !== want && !(im.dataset.got === 'hi' && !hi)) { rsSet(im, want); im.dataset.got = want === im.dataset.hi ? 'hi' : 'lo'; } }); };
  const paint = () => {
    leaves.forEach((l, j) => { const on = j < at; l.classList.toggle('turned', on); l.style.zIndex = on ? j + 1 : leaves.length * 2 - j; l.style.removeProperty('--a'); l.hidden = j < at - 2 || j > at + 1; });
    for(let j = at - 2; j <= at + 3; j++) load(j);
    /* pages showing: the back of the last turned leaf and the front of the next one */
    const L = single ? [] : [at * 2 - 1], R = single ? [at] : [at * 2];
    const shown = [...L, ...R].filter(k => k >= 0 && k < n).map(k => k + 1);
    shownNow = shown; enPaint();
    cnt.textContent = shown.length ? (shown.length > 1 ? `${shown[0]}–${shown[1]}` : shown[0]) + ` / ${n}` : `End / ${n}`;
    range.value = at;
    root.classList.toggle('fb-closed', at === 0 && !single); root.classList.toggle('fb-end', at >= leaves.length && !single);
    thumbs.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', shown.includes(k + 1)));
  };
  const turn = (to, ms = 650) => {
    to = Math.max(0, Math.min(leaves.length, to)); if(to === at || busy) return;
    const dir = to > at ? 1 : -1, steps = Math.abs(to - at);
    if(steps > 2 || pjReduce){ at = to; paint(); return; }
    busy = true; const j = dir > 0 ? at : at - 1, l = leaves[j];
    [j - 1, j, j + 1, j + 2].forEach(k => { if(leaves[k]) leaves[k].hidden = false; });
    load(j); load(j + dir);
    l.style.zIndex = leaves.length * 3; l.classList.add('moving'); l.style.setProperty('--ms', ms + 'ms');
    requestAnimationFrame(() => { l.classList.toggle('turned', dir > 0); });
    setTimeout(() => { l.classList.remove('moving'); at += dir; paint(); busy = false; if(at !== to) turn(to, 420); }, ms);
  };
  /* drag a page to turn it: the leaf follows the pointer and finishes the turn, or falls back, on release */
  stage.addEventListener('pointerdown', e => {
    if(busy || e.button) return;
    const r = stage.getBoundingClientRect(), mid = single ? r.left : r.left + r.width / 2, right = e.clientX >= mid;
    const j = right ? at : at - 1; if(j < 0 || j >= leaves.length) return;
    drag = { j, right, x0:e.clientX, mid, w:single ? r.width : r.width / 2, moved:false }; stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    if(!drag) return; const dx = e.clientX - drag.x0;
    if(!drag.moved && Math.abs(dx) < 6) return;
    if(!drag.moved){ drag.moved = true; const l = leaves[drag.j]; [drag.j - 1, drag.j + 1, drag.j + 2].forEach(k => { if(leaves[k]){ leaves[k].hidden = false; load(k); } }); load(drag.j); l.style.zIndex = leaves.length * 3; l.classList.add('drag'); }
    const t = Math.max(0, Math.min(1, drag.right ? -dx / (drag.w * 1.3) : 1 - dx / (drag.w * 1.3)));
    leaves[drag.j].style.setProperty('--a', (-180 * t) + 'deg'); drag.t = t;
  });
  const up = e => {
    if(!drag) return; const d = drag; drag = null; const l = leaves[d.j];
    if(!d.moved){ turn(at + (d.right ? 1 : -1)); return; }
    l.classList.remove('drag'); l.classList.add('moving'); l.style.setProperty('--ms', '380ms');
    const done = d.right ? d.t > .3 : d.t > .7; l.style.removeProperty('--a'); l.classList.toggle('turned', done);
    busy = true; setTimeout(() => { l.classList.remove('moving'); at = done ? d.j + 1 : d.j; paint(); busy = false; }, 380);
  };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  root.querySelector('.fb-prev').addEventListener('click', () => turn(at - 1));
  root.querySelector('.fb-next').addEventListener('click', () => turn(at + 1));
  root.querySelector('.fb-first').addEventListener('click', () => turn(0));
  root.querySelector('.fb-last').addEventListener('click', () => turn(leaves.length));
  range.addEventListener('input', () => turn(+range.value));
  root.addEventListener('keydown', e => { if(e.key === 'ArrowRight'){ e.preventDefault(); turn(at + 1); } if(e.key === 'ArrowLeft'){ e.preventDefault(); turn(at - 1); } if(e.key === 'Escape' && root.classList.contains('fb-max')) max(false); });
  /* thumbnails jump to a page */
  thumbs.innerHTML = pages.map((p, k) => `<button type="button" aria-label="Go to page ${k + 1}">${p.thumb || p.src ? `<img loading="lazy" decoding="async" src="" data-src="${p.thumb || p.src}" alt="">` : `<span>${k + 1}</span>`}<em>${k + 1}</em></button>`).join('');
  thumbs.querySelectorAll('button').forEach((b, k) => b.addEventListener('click', () => turn(single ? k : Math.ceil(k / 2))));
  root.querySelector('.fb-grid').addEventListener('click', () => { const on = root.classList.toggle('fb-show-thumbs');
    if(on) thumbs.querySelectorAll('img[data-src]').forEach(im => { rsSet(im, im.dataset.src); im.removeAttribute('data-src'); }); });
  /* full screen: the book fills the window */
  const maxBtn = root.querySelector('.fb-max-btn');
  /* the book is lifted out to the page body so nothing around it can clip it, and the browser's own
     full screen is asked for too; where that is not allowed it still fills the window */
  let spot = null;
  const max = on => {
    if(on === root.classList.contains('fb-max')) return;
    if(on){ spot = document.createComment('fb'); root.before(spot); document.body.appendChild(root); root.classList.add('fb-max');
      if(root.requestFullscreen) root.requestFullscreen().catch(() => {}); }
    else { if(document.fullscreenElement === root) document.exitFullscreen().catch(() => {}); root.classList.remove('fb-max'); if(spot){ spot.replaceWith(root); spot = null; } }
    maxBtn.setAttribute('aria-pressed', on); maxBtn.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
    document.documentElement.classList.toggle('fb-lock', on); requestAnimationFrame(size); if(on) for(let j = at - 2; j <= at + 2; j++) load(j); root.focus({ preventScroll:true }); };
  document.addEventListener('fullscreenchange', () => { if(!document.fullscreenElement && root.classList.contains('fb-max')) max(false); else requestAnimationFrame(size); });
  addEventListener('hashchange', () => { if(root.classList.contains('fb-max')) max(false); if(!document.body.contains(root) && !spot) root.remove(); }, { once:true });
  maxBtn.addEventListener('click', () => max(!root.classList.contains('fb-max')));
  new ResizeObserver(() => { const s = wrap.clientWidth < 640; if(s !== single) build(); else size(); }).observe(wrap);
  build();
}

/* "Download PDF" on a book: inside Claude the viewer saves files through the downloads capability; on a normal site the plain link downloads */
document.addEventListener('click', async e => {
  const a = e.target.closest('.fb-dl'); if(!a || !(window.claude && window.claude.use)) return;
  e.preventDefault(); if(a.dataset.busy) return; a.dataset.busy = '1';
  const lab = a.querySelector('span'), was = lab.textContent;
  try{
    const dl = await window.claude.use('downloads');
    if(!dl){ window.open(a.href, '_blank', 'noopener'); return; }
    lab.textContent = 'Preparing…';
    const blob = await (await fetch(a.href)).blob();
    await dl.save({ filename:a.getAttribute('download'), data:blob });
  }catch(err){ if(err && err.code && err.code !== 'declined') window.open(a.href, '_blank', 'noopener'); }
  finally{ lab.textContent = was; delete a.dataset.busy; }
});
/* the original PDF of each book, for visitors who want to keep it */
const RS_PDF = { colombianness:'book/colombianness/colombianness-in-art.pdf', 'radio-drama':'book/radio-drama/radionovela-thesis.pdf', horroroid:'book/horroroid/horroroid.pdf' };
const rsPdf = r => r.pdf || RS_PDF[r.slug];
const rsFlipbook = r => `<div class="fb" tabindex="0" aria-label="${escH(r.title)}: a book. Use the arrow keys or the buttons to turn the pages.">
    <div class="fb-stage"><div class="fb-book"></div></div>
    <div class="fb-bar">
      <button type="button" class="fb-first" aria-label="First page"><svg viewBox="0 0 24 24"><path d="M7 6v12M18 6l-7 6 7 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <button type="button" class="fb-prev" aria-label="Previous page"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <input class="fb-range" type="range" min="0" value="0" aria-label="Page">
      <span class="fb-count" aria-live="polite"></span>
      <button type="button" class="fb-next" aria-label="Next page"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <button type="button" class="fb-last" aria-label="Last page"><svg viewBox="0 0 24 24"><path d="M17 6v12M6 6l7 6-7 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <span class="fb-sep"></span>
      <button type="button" class="fb-en-btn" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z" fill="none" stroke="currentColor" stroke-width="1.7"/></svg><span>Read in English</span></button>
      <button type="button" class="fb-grid" aria-label="Show all pages"><svg viewBox="0 0 24 24"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg></button>
      <button type="button" class="fb-max-btn" aria-label="Full screen" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      ${rsPdf(r) ? `<a class="fb-dl" href="${rsPdf(r)}" download="${rsPdf(r).split('/').pop()}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 19h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Download PDF</span></a>` : ''}
    </div>
    <div class="fb-en-panel" aria-live="polite"><div class="fb-en-top"><b class="fb-en-pages"></b><span class="fb-en-note">AI translation of the Spanish original</span></div><div class="fb-en-text"></div></div>
    <div class="fb-thumbs"></div>
  </div>`;

/* ---------- the story of the research, after the book ----------
   Written in English from the Spanish thesis, step by step like the work projects. */
const RD_SEQ = [['rdx_1', 'Open InStory', 'The app loads with its tagline, "Live your stories".'], ['rdx_2', 'Choose a genre', 'Swipe through suspense, horror, sci-fi, comedy and more.'], ['rdx_3', 'Browse the stories', 'Each genre holds a shelf of audio stories.'], ['rdx_4', 'Pick a story', 'Tap a story to see what it is about.'], ['rdx_5', 'Choose a chapter', 'Read who you will be in the story, then pick a chapter.'], ['rdx_6', 'Put your headphones on', 'The experience is built around sound.'], ['rdx_7', 'Listen and play', 'The story plays in short fragments; each ends in a mission you complete to hear the next.']];
const UF_SEQ = [["01", "1", "#f2c230", "Unlock your phone", "The player unlocks their phone.", ""], ["02", "2", "#e9782f", "Open the app", "The player opens the app.", ""], ["03", "3", "#d8343a", "Put your headphones on", "The player selects chapter 1 of the story, and the sound experience begins.", "Sound"], ["04", "4", "#f2c230", "Go where the map sends you", "When the video instructions end, the app sends the player to a real place shown on a map. To continue the story, they have to reach room 205, second floor, in Montgomery Hall.", "Geolocation"], ["05", "→", "#33d1d8", "Walk and survive", "Between each walk from one building to another, mini games make the player face the zombies or the situation created through sound: alarms, chaos, other people.", "Mini games"], ["06", "5", "#e9782f", "Meet your friend", "At the place, the story continues and the college building becomes chaotic. A friend calls, and the player has to meet him at a safe place.", "Phone call"], ["07", "!", "#33d1d8", "The attack", "At the safe place, outside Montgomery Hall, the story reveals that a zombie attack is causing the chaos.", "Story"], ["08", "6", "#d8343a", "Get weapons", "There are too many zombies to avoid, so it is time to fight back. The player goes to the woodworking and metal fabrication studio at the Gulfteam center and scans QR codes hidden there to collect weapons. Without weapons yet, they hide by keeping the phone still.", "QR codes · Accelerometer"], ["09", "7", "#f2c230", "Crack the door", "The Gulfteam center door is locked and needs a code. The player solves the puzzle before the zombies reach them.", "Puzzle"], ["10", "8", "#e9782f", "Find the hidden beacons", "Inside the studio, the player looks for hidden beacons to collect weapons.", "Beacons"], ["11", "9", "#d8343a", "Fight the zombies", "An alarm sounds and the zombies approach. The player shoots them with the weapons they collected before they bite.", "Mini game"]];
const RD_MISSIONS = [['map', 'Find it', 'A meteor has fallen near you. Follow the map to the spot and find the cylinder.', 'Geolocation'], ['aim', 'Fight back', 'Aliens are attacking the university. Point your phone and use it as a weapon.', 'Gestures'], ['code', 'Crack the code', 'It was never a meteor: it is a spaceship. Solve the code on screen to open it.', 'Screen']];
const RD_IC = {
  map:'<svg viewBox="0 0 24 24"><path d="M12 21s-6-5.6-6-10.5A6 6 0 0 1 18 10.5C18 15.4 12 21 12 21z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="10.5" r="2.2" fill="currentColor"/></svg>',
  aim:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  code:'<svg viewBox="0 0 24 24"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' };
const rdCards = (list, cls = '') => `<div class="rd-cards ${cls}">${list.map(([t, d, tag], i) => `<div class="rd-card" style="--i:${i}">${tag ? `<span class="rd-tag">${tag}</span>` : ''}<b>${t}</b><p>${d}</p></div>`).join('')}</div>`;
const RS_OVERVIEW = {};
const RS_DETAIL = { 'radio-drama':[
  ['brief', 'Brief', 'The research question', () => `<p>From the 1920s to the 1940s, radio was the most popular way to tell stories, and the <i>radionovela</i> (radio drama) was one of its best-loved genres. With no images, the whole story lived in the narrator's voice, the dialogue, the music and the sound effects, and listeners built each scene in their own imagination. Television replaced it, and today's digital natives, who grew up preferring images and video, have largely left it behind.</p>
    <blockquote class="rd-q">How can the narrative possibilities of the radio drama be brought into a technological setting that opens up new ways to interact?</blockquote>
    <p><b>Goal:</b> understand the radio drama genre and its narrative possibilities in order to design an interactive product, adapted to today's technology, for young people aged 18 to 25.</p>`],
  ['research', 'Empathize', 'Listening then and now', () => `<p>We reviewed the theory of the radio drama, user experience and emotion, and looked at the state of the art: audio-first experiences such as <i>A Blind Legend</i>, <i>Papa Sangre</i>, <i>Zombies, Run!</i>, <i>Firewatch</i> and <i>Bogotá Fonográfica</i>. We also interviewed Jorge Caicedo, a professor at Universidad Autónoma de Occidente and an expert in radio.</p>
    <p>For the field work we ran an experiment with <b>10 people</b>: 5 older adults who listened to radio dramas in their youth, and 5 digital natives aged 18 to 25. Using semi-structured interviews and participant observation, each session had four parts:</p>
    ${rdCards([['What it means', 'What the radio drama means to them, the feelings they link to it, and when, where and why it was heard.', '1'], ['Listen', 'A fragment of chapter 2 of <i>El Árabe</i>, while we recorded faces and gestures on notes and video.', '2'], ['Retell', 'Participants told the story back, so we could see what stayed with them and how they imagined it.', '3'], ['Reflect', 'The emotions they felt, why they reacted as they did, and what media they enjoy today.', '4']], 'rd-4')}
    <div class="rd-vs"><div><b>Older adults</b><p>Remembered listening with family and friends, retold the story in rich detail and felt it strongly. For them, sound and imagination were what set the radio drama apart.</p></div><div><b>Digital natives</b><p>Got distracted easily and lost the thread. They retold the story with less detail and fewer emotions, but suggested that some kind of interaction would help them stay focused.</p></div></div>`],
  ['define', 'Define', 'Design determinants', () => `<p>The field work turned into a set of determinants that any design had to meet, staying faithful to the old experience while fitting how young people live today.</p>
    ${rdCards([['Active interaction', 'Listeners take part in what is being told, which helps them concentrate.'], ['Sound first', 'Sound matters more than visuals; it is what sparks the imagination.'], ['Dramatic narration', 'Voices with the dramatic emphasis that made radio dramas gripping.'], ['Today\'s genres', 'Fantasy, comedy or suspense rather than melodrama.'], ['Alone or together', 'Radio was shared, yet each listener lived it personally.'], ['Positive emotions', 'Relaxation, fascination and fun were the most frequent in both groups.'], ['Imagination', 'Listeners picture what they hear, as they always did.'], ['Phone or computer', 'The devices our audience uses every day.']], 'rd-4 rd-mini')}`],
  ['ideate', 'Ideate', 'Three proposals', () => `<p>We developed three concepts and scored them against the determinants in an evaluation matrix. The mixed reality role-playing game met the most and went forward.</p>
    <div class="rd-ideas">${[['Mixed reality role-playing game', 'A mobile audio game for 1 to 5 players. As the story plays, missions appear; players move around the city, follow clues and even find real treasures (geocaching) to unlock the next part.', 'Portable, like the radio', 'Walking around Cali with a phone in hand can be unsafe', true], ['Game around an object', 'An installation, almost a board game, where 2 to 5 players gather around a central object that tells the story and answers with haptic feedback and other senses.', 'Closest to gathering around the old radio', 'Large and hard to move', false], ['Virtual reality game', 'An Oculus Rift game set in a dark, empty space where sound leads, and only a few clues and objects appear to change the course of the story.', 'Turns the listener into the main character', 'A solitary experience that cannot be shared', false]].map(([t, d, pro, con, win], i) => `<div class="rd-idea${win ? ' win' : ''}" style="--i:${i}"><span class="rd-tag">Idea ${i + 1}${win ? ' · chosen' : ''}</span><b>${t}</b><p>${d}</p><ul><li class="pro">${pro}</li><li class="con">${con}</li></ul></div>`).join('')}</div>`],
  ['prototype', 'Prototype', 'Validating the idea', () => `<p>Before building anything, we tested the idea as a live role-playing session with <b>6 young people</b> around a dining table, using the story of the werewolves of Castronegro. First they only listened to the story, told in rich detail. Then they heard it again, this time each holding a card with a character and missions, and had to interact with one another to solve the mystery.</p>
    <div class="rd-stats"><div><b>6 of 6</b><span>preferred playing the story to only listening</span></div><div><b>High</b><span>interest and concentration, as rated by participants</span></div><div><b>66.7%</b><span>cared about thinking their moves and strategy through</span></div></div>
    <p>Using PEG emotion cards, participants mostly chose joy, fun, surprise and feeling pensive. What was missing was energy: they asked for more movement, a longer and more suspenseful story, and a narrator's voice that would grip them from start to finish.</p>`],
  ['build', 'Final proposal', 'InStory: live your stories', () => `<p>InStory is an app that brings back the dynamics of 1940s–70s radio dramas. Instead of only listening, users become a character in the story. To keep their attention, each story is split into short fragments tied to missions and clues; complete one to unlock the next. The name says it: <i>in story</i>, inside the story.</p>
    <div class="rd-seq"><div class="rd-seq-phone">${RD_SEQ.map(([k, t], i) => `<img loading="lazy" decoding="async" src="${DATA.eth[k]}" alt="InStory screen: ${t}"${i ? '' : ' class="on"'}>`).join('')}</div>
      <ol class="rd-seq-steps">${RD_SEQ.map(([k, t, d], i) => `<li><button type="button" aria-pressed="${!i}" data-i="${i}"><i>${i + 1}</i><span><b>${t}</b><small>${d}</small></span></button></li>`).join('')}</ol></div>
    <h4 class="rd-h">Some of the missions</h4>
    <div class="rd-missions">${RD_MISSIONS.map(([ic, t, d, tag], i) => `<div class="rd-mission" style="--i:${i}"><span class="rd-mi">${RD_IC[ic]}</span><b>${t}</b><p>${d}</p><span class="rd-tag">${tag}</span></div>`).join('')}</div>
    <h4 class="rd-h">Turning audio storytelling into an interactive experience</h4>
    <p>InStory was developed as a mixed-reality audio game for Android, built in Unity 3D. Its first chapter adapted <i>We're Alive</i>, a science-fiction and horror audio story. The experience combined radionovela-style narration with interactive activities connected to the events in the story. Listeners had to complete each interaction to unlock the next audio segment, making participation part of the narrative progression.</p>
    <h4 class="rd-h">From story to interactive experience</h4>
    <p>The production process involved five stages:</p>
    <ol class="rd-tl cb-phases">
      <li><b>01 — Story selection</b><p>Two English-language audio stories, <i>We're Alive</i> and <i>The Leviathan Chronicles</i>, were evaluated. <i>We're Alive</i> was selected for its free access, science-fiction and horror genre, and adaptable setting.</p></li>
      <li><b>02 — Script adaptation</b><p>Chapter 1 was translated into Spanish and its geographical context adapted to the local environment to support the mixed-reality experience.</p></li>
      <li><b>03 — Audio production</b><p>Voice actors were selected for each character, ambient sounds were incorporated, and the audio compositions were edited.</p></li>
      <li><b>04 — Visual and interaction design</b><p>The interface adopted a dark, apocalyptic comic-book aesthetic using a limited palette of black, white, and red. Visual elements were kept minimal to preserve sound as the primary storytelling medium.</p></li>
      <li><b>05 — Integration</b><p>Audio, visual, and interactive elements were assembled in Unity 3D to create the complete prototype.</p></li>
    </ol>
    <figure class="rd-wire cb-fig cb-wide"><img src="book/radio-drama/pdf/pilot.webp" alt="Pilot story: We're Alive, audio narration plus interactions with the real world, listened to with headphones" loading="lazy"><figcaption>Pilot story: <i>We’re Alive</i>, audio narration plus interactions with the real world</figcaption></figure>
    <h4 class="rd-h">The experience</h4>
    <p>The final prototype connected audio narration with interactions inspired by the events unfolding in the story. Each activity served as a progression mechanism: users had to complete it before accessing the next audio segment. The intention was to encourage active listening, sustain interest, and make users feel like participants in the narrative rather than passive listeners.</p>
    <figure class="rd-wire cb-fig cb-wide tvx-fig">${tvSvg()}<figcaption>Technical viability: the Unity app with VR, sensors and beacons</figcaption></figure>`],
  ['test', 'Test', 'Three rounds with users', () => `<ol class="rd-tl">
      <li><b>Choosing the story</b><span>20 young people</span><p>82% chose <i>We're Alive</i> over <i>The Leviathan Chronicles</i> (18%).</p></li>
      <li><b>Mid-fidelity prototype</b><span>6 young people · Marvel</span><p>They found the story and the interactions interesting, but felt the visual design was too childish and that some buttons were unnecessary.</p></li>
      <li><b>Final prototype</b><span>8 students aged 18–25 · Universidad Icesi</span><p>We observed them playing, asked them to retell the story and interviewed them. Sound immersed them; they were fully concentrated, loved some characters and hated others, reacted much like the grandparents had to the radio dramas, and retold the story accurately.</p></li></ol>`],
  ['ship', 'Conclusions', 'What we learned', () => `<p>What makes the radio drama unique is that it invites listeners to build spaces and worlds in their imagination, feeling the story through sound. Young digital natives, however, multitask and thrive on instant rewards, so sitting through a long narration works against them: they lose the thread and give up.</p>
    <p>InStory keeps the essence of the radio drama, sound and imagination, while answering those needs: short fragments, missions that act as both challenge and reward, and mixed reality that lets listeners live the story in real places, so they stop being observers and become its characters.</p>`],
  ['reflect', 'Looking back', 'What I would do differently now', () => `<p>This was my undergraduate degree project, completed in 2017. It taught me how to move from a cultural question to a tested design, and looking at it again today, I can also see where the research could have been stronger.</p>
    <div class="rd-cards rd-2">${[['Larger, more varied samples', 'The field work compared 5 older adults with 5 young people, and the tests involved 6 and 8 participants. That was enough to explore the problem, but not to generalise. Some findings, such as young people struggling to concentrate, read as broad truths when they were observations from a small group.'],
      ['A fairer comparison', 'In the role-play test, everyone heard the passive version of the story first and the interactive version second. Their preference may partly reflect novelty, order or already knowing the story. I would now give each version to separate groups, or vary the order.'],
      ['Measuring what I set out to change', 'The question was about attention and engagement, yet the final test only showed that people enjoyed InStory. I would compare it directly with a plain radio drama, measuring attention, recall and retelling in both conditions.'],
      ['Systematic analysis', 'The interviews and observations were summarised as impressions. Today I would transcribe and code them, use thematic analysis, and show clearly how each design rule came from the data. I would also document the scoring behind the evaluation matrix.'],
      ['Questioning the framing', 'The project relied on Prensky\'s idea of \'digital natives\', which has since been widely criticised for treating a generation as uniform. I would now look at listening habits, attention and context directly, rather than assuming them from age.'],
      ['Connecting theory and testing', 'Concepts such as flow shaped the design but were never checked with users. I would build those ideas into the evaluation, so the theory is tested rather than only cited.']].map(([t, d], i) => `<div class="rd-card" style="--i:${i}"><b>${t}</b><p>${d}</p></div>`).join('')}</div>
    <p>These are the questions I want to keep exploring: how sound, story and interaction can hold people's attention, and how to study that with more rigour.</p>`]
] };
const HR_ROUND = [['hr_s1', 'Your own room', 'Each player is trapped in a different room of the haunted house, and cannot see their own map.'], ['hr_s2', 'Guide your opponent', 'You can see your opponent\'s map. Tell them which way to go, truthfully or not, and press Validate.'], ['hr_bones', 'Read the bones', 'Trust is shown as bones stained with blood, from 0% to 100%, instead of a number.'], ['hr_s4', 'Pick the wrong door', 'A monster appears. Click as fast as you can to escape before the screen turns red.'], ['hr_s5', 'Back where you were', 'You return to the room you came from, as if you had lost a turn. The first player out of the house wins.']];
RS_DETAIL['horroroid'] = [
  ['visual', 'Visual design', 'The look of the house', () => { const h = P.find(p => p.slug === 'horroroid') || {}, g = (h.gallery || []).map(x => x.src || x);
    return `<p>We designed Horroroid's world from scratch: a chibi girl and boy, a purple winged monster, a haunted house, and a skull motif that carries through every screen, from the chat button to the trust bones.</p>
    <div class="hrv-row">${[[g[3], 'User test: process, location, population and sample']].filter(x => x[0]).map(([src, c], i) => `<figure style="--i:${i}"><button type="button" class="hrv-zoom" aria-label="Enlarge: ${c}"><img loading="lazy" decoding="async" src="${src}" alt="${c}"></button><figcaption>${c}</figcaption></figure>`).join('')}</div>
    `; }],
  ['brief', 'Brief', 'The hypothesis', () => `<p>Apps usually show trust and reputation as numbers. We wanted to know whether the way that information looks changes how people behave.</p>
    <blockquote class="rd-q">A horror interface, with pictures instead of numbers, can strongly affect the trust between two players by triggering their survival instinct.</blockquote>
    <p>To test it, we measured how honest players were and how many rounds they needed to win, then compared the results with <i>Do you trust me?</i>, an earlier HCI 2 project by Valeria Micolta and Luisa Motta that showed the same kind of information as numbers. Because the story is about two friends, we tested pairs of people who already knew each other.</p>`],
  ['ideate', 'Game design', 'A haunted house built for distrust', () => `<p>Two friends are trapped in a haunted house, and only one can get out alive: if they leave at the same time, both die. Each player sits at a separate computer, connected over a network, and can see their opponent's map but not their own. To escape, they have to rely on each other's directions, while knowing the other person wants to win too.</p>
    <div class="rd-seq hr-seq"><div class="rd-seq-phone">${HR_ROUND.map(([k, t], i) => `<img loading="lazy" decoding="async" src="${DATA.eth[k]}" alt="Horroroid: ${t}"${i ? '' : ' class="on"'}>`).join('')}</div>
      <ol class="rd-seq-steps">${HR_ROUND.map(([k, t, d], i) => `<li><button type="button" aria-pressed="${!i}" data-i="${i}"><i>${i + 1}</i><span><b>${t}</b><small>${d}</small></span></button></li>`).join('')}</ol></div>
    ${rdCards([['A maze of rooms', 'Each hall leads to three rooms, and only one opens the way forward, so players depend on the advice they get.'], ['Fear through sound', 'An unsettling instrumental theme and holophonic effects (whispers, screams, sudden knocks) raise tension.'], ['Rooms that get darker', 'Each new room adds more blood, bones and skulls, pushing players to escape quickly.'], ['A skull for a chat', 'Advice arrives through a skull icon that shows a red speech bubble when a message comes in.']], 'rd-4 rd-mini')}`],
  ['test', 'Study', 'How we ran it', () => `<div class="rd-stats"><div><b>16</b><span>students aged 18 to 22, in 8 pairs who called each other friends or classmates</span></div><div><b>1</b><span>game per pair, each player at opposite ends of a quiet computer lab</span></div><div><b>2</b><span>observers, one following each player of a pair and noting their reactions</span></div></div>
    <p>Players read the instructions, could ask questions, then played without talking to each other. The game logged every piece of advice, so we could calculate a trust index for each round: how often a player believed their opponent and how often the advice was true. All participants signed consent forms.</p>`],
  ['results', 'Results', 'What we found', () => `<div class="rd-stats"><div><b>7 of 8</b><span>pairs trusted each other less as the game went on</span></div><div><b>57%</b><span>average trust across all pairs (56.8%), against 79% for friends in <i>Do you trust me?</i></span></div><div><b>6</b><span>rounds on average to win. Honest play takes 4, and only one pair managed it</span></div></div>
    <figure class="rd-wire hr-chart"><img loading="lazy" decoding="async" src="${DATA.eth.hr_trend}" alt="Scatter chart of each pair's trust by round, with a trend line that falls as the rounds go on"><figcaption>Trust in each pair's answers by round, with the falling trend line (original chart, in Spanish)</figcaption></figure>
    <h4 class="rd-h">What players struggled with</h4>
    ${rdCards([['The bones', 'Players didn\'t understand what the bloodstained bones meant and clicked them to see what would happen.'], ['Waiting', 'Nothing told players to wait for their opponent\'s answer, so they grew impatient when their character didn\'t move.'], ['Choosing a door', 'There was no feedback when selecting a door; players suggested it should light up.'], ['Starting the game', 'Some didn\'t notice when the instructions ended and the game began.']], 'rd-4 rd-mini')}`],
  ['ship', 'Conclusions', 'What we learned', () => `<p>The frightening design did seem to push friends to distrust and deceive each other, and the longer a game lasted, the more they lied to reach the exit first. In that sense, the hypothesis held.</p>
    <p>But the picture-based trust index itself failed: players couldn't read the bones. An emotional interface can shape behaviour, but people still need to understand the data they are shown. Our conclusion was that the game needed a number beside the picture, combining the emotional pull of graphics with the clarity of figures.</p>`],
  ['reflect', 'Looking back', 'What I would do differently now', () => `<p>This was a class project, and it was my first time designing an experiment. Looking at it again, I can see clearly where the evidence was weaker than our conclusions.</p>
    <div class="rd-cards rd-2">${[['A controlled comparison', 'We compared our game with another team\'s project, which had a different game, story, setup and participants. The lower trust could come from any of those differences, not just the interface. I would now build one game with two versions of the interface and assign pairs to each at random.'],
      ['Naming the design correctly', 'We called it a within-subject experiment, but each pair only ever saw one interface. With the same game in two versions, I could make it truly within-subject, with each pair playing both in a balanced order, or run it as a proper between-groups study.'],
      ['Separating the causes', 'Players didn\'t understand the bones, so the trust display probably wasn\'t what lowered trust. The horror story, the sound and the pressure of a race may have done it. I would vary these one at a time.'],
      ['More pairs and real statistics', 'Eight pairs and descriptive averages can suggest a pattern, but cannot confirm it. I would plan the sample size in advance and test the differences statistically.'],
      ['Defining trust carefully', 'Our trust index mixed believing the other player with telling the truth, and longer games naturally give more chances to lie. I would measure honesty and belief separately and account for game length.'],
      ['What stayed with me', 'The question still interests me: how the look and feel of an interface can change how people treat each other, and how to study that rigorously.']].map(([t, d], i) => `<div class="rd-card" style="--i:${i}"><b>${t}</b><p>${d}</p></div>`).join('')}</div>`]
];
/* Horroroid's two boards, story and characters, and the gameplay user flow, rebuilt so they come alive:
   the art floats, the text rises in, the lines of the flow draw themselves and a dot walks the main route */
const HR_SKULL = (x, y, s, extra = '') => `<g transform="translate(${x} ${y}) scale(${s})">${extra}<path d="M-10 -2a10 10 0 1 1 20 0v5l-3 2v4h-14v-4l-3-2z" fill="#f4f1f6"/><circle cx="-4.2" cy="-1.5" r="3.2" fill="#1b1a1f"/><circle cx="4.2" cy="-1.5" r="3.2" fill="#1b1a1f"/><path d="M-3 10v-3M0 10v-3M3 10v-3" stroke="#1b1a1f" stroke-width="1.2"/></g>`;
const HR_BOW = '<path d="M-9 -9l-6 -4v8zM-9 -9l5 -5v9z" fill="#c3203a"/>';
const HR_CAP = '<path d="M-10 -6a10 9 0 0 1 20 0z" fill="#c3203a"/><rect x="6" y="-7" width="8" height="2.4" rx="1.2" fill="#c3203a"/>';
const HR_HORNS = '<path d="M-8 -7l-5 -8 9 4zM8 -7l5 -8 -9 4z" fill="#e0b13a"/>';
const hrSvgSkull = (extra, cls = '') => `<svg class="hr-skull ${cls}" viewBox="-16 -16 32 30" aria-hidden="true">${HR_SKULL(0, 0, 1, extra)}</svg>`;
function hrFlow(){
  const node = (x, y, d, inner, lab, sub, side = 'top') => { const lx = side === 'left' ? x - 36 : x, ly = side === 'top' ? y - 40 : side === 'bottom' ? y + 44 : y - 2, anchor = side === 'left' ? 'end' : 'middle';
    return `<g class="hrf-n" style="--d:${d}s;transform-origin:${x}px ${y}px">${inner}<text x="${lx}" y="${ly}" text-anchor="${anchor}" class="hrf-l">${lab}</text>${sub ? `<text x="${lx}" y="${ly + 9}" text-anchor="${anchor}" class="hrf-s">${sub}</text>` : ''}</g>`; };
  const circ = (x, y, icon) => `<circle cx="${x}" cy="${y}" r="28" class="hrf-o"/>${icon}`;
  const dia = (x, y, t, s, w = 30) => `<path d="M${x} ${y - 30}L${x + w} ${y}L${x} ${y + 30}L${x - w} ${y}Z" class="hrf-o"/><text x="${x}" y="${y + 2}" text-anchor="middle" class="hrf-l">${t}</text><text x="${x}" y="${y + 11}" text-anchor="middle" class="hrf-s">${s}</text>`;
  const edge = (d, del, cls = '') => `<path d="${d}" pathLength="1" class="hrf-e ${cls}" style="--d:${del}s"/>`;
  const tag = (x, y, t, del) => `<text x="${x}" y="${y}" class="hrf-t" style="--d:${del}s">${t}</text>`;
  const env = (x, y, open) => `<g transform="translate(${x - 13} ${y - 9})">${open ? '<path d="M0 3L13 -8L26 3z" fill="#a9a4b0"/>' : ''}<rect width="26" height="18" rx="2" fill="#d9d6dd"/><path d="${open ? 'M0 3L13 12L26 3' : 'M0 1L13 11L26 1'}" fill="none" stroke="#1b1a1f" stroke-width="1.6"/></g>`;
  const icons = {
    play:x => `<path d="M${x - 8} 118l20 12-20 12z" fill="#f4f1f6"/>`,
    clip:(x, y) => `<rect x="${x - 10}" y="${y - 13}" width="20" height="26" rx="2" fill="#f4f1f6"/><path d="M${x - 5} ${y - 5}h10M${x - 5} ${y + 1}h10M${x - 5} ${y + 7}h7" stroke="#1b1a1f" stroke-width="1.6"/>`,
    cube:(x, y) => `<path d="M${x - 11} ${y - 6}l11 -6 11 6v13l-11 6-11-6z" fill="#d9d6dd"/><path d="M${x - 5} ${y - 2}h10v10h-10z" fill="#1b1a1f"/>`
  };
  return `<figure class="hr-board hrf" aria-label="Gameplay user flow, from the landing page to the monster room">
    <div class="hrs-block" style="--d:.2s">${hrSvgSkull('')}<b class="hr-h">Gameplay</b><small class="hr-k">user flow</small>
      <p class="hrf-goal">The objective of the game is simple:<br><u>The first one that leaves the house wins.</u></p>
      <p>In the game, you know the right way for your opponent to leave the house (win) but you do not know yours. The game is played by rounds and in each round the players must propose to their opponent a way to take. You decide whether to send to the other player the way to the exit or to the monster and your opponent will decide whether to believe you or not. The first one leaving the house win and the other will be eaten by the monster.</p></div>
    <svg class="hrf-svg" viewBox="0 40 400 720" role="img" aria-label="User flow: play, landing page, know how to play or instructions, first screen to choose your character, second screen to propose a way, third screen to receive a clue, did you lie or trust the enemy, monster room or new room">
      ${edge('M90 130H122', .5)}${tag(100, 124, 'yes', .6)}${edge('M60 160V222', .6)}${tag(64, 195, 'no', .7)}
      ${edge('M178 130H212', .8)}${edge('M288 130H312', 1.0)}${tag(293, 124, 'no', 1.1)}${edge('M250 160V222', 1.1)}${tag(254, 195, 'yes', 1.2)}
      ${edge('M340 158V250H278', 1.3)}${tag(292, 245, 'finish tutorial', 1.5)}
      ${edge('M250 278V342', 1.6)}${edge('M278 370H312', 1.8)}${edge('M250 398V450', 1.9)}${edge('M340 398V450', 2.0)}
      ${edge('M250 510V560H295V572', 2.3, 'hrf-red')}${edge('M340 510V560H295', 2.3, 'hrf-red')}${tag(254, 540, 'yes', 2.5)}${tag(344, 540, 'yes', 2.5)}
      ${edge('M212 480H190V705H267', 2.5, 'hrf-gold')}${edge('M378 480H396V705H323', 2.5, 'hrf-gold')}${tag(193, 474, 'no', 2.7)}${tag(381, 474, 'no', 2.7)}
      ${edge('M295 628V677', 2.8)}
      ${node(60, 130, .3, dia(60, 130, 'PLAY?', ''), '', '')}
      ${node(150, 130, .55, circ(150, 130, icons.play(152)), 'LANDING PAGE', '2 players must be connected to start')}
      ${node(250, 130, .85, dia(250, 130, 'KNOW', 'how to play?', 38), '', '')}
      ${node(340, 130, 1.05, circ(340, 130, icons.clip(340, 130)), 'INSTRUCTIONS', 'tutorial')}
      ${node(60, 250, .7, circ(60, 250, '<text x="60" y="250" text-anchor="middle" class="hrf-l">EXIT</text><text x="60" y="259" text-anchor="middle" class="hrf-s">the game</text>'), '', '')}
      ${node(250, 250, 1.3, circ(250, 250, HR_SKULL(241, 249, .62, HR_BOW) + HR_SKULL(259, 249, .62, HR_CAP)), 'FIRST SCREEN', 'choosing your character', 'left')}
      ${node(250, 370, 1.7, circ(250, 370, env(250, 370, false)), 'SECOND SCREEN', 'propose a way to your opponent', 'left')}
      ${node(340, 370, 1.9, circ(340, 370, env(340, 372, true)), 'THIRD SCREEN', 'receive a clue from your opponent')}
      ${node(250, 480, 2.05, dia(250, 480, 'DID YOU', 'lie to the enemy?', 40), '', '')}
      ${node(340, 480, 2.15, dia(340, 480, 'DID YOU', 'trust the enemy?', 40), '', '')}
      ${node(295, 600, 2.6, circ(295, 600, HR_SKULL(295, 598, 1, HR_HORNS)), 'MONSTER ROOM', 'escape from the monster', 'bottom')}
      ${node(295, 705, 2.95, circ(295, 705, icons.cube(295, 705)), 'NEW ROOM', 'closer to the exit of the house', 'bottom')}
      <circle r="4.5" class="hrf-dot"><animateMotion dur="7s" begin="3.2s" repeatCount="indefinite" path="M60 130H250V480V560H295V705"/></circle>
    </svg>
    <figcaption>Gameplay user flow, from the landing page to the monster room</figcaption></figure>`;
}
/* every research page follows the same structure, like a paper: question, context, method, what I made, findings,
   contribution, looking back and where it leads. The older pages are regrouped here into those steps, word for word. */
const hrG = () => ((P.find(p => p.slug === 'horroroid') || {}).gallery || []).map(x => x.src || x);
const rsOld = list => Object.fromEntries(list.map(x => [x[0], x[3]]));
const rsH = t => `<h4 class="rd-h">${t}</h4>`;
{ const o = rsOld(RS_DETAIL['radio-drama']);
  RS_OVERVIEW['radio-drama'] = () => `<p>A design-research project that studied the radionovela, the serialized radio drama that dominated Latin American listening from the 1920s through the 1970s, and translated its narrative dynamics into InStory, a mobile interactive audio-story application in which young listeners stop being external observers and become actors inside the story. Its first story, an adaptation of the sci-fi/horror audio drama <i>We're Alive</i>, splits the narration into short fragments tied to real-world missions the user must complete to keep listening.</p>`;
  RS_DETAIL['radio-drama'] = [
    ['question', 'Question', 'Can an audio story become an experience you participate in?', () => `<p>From the 1920s through the 1970s, radionovelas were an important part of Latin American popular culture. Families and communities gathered around the radio to follow serialized stories, using dramatic performances, sound effects, and imagination to bring fictional worlds to life.</p>
      <p>As entertainment habits shifted toward television and, later, digital media, this collective listening experience gradually lost its place in everyday life. For younger audiences accustomed to visual and interactive content, traditional audio dramas can feel difficult to engage with: long episodes offer few immediate incentives to continue, and listeners remain observers rather than active participants.</p>
      <p>I wanted to explore how the emotional and imaginative qualities of the radionovela could be preserved while adapting its narrative structure to contemporary listening habits.</p>
      <h4 class="rd-h">Research question</h4>
      <blockquote class="rd-q">How can the narrative possibilities of the radionovela genre be recontextualized within a technological environment that enables new forms of interaction?</blockquote>`],
    ['context', 'Context', 'Reconnecting the storytelling qualities of the radionovela with contemporary media experiences', () => `<p>The radionovela was once an important part of Latin American popular culture. From the 1920s through the 1970s, radio dramas brought serialized stories into people's everyday lives, becoming a shared experience for families and communities. Through dramatic voice performances, music, sound effects, and narration, listeners constructed fictional worlds using their imagination. The stories often reflected familiar social realities, aspirations, and cultural values, creating emotional connections that became part of individual and collective memory.</p>
      <p>The arrival and expansion of television gradually transformed entertainment habits. As visual media became dominant, storytelling increasingly relied on images, and the radionovela lost much of its former place in everyday life. However, the transition was not simply a change of technology. It also represented a shift in how audiences experienced stories: from listening and imagining to watching and receiving visual information.</p>
      <figure class="rd-wire cb-fig cb-wide"><img src="book/radio-drama/pdf/timeline.webp" alt="Timeline: from 1940 to 1970 people listened to radionovelas; from 1970 to 1980 they watched television" loading="lazy"><figcaption>1940 – 1970: listening to radionovelas · 1970 – 1980: watching television</figcaption></figure>
      <h4 class="rd-h">The language of audio storytelling</h4>
      <p>To understand what made radionovelas distinctive, the research examined the characteristics of radio as a storytelling medium. Unlike visual formats, radio relies entirely on sound to construct its narrative world. Voices, music, sound effects, and silence communicate atmosphere, establish settings, express emotions, and guide the listener's interpretation.</p>
      <p>This relationship between sound and imagination creates a particularly intimate experience. Listeners mentally construct characters, environments, and events, while familiar situations and relatable characters allow them to identify with the narrative. The serialized structure further strengthens this connection through suspense, mysteries, dramatic conflicts, and narrative anticipation between episodes.</p>
      <p>The research identified these qualities as essential elements of the radionovela experience: intimacy, imagination, identification, emotional memory, and narrative suspense. Rather than attempting to reproduce the original radio format, the objective was to understand how these qualities could be preserved and reinterpreted through interaction design.</p>
      <h4 class="rd-h">Experience design and emotional engagement</h4>
      <p>The project also drew on user experience theories to understand how people engage with products and experiences. User experience is shaped not only by the product itself, but also by the person, their previous experiences, motivations, social and cultural environment, and context of use.</p>
      <p>Particular attention was given to emotional engagement and the relationship between passive and active participation. Interactive experiences can offer different levels of involvement, from selecting between predefined options to transforming content or actively contributing to its development. The research also considered the concept of flow, in which clear goals, immediate feedback, and challenges appropriate to a person's abilities help sustain engagement.</p>
      <p>These perspectives provided a theoretical foundation for exploring how listeners could move beyond following a story and become active participants in its progression.</p>
      <h4 class="rd-h">Understanding contemporary audiences</h4>
      <p>The research then considered the media-consumption habits of younger audiences, particularly those commonly described as digital natives. Literature on digital media use highlighted the growing presence of interactive entertainment, video games, visual content, immediate feedback, and multitasking in everyday media consumption.</p>
      <p>This presented a challenge for traditional audio storytelling. Radionovelas often rely on extended listening sessions, gradual narrative development, and the listener's sustained attention. For audiences accustomed to more immediate and interactive forms of entertainment, these characteristics could make the format less accessible.</p>
      <p>The design challenge was therefore not to assume that younger audiences had lost the ability to listen or imagine, but to investigate how the listening experience could be made more engaging within their contemporary media habits.</p>
      <h4 class="rd-h">Existing approaches to interactive audio</h4>
      <p>To explore possible design directions, the research examined five projects that approached audio and interaction in different ways: <i>Zombies, Run!</i>, <i>Papa Sangre</i>, <i>Firewatch</i>, <i>A Blind Legend</i>, and <i>Bogotá Fonográfica</i>.</p>
      <ul class="ia-row">${[['zombies-run', 'Zombies, Run!'], ['papa-sangre', 'Papa Sangre'], ['a-blind-legend', 'A Blind Legend'], ['firewatch', 'Firewatch'], ['bogota-fonografica', 'Bogotá Fonográfica']].map(([k, t], i) => `<li style="--i:${i}"><img src="book/radio-drama/ia/${k}.webp" alt="${t} key art" loading="lazy"><span>${t}</span></li>`).join('')}</ul>
      <p>Each project was analyzed through six dimensions: the role of narration, interaction mechanics, activation of imagination, emotional experience, use of sound, and technical implementation. Together, they demonstrated how audio could guide physical activity, create immersive environments, communicate narrative information, and connect digital content with real-world spaces.</p>
      <p>These references helped identify opportunities for combining the narrative strengths of the radionovela with contemporary interaction patterns. They informed the exploration of an experience in which listening, imagination, and physical participation could work together rather than remain separate activities.</p>`],
    ['method', 'Method', 'From understanding the listening experience to designing a new interaction model', () => `<p>The research followed a qualitative, experience-design-driven approach. It combined literature review, expert interviews, comparative analysis, listening experiments, participant observation, and iterative prototype testing.</p>
      <p>The process was designed to understand the original radionovela experience, investigate how different audiences responded to audio storytelling, and translate those observations into concrete design determinants.</p>
      <ol class="rd-tl cb-phases"><li><b>01 — Literature review and state-of-the-art analysis</b><p>The first stage established the theoretical foundation of the research. Literature on radionovelas, radio language, user experience, emotional engagement, interactivity, and digital media consumption was reviewed to identify the characteristics that could inform a contemporary audio experience.</p><p>In parallel, five existing projects—<i>Zombies, Run!</i>, <i>Papa Sangre</i>, <i>Firewatch</i>, <i>A Blind Legend</i>, and <i>Bogotá Fonográfica</i>—were analyzed through six categories: narration, interaction, imagination, emotions, sound, and technical implementation. This comparison helped identify existing interaction possibilities and opportunities for further exploration.</p></li>
        <li><b>02 — Expert interviews</b><p>Semi-structured interviews were conducted with a radio and radionovela scholar and Jay Yoon from TU Delft, designer of the Positive Emotions Granularity (PEG) Cards.</p><p>These conversations provided additional perspectives on the historical and narrative qualities of radionovelas, as well as methods for investigating emotional experiences. The PEG Cards were introduced as a tool to help participants recognize, distinguish, and communicate their emotional responses.</p>
          <figure class="peg"><div class="peg-fan">${['Simpatía', 'Amabilidad', 'Respeto', 'Amor', 'Admiración', 'Pensativo', 'Lujuria', 'Deseo', 'Adoración', 'Euforia', 'Alegría', 'Diversión', 'Esperanza', 'Anticipación', 'Sorpresa', 'Enérgico'].map((t, i) => { const o = i - 7.5; return `<button type="button" class="peg-c" data-src="book/radio-drama/peg/peg-${String(i + 1).padStart(2, '0')}.webp" style="--i:${i};--o:${o};--r:${(o * 2.6).toFixed(1)}deg;--y:${(o * o * 0.9).toFixed(1)}px;z-index:${i + 1}" aria-label="Enlarge the PEG card ${t}"><img src="book/radio-drama/peg/peg-${String(i + 1).padStart(2, '0')}.webp" alt="PEG card: ${t}" loading="lazy"></button>`; }).join('')}</div><figcaption>Some of the PEG Cards · click a card to see it large</figcaption></figure></li>
        <li><b>03 — Listening experiments</b><p>To investigate how different audiences experienced the radionovela, listening experiments were conducted with two groups: five older adults who had grown up listening to radionovelas and five younger participants aged 18–25 who had never experienced the format. Both groups listened to the same fragment, Chapter 2 of <i>El Árabe</i>, allowing their responses to be explored in relation to different levels of familiarity with the medium.</p><p>Each session consisted of four stages: exploring participants' prior knowledge and emotional expectations, accompanied listening, narrative retelling, and a closing interview using Positive Emotions Granularity (PEG) Cards. Participant observation and video recordings documented gestures, facial expressions, and behavioral responses during listening. The PEG Cards helped participants identify and describe their emotional experiences, while the narrative retelling exercise examined how they reconstructed the story and interpreted their relationship with its characters and events.</p>
          <figure class="rd-wire cb-fig cb-wide"><img src="book/radio-drama/pdf/experiment.webp" alt="The experiment with older adults and young people in four steps: interview, fragment, retelling and PEG Cards" loading="lazy"><figcaption>The experiment with older adults and young people: interview, fragment, retelling and PEG Cards</figcaption></figure>
          <div class="le-tabs" role="tablist" aria-label="Results by group"><button type="button" role="tab" class="le-tab" data-k="old" aria-selected="true">Older adults</button><button type="button" role="tab" class="le-tab" data-k="young" aria-selected="false">Younger participants</button></div>
          <div class="le-pane on" data-k="old" role="tabpanel"><h5 class="cb-h5">Older adults: listening through memory and shared experience</h5>
          <div class="le-row"><div><p>Older participants associated radionovelas with entertainment, escapism, and memories of family and friends. Although listening was often a shared activity, they described giving the stories their full attention, showing engagement through gestures such as closing their eyes or covering their mouths.</p><p>Their emotional responses ranged from joy and relaxation to hope, love, and admiration. Revisiting the format also evoked nostalgia and laughter, particularly when comparing its older production style with contemporary audio technology.</p></div>
            <figure class="le-fig"><img src="book/radio-drama/ia/le-older.webp" alt="Two of the older participants, Amparo and Clara, during the listening sessions" loading="lazy"><figcaption>Interviewees 1 and 3: Amparo and Clara</figcaption></figure></div>
          <p class="le-key"><b>Key insight:</b> The value of radionovelas extended beyond the story. Their emotional impact was closely connected to imagination, personal memories, and shared listening experiences.</p></div>
          <div class="le-pane" data-k="young" role="tabpanel"><h5 class="cb-h5">Younger participants: attention, sound, and interaction</h5>
          <div class="le-row"><div><p>Younger participants recognized the concept of radionovelas but had never listened to one, shaping their expectations through formats such as audiobooks, creepypastas, and talk shows. Most struggled to sustain attention, often becoming distracted or losing track of the narrative. Nevertheless, three participants experienced moments of immersion, imagining scenes and identifying with characters. Their emotional responses included anticipation, fascination, relaxation, and pensiveness.</p><p>Sound quality strongly influenced engagement: theatrical performances maintained interest, while poor acting, music, or audio interruptions disrupted concentration. All five participants suggested immersive audio and complementary physical interactions. Comedy, suspense, and fantasy emerged as preferred genres, while videogames provided a familiar reference for interactive storytelling.</p></div>
            <figure class="le-fig"><img src="book/radio-drama/ia/le-younger.webp" alt="A younger participant resting his chin on his hand, reflecting while listening" loading="lazy"><figcaption>Reflective reactions: interviewee 1</figcaption></figure></div>
          <p class="le-key"><b>Key insight:</b> Younger participants were not necessarily uninterested in audio storytelling, but the traditional listening format struggled to sustain their attention. Sound quality and opportunities for participation were important considerations for redesigning the experience.</p></div>
          <h5 class="cb-h5">Comparing the two experiences</h5>
          <p>The experiments revealed a mismatch between the expectations of the two groups. Older participants approached the radionovela through nostalgia and familiarity, while younger participants evaluated it against contemporary expectations of audio production, immersion, and interaction. Although the older group found personal and emotional value in revisiting the format, the younger group generally did not express interest in listening to a traditional radionovela again.</p>
          <p>The contrast was also reflected in their emotional responses: younger participants reported fewer positive emotions overall, and one participant expressed a completely negative experience. These findings suggested that simply digitizing or reintroducing the original format would not necessarily make it relevant to a younger audience.</p></li>
        <li><b>04 — Design synthesis and prototype development</b><p>The research findings were organized into design determinants that guided the development of the InStory concept. These determinants connected the qualities of the original listening experience with the interaction needs identified during the research.</p><h5 class="cb-h5">Design determinants</h5>
          ${(D => `<div class="ddx"><div class="ddx-nav" role="tablist" aria-label="Design determinants">${D.map(([t, l], i) => `<button type="button" role="tab" class="ddx-b" data-i="${i}" aria-selected="${!i}" style="--c:${['#e2558f', '#8f6fe0', '#4a6cf0', '#2f9e7a', '#e0a21c'][i]}"><i>${String(i + 1).padStart(2, '0')}</i><span>${t}</span><em>${l.length}</em></button>`).join('')}</div>
            <div class="ddx-stage">${D.map(([t, l], i) => `<div class="ddx-p${i ? '' : ' on'}" data-i="${i}" role="tabpanel" style="--c:${['#e2558f', '#8f6fe0', '#4a6cf0', '#2f9e7a', '#e0a21c'][i]}"><b class="ddx-n">${String(i + 1).padStart(2, '0')}</b><h6>${t}</h6><ul>${l.map((x, j) => `<li style="--j:${j}">${x}</li>`).join('')}</ul></div>`).join('')}</div></div>`)([['Theoretical determinants', ['Preserve the narrative conventions and storytelling characteristics of the radionovela genre.', 'Retain radio\'s qualities of intimacy, immediacy, simultaneous listening, and the listener\'s imaginative participation.', 'Create an immersive experience that supports concentration in both the activity and the narrative.']], ['Contextual determinants', ['Prioritize entertainment, preserving the radionovela\'s original role as an enjoyable leisure experience.']], ['Technical determinants', ['Develop the experience for digital platforms familiar to the target audience, particularly computers and smartphones.', 'Introduce active interaction between the listener and the story.']], ['Design determinants', ['Prioritize sound over visual content, allowing audio to remain the primary vehicle for storytelling and imagination.', 'Use dramatic vocal performances to strengthen emotional engagement.', 'Explore fantasy, comedy, and suspense as potential genres for the pilot story.']], ['User determinants', ['Accommodate both individual and shared listening experiences.', 'Encourage positive emotions such as relaxation, fascination, and fun, while allowing for a broader emotional range.', 'Stimulate the listener\'s imagination, preserving one of the defining qualities of the radionovela experience.']]])}
          <p>The resulting concept transformed serialized audio storytelling into an interactive experience in which short narrative fragments were connected to missions and clues completed in the user's physical environment.</p></li>
        <li><b>05 — Iterative user testing</b><p>The prototype was evaluated through three rounds of user testing. The final round involved eight university students aged 18–25.</p><p>Testing combined participant observation, narrative retelling, and semi-structured interviews to investigate engagement with the story, interaction with the missions, emotional responses, and usability. Feedback was used to identify strengths and limitations in the narrative, interaction model, audio production, and visual interface.</p><p>The results informed the evaluation of the concept and identified opportunities for further development.</p></li></ol>`],
    ['__old_method', '', '', () => `
      <ul class="cb-list"><li><b>Literature review and state of the art:</b> audio-driven interactive projects such as <i>Zombies, Run!</i>, <i>Papa Sangre</i>, <i>Firewatch</i>, <i>A Blind Legend</i> and <i>Bogotá Fonográfica</i>.</li><li><b>Expert interviews:</b> semi-structured interviews with a radio/radionovela scholar and with Jay Yoon (TU Delft), who designed the Positive Emotions Granularity (PEG) Cards used to make emotions concrete and describable.</li><li><b>Listening experiments:</b> older adults who grew up with radionovelas and 17-25-year-olds who had never heard one, using PEG Cards before, during and after listening, participant observation, and video recording of gestures and facial expressions.</li><li><b>Re-telling exercise:</b> a narrative re-telling to detect the mental shifts between observer and actor.</li><li><b>User testing:</b> three rounds of testing of the prototype, the final round with 8 university students aged 18 to 25, including observation, re-narration and semi-structured interviews.</li></ul>
      ${rsH('The listening sessions')}
      ${rdCards([['What it means', 'What the radio drama means to them, the feelings they link to it, and when, where and why it was heard.', '1'], ['Listen', 'A fragment of chapter 2 of <i>El Árabe</i>, while we recorded faces and gestures on notes and video.', '2'], ['Retell', 'Participants told the story back, so we could see what stayed with them and how they imagined it.', '3'], ['Reflect', 'The emotions they felt, why they reacted as they did, and what media they enjoy today.', '4']], 'rd-4')}
      <p>Before building anything, we tested the idea as a live role-playing session with <b>6 young people</b> around a dining table, using the story of the werewolves of Castronegro. First they only listened to the story, told in rich detail. Then they heard it again, this time each holding a card with a character and missions, and had to interact with one another to solve the mystery. Participants rated their interest and concentration and described their emotions with PEG emotion cards.</p>
      <p>The app was then tested in three rounds: choosing the pilot story with 20 young people, a mid-fidelity prototype with 6, and the final prototype with 8 students aged 18 to 25 at Universidad Icesi, who were observed while playing, asked to retell the story and interviewed.</p>`],
    ['made', 'What I made', 'InStory: live your stories', () => `${rsH('Three proposals')}${o.ideate()}${rsH('The app')}${o.build()}
      ${rsH('Design proposal')}
      <div class="rd-seq uf-seq" data-ms="5200"><div class="rd-seq-phone">${UF_SEQ.map(([n, m, c, t, d, tag], i) => `<figure class="uf-slide${i ? '' : ' on'}" style="--m:${c}"><img src="book/radio-drama/uf/uf-${n}.webp" alt="User flow, ${m === '→' || m === '!' ? '' : 'step ' + m + ': '}${t}"${i ? ' loading="lazy"' : ''}><figcaption><i>${m}</i><span><b>${t}</b><small>${d}</small></span>${tag ? `<em>${tag}</em>` : ''}</figcaption></figure>`).join('')}</div>
      <ol class="rd-seq-steps">${UF_SEQ.map(([n, m, c, t], i) => `<li><button type="button" aria-pressed="${!i}" data-i="${i}" style="--m:${c}" title="${t}"><i>${m}</i><span class="sr">${t}</span></button></li>`).join('')}</ol></div>
      <p class="uf-note">All the interactions shown are the ones proposed for chapter 1 of the <i>We’re Alive</i> story. <button type="button" class="cba-pg uf-full" data-src="book/radio-drama/pdf/userflow.webp"><img hidden src="book/radio-drama/pdf/userflow.webp" alt="The full user flow for chapter 1 of We're Alive" loading="lazy">See the full user flow</button></p>`],
    ['findings', 'Findings', 'What we found', () => `<h4 class="rd-h">User testing</h4>
      <p>The prototype was evaluated through three stages:</p>
      <ol class="rd-tl cb-phases">
        <li><b>Stage 1 — Story selection survey</b><p>A survey with 20 young participants compared <i>We're Alive</i> and <i>The Leviathan Chronicles</i>. A clear majority (82%) preferred <i>We're Alive</i>, compared with 18% who selected <i>The Leviathan Chronicles</i>. This supported the selection of the science-fiction and horror story for the prototype.</p></li>
        <li><b>Stage 2 — Medium-fidelity prototype</b><p>Six participants tested a medium-fidelity version developed in MarvelApps, focusing on navigation and mobile interactions. Participants found the story interesting and motivating, and considered the interactions engaging. However, they described the visual design as too childish and identified unnecessary buttons that complicated navigation.</p></li>
        <li><b>Stage 3 — Final prototype</b><p>Eight university students aged 18–25 tested the complete experience at Universidad Icesi. Their behavior and facial expressions were observed during the activity, followed by a narrative retelling exercise and a semi-structured interview.</p>
          <p>The results showed that sound and the story's atmosphere helped participants become immersed in the experience. They reacted emotionally to interactions and ambient sounds, expressing bravery, surprise, and anticipation. Participants remained engaged throughout the experience and most were able to accurately retell the story afterward, recalling its events and expressing emotional responses toward its characters. Some developed attraction to particular characters, while others expressed aversion.</p></li>
      </ol>
      <h4 class="rd-h">Key findings</h4>
      <ul class="cb-list">
        <li><b>Improved narrative recall:</b> Most participants accurately retold the story after completing the interactive experience, contrasting with the earlier listening experiments, where younger participants often lost track of the narrative and struggled to remember its progression.</li>
        <li><b>Emotional immersion:</b> Sound, atmosphere, and interactive events encouraged emotional reactions and stronger connections with the characters.</li>
        <li><b>Active participation:</b> Completing missions gave listeners a reason to remain involved and made interaction part of the storytelling process.</li>
        <li><b>Visual design needs refinement:</b> Earlier testing revealed that the visual identity felt too childish for the intended audience, while some interface elements were unnecessary.</li>
      </ul>
      <p>Overall, the testing suggested that combining audio narration with interactive missions could help sustain engagement and support narrative recall. InStory demonstrated a possible way to recontextualize the radionovela through interaction while preserving the imaginative and emotional qualities of audio storytelling.</p>`],
    ['contribution', 'Research contributions', 'From understanding a traditional medium to proposing a new interactive experience.', () => `<p>The project contributed to the study and redesign of audio storytelling through six interconnected outcomes:</p>
      <div class="rd-missions rd-mx"><div class="rd-mission" style="--i:0"><span class="rd-mi"><svg viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="15.5" cy="14" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M6.5 12.5h4M6.5 15.5h4M7 8l9-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></span><b>A model of the radionovela experience</b><p>Documented the genre's defining characteristics, identifying sound, narrative, and characters as its essential elements. The research also captured its imaginative, emotional, and social dimensions, including the memories and shared experiences associated with listening.</p><span class="rd-tag">01</span></div><div class="rd-mission" style="--i:1"><span class="rd-mi"><svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 20c0-3.6 2.7-6 6-6s6 2.4 6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="17" cy="9" r="2.4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M16.5 14c2.6 0 4.5 2 4.5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></span><b>An evidence-based understanding of younger audiences</b><p>Identified a gap between traditional radionovela listening and the expectations of younger audiences. The initial experiments revealed difficulties sustaining attention, recalling narrative details, and maintaining emotional engagement during passive listening.</p><span class="rd-tag">02</span></div><div class="rd-mission" style="--i:2"><span class="rd-mi"><svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M17 13.5v7M13.5 17h7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></span><b>A research-driven framework of design determinants</b><p>Translated theoretical research and field observations into a structured set of design requirements across five categories: theoretical, contextual, technical, design, and user. This framework connected research evidence to concrete design decisions and provided a foundation for developing the prototype.</p><span class="rd-tag">03</span></div><div class="rd-mission" style="--i:3"><span class="rd-mi"><svg viewBox="0 0 24 24"><path d="M4 14v-2a8 8 0 0 1 16 0v2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="3" y="13.5" width="4.5" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="16.5" y="13.5" width="4.5" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></span><b>InStory: An interactive audio-storytelling concept</b><p>Developed a mixed-reality audio game in which listeners unlock narrative fragments by completing missions connected to clues in the audio. By combining storytelling, physical interaction, and exploration, the concept transformed listening into an active experience. Prototype testing suggested improvements in engagement and narrative recall compared with passive listening.</p><span class="rd-tag">04</span></div><div class="rd-mission" style="--i:4"><span class="rd-mi"><svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg></span><b>An approach to studying emotional experience</b><p>Applied Positive Emotions Granularity (PEG) Cards, developed by Jay Yoon, to help participants identify and communicate their emotional responses. Combined with observation, narrative retelling, and interviews, this approach translated subjective experiences into insights that could inform design decisions.</p><span class="rd-tag">05</span></div><div class="rd-mission" style="--i:5"><span class="rd-mi"><svg viewBox="0 0 24 24"><path d="M4 20h16M7 16v-4M12 16V8M17 16v-6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M5 9l5-4 4 3 5-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span><b>A proposed production and business model</b><p>Extended the concept beyond the prototype by outlining a production workflow, a six-person team structure, weekly chapter releases, and new seasons every six months. The proposal also explored revenue through chapter and season sales, supported by non-intrusive advertising and social media marketing.</p><span class="rd-tag">06</span></div></div>
      <h4 class="rd-h">Overall contribution</h4>
      <p>The project demonstrated how the narrative, imaginative, and emotional qualities of a traditional audio medium could inform the design of contemporary interactive experiences. Its main contribution was connecting historical research, audience insights, design determinants, and prototype testing into a research-driven approach to interactive audio storytelling.</p>`],
    ['reflect', 'Looking back', 'Limitations and opportunities for improvement', () => `<div class="rd-missions rd-mx"><div class="rd-mission" style="--i:0"><span class="rd-mi"><svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 20c0-3.6 2.7-6 6-6s6 2.4 6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="17" cy="9" r="2.4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M16.5 14c2.6 0 4.5 2 4.5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></span><b>Broader participant diversity</b><p>The small sample, primarily recruited from one university, limited the generalizability of the findings. Testing with more diverse audiences would strengthen the research.</p><span class="rd-tag">01</span></div><div class="rd-mission" style="--i:1"><span class="rd-mi"><svg viewBox="0 0 24 24"><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 18l-5-9V3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M7.5 14h9" stroke="currentColor" stroke-width="1.8"/></svg></span><b>Stronger experimental validation</b><p>The final prototype lacked a passive-listening control group. A comparative study, supported by quantitative engagement and usability metrics, would provide stronger evidence of the impact of interaction.</p><span class="rd-tag">02</span></div><div class="rd-mission" style="--i:2"><span class="rd-mi"><svg viewBox="0 0 24 24"><path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg></span><b>More narrative variety</b><p>Testing only one chapter of one science-fiction and horror story limited the understanding of how the interaction model could adapt to other genres and narratives.</p><span class="rd-tag">03</span></div><div class="rd-mission" style="--i:3"><span class="rd-mi"><svg viewBox="0 0 24 24"><path d="M19.5 12a7.5 7.5 0 0 1-13 5.1M4.5 12a7.5 7.5 0 0 1 13-5.1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M17.5 3v4h-4M6.5 21v-4h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span><b>More iterative design</b><p>User feedback revealed opportunities to improve navigation, visual identity, and physical interactions. A clearer connection between testing observations and design changes would strengthen the development process.</p><span class="rd-tag">04</span></div><div class="rd-mission" style="--i:4"><span class="rd-mi"><svg viewBox="0 0 24 24"><path d="M12 21s-6-5.6-6-10.5A6 6 0 0 1 18 10.5C18 15.4 12 21 12 21z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="10.5" r="2.2" fill="currentColor"/></svg></span><b>Technical scalability and accessibility</b><p>The reliance on location-based infrastructure raised scalability concerns. Future development should also address location privacy, accessibility, and the role of haptic feedback.</p><span class="rd-tag">05</span></div></div>
      <h4 class="rd-h">Looking ahead</h4>
      <p>Further research could explore different interaction mechanics, narrative genres, and more rigorous testing methods to understand how interactive audio experiences influence attention, immersion, and narrative recall.</p>`]
  ]; }
{ const o = rsOld(RS_DETAIL['horroroid']);
  RS_OVERVIEW['horroroid'] = () => `<p>Horroroid is a user-centered design research project by Jose Alejandro Erazo and Laura Londoño exploring how interface design and narrative context influence trust and credibility between players. The project builds upon an earlier two-player trust experiment, reinterpreting its gameplay through a survival horror theme and an expressive graphical interface.</p>`;
  RS_DETAIL['horroroid'] = [
    ['question', 'Question', 'The research question', () => `<blockquote class="rd-q">How does introducing a horror-themed visual interface and narrative context influence trust and credibility between players, compared to a conventional numerical interface?</blockquote>`],
    ['context', 'Context', 'Building on an earlier trust game', () => `<p>Developed as part of the Human-Computer Interaction II course at Universidad Icesi, Horroroid was based on <i>Do You Trust Me?</i>, a previous student project by Valeria Micolta and Luisa Motta. We retained the original game's fundamental mechanics and experimental structure, using them as a basis for investigating how changes in interface design and storytelling could affect the player experience. While the original project communicated trust through numerical indicators, Horroroid introduced a survival horror narrative and graphical representations to explore the influence of visual language and emotional context on interpersonal trust.</p>
      <div class="hr-boards hr-full">${hrFlow()}</div>`],
    ['method', 'Method', 'How we ran it', () => `<p>The project followed an iterative design and experimental approach, adapting the existing game concept while introducing a new visual language and narrative experience.</p>
      <ul class="cb-list"><li><b>Experimental adaptation:</b> Retained the original two-player gameplay and trust-based decision-making mechanics, allowing players to exchange directions and choose whether to trust or deceive one another.</li><li><b>Narrative development:</b> Transformed the original experience into a survival horror scenario in which two friends are trapped in a haunted house and must navigate separate rooms to escape.</li><li><b>Interface design:</b> Replaced conventional numerical trust indicators with blood-stained bone symbols and introduced a skull-themed communication interface.</li><li><b>Atmosphere and interaction:</b> Developed dark environments, unsettling music, spatial sound effects, and monster encounters to reinforce the narrative and introduce tension.</li><li><b>User testing:</b> Evaluated the resulting experience with 16 Universidad Icesi students aged 18–22, organized into eight pairs of acquaintances, observing trust scores, player decisions, and game progression.</li></ul>
      ${o.test().split('\n')[0]}`],
    ['made', 'What I made', 'A haunted house built for distrust', () => `<p>I co-designed and developed Horroroid, a two-player server-client survival horror game. My contributions included the adaptation of the original interface into a horror-themed visual language, the graphical trust indicator, skull-themed communication elements, and the narrative presentation of the experience. The game featured separate labyrinth environments, unsettling music and spatial sound effects, and monster encounters that introduced additional pressure during gameplay.</p>
      ${rsH('Visual design')}<figure class="hrv-hero"><img loading="lazy" decoding="async" src="${(P.find(p => p.slug === 'horroroid') || {}).cover}" alt="Horroroid key art: the girl and the boy in front of the purple winged monster, with the dripping Horroroid logo"></figure>
      <figure class="hrv-hero hr-stack"><img loading="lazy" decoding="async" src="art/horroroid/story.webp" alt="The plot: the haunted house, the story of the two friends, and the characters, the girl, the boy and the monster"><img loading="lazy" decoding="async" src="art/horroroid/chars.webp" alt="The girl, the boy and the winged monster, with the kids shown walking from every side"></figure>
      ${hrG()[2] ? `<figure class="hrv-wide"><img loading="lazy" decoding="async" src="${hrG()[2]}" alt="Grid of Horroroid screens on a tablet: rooms, maps, the monster and the win screens"><figcaption>The game's screens: rooms, opponent maps, the monster and the ending</figcaption></figure>` : ''}
      ${rsH('How a round works')}${o.ideate().replace(/^<p>[\s\S]*?<\/p>\s*/, '')}
      ${pjVideo({ id:'CXO9JRxfY4c', title:'Horroroid gameplay' })}`],
    ['findings', 'Findings', 'What we found', () => `<p>Trust declined over the course of the game in seven of the eight participating pairs. Although players generally began with high levels of trust, their confidence in their partners decreased as the experience progressed. Games averaged six rounds, compared to the four rounds required when players consistently trusted one another and provided truthful directions.</p>
      ${o.results()}
      <p>However, participants frequently struggled to interpret the blood-stained bone indicators, revealing a gap between the intended visual metaphor and its actual comprehension. The results suggested that the horror atmosphere and competitive dynamics may have contributed to suspicion and deception, while also highlighting the importance of clarity in graphical communication.</p>`],
    ['contribution', 'Contribution', 'Emotion and clarity together', () => `<p>Horroroid explored how interface design and narrative context can reshape an existing interaction experience. By retaining the original gameplay mechanics while introducing a horror narrative and expressive visual language, the project investigated the role of aesthetics and emotional context in interpersonal trust. It also revealed a design tension between expressive graphical communication and usability, highlighting the importance of making visual metaphors intuitive without sacrificing their emotional impact.</p>`],
    ['reflect', 'Looking back', 'What I would do differently now', () => `<p>Looking back, I would place greater emphasis on validating the visual language before implementing it in the game. Although the blood-stained bone indicators reinforced the horror atmosphere, participants often struggled to understand what they represented. I would introduce early usability tests to evaluate whether the visual metaphor communicates trust intuitively, potentially combining graphical indicators with numerical feedback.</p>
      <p>I would also strengthen the experimental design by establishing clearer measures to distinguish the influence of the interface from that of the narrative and atmosphere. Since both were introduced simultaneously, it is difficult to determine which elements contributed most to the observed changes in player trust. Testing these variables independently would provide more meaningful insights into their individual effects.</p>
      <p>Ultimately, I would approach the project not only as an opportunity to create an immersive experience but also as a more controlled investigation of how visual communication, storytelling, and interaction design shape human behavior.</p>`]
  ]; }
/* Colombianness in Art: the M.F.A. thesis, summarised section by section from the thesis itself */
const CB_SCALES = [['Beauty', 1.15, 1.70, '0.046', true], ['Colorful and bright', 1.67, 1.95, '0.297', false], ['Overflowing nature', 0.92, 1.90, '0.006', true],
  ['Naive and happy', 0.33, 1.70, '0.001', true], ['Rich in diversity', 1.12, 1.90, '0.038', true], ['Pain and violence', -0.03, 0.69, '0.051', false], ['Ignore reality', -0.27, -0.67, '0.318', false]];
const cbBar = v => `<i style="--v:${(v / 3 * 50).toFixed(1)}%"></i>`;
/* the analysis of Botero's work: the thesis pages, grouped by theme in tabs; pages deal in like cards when a tab opens, click one to see it large */
const CBA = [
  ['topics', 'Topics', 'Topics and social representation', [[2, 'Everyday life and the omnipresence of religion, with Botero paintings'], [3, 'The power of politics, nudes free of lascivity, and bullfighting'], [4, 'Still life and the violence, with a quote from Fernando Botero']]],
  ['composition', 'Composition', 'Composition', [[5, 'Game of scales, geometry to fragment the composition, and statical movement']]],
  ['color', 'Color & light', 'Color, lines and lighting', [[6, 'Rich color palettes, lighting, textures and details, and the functional line']]],
  ['time', 'Time & body', 'Time and feeling, shape and body', [[7, 'Sensation and memory, slow and condensed time, and monumental nature']]],
  ['characters', 'Characters', 'Characters', [[8, 'How Botero builds his characters: spheres, cylinders, minimization, tenderness and naivety']]],
  ['variables', 'Variables', 'Colombianness: definition of variables based on Botero’s analysis', [[9, 'Variables for beauty and colorful and bright'], [10, 'Variables for overflowing nature, naive and happy, and rich in diversity'], [11, 'Variables for pain and violence and ignore reality']]]
];
function cbAnalysis(){
  const src = n => `book/colombianness/ba-${String(n - 1).padStart(2, '0')}.webp`;
  return `<figure class="cba"><div class="cba-tabs" role="tablist" aria-label="Analysis of Botero's work">${CBA.map(([k, t, cap], i) => `<button type="button" role="tab" class="cba-tab" data-k="${k}" data-cap="${cap}" aria-selected="${!i}">${t}</button>`).join('')}</div>
    <div class="cba-stage">${CBA.map(([k, , , pages], i) => `<div class="cba-set${i ? '' : ' on'}" data-k="${k}" role="tabpanel" style="--n:${pages.length}">${pages.map(([n, alt], j) => `<button type="button" class="cba-pg" data-src="${src(n)}" style="--i:${j};--r:${[-4, 3, -2][j % 3]}deg" aria-label="Enlarge: ${alt}"><img src="${src(n)}" alt="Analysis of Botero's work: ${alt}" loading="lazy"></button>`).join('')}</div>`).join('')}</div>
    <figcaption class="cba-cap">${CBA[0][2]}</figcaption></figure>`;
}
/* the wide diagrams sit in the middle of the screen, whatever the column around them does */

/* design determinants: pick a group to see its points; the groups also step through on their own while in view, until you pick one */
const ddxShow = (r, i) => { r.querySelectorAll('.ddx-b').forEach(b => b.setAttribute('aria-selected', String(+b.dataset.i === i))); r.querySelectorAll('.ddx-p').forEach(p => p.classList.toggle('on', +p.dataset.i === i)); r.dataset.at = i; };
setInterval(() => document.querySelectorAll('.ddx:not(.held)').forEach(r => { if(r.matches(':hover') || !r.offsetParent) return; const b = r.getBoundingClientRect(); if(b.bottom < 0 || b.top > innerHeight) return;
  ddxShow(r, ((+r.dataset.at || 0) + 1) % r.querySelectorAll('.ddx-b').length); }), 4500);
document.addEventListener('click', e => {
  const db = e.target.closest && e.target.closest('.ddx-b');
  if(db){ const r = db.closest('.ddx'); r.classList.add('held'); ddxShow(r, +db.dataset.i); return; }
  const lt = e.target.closest && e.target.closest('.le-tab');
  if(lt){ const r = lt.parentElement.parentElement; r.querySelectorAll('.le-tab').forEach(b => b.setAttribute('aria-selected', String(b === lt)));
    r.querySelectorAll('.le-pane').forEach(p => p.classList.toggle('on', p.dataset.k === lt.dataset.k)); return; }
  const t = e.target.closest && e.target.closest('.cba-tab');
  if(t){ const r = t.closest('.cba'); r.querySelectorAll('.cba-tab').forEach(b => b.setAttribute('aria-selected', String(b === t)));
    r.querySelectorAll('.cba-set').forEach(s => s.classList.toggle('on', s.dataset.k === t.dataset.k)); r.querySelector('.cba-cap').textContent = t.dataset.cap; return; }
  const bb = e.target.closest && e.target.closest('.cbb');
  if(bb){ const svg = bb.querySelector('svg'); if(!svg) return; const o = document.createElement('div'); o.className = 'cbr-full'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Bridging concepts with inspirations'); o.tabIndex = -1;
    o.appendChild(svg.cloneNode(true)); const close = () => { o.remove(); removeEventListener('keydown', esc); bb.focus(); }, esc = k => { if(k.key === 'Escape') close(); };
    o.addEventListener('click', close); addEventListener('keydown', esc); document.body.appendChild(o); o.focus(); return; }
  const p = e.target.closest && e.target.closest('.cba-pg, .peg-c');
  if(p){ const im = document.getElementById('lbImg'), lb = document.getElementById('lightbox'); if(im && lb){ im.src = p.dataset.src; im.alt = p.querySelector('img').alt; lb.classList.add('show'); } else window.open(p.dataset.src, '_blank', 'noopener'); }
});
/* Figure 70, bridging concepts with inspirations, builds itself like the thesis diagram: the wheel and Zarina first,
   then each part of her design with its Botero concepts and inspirations, going round clockwise (pieces of the figure, in px of 648 x 523) */
/* Figure 70, bridging concepts with inspirations, redrawn so it builds itself like the thesis diagram:
   Zarina's silhouette appears, the wheel of her original design draws itself round, then each part of her design
   brings in its label, its Botero concepts and its inspirations, going round clockwise. Photos and the figure are cut
   from the thesis page; the boxes, lines and text are drawn (coordinates in px of the 1152 x 860 page) */
function tvSvg(){
  const S = 'book/radio-drama/pdf/technical.webp';
  let n = 0;
  const pc = (x, y, w, h, d) => { const id = 'tvC' + (n++); return `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath><g class="cbd-n" style="--d:${d}s"><image href="${S}" width="1874" height="963" clip-path="url(#${id})"/></g>`; };
  const ar = (x, y, w, h, p, sw, d, t = .45) => { const id = 'tvM' + (n++); return `<mask id="${id}" maskUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}"><path d="${p}" pathLength="1" class="cbr-l" style="stroke:#fff;stroke-width:${sw}px;--d:${d}s;--t:${t}s"/></mask><image href="${S}" width="1874" height="963" mask="url(#${id})"/>`; };
  return `<svg class="tvx" viewBox="0 0 1874 963" role="img" aria-label="Technical viability diagram. The listener and their phone start the story: Audio and story, then Mission and explore, then Audio, story and beacons, Mission, explore and sensors, Beacon puzzle, Audio and story again, Beacon items and finally a Shooter in Cardboard VR. At the centre, sensors feed the Unity app, which drives VR and talks to beacons.">
    <rect width="1874" height="963" fill="#0b090c"/>
    ${pc(405, 62, 380, 140, .05)}
    <rect x="596" y="354" width="633" height="257" pathLength="1" class="cbr-l" style="stroke:#b04a5c;stroke-width:2px;--d:.35s;--t:.9s"/>
    ${pc(1055, 388, 160, 44, .7)}
    ${ar(945, 392, 95, 32, 'M1040 408H945', 34, .95, .3)}
    ${pc(780, 386, 165, 46, 1.15)}
    ${ar(678, 392, 98, 32, 'M776 408H678', 34, 1.4, .3)}
    ${pc(612, 388, 60, 44, 1.6)}
    ${ar(840, 440, 40, 95, 'M862 440V535', 44, 1.75, .3)}
    ${pc(795, 545, 150, 46, 1.95)}
    ${pc(228, 178, 56, 56, 2.3)}
    ${ar(200, 215, 40, 50, 'M232 215C205 225 205 255 232 265', 34, 2.5, .3)}
    ${pc(228, 250, 56, 62, 2.7)}
    ${ar(200, 300, 40, 50, 'M232 300C205 310 205 335 232 348', 34, 2.9, .3)}
    ${pc(228, 328, 56, 52, 3.1)}
    ${ar(240, 375, 30, 100, 'M256 375V475', 28, 3.3, .35)}
    ${pc(155, 490, 200, 155, 3.6)}
    ${ar(240, 650, 30, 108, 'M257 650V758', 28, 3.95, .35)}
    ${pc(145, 770, 220, 150, 4.25)}
    ${ar(355, 840, 168, 34, 'M355 857H523', 34, 4.6, .4)}
    ${pc(525, 768, 300, 150, 4.95)}
    ${ar(855, 840, 168, 34, 'M855 857H1023', 34, 5.3, .4)}
    ${pc(1000, 775, 315, 150, 5.65)}
    ${ar(1295, 840, 168, 34, 'M1295 857H1463', 34, 6, .4)}
    ${pc(1480, 775, 195, 150, 6.35)}
    ${ar(1550, 592, 35, 168, 'M1568 760V592', 34, 6.7, .4)}
    ${pc(1470, 418, 195, 152, 7.05)}
    ${ar(1550, 238, 35, 165, 'M1568 403V238', 34, 7.4, .4)}
    ${pc(1462, 66, 200, 145, 7.75)}
    ${ar(1258, 128, 172, 34, 'M1430 145H1258', 34, 8.1, .4)}
    ${pc(1055, 78, 240, 138, 8.45)}
    <circle r="9" class="cbd-dot" style="fill:#33d1d8;animation-delay:9s"><animateMotion dur="9s" repeatCount="indefinite" path="M256 380V857H1568V145H1250"/></circle>
  </svg>`;
}
function cbBridgeSvg(){
  const I = n => `book/colombianness/br/${n}.webp`;
  const B = 'Botero’s Concepts:', Bc = 'Botero’s concepts:', IN = 'Inspirations:';
  const box = (k, x, y, w, h, d, tx, ty, title, ly, lines, imgs = []) => `<g class="cbd-n" style="--d:${d}s"><rect x="${x}" y="${y}" width="${w}" height="${h}" class="cbr-${k}"/>${imgs.map(([n, ix, iy, iw, ih]) => `<image href="${I(n)}" x="${ix}" y="${iy}" width="${iw}" height="${ih}" preserveAspectRatio="xMidYMid slice"/>`).join('')}<text x="${tx}" y="${ty}" class="cbr-h">${title}</text>${lines.map((l, j) => `<text x="${tx}" y="${ly + j * 9}" class="cbr-x">${l}</text>`).join('')}</g>`;
  const ln = (p, d, c, t = .4) => `<path d="${p}" pathLength="1" class="cbr-l cbr-l${c}" style="--d:${d}s;--t:${t}s"/>`;
  const lab = (x, y, a, d, big, subs, sy, cls = 'cbr-lab') => `<g class="cbd-t" style="--d:${d}s" text-anchor="${a}">${big.map((t, j) => `<text x="${x}" y="${y + j * 17}" class="${cls}">${t}</text>`).join('')}${subs.map((t, j) => `<text x="${x}" y="${sy + j * 9}" class="cbr-sub">${t}</text>`).join('')}</g>`;
  const pic = (n, x, y, w, h, d) => `<g class="cbd-n" style="--d:${d}s"><image href="${I(n)}" x="${x}" y="${y}" width="${w}" height="${h}"/></g>`;
  let t;
  return `<svg class="cbr" viewBox="0 0 1152 860" role="img" aria-label="Bridging concepts with inspirations. A wheel around the silhouette of the Zarina redesign links each part of her original design to Botero's concepts and to inspirations. Head piece, a head wrap: artisanal arts and crafts, pre-Colombian art and everyday life with national elements, inspired by the sombrero vueltiao. Companion, the toucan Coco: colorful and comedic politics, inspired by the scarlet macaw. Plot, protecting the nesting place of species facing extinction: colorful, exuberant beauty, overflowing nature and rich in diversity, inspired by small greenhouses mixed with the silletas. General look, mixed and mulata, energetic and sweet: rich in diversity, exuberant beauty, bright, happiness and naivety, inspired by a Colombian, sweet and beautiful mulata kid. Powers, all related to flowers: exuberant beauty, overflowing nature, colorful, pain and violence, still life and everyday life, inspired by the silleteros. Top, a yellow jumper and bikini: everyday life, artisanal art and craft and overflowing nature. Bottom: history of the country and pain and violence, inspired by the children the guerrillas turned into militants, through boots, pants and scars. Shoes, white platforms: pain and violence. Prop, none: colorful, exuberant beauty, overflowing nature and rich in diversity, inspired by the traditional silletas full of flowers. Accessories, bracelets, earrings and belt: artisanal arts and crafts, pre-Colombian art, everyday life and the omnipresence of religion, inspired by the rosary and gold pre-Colombian and artisanal jewelry. Skills, kicks and punches: pain and violence, inspired by kickboxing, shin guards and wristbands. Body, 58 kg, 174 cm and curvy: exuberant beauty, nudes and sexual scenes free of lascivity, and ignore reality, inspired by a relaxed pose in a harsh situation and the curves of the body. Face, the dazzling smile: happiness, naif, bright and ignore reality, inspired by Botero's calm faces with sweet smiles yet hieratism.">
    <defs><mask id="cbrM" maskUnits="userSpaceOnUse" x="300" y="150" width="520" height="520"><circle class="cbr-sweep" cx="553" cy="410" r="160" fill="none" stroke="#fff" stroke-width="330" pathLength="1" transform="rotate(-90 553 410)"/></mask></defs>
    <g class="cbd-t" style="--d:.1s"><circle cx="63" cy="28" r="6" class="cbr-lgd cbr-lg"/><circle cx="63" cy="55" r="6" class="cbr-lgd cbr-ly"/><circle cx="63" cy="82" r="6" class="cbr-lgd cbr-ln"/>
      <text x="76" y="32" class="cbr-h">Inspirations for redesign</text><text x="76" y="59" class="cbr-h">Botero Concepts association</text><text x="76" y="86" class="cbr-h">Zarina Original design characteristics</text></g>
    ${ln('M1053 196H1104V841H150', 8.4, 'o', 1.4)}${ln('M1086 484H1104', 8.4, 'o', .3)}
    <image href="${I('ring')}" x="345" y="180" width="415" height="465" mask="url(#cbrM)"/>
    ${pic('sil', 430, 232, 250, 580, .2)}
    ${lab(548, 818, 'middle', .9, ['Zarina Redesign'], [], 0, 'cbr-lab cbr-title')}
    ${(t = 1.8, '')}${lab(548, 172, 'middle', t, ['Head Piece'], ['Head wrap'], 182)}${ln('M553 158V145', t + .1, 'y')}
    ${box('y', 491, 85, 122, 60, t + .25, 498, 97, B, 107, ['- Artisanal arts and crafts', '- Pre-Colombian art', '-Everyday life with national', 'elements present.'])}${ln('M553 85V62', t + .4, 'g')}
    ${box('g', 381, 2, 344, 60, t + .55, 594, 14, IN, 25, ['National elements present in', 'our daily life like the Sombrero', 'voltiado with decorations on', 'it refeling to pre-Colombian art.'], [['hat', 395, 4, 135, 56], ['fig', 534, 4, 42, 56]])}
    ${(t = 2.3, '')}${pic('bird', 655, 140, 97, 135, t)}${lab(760, 189, 'start', t + .05, ['Companion:'], ['Tucon Coco / Family'], 199)}${ln('M737 160V131', t + .1, 'y')}
    ${box('y', 682, 87, 110, 44, t + .25, 691, 99, Bc, 109, ['- Colorful', '- Comedic politics'])}${ln('M792 110H818', t + .4, 'g')}
    ${box('g', 818, 2, 109, 155, t + .55, 826, 12, IN, 112, ['Scarlet macaw (colorful-', 'colors of the Colombian', 'flag) with a personality of', 'grandness (theatrical)', 'and military details.'], [['parrot', 821, 16, 103, 86]])}
    ${(t = 2.8, '')}${lab(683, 311, 'start', t, ['Plot'], ['Protect the nesting place of species', 'facing the threat of extinction.'], 322)}${ln('M826 322H879V282', t + .1, 'y')}
    ${box('y', 822, 220, 111, 62, t + .25, 831, 232, Bc, 242, ['- Colorful', '- Exhuberant beauty', '- Overflowing nature', '- Rich in diversity'])}${ln('M933 228H960', t + .4, 'g')}
    ${box('g', 960, 27, 92, 208, t + .55, 969, 39, IN, 142, ['Small greenhouses', 'with the conditions', 'of a tropical', 'environment.', 'Mixing this concept', 'with the silletas we', 'can create alive', 'tropical plants to', 'be grown and alive', 'protecting Zarina.'], [['green', 963, 47, 86, 86]])}
    ${(t = 3.3, '')}${lab(740, 380, 'start', t, ['General', 'look'], ['Mixed - Mulata', 'Energetic and sweet'], 409)}${ln('M806 382H824', t + .1, 'y')}
    ${box('y', 824, 351, 122, 67, t + .25, 835, 362, B, 372, ['- Rich in diversity', '- Exuberant Beauty', '- Bright', '- Happiness', '- Naivety'])}${ln('M946 382H962', t + .4, 'g')}
    ${box('g', 962, 253, 124, 175, t + .55, 971, 264, IN, 412, ['Colombian, sweet and', 'beautiful Mulata Kid.'], [['woman', 966, 270, 116, 132]])}
    ${(t = 3.8, '')}${lab(756, 459, 'start', t, ['Powers'], ['All powers related', 'to Flowers'], 470)}${ln('M810 481H828', t + .1, 'y')}
    ${box('y', 828, 450, 122, 69, t + .25, 839, 461, B, 471, ['- Exhuberant Beauty', '- Overflowing Nature', '- Colorful', '- Pain and Violence', '- Still life and everyday life'])}${ln('M950 482H962', t + .4, 'g')}
    ${box('g', 962, 444, 124, 180, t + .55, 971, 455, IN, 556, ['Most of the powers related to', 'Zarina are based on flowers.', 'A silletero can be a nice way', 'to link her powers to', 'something more visual and', 'to represent the overflowing', 'nature present in Botero.'], [['silletero', 966, 460, 116, 85]])}
    ${(t = 4.3, '')}${lab(740, 538, 'start', t, ['Top'], ['Yellow Jumper', 'Bikini'], 549)}${ln('M795 557H811', t + .1, 'y')}
    ${box('y', 811, 532, 123, 52, t + .25, 822, 543, B, 553, ['- Everyday life', '- Artisanal art and craft', '- Overflowing nature'])}${ln('M934 560H962', t + .4, 'g')}
    ${(t = 4.8, '')}${lab(689, 614, 'start', t, ['Bottom'], ['Yellow Jumper', 'Bikini'], 626)}${ln('M740 635H758', t + .1, 'y')}
    ${box('y', 758, 611, 122, 43, t + .25, 768, 622, B, 632, ['- History of the country', '- Pain and violence'])}${ln('M821 654V676', t + .4, 'g')}
    ${box('g', 652, 676, 229, 109, t + .55, 662, 700, IN, 710, ['To represent the violence and', 'pain in the country, the', 'redesign will represent the', 'children that the guerrillas', 'use to take to turn them into', 'militants, through the boots,', 'pants and scars.'], [['child', 777, 680, 100, 101]])}
    ${(t = 5.3, '')}${lab(426, 618, 'end', t, ['Shoes'], ['White Platforms'], 629)}${ln('M365 620H346', t + .1, 'y')}
    ${box('y', 224, 604, 122, 31, t + .25, 234, 615, B, 626, ['- Pain and Violence'])}${ln('M285 635V652H711V676', t + .4, 'g', .7)}
    ${(t = 5.8, '')}<g class="cbd-n" style="--d:${t}s"><circle cx="343" cy="722" r="29" class="cbr-ic"/><g fill="#5f5f5f"><rect x="339" y="704" width="8" height="38" rx="3" transform="rotate(45 343 722)"/><rect x="340" y="709" width="6" height="32" rx="2" transform="rotate(-45 343 722)"/><rect x="336" y="702" width="14" height="9" rx="3" transform="rotate(-45 343 722)"/></g></g>${pic('propbox', 370, 670, 97, 108, t + .05)}
    ${lab(419, 792, 'middle', t + .05, ['Prop'], ['No props'], 803)}${ln('M313 718H275', t + .1, 'y')}
    ${box('y', 165, 688, 110, 60, t + .25, 175, 700, Bc, 710, ['- Colorful', '- Exhuberant beauty', '- Overflowing nature', '- Rich in diversity'])}${ln('M165 718H150', t + .4, 'g')}
    ${box('g', 41, 686, 109, 162, t + .55, 50, 697, IN, 707, ['Traditional silletas full of', 'flowers.'], [['flowers', 45, 719, 101, 124]])}
    ${(t = 6.3, '')}${lab(368, 541, 'end', t, ['Accessories'], ['Bracelets', '(arms and wrists)', 'Earrings', 'Belt'], 551)}
    ${box('y', 154, 522, 121, 58, t + .25, 165, 534, B, 544, ['- Artisanal arts and crafts', '- Pre-Colombian art', '- Everyday life', '- Omnipresence of religion'])}${ln('M154 554H141', t + .4, 'g')}
    ${box('g', 22, 514, 119, 152, t + .55, 36, 526, IN, 630, ['- Rosary', '- Gold pre-Colombian', 'jewelry', '- Artisanal jewelry'], [['jewel', 28, 533, 110, 87]])}
    ${(t = 6.8, '')}${lab(344, 462, 'end', t, ['Skills'], ['Kicks', 'Punch'], 472)}${ln('M300 476H285', t + .1, 'y')}
    ${box('y', 165, 459, 120, 31, t + .25, 176, 470, B, 481, ['- Pain and Violence'])}${ln('M165 477H150', t + .4, 'g')}
    ${box('g', 34, 345, 116, 145, t + .55, 46, 357, IN, 459, ['- Kickboxing', '- shin guards', '- wristbands'], [['kick', 37, 369, 111, 77]])}
    ${(t = 7.3, '')}${lab(367, 372, 'end', t, ['Body'], ['Weight: 58 Kg', 'Height: 174 cm', 'Shape: Curvy'], 382)}${ln('M320 367H300', t + .1, 'y')}
    ${box('y', 178, 336, 122, 68, t + .25, 188, 348, B, 358, ['- Exhuberant beauty', '- Nudes and sexual scenes', '  free of lascive.', '- Ignore reality'])}${ln('M239 336V320', t + .4, 'g')}
    ${box('g', 170, 239, 149, 81, t + .55, 183, 251, IN, 262, ['- A relax pose around a harsh', 'situation shows naivety and a way', 'to ignore reality.', '- Accentuation of the curves in', 'the body shape.', '- Stylized'])}
    ${(t = 7.8, '')}${lab(394, 294, 'middle', t, ['Face'], ['The dazzling smile'], 305)}${ln('M397 282V265', t + .1, 'y')}
    ${box('y', 337, 207, 121, 58, t + .25, 347, 219, B, 229, ['- Happiness (Sweet smile)', '- Naif (Hieratism)', '- Bright', '- Ignore reality'])}${ln('M397 207V192', t + .4, 'g')}
    ${box('g', 181, 124, 278, 68, t + .55, 326, 136, IN, 147, ['Botero’s calm faces with sweet', 'smiles yet hieratism on their', 'expression. Calm even on', 'unbelivable situations.'], [['botero', 184, 128, 63, 61], ['anime', 250, 128, 61, 61]])}
  </svg>`;
}
/* Figure 5 of the thesis, the diagram of the project, redrawn so it builds itself: boxes pop in, arrows draw, notes fade in, and a dot walks the main route */
function cbDiagram(){
  const box = (x, y, w, t, d) => `<g class="cbd-n cbd-box" style="--d:${d}s"><rect x="${x}" y="${y}" width="${w}" height="28" rx="2"/><text x="${x + w / 2}" y="${y + 17.5}">${t}</text></g>`;
  const lab = (x, y, lines, d) => `<text class="cbd-t cbd-lab" style="--d:${d}s">${lines.map((l, k) => `<tspan x="${x}" y="${y + k * 11}">${l}</tspan>`).join('')}</text>`;
  const edge = (p, d, cls = 'cbd-e') => `<path d="${p}" pathLength="1" class="${cls}" style="--d:${d}s"/>`;
  const head = (x, y, dir, d, cls = '') => { const pts = { r:`${x - 7},${y - 4.5} ${x},${y} ${x - 7},${y + 4.5}`, u:`${x - 4.5},${y + 7} ${x},${y} ${x + 4.5},${y + 7}`, d:`${x - 4.5},${y - 7} ${x},${y} ${x + 4.5},${y - 7}`, l:`${x + 7},${y - 4.5} ${x},${y} ${x + 7},${y + 4.5}` }[dir];
    return `<polygon points="${pts}" class="cbd-t cbd-head ${cls}" style="--d:${d}s"/>`; };
  const note = (x, y, w, h, lines, d, lh = 10.5) => `<g class="cbd-t cbd-note" style="--d:${d}s"><rect x="${x}" y="${y}" width="${w}" height="${h}"/><text>${lines.map((l, k) => `<tspan x="${x + 10}" y="${y + 16 + k * lh}">${l}</tspan>`).join('')}</text></g>`;
  return `<figure class="rd-wire cbd"><svg class="cbd-svg" viewBox="0 20 700 316" role="img" aria-label="Diagram of the thesis project. The concept, Colombianness, goes through a visual analysis of Botero's work, based on the rules of Magical Realism, art critics and Botero's interviews, to define a mental image. It splits into conceptions and visual elements. Conceptions define the conceptualization of Colombianness, a mental process whereby fuzzy and imprecise notions are made more specific and precise, which defines the operationalization: it specifies precisely how a concept will be measured. The conceptualization and the visual elements feed a 2D character concept, which validates the design through the operationalization, ending in a validation of the hypothesis with a questionnaire and interviews.">
    ${note(14, 62, 200, 66, ['Analysis of Botero’s work:', '- Based on the rules of Magical Realism.', '- Based on art critics.', '- Based on Botero’s interviews.'], .4, 11)}
    ${edge('M195 128V180', .6, 'cbd-y')}${head(195, 186, 'd', 1.0, 'cbd-hy')}
    ${note(312, 52, 128, 70, ['Mental process whereby', 'fuzzy and imprecise', 'notions (concepts) are', 'made more specific and', 'precise.'], 1.8)}
    ${edge('M474 134V88H448', 1.9, 'cbd-y')}${head(442, 88, 'l', 2.3, 'cbd-hy')}
    ${note(350, 278, 336, 52, ['Specifies precisely how a concept will be measured. An operational definition is nominal', 'rather than real, but it achieves maximum clarity about what a concept means in the', 'context of a given study.'], 2.7)}
    ${edge('M660 176V270', 2.6, 'cbd-y')}${head(660, 276, 'd', 3.0, 'cbd-hy')}
    ${edge('M116 202H140', .4)}${head(146, 202, 'r', .7)}
    ${edge('M242 202H252V162H260', .8)}${head(266, 162, 'r', 1.1)}${edge('M252 202V246H260', .8)}${head(266, 246, 'r', 1.1)}
    ${edge('M364 162H410', 1.2)}${head(416, 162, 'r', 1.5)}<text class="cbd-t cbd-lab" x="390" y="155" style="--d:1.4s">define</text>
    ${edge('M364 246H402', 1.2)}${head(408, 246, 'r', 1.5)}
    ${edge('M474 176V224', 1.7)}${head(474, 230, 'd', 2.0)}
    ${edge('M530 162H558', 2.0)}${head(564, 162, 'r', 2.3)}<text class="cbd-t cbd-lab" x="547" y="177" style="--d:2.2s">define</text>
    ${edge('M538 246H602V184', 2.1)}${head(602, 178, 'u', 2.5)}${lab(570, 228, ['validate', 'design'], 2.4)}
    ${edge('M635 148V94', 2.6)}${head(635, 88, 'u', 2.9)}
    ${box(30, 188, 86, 'Concept', .2)}${lab(73, 232, ['Colombianness?'], .3)}
    ${box(148, 188, 94, 'Visual analysis', .6)}${lab(195, 232, ['Define mental', 'image'], .7)}
    ${box(268, 148, 96, 'Conceptions', 1.0)}${box(268, 232, 96, 'Visual elements', 1.0)}
    ${box(418, 148, 112, 'Conceptualization', 1.5)}${lab(474, 142, ['Colombianness'], 1.6)}
    ${box(410, 232, 128, '2D character concept', 1.9)}
    ${box(566, 148, 118, 'Operationalization', 2.3)}
    ${box(598, 60, 74, 'Validation', 2.8)}${lab(635, 38, ['Validation of', 'hypothesis?'], 2.9)}
    <text class="cbd-t cbd-lab cbd-left" style="--d:2.9s"><tspan x="528" y="66">- Questionnaire</tspan><tspan x="528" y="77">- Interviews</tspan></text>
    <circle r="4" class="cbd-dot"><animateMotion dur="6s" begin="3.4s" repeatCount="indefinite" path="M73 202H252V162H474V246H602V162H635V74"/></circle>
  </svg><figcaption>Diagram of the thesis project</figcaption></figure>`;
}
RS_OVERVIEW['colombianness'] = () => `<p>This research explores the visual representation of Colombians in video games and investigates how cultural identity can inform character design. Using Colombian artist Fernando Botero's interpretation of Colombian people and culture as a starting point, the project examines how artistic perspectives can be used to explore, interpret, and translate cultural identity into visual design decisions.</p>
    <p>The research culminates in the design of a Colombian video game character, informed by the analysis of Botero's artwork and evaluated through Colombian players' perspectives.</p>`;
RS_DETAIL['colombianness'] = [
  ['question', 'Question', 'Defining the representation gap', () => `<p>The research began with a personal observation: I rarely encountered video game characters that made me feel represented as a Colombian.</p>
    <p>Despite the growing importance of representation in video games, Colombian characters have often appeared within narratives shaped by crime, conflict, antagonism, or stereotypical cultural references. Representation is not simply a matter of including a character from a particular country; it is also about how that character is portrayed and whether their identity feels meaningful.</p>
    <p>Yet, Colombia is a culturally diverse country, shaped by its history, Mixed-Heritage, regional identities, people, traditions, and environments. This complexity makes Colombianness difficult to define, particularly when attempting to translate it into a visual character.</p>
    <p>This raised a broader design question: if cultural identity is complex and difficult to define, how can designers make informed visual decisions when representing it? Rather than treating culture as a checklist of symbols, I wanted to investigate an interpretation of Colombian identity that could serve as a meaningful foundation for a character.</p>
    <h4 class="rd-h">Research question</h4>
    <blockquote class="rd-q">How can Colombianness be conceptualized and translated into visual criteria for video game character design?</blockquote>
    <p>The research explores artistic interpretation as a conceptual framework for translating cultural identity into character design. Using Colombian culture as a case study, it investigates how artistic interpretation can move beyond familiar representations and visual stereotypes to develop more nuanced, meaningful, and culturally grounded character designs.</p>`],
  ['context', 'Context', 'The problem and the lens', () => `<h4 class="rd-h">Cultural representation in video games</h4>
    <p>Representation is not only about visibility. Characters can be present in a game while their culture remains superficial, stereotypical, or disconnected from their characterization.</p>
    <p>Drawing on research about cultural representation in games, the thesis examined how Latin American cultures have been portrayed and how these representations can become simplified through recurring narrative and visual conventions.</p>
    <p>Phillip Penix-Tadsen's work on cultural simulation in video games provided a framework for examining Latin American representations, including depictions that frame the region through conflict, exoticized environments, and struggle.</p>
    <p>A state-of-the-art review of video games set in Colombia or featuring Colombian characters revealed similar patterns. Existing representations often relied on generalized or culturally misplaced visual references rather than meaningful portrayals of Colombian identity. For example, Zarina in <i>The King of Fighters XIV</i> presents a generic and highly sexualized interpretation of Latin America, with visual references that appear closer to Brazil than Colombia. Nomad's mariachi-style skin in <i>Tom Clancy's Rainbow Six Siege</i> draws on Mexican cultural references, while the crowds and environments in <i>Uncharted 3</i> and <i>Hitman 2</i> offer representations of Cartagena and the Colombian rainforest that do not adequately reflect the people and places they depict.</p>
    <p>The review of 29 games set in Colombia also revealed a recurring association with conflict and antagonism:</p>
    <ul class="cb-list"><li><b>79%</b> placed Colombia within narratives of paramilitary warfare, corresponding to Penix-Tadsen's Contras category.</li><li><b>65%</b> portrayed Colombians as enemies.</li><li><b>1 out of 29</b> featured a playable Colombian character, with none offering a meaningful secondary Colombian character.</li></ul>
    <p>Together, these findings suggested that the issue was not simply the limited presence of Colombian characters in video games, but also the narrow and often inaccurate ways in which Colombian identity was represented.</p>
    <h4 class="rd-h">Colombianness as a complex identity</h4>
    <p>Colombianness (or the essence of being Colombian), as mentioned before, is not a singular visual identity. Colombia's cultural and regional diversity makes it difficult to reduce its identity to a set of universal traits.</p>
    <p>The research therefore approached Colombianness as a complex cultural concept that needed to be explored and interpreted rather than assumed.</p>
    <h4 class="rd-h">Art as a lens for cultural interpretation</h4>
    <p>Before using Botero as the reference, the thesis checked that Colombians share his view of themselves. Thirty Colombian gamers were shown works by Botero, Enrique Grau, Beatriz González, Alejandro Obregón, Ana Mercedes Hoyos and Francisco Antonio Cano, and asked which best represented Colombianness to them.</p>
    <div class="rd-stats rd-stats-1"><div><b>20 of 30</b><span>chose Botero as the artist who represents Colombianness</span></div></div>
    <p>Fernando Botero's artwork was selected as the primary lens for this investigation. His work offers a distinctive interpretation of Colombian people, environments, and everyday life, providing an opportunity to explore how an artist's visual perspective can communicate cultural meaning.</p>
    <p>The thesis also explored Magical Realism as a conceptual framework for understanding and interpreting the visual and cultural aspects of Botero's work.</p>`],
  ['method', 'Method', 'From cultural inquiry to design investigation', () => `<p>The research combined exploratory user research, visual and cultural analysis, concept development, character design, and evaluation.</p>
    <p>The goal isn't to imitate Botero's art style and recreate one of his characters in a video game. The primary purpose of this thesis is to comprehend Botero's description of Colombia and its people to adapt those ideas into a character design.</p>
    <h4 class="rd-h">The project was guided by three objectives</h4>
    <div class="rd-cards rd-3"><div class="rd-card" style="--i:0"><span class="rd-tag">1</span><b>Explore cultural identity</b><p>Investigate how Colombianness can be interpreted through Fernando Botero's artwork.</p></div><div class="rd-card" style="--i:1"><span class="rd-tag">2</span><b>Translate research into design</b><p>Identify and translate cultural and visual concepts into character design decisions.</p></div><div class="rd-card" style="--i:2"><span class="rd-tag">3</span><b>Evaluate cultural recognition</b><p>Explore whether the resulting character feels more representative to Colombian players than existing video game representations.</p></div></div>
    <h4 class="rd-h">Five phases</h4>
    <ol class="rd-tl cb-phases"><li><b>Phase 01 — Exploratory research</b><p>An initial questionnaire was conducted with 15 Colombian gamers between the ages of 20 and 30 to understand whether they felt represented by Colombian characters in video games and what examples they could recall.</p><p>A state-of-the-art exploration was also conducted to identify games featuring Colombian characters or settings.</p></li><li><b>Phase 02 — Visual and cultural analysis</b><p>Fernando Botero's work was investigated through art analysis, literature, interviews, and criticism to explore how his interpretation of Colombian people and culture could be understood through the thesis framework.</p></li><li><b>Phase 03 — Conceptualization and operationalization</b><p>The research explored how the abstract concept of Colombianness could be translated into more tangible concepts, characteristics, and visual elements that could inform the design of a character.</p></li><li><b>Phase 04 — Character development</b><p>The concepts and visual elements identified through the research were applied to the design of a Colombian video game character.</p></li><li><b>Phase 05 — Evaluation</b><p>The character was evaluated in relation to an existing Colombian video game character through research with Colombian gamers to investigate perceptions of cultural representation and identification.</p></li></ol>
    ${cbDiagram()}`],
  ['made', 'What I made', 'Zarina, redesigned', () => `<h4 class="rd-h">Analysis of Botero's work</h4>
    <p>The analysis combined Magical Realism, art criticism, documentaries, and interviews with Fernando Botero to investigate how his artwork represented Colombian people and culture. By identifying recurring patterns across these sources, the research developed a set of concepts and visual elements that characterized Botero's interpretation of Colombianness. These findings were then organized into a model illustrating the relationships between the concepts and their visual expression.</p>
    ${cbAnalysis()}
    <h4 class="rd-h">Operationalizing Colombianness</h4>
    <p>Once the concept of Colombianness had been conceptualized, the next step was to establish how it would be measured within the study. An operational definition was developed to translate the theoretical concept into a set of observable and measurable variables, providing a clear framework for evaluating its representation in character design.</p>
    <p>Based on the analysis of Botero's artwork, a questionnaire was created to consolidate the identified concepts and visual characteristics into a measurement instrument. The questionnaire used semantic differential scales to assess how closely a character's design aligned with the different dimensions of Colombianness identified through the research.</p>
    <ol class="cbo-flow" aria-label="From concept to questionnaire">${['Abstract cultural concept', 'Operational definition', 'Measurable variables', 'Evaluation questionnaire'].map((t, i) => `<li style="--i:${i}"><span>${i + 1}</span>${t}</li>`).join('')}</ol>
    <h4 class="rd-h">Design component</h4>
    <p>With Colombianness conceptualized through Fernando Botero's artistic perspective, the identified concepts validated, and the variables operationalized into measurable criteria, the next step was to apply this framework to character design.</p>
    <p>The design component translated the cultural and visual characteristics identified through the research into concrete design decisions, using them as a foundation for developing a character that could be evaluated against the proposed definition of Colombianness.</p>
    <ol class="cbo-flow" aria-label="The process">${['Cultural definition', 'Design criteria', 'Character development', 'Evaluation'].map((t, i) => `<li style="--i:${i}"><span>${i + 1}</span>${t}</li>`).join('')}</ol>
    <h4 class="rd-h">Comparative evaluation</h4>
    <p>To assess how effectively the design represented Colombianness, the redesigned character needed to be evaluated against an existing representation. Rather than assessing the redesign in isolation, the study established a comparative scenario using an existing Colombian video game character and its redesigned version.</p>
    <p>Zarina from <i>The King of Fighters XIV</i> was selected as the subject of the redesign. By comparing the original character with the redesigned version, the research aimed to investigate whether applying the concepts and visual criteria derived from Botero's artwork could result in a character perceived as more representative of Colombianness.</p>
    <figure class="rd-wire cb-fig cbz"><img src="book/colombianness/zarina-profile.webp" alt="Profile of the original Zarina, the Dazzling Smile, from The King of Fighters XIV: born June 12 in Colombia, 174 cm, 58 kg, blood type B; family and likes, Coco; dislikes bad manners; hobby dance; food sweets; sport beach volley; music samba; fighting style, kicking techniques resembling Capoeira" loading="lazy"><figcaption>The original Zarina, <i>The King of Fighters XIV</i></figcaption></figure>
    <h4 class="rd-h">The redesign</h4>
    <h5 class="cb-h5">Translating the original character concepts</h5>
    <p>The design process began by identifying the fundamental concepts behind Zarina's original character design and mapping them against the dimensions of Colombianness derived from Botero's artwork.</p>
    <p>Rather than replacing the character's original identity entirely, the objective was to reinterpret her existing attributes through this cultural framework. Each original concept was connected to related characteristics that better aligned with Botero's interpretation of Colombianness.</p>
    <p>This process allowed the research to inform new interpretations of Zarina's appearance, personality, and visual attributes, generating alternative design directions while maintaining a connection to the original character.</p>
    <figure class="cbb-fig"><button type="button" class="cbb" aria-label="See Bridging concepts with inspirations large">${cbBridgeSvg()}<img hidden class="cbb-full" src="book/colombianness/bridging.webp" alt="Bridging concepts with inspirations: a wheel around the Zarina redesign silhouette links each part of her original design (head piece, companion, pilot, general look, powers, top, bottom, prop, shoes, accessories, skills, body and face) to Botero concepts such as overflowing nature, exuberant beauty, colorful, pain and violence and ignore reality, and to inspirations such as the vueltiao hat, Colombian birds, the silleteros' flowers, rosaries and pre-Columbian jewelry" loading="lazy"></button><figcaption>Bridging concepts with inspirations · click to enlarge</figcaption></figure>
    <figure class="rd-wire cb-fig cbz"><img src="book/colombianness/concept-vs.webp" alt="The redesign concept of Zarina beside the original concept from The King of Fighters XIV. The redesign wears a vueltiao hat with a frame of flowers and butterflies on her back, long braids, a woven red shoulder bag, grey cargo pants with a knee pad, plasters and scars, and boots, with a scarlet macaw in a soldier's helmet on her hand. The original wears a yellow bandana and an open yellow outfit with a toucan on her shoulder." loading="lazy"><figcaption>The redesign concept beside the original concept, Zarina in <i>KOF XIV</i></figcaption></figure>
    
`],
  ['findings', 'Findings', 'What the players said', () => `<h4 class="rd-h">The experiment</h4>
    <p>The redesign was tested against the original with <b>30 Colombian gamers</b> aged 22 to 26, all with more than three years of gaming experience, from Universidad Icesi and Universidad Autónoma in Cali. Fifteen rated the original design (control) and fifteen rated the redesign (experiment) with the same questionnaire.</p>
    <p>Five Colombian gamers aged 24 to 28, with 13 to 21 years of playing experience and all working in software, game development or animation, then took part in semi-structured interviews. They saw the original Zarina, the redesign and the concepts drawn from Botero, and talked through what felt Colombian and what did not.</p>
    <div class="rd-stats"><div><b>25 of 30</b><span>said, at first sight, that the redesign represents the Colombian essence better</span></div><div><b>4 of 7</b><span>scales improved significantly (t-test, α = 0.05): beauty, overflowing nature, naive and happy, rich in diversity</span></div><div><b>5 of 5</b><span>gamers interviewed felt the redesign was more Colombian than the original</span></div></div>
    <h4 class="rd-h">Scale means, original and redesign (−3 to +3)</h4>
    <div class="cb-scales" role="table" aria-label="Scale means for the original design and the redesign">
      <div class="cb-key" aria-hidden="true"><span class="o">Original</span><span class="r">Redesign</span></div>
      ${CB_SCALES.map(([n, o, r, p, sig]) => `<div class="cb-row" role="row"><b role="rowheader">${n}</b><span class="cb-bars" role="cell" aria-label="Original ${o}, redesign ${r}"><span class="o">${cbBar(o)}<em>${o.toFixed(2)}</em></span><span class="r">${cbBar(r)}<em>${r.toFixed(2)}</em></span></span><small role="cell">${sig ? 'significant' : 'not significant'} · p = ${p}</small></div>`).join('')}
    </div>
    <p>The interviews explained the numbers. The gamers recognised details they associate with their own families and daily lives, such as the <i>vueltiao</i> hat, and valued that the design avoided folkloric cliché and oversexualisation. They also pointed to what was still missing: proportions closer to Colombian women (shorter, sturdier, a pear-shaped rather than hourglass figure), and the quality they considered most Colombian of all, <i>ignoring reality</i>, a calm, sweet attitude in the face of pain, which could be told through visible scars set against her gentle expression.</p>`],
  ['iteration', 'Iteration', 'Zarina in 3D', () => `<p>With the feedback from the questionnaires and the interviews, the redesign was refined and built as a 3D character.</p>
    <figure class="rd-wire cb-fig cb-vid"><video src="art/zarina/reel.mp4" poster="art/zarina/o1.webp" controls playsinline preload="metadata" aria-label="Zarina redesign reel"></video><figcaption>Zarina reel</figcaption></figure>
    <figure class="rd-wire cb-fig cb-wide"><img loading="lazy" decoding="async" src="art/zarina/turnaround.webp" alt="Final 3D model of the redesigned Zarina, front and back, with a vueltiao hat, a backpack of flowers and butterflies"><figcaption>Zarina 3D model, front and back</figcaption></figure>
    <figure class="rd-wire cb-fig cb-wide"><img loading="lazy" decoding="async" src="art/zarina/strip.webp" alt="Turnaround of the Zarina 3D model from six angles"><figcaption>Turnaround</figcaption></figure>
    <figure class="rd-wire cb-fig"><img loading="lazy" decoding="async" src="book/colombianness/f_details.webp" alt="Close-ups of Zarina's face, textiles, boots and flowers"><figcaption>Details</figcaption></figure>`],
  ['contribution', 'Contribution', 'A method for cultural character design', () => `<p>The study is a first attempt to define a cultural concept such as Colombianness for game character design. By conceptualising and operationalising it through the eyes of Botero, it produced both the visual and the conceptual cues needed to represent Colombians, and showed that a character designed with them was perceived by Colombian players as a more authentic representation than the one on the market.</p>
    <p>The process can serve as a starting point for further research in cultural studies, and as a set of guidelines for designers researching other cultural backgrounds. The next step is to grow it into a methodology for creating Colombian characters in video games that any character creator could use.</p>`],
  ['reflect', 'Looking back', 'What I would do differently now', () => `<p>Looking back, I would approach the relationship between cultural identity and character design as a more collaborative and iterative process. While using Fernando Botero's artwork provided a valuable artistic framework for conceptualizing Colombianness, relying primarily on one artist's interpretation inevitably limited the range of perspectives represented.</p>
    <p>Today, I would expand the research to include a wider range of Colombian artists, cultural researchers, and people from different regions and backgrounds. I would also involve Colombian players and cultural participants earlier in the design process, allowing their perspectives to inform the framework itself rather than relying mainly on their feedback during evaluation.</p>`]
];
/* an overview, where a research has one, replaces the one-line summary under its title */
const rsDetail = r => rsDet(r.slug).map(([key, name, sub, html], n) => `<section class="pjb pj-step pj-reveal sp4 rd-step" id="pj-s-${key}">
    <div class="pj-step-head"><span class="pj-step-n">${String(n + 1).padStart(2, '0')}</span><h3>${name}${sub ? `<small class="pj-step-sub">${sub}</small>` : ''}</h3></div>
    ${typeof html === 'function' ? html() : html}<span class="pjb-fx" aria-hidden="true"></span></section>`).join('');
function initHmLoop(sec){
  const root = sec.querySelector('.hm-loop'); if(!root) return;
  const nodes = [...root.querySelectorAll('.hm-node')], steps = [...root.querySelectorAll('.hm-step')];
  let at = 0, t = 0, seen = false, auto = !pjReduce;
  const show = i => { at = i; nodes.forEach((b, k) => b.setAttribute('aria-selected', k === i)); steps.forEach((g, k) => g.classList.toggle('on', k === i)); root.style.setProperty('--at', i); go(); };
  const go = () => { clearTimeout(t); if(auto && seen) t = setTimeout(() => show((at + 1) % nodes.length), 3600); };
  nodes.forEach((b, i) => b.addEventListener('click', () => { auto = false; show(i); }));
  new IntersectionObserver(es => es.forEach(e => { seen = e.isIntersecting; seen ? go() : clearTimeout(t); }), { threshold:0.3 }).observe(root);
}
function initRdSeq(sec){
  sec.querySelectorAll('.rd-seq').forEach(root => {
  const btn = [...root.querySelectorAll('.rd-seq-steps button')], img = [...root.querySelectorAll('.rd-seq-phone > *')], ms = +root.dataset.ms || 3200;
  let at = 0, t = 0, seen = false, auto = !pjReduce;
  /* a clip plays through once, then the next step starts; picked by hand, it loops */
  const show = i => { at = i; btn.forEach((b, k) => b.setAttribute('aria-pressed', k === i)); img.forEach((g, k) => { g.classList.toggle('on', k === i); if(g.tagName === 'VIDEO'){ if(k === i && seen){ g.loop = !auto; g.preload = 'auto'; try { g.currentTime = 0; } catch(e){} g.play().catch(() => {}); } else g.pause(); } }); go(); };
  const go = () => { clearTimeout(t); const v = img[at]; if(v && v.tagName === 'VIDEO'){ v.onended = auto && seen ? () => show((at + 1) % img.length) : null; if(seen && v.paused) v.play().catch(() => {}); if(!seen) v.pause(); return; } if(auto && seen) t = setTimeout(() => show((at + 1) % img.length), ms); };
  btn.forEach((b, i) => b.addEventListener('click', () => { auto = false; show(i); }));
  new IntersectionObserver(es => es.forEach(e => { seen = e.isIntersecting; if(seen) go(); else { clearTimeout(t); go(); } }), { threshold:0.3 }).observe(root);
  });
}

function openResearch(slug, alias){
  const i = RESEARCH.findIndex(r => r.slug === slug); if(i < 0) return go('#');
  /* opened as Zarina from the 3D portfolio: it stays among the 3D characters (side menu, next piece, way back) */
  const here = alias || slug, z3 = typeof ART3D !== 'undefined' && pfKey === '3d' && alias === 'colombian-zarina';
  const ring = z3 ? ART3D.filter(x => MY_GROUP(x) === 'characters') : [], zi = ring.findIndex(x => x.project === alias), zn = z3 ? ring[(zi + 1) % ring.length] : null;
  const pieceNext = zn && { slug:zn.project || '3d-' + zn.key, color:zn.color, src:zn.thumb || zn.img, title:zn.title, kind:zn.kind };
  const r = RESEARCH[i], nx = RESEARCH[(i + 1) % RESEARCH.length], sec = $('#project');
  sec.style.setProperty('--c', r.color);
  const words = r.title.split(' '), last = words.pop();
  /* a locked paper shows nothing about itself (no overview, facts or summary) until it is unlocked */
  const shut = !!(r.locked && !RS_OPEN[slug]), op = RS_OPEN[slug] || {}, ovw = shut ? null : RS_OVERVIEW[slug] || (op.overview ? () => op.overview : null), facts = shut ? [] : op.facts || r.facts;
  const idx = [['pj-top', 'The research'], ['rs-info', ovw ? 'Overview' : 'About it'], ...rsDet(slug).map(([k, nm]) => ['pj-s-' + k, nm]), ['pj-next', 'Next']];
  sec.innerHTML = `
    <div class="pj-wrap">
      <nav class="pj-index" aria-label="On this page">${z3 ? '<a class="pj-back" href="#3d-characters">← 3D characters</a>' : '<a class="pj-back" href="#">← home</a>'}<ol>${idx.map(([id, t], k) => `<li><a href="#${here}" data-to="${id}"${k ? '' : ' class="on"'}>${t}</a></li>`).join('')}</ol></nav>
      <article class="pj-main pjb-grid">
        ${(shut => `<section class="pjb pj-step pj-reveal in sp4 rs-book${shut ? ' rs-locked' : ''}" id="pj-top">${shut ? rsLockCard(r) : rsFlipbook(r)}`)(r.locked && !RS_OPEN[slug])}<span class="pjb-fx" aria-hidden="true"></span></section>
        <header class="pjb pjb-title pj-reveal" id="rs-info">
          <h1>${words.length ? escH(words.join(' ')) + ' ' : ''}<em>${escH(last)}</em></h1>
          ${ovw ? `<div class="rs-overview">${ovw()}</div>` : r.lede && !shut ? `<p class="pj-lede">${escH(r.lede)}</p>` : ''}
          <span class="pjb-fx" aria-hidden="true"></span>
        </header>
        ${facts.length ? `<dl class="pjb pjb-facts pj-reveal${facts.length === 7 ? ' pjb-n7' : ''}">${facts.map(([k, v, ic]) => `<div class="pjb-fact"><dt class="pjb-k">${PJ_ICON[ic]}${k}</dt><dd>${v}</dd></div>`).join('')}<span class="pjb-fx" aria-hidden="true"></span></dl>` : ''}
        ${r.glance ? `<section class="pjb rs-glance pj-reveal" aria-label="The research at a glance">${r.glance.map(([k, v], n) => `<div style="--i:${n}"><span>${String(n + 1).padStart(2, '0')} · ${k}</span><b>${v}</b></div>`).join('')}<span class="pjb-fx" aria-hidden="true"></span></section>` : ''}
        ${RS_DETAIL[slug] && !r.locked && RS_BOOKS[slug] && RS_BOOKS[slug].en ? `<p class="pjb rd-note pj-reveal">The ${r.doc || 'thesis'} is written in Spanish. Use <b>Read in English</b> under the book for an AI translation of every page, or read the summary below.<span class="pjb-fx" aria-hidden="true"></span></p>` : ''}
        ${rsDetail(r)}
        ${(gn => `<a class="pjb pj-next pj-reveal" id="pj-next" href="#${gn ? gn.slug : nx.slug}"><span class="pj-k">${gn ? (z3 ? 'Next piece' : 'Next game') : 'Next research'}</span><span class="pj-next-row"><span class="pj-token" style="--tc:${gn ? gn.color : nx.color}" aria-hidden="true"><img loading="lazy" decoding="async" src="${gn ? gn.src : nx.cover()}" alt=""></span><b>${escH(gn ? gn.title : nx.title)}</b><i>${escH(gn ? gn.kind : nx.kind)}</i></span>`)(GAME3D(slug) ? gameNext(slug) : pieceNext)}<span class="pjb-fx" aria-hidden="true"></span></a>
      </article>
    </div>
    <aside class="pj-pool" aria-label="Research"><div class="pj-water"><div class="pj-floats"></div><div class="pj-pool-rim" aria-hidden="true"></div></div><div class="pj-peek" aria-hidden="true"></div></aside>`;
  proj.slug = slug; proj.scrolled = false; sec.scrollTop = 0;
  const rev = new IntersectionObserver(es => es.forEach(e => { if(e.isIntersecting) e.target.classList.add('in'); }), { root:sec, threshold:0, rootMargin:'0px 0px -15% 0px' });
  sec.querySelectorAll('.pj-reveal').forEach(el => rev.observe(el));
  const links = [...sec.querySelectorAll('.pj-index a[data-to]')];
  links.forEach(a => a.addEventListener('click', e => { e.preventDefault(); const t = document.getElementById(a.dataset.to); t && t.scrollIntoView({ behavior:pjReduce ? 'auto' : 'smooth', block:'center' }); }));
  proj.shots = []; proj.links = links; proj.ids = idx.map(x => x[0]);
  if(r.locked && !RS_OPEN[slug]){
    const f = sec.querySelector('.rs-lock-form'), inp = f.querySelector('input'), msg = f.querySelector('.rs-lock-msg'), btn = f.querySelector('button');
    f.addEventListener('submit', async e => { e.preventDefault(); if(!inp.value) return;
      btn.disabled = true; msg.className = 'rs-lock-msg'; msg.textContent = 'Unlocking…';
      try { await rsUnlock(r, inp.value); openResearch(slug); }
      catch(err){ console.warn('unlock', err && err.name, err && err.message); msg.className = 'rs-lock-msg bad'; msg.textContent = err && err.name === 'OperationError' ? "That password didn't work. Please try again." : 'The paper could not load. Please try again.'; btn.disabled = false; inp.select(); } });
  } else flipbook(sec.querySelector('.fb'), rsPages(r));
  initRdSeq(sec); initHmLoop(sec);
  sec.querySelectorAll('.hrv-zoom').forEach(b => b.addEventListener('click', () => { const d = document.createElement('div'); d.className = 'hrv-lb'; d.tabIndex = -1;
    d.innerHTML = `<img loading="lazy" decoding="async" src="${b.querySelector('img').src}" alt="${b.querySelector('img').alt}"><button type="button" aria-label="Close">×</button>`;
    const close = () => { d.remove(); b.focus(); }; d.addEventListener('click', close); d.addEventListener('keydown', e => { if(e.key === 'Escape') close(); });
    document.body.appendChild(d); d.focus(); }));
  const fp = typeof folderPool === 'function' && folderPool('#' + here);
  if(fp) buildPool(sec.querySelector('.pj-pool'), -1, fp);
  else if(GAME3D(slug)) buildPool(sec.querySelector('.pj-pool'), -1, gamePoolItems(slug));
  else if(z3) buildPool(sec.querySelector('.pj-pool'), -1, ring.map(x => { const s2 = x.project || '3d-' + x.key, q = A3P.find(z => z.slug === s2); return { href:'#' + s2, title:x.title, color:x.color, img:x.thumb || x.img || (q && q.cover), cover:x.img || (q && q.cover), sub:x.kind, on:x.project === alias }; }));
  else buildPool(sec.querySelector('.pj-pool'), -1, RESEARCH.map(q => ({ href:'#' + q.slug, title:q.title, color:q.color, img:q.slug === 'colombianness' ? 'art/research/colombianness-btn.webp' : q.slug === 'radio-drama' ? 'art/research/radio-btn.webp' : q.slug === 'horroroid' ? 'art/research/horroroid-btn.webp' : q.cover(), cover:q.cover(), sub:q.kind + (q.year ? ' · ' + q.year : ''), on:q === r })));
}
/* ================= 3D WORK (the 3D portfolio's "3D" page) =================
   A gallery of the 3D pieces. Each card opens the piece on ArtStation (or its project page for Zarina).
   Pieces without an image yet show a tinted placeholder tile with their name. */
const ART3D = [
  { key:'bemine', title:'Be Mine', kind:'stylized characters', exp:'bemine', thumb:'art/bemine/thumb.webp' },
  { key:'queen', title:'Queen', kind:'realistic character', exp:'queen', thumb:'img/b4f306e942da.webp' },
  { key:'bunny', title:'Bunny Warrior', kind:'texturing & grooming', tint:'#f4a6c8', cover:'art/bunny/render.webp', thumb:'img/8037e743673d.webp' },
  { key:'zarina', title:'Zarina', kind:'character redesign', tint:'#ee5b4a', cover:'art/zarina/o1.webp', thumb:'img/9087294c11b7.webp' },
  { key:'balcony', title:'Colombian Balcony', kind:'environment asset', tint:'#f2a33a', cover:'art/balcony/final.webp', thumb:'art/balcony/thumb.webp', url:'https://www.artstation.com/artwork/o2kAG4' },
  { key:'tank', title:'Metal Slug Tank', kind:'hard surface', exp:'tank', thumb:'img/84f20150a666.webp', url:'https://www.artstation.com/artwork/Xn3evR' },
  { key:'franky', title:'Franky', kind:'character', tint:'#8fd17c', cover:'art/franky/final.webp', thumb:'img/5eee851a196e.webp', url:'https://www.artstation.com/artwork/XBK5VL' },
  { key:'flytrap', title:'Flytrap Stone Castle', kind:'materials', exp:'flytrap', thumb:'img/301710fcead6.webp', url:'https://www.artstation.com/artwork/8ePxJ6' },
  { key:'juju', title:'Bad Juju', kind:'character', tint:'#7fd6d0', cover:'art/juju/final.webp', thumb:'img/b6b64800e23c.webp', url:'https://www.artstation.com/artwork/Z56NdR' },
  { key:'blob', title:'Blob', kind:'character', tint:'#ffb37a', cover:'art/blob/apose.webp', thumb:'img/4d01d62148ee.webp', url:'https://www.artstation.com/artwork/d8bJqJ' },
  { key:'bomb', title:'Swiss Army Bomb', kind:'hard surface', tint:'#ff7a7a', cover:'art/bomb/lineup.webp', thumb:'art/bomb/thumb.webp', url:'https://www.artstation.com/artwork/GXRxON' },
  /* the TV work, in the Animation folder */
  { key:'barbie', title:'Barbie Dreamhouse Challenge', kind:'architectural modeling', group:'anim', tint:'#f05aa6', cover:'art/barbie/cover.webp', thumb:'art/barbie/thumb.webp', url:'https://play.max.com/show/0d6fa54b-76a5-42d9-b106-6c25ab24c9bf' },
  { key:'iwto', title:'In With the Old', kind:'architectural modeling', group:'anim', tint:'#4f8fc9', cover:'art/iwto/cover.webp', thumb:'art/iwto/thumb.webp', url:'https://play.max.com/show/ea95b53e-3436-4a95-bbef-ce31e489c83c' },
  { key:'fmf', title:'Fix My Flip', kind:'architectural modeling', group:'anim', tint:'#e0577a', cover:'art/fmf/cover.webp', thumb:'art/fmf/thumb.webp', url:'https://www.imdb.com/name/nm14965233/' }
].map(a => {
  const e = a.exp && (DATA.exp || []).find(x => x.key === a.exp), z = a.project && P.find(p => p.slug === a.project);
  return Object.assign(a, {
    img:e ? e.src : z ? z.cover : a.cover || '', href:e ? e.href : z ? '#' + z.slug : '', color:e ? e.tint : z ? z.color : a.tint, desc:e ? e.desc : z ? z.summary || '' : '' });
});
/* every piece without a project of its own gets a page in the same format as the UX projects,
   with the steps of a 3D pipeline. Text and process images are added piece by piece. */
const a3Cover = a => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a.color}"/><stop offset="1" stop-color="#1e1b2b"/></linearGradient></defs><rect width="1200" height="800" fill="url(#g)"/><g fill="none" stroke="#fff" stroke-opacity=".18">${Array.from({ length:13 }, (_, k) => `<path d="M${k * 100} 0v800"/>`).join('')}${Array.from({ length:9 }, (_, k) => `<path d="M0 ${k * 100}h1200"/>`).join('')}</g><text x="600" y="400" fill="#fff" font-family="Inter, Arial, sans-serif" font-size="84" font-weight="700" text-anchor="middle">${a.title.replace(/&/g, '&amp;')}</text><text x="600" y="470" fill="#fff" fill-opacity=".75" font-family="Inter, Arial, sans-serif" font-size="34" text-anchor="middle">Final render coming soon</text></svg>`);
/* the pieces documented in the Work Samples PDF: its text, word for word, step by step.
   Each step is [key (picks the icon), name, text, gallery indexes]; "Label:: text" marks a labelled line. */
const A3_FLOW = {
  bemine:{
    view:[['Beauty', ['art/bemine/4.webp']], ['Clay', ['art/bemine/2.webp']], ['Wireframe', ['art/bemine/3.webp']], ['Painted', ['art/bemine/5.webp']]],
    lede:'Stylized character models in a vibrant Disney-inspired aesthetic. Piece created for Valentine’s day 2024.',
    role:'Sculptor, 3D modeler, textures, grooming, lighting and render', timeline:'Valentine’s 2024', hide:['platform'], tools:'ZBrush, Maya, Substance Painter, XGen, Arnold, Photoshop',
    gal:[{ src:'art/bemine/1.webp' }, { src:'art/bemine/2.webp' }, { src:'art/bemine/3.webp' }, { src:'art/bemine/4.webp' }, { src:'art/bemine/5.webp' }, { src:'img/e4a889b7bedb.webp', cap:'Main reference', small:true }, { src:'art/bemine/concept.webp', cap:'Concept art' }, { src:'art/bemine/blocking.webp', cap:'Blocking' }, { src:'art/bemine/1.webp', cap:'High-poly sculpt' }, { src:'art/bemine/w_front.webp', cap:'Retopology' }, { src:'art/bemine/bake.webp', cap:'Baking' }, { src:'art/bemine/4.webp', cap:'Texturing & Materials' }, { src:'art/bemine/s_side.webp', cap:'High-poly sculpt' }, { src:'art/bemine/s_back.webp', cap:'High-poly sculpt' }, { src:'art/bemine/bake.webp', cap:'High-poly sculpt' }, { src:'art/bemine/s_side2.webp', cap:'High-poly sculpt' }, { src:'art/bemine/w_side.webp', cap:'Retopology' }, { src:'art/bemine/w_back.webp', cap:'Retopology' }, { src:'art/bemine/w_side2.webp', cap:'Retopology' }, { src:'art/bemine/xgen.webp', cap:'UVs', wide:true }, { src:'art/bemine/xgen.webp', cap:'Baking & Texture Sets', wide:true }, { src:'art/bemine/xgen.webp', cap:'XGen grooming guide', wide:true }],
    steps:[
      ['concept', 'Concept and Blocking', '', [5, 6, 7], 4, 'trio'],
      ['sculpt', 'High-Poly Sculpting', '', [], 4],
      ['retopo', 'Retopology', '', [], 4],
      ['uv', 'UVs', '', [], 4],
      ['texture', 'Baking, Texturing & Materials', '', [], 4],
      ['xgen', 'XGen Hair Guides', '', [], 4],
      ['render', 'Rendering and Presentation', '', [], 4],
      ['extras', 'Extras', '', [], 4]] },
  zarina:{
    view:[['Beauty', ['art/zarina/o1.webp']], ['Turnaround', ['art/zarina/turnaround.webp']]],
    lede:'A thesis project that defines "Colombianness" through Fernando Botero\'s paintings and interviews, then uses it to redesign Zarina from King of Fighters XIV into a game-ready character Colombian players can see themselves in.',
    role:'Research, character design, 3D', timeline:'2022', hide:['platform'], tools:'Maya, ZBrush, Substance 3D Painter, Mari, Photoshop',
    gal:[{ src:'art/zarina/blocking.webp', cap:'Concept and blocking', wide:true }, { src:'art/zarina/o1.webp', cap:'Final render', wide:true }, { src:'art/zarina/turnaround.webp', cap:'Turnaround', wide:true }, { src:'art/zarina/strip.webp', cap:'Rotation', wide:true }, { src:'art/zarina/o1.webp', video:'art/zarina/reel.mp4', cap:'Zarina reel', wide:true, controls:true }, { src:'art/zarina/cover.webp', cap:'Colombianness in Art' }, { src:'art/zarina/tex.webp', cap:'UV sets: head and hair, outfit, props', wide:true }, { src:'art/zarina/sheet.webp', cap:'High-poly sculpt and retopology views' }, { src:'art/zarina/pose1.webp', cap:'Posed character' }, { src:'art/zarina/pose2.webp', cap:'Posed character, filter painted' }, { src:'art/zarina/tex.webp', cap:'Textured character' }, { src:'art/zarina/tex.webp', cap:'Texture sets: base colour, roughness, normal', wide:true }],
    steps:[
      ['analysis', 'Analysis of Botero\'s work', '', [], 4],
      ['concept', 'Concept and Blocking', '', [], 4],
      ['blockout', 'Blocking', '', [0], 4],
      ['sculpt', 'High-Poly Sculpting', '', [], 4],
      ['retopo', 'Retopology', '', [], 4],
      ['uv', 'UVs', '', [], 4],
      ['texture', 'Baking, Texturing & Materials', '', [], 4],
      ['render', 'Rendering and Presentation', '', [2, 3, 4], 4],
      ['rig', 'Rigging and Animation Try-out', '', [], 4],
      ['pose', 'Posed Character', '', [8, 9], 4],
      ['research', 'The Research', '', [], 4]] },
  balcony:{
    lede:'A stylized 3D Colombian colonial balcony, made as an asset creation exercise. After studying traditional Colombian balconies, I modeled the roof tiles, wooden beams, planks and railings as modular pieces and painted the tileable textures by hand in Photoshop, from realistic wood to stylized concrete, wood and foliage.',
    hide:['platform'], role:'3D modeler, texture artist, lighting, render', timeline:'April 2022', tools:'Maya, Photoshop, Arnold, Substance Painter',
    view:[['Final', ['art/balcony/v_final.webp']], ['Clay', ['art/balcony/v_clay.webp']], ['Wireframe', ['art/balcony/v_wire.webp']]],
    gal:[{ src:'art/balcony/title.webp', cap:'Reference', wide:true }, { src:'art/balcony/clay_board.webp', cap:'Colombian colonial balcony', wide:true }, { src:'art/balcony/wire_board.webp', cap:'3D model details: wireframe and UVs', wide:true },
      { src:'art/balcony/tex_real.webp', cap:'Realistic wood tileable texture', wide:true }, { src:'art/balcony/tex_base.webp', cap:'Hand-painted base stylized tileable texture', wide:true },
      { src:'art/balcony/tex_concrete.webp', cap:'Hand-painted concrete stylized tileable texture', wide:true }, { src:'art/balcony/tex_wood.webp', cap:'Hand-painted wood stylized tileable texture', wide:true },
      { src:'art/balcony/foliage.webp', cap:'Hand-painted foliage', wide:true }, { src:'art/balcony/foliage_tex.webp', cap:'Hand painted foliage tileable textures', wide:true },
      { src:'art/balcony/final_tex.webp', cap:'Final textures', wide:true }, { src:'art/balcony/final.webp', cap:'Colonial balcony', wide:true }, { src:'art/balcony/turn.webp', cap:'Balcony turnaround', wide:true }, { src:'art/balcony/zoom.webp', cap:'Zoom in details', wide:true }, { src:'art/balcony/refs.webp', cap:'References: colonial balconies of Cartagena', wide:true }],
    steps:[
      ['concept', 'Concept and Reference', '', [0, 13], 4],
      ['sculpt', 'Modeling', 'The project began with a study of traditional Colombian balconies, focusing on their architectural features, construction, materials, and vegetation. Based on the reference analysis, I broke down the environment into individual assets, identifying which elements could be modeled modularly and reused throughout the scene.\nI also established a list of the main materials required to ensure visual consistency while optimizing the modeling and texturing workflow.\n|List of assets:: Roof Tiles, Vines, Leafs, Flowers, Wood Planks, Sign, Roof support, Vertical Beams, Horizontal Beams, Floor, Railings, Walls\n|List of materials:: Wood, Concrete, Bricks, Vines, Leafs, Flowers', [], 4],
      ['retopo', 'Wireframe and UVs', '', [2], 4],
      ['texture', 'Texture Creation & Development', 'As part of the texturing process, I developed a series of tutorials demonstrating how to create seamless, tileable textures from photographs and drawings. These tutorials documented the workflow from image preparation and texture creation to material application on 3D assets, emphasizing efficient texture reuse across modular environments while preserving the distinctive visual characteristics of traditional Colombian architecture.', [7, 8], 4],
      ['texfinal', 'Final Textures', '', [9], 4],
      ['render', 'Final Balcony Presentation', '', [10, 11, 12], 4]] },
  franky:{
    hide:['platform'],
    view:[['Beauty', ['art/franky/f_final.webp']], ['Sculpt', ['art/franky/sculpt.webp']], ['Props', ['art/franky/props.webp']]],
    gal:[{ src:'art/franky/concept.webp', cap:'Concept', wide:true }, { src:'art/franky/sculpt.webp', cap:'Character sculpt', wide:true }, { src:'art/franky/props.webp', cap:'Props sculpt', wide:true },
      { src:'art/franky/light1.webp', cap:'Lighting: black & white and colour', wide:true }, { src:'art/franky/light2.webp', cap:'Lighting: black & white and colour', wide:true },
      { src:'art/franky/sculpt.webp', video:'art/franky/turntable.mp4', cap:'Turntable' }, { src:'art/franky/animation_poster.webp', video:'art/franky/animation.mp4', cap:'Animation' },
      { src:'art/franky/franky-reel_poster.webp', video:'art/franky/franky-reel.mp4', cap:'Franky reel', wide:true, controls:true }, { src:'art/franky/final.webp', cap:'Final render' }, { src:'art/franky/wire.webp', cap:'Retopology: back, three-quarter, front and side', wide:true }, { src:'art/franky/f_final.webp', cap:'Beauty render', wide:true }],
    steps:[
      ['concept', 'Concept and Blocking', '', [0], 4],
      ['sculpt', 'High-Poly Sculpting', '', [1, 2], 4],
      ['retopo', 'Retopology', '', [], 4],
      ['uv', 'UVs', '', [], 4],
      ['texture', 'Texturing, Posing and Rigging', '', [], 4],
      ['render', 'Rendering and Presentation', '', [7], 4],
      ['play', 'Animation', '', [], 4]] },
  juju:{
    pageTitle:'Bad Juju Sculpt', lede:'While revisiting some of my older projects, I came across my very first character sculpt created in ZBrush. This project marks the beginning of my journey into digital sculpting and character creation. Although my skills and artistic approach have evolved significantly since then, it is a meaningful reminder of where I started and how far I have come as a 3D artist.', role:'3D sculpting artist, texture artist, lighting and render', timeline:'April 2020', tools:'ZBrush, Substance Painter, Marmoset Toolbag', hide:['platform'],
    view:[['Beauty', ['art/juju/final.webp']], ['Sculpt', ['art/juju/sculpt.webp']], ['Posed', ['art/juju/f_posed.webp']]],
    gal:[{ src:'art/juju/concept.webp', cap:'Concept: Bad Juju, the witch', wide:true }, { src:'art/juju/sculpt.webp', cap:'Character sculpt and props', wide:true }, { src:'art/juju/posed.webp', cap:'Posed sculpt', wide:true },
      { src:'art/juju/sculpt.webp', video:'art/juju/clay.mp4', cap:'Clay turntable', wide:true }, { src:'art/juju/final.webp', cap:'Final render' }, { src:'art/blob/poses.webp', cap:'Character textured', wide:true }, { src:'art/juju/final.webp', video:'art/juju/turntable.mp4', cap:'Bad Juju turntable', wide:true, controls:true }],
    steps:[
      ['concept', 'Concept', '', [0], 4],
      ['sculpt', 'High Poly Sculpt A Pose', '', [1, 3], 4],
      ['pose', 'High Poly Sculpt Posed', '', [2], 4],
      ['texture', 'Character Textured', '', [], 4],
      ['render', 'Rendering and Presentation', '', [6], 4]] },
  blob:{
    pageTitle:'Blob Sculpt', lede:'A playful character created to explore ZBrush’s Polypaint tools. The project focused on sculpting and painting stylized internal organs and skeletal structures, experimenting with color, organic textures, and translucent materials while giving the character a quirky and humorous personality.', role:'3D sculpting artist, texture artist', timeline:'May 2020', tools:'ZBrush', hide:['platform'],
    view:[['Render', ['art/blob/f_apose.webp']], ['Polypaint', ['art/blob/f_organs.webp']], ['Concept', ['art/blob/f_concept.webp']]],
    gal:[{ src:'art/blob/concept.webp', cap:'Concept' }, { src:'art/blob/sketch.webp', cap:'Turnaround sketches' }, { src:'art/blob/organs.webp', cap:'Polypaint: organs and details', wide:true }, { src:'art/blob/apose.webp', cap:'High poly sculpt, A pose', wide:true }, { src:'art/blob/f_apose.webp', video:'art/blob/turntable.mp4', cap:'ZBrush turntable', wide:true }, { src:'art/blob/poses.webp', cap:'Blob poses', wide:true }],
    steps:[
      ['concept', 'Concept', '', [], 4],
      ['sculpt', 'High Poly Sculpt A Pose', '', [3], 4],
      ['texture', 'Polypaint', '', [2], 4],
      ['turntable', 'ZBrush Turntable', '', [4], 4],
      ['render', 'Rendering and Presentation', '', [], 4]] },
  bunny:{
    lede:'Look Dev - Bunny Warrior\nWorked on the look development, textures and, grooming of this really cute model modeled by Tim Oliver Haag',
    role:'Textures and grooming', timeline:'2 weeks, Winter 2021', hide:['platform'], tools:'Substance Painter, XGen, Maya, Arnold',
    view:[['Full texture', ['art/bunny/tpose.webp']], ...[['Albedo', 'albedo'], ['Normal', 'normal'], ['Roughness', 'rough'], ['Height', 'height'], ['Metalness', 'metal'], ['Emissive', 'emissive']].map(([n, f]) => [n, [`art/bunny/v2_${f}.webp`]])],
    gal:[{ src:'art/bunny/turn.webp', cap:'Turnaround', wide:true }, { src:'art/bunny/details.webp', cap:'Texture details', wide:true }, { src:'art/bunny/maps.webp', cap:'Texture maps', wide:true },
      { src:'art/bunny/render.webp', cap:'Hair close-up', tall:true }, { src:'art/bunny/mask.webp', cap:'Mask' }, { src:'art/bunny/outfit.webp', cap:'Outfit' },
      { src:'art/bunny/reel_poster.webp', video:'art/bunny/reel.mp4', cap:'Bunny Warrior reel', wide:true, controls:true }, { src:'art/bunny/f_render.webp', cap:'Hair grooming', wide:true }, { src:'art/bunny/tpose.webp', cap:'Full texture', wide:true }, { src:'art/bunny/hair_poster.webp', video:'art/bunny/hair2.mp4', cap:'Hair from all sides', tall:true }],
    how:'Breakdown',
    steps:[
      ['render', 'Full texturing', '', [6, 0], 4],
      ['texture', 'Texturing details', '', [8, 1, 4, 5], 4, 'pair'],
      ['bake', 'Texture breakdowns', '', [2], 4],
      ['xgen', 'Grooming', '', [9, 3], 4, 'pair']] },
  queen:{
    view:[['Beauty', ['art/queen/f_beauty.webp']], ['Clay', ['art/queen/f_clay.webp']], ['Hair Guides', ['art/queen/f_hair.webp']], ['Wireframe', ['art/queen/f_wire.webp']]],
    lede:'Realistic character model, with a focus on accurate facial anatomy, detailed facial features, and lifelike textures.',
    role:'3D modeler, textures, grooming, lighting and render', timeline:'Spring 2023', hide:['platform'],
    tools:'ZBrush, Maya, MARI, Substance Painter, XGen, Arnold, Photoshop',
    gal:[...['beauty', 'clay', 'hair', 'wire'].flatMap(m => [0, 1].map(k => ({ src:m === 'beauty' ? 'art/queen/f_beauty.webp' : `art/queen/v_${m}${m === 'hair' ? 0 : k}.webp` }))), { src:'art/queen/tex.webp', cap:'Texture Sets', wide:true }, { src:'art/queen/concept.webp', cap:'Concept', tall:true }, { src:'art/queen/blocking.webp', video:'art/queen/blocking.mp4', strip:'art/queen/blocking_strip.webp', cap:'Blocking', tall:true }, { src:'art/queen/v_clay2.webp' }, { src:'art/queen/v_wire2.webp' }, { src:'art/queen/uvs.webp', cap:'UVs', wide:true }, { src:'art/queen/bake_tex.webp', cap:'Baking & Texture Sets', wide:true }, { src:'art/queen/v_hair0.webp', video:'art/queen/xgen.mp4', cap:'Guides & Simulation', wide:true }, { src:'art/queen/scene.webp', cap:'Scene & Shaders', wide:true }, { src:'art/queen/reel_poster.webp', video:'art/queen/reel.mp4', cap:'Queen reel', wide:true, controls:true }],
    steps:[
      ['concept', 'Concept and Blocking', '', [9, 10], 4, 'pair'],
      ['sculpt', 'High-Poly Sculpting', '', [], 4],
      ['retopo', 'Retopology', '', [], 4],
      ['uv', 'UVs', '', [13], 4],
      ['texture', 'Baking, Texturing & Materials', '', [14], 4],
      ['xgen', 'XGen Hair Guides', '', [15], 4],
      ['render', 'Rendering and Presentation', '', [16, 17], 4],
      ['info', 'Featured in', '', [], 4]] },
  tank:{
    view:[['Beauty', ['r_34', 'r_side', 'r_back'].map(k => `art/tank/${k}.webp`)]],
    lede:'A hard surface model of the iconic Metal Slug tank, reimagined with a fresh, modern twist. I sculpted it in ZBrush, built the final model in Maya, textured it in Substance Painter in a clean and a dirty version, and lit and rendered it with Arnold.',
    role:'3D modeler, texture artist, lighting and render', timeline:'February 2022',
    tools:'ZBrush, Maya, Substance Painter, Arnold',
    gal:[{ src:'art/tank/ref.webp', wide:true, pair:{ video:'art/tank/ref-anim.mp4', poster:'art/tank/ref-anim.webp', label:'Metal Slug game footage' } },
      { src:'art/tank/sculpt.webp', cap:'Sculpt' }, { src:'art/tank/wires.webp', cap:'Wireframes' },
      { src:'art/tank/tex.webp', wide:true },
      ...[['m_base', 'Base color'], ['m_metal', 'Metalness'], ['m_rough', 'Roughness'], ['m_normal', 'Normal'], ['m_emis', 'Emissive'], ['m_spec', 'Specular']].map(([n, c]) => ({ src:`art/tank/${n}.webp`, cap:c })),
      { src:'art/tank/r_front.webp', cap:'Front' }, { src:'art/tank/r_side.webp', cap:'Side' }, { src:'art/tank/r_back.webp', cap:'Back' }, { src:'art/tank/r_34.webp', cap:'¾ view (Dirty version)' },
      { src:'art/tank/reel_poster.webp', video:'art/tank/reel.mp4', cap:'Metal Slug Tank reel', wide:true, controls:true }],
    steps:[
      ['research', 'Reference', '', [0], 4],
      ['sculpt', 'Sculpt', '', [], 4],
      ['retopo', 'Wireframes', '', [], 4],
      ['uv', 'UVs and Texture Maps', '', [3], 4],
      ['texture', 'Texture passes', '', [], 4],
      ['render', 'Final renders', '', [14], 4],
      ['info', 'Featured in', '', [], 4]] },
  bomb:{
    view:[['Beauty', ['title', 'lineup', 'open', 'side', 'ball'].map(k => `art/bomb/${k}.webp`)], ['Studio', ['art/bomb/studio.webp']]], hide:['platform'],
    lede:'Swiss Army Bomb is a cartoon bomb character designed like a Swiss Army knife, with five modes. I modeled it in Maya and created all of its materials with Arnold shaders, without texture maps.',
    role:'3D Modeler', timeline:'March 2019', tools:'Maya, Arnold',
    gal:[{ src:'art/bomb/title.webp', cap:'Swiss Army Bomb', wide:true }, { src:'art/bomb/concept.webp', cap:'Concept: the five modes', wide:true }, { src:'art/bomb/studio.webp', cap:'Studio render', wide:true },
      { src:'art/bomb/reel_poster.webp', video:'art/bomb/reel.mp4', cap:'Swiss Army Bomb reel', wide:true, controls:true },
      { src:'art/bomb/lineup.webp', wide:true }, { src:'art/bomb/open.webp' }, { src:'art/bomb/side.webp' }, { src:'art/bomb/ball.webp', wide:true },
      { src:'art/bomb/s_front.webp', cap:'Sculpt: front' }, { src:'art/bomb/s_side.webp', cap:'Sculpt: side' }, { src:'art/bomb/s_back.webp', cap:'Sculpt: back' }, { src:'art/bomb/s_34.webp', cap:'Sculpt: ¾' }, { src:'art/bomb/w_34.webp', cap:'Wireframe: ¾' }, { src:'art/bomb/w_side.webp', cap:'Wireframe: side' }, { src:'art/bomb/w_back.webp', cap:'Wireframe: back' }, { src:'art/bomb/w_side2.webp', cap:'Wireframe: other side' }],
    steps:[
      ['concept', 'Concept and Blocking', '', [1], 4],
      ['sculpt', 'Modeling', '', [], 4],
      ['retopo', 'Retopology', '', [], 4],
      ['material', 'Materials and Shaders', 'All materials for this project were created directly in Maya using Arnold shaders. The desired surface properties, colors, and visual effects were achieved through shader development, without the need for additional texture maps or external texturing software.', [], 4],
      ['render', 'Rendering and Presentation', '', [3], 4],
      ['extras', 'Extras', '', [], 4]] },
  flytrap:{
    view:[['Clean', ['art/flytrap/f_clean.webp']], ['Bloody', ['art/flytrap/f_bloody.webp']]], hide:['platform'],
    role:'3D artist, texture artist, Unreal render artist', timeline:'March 2022',
    lede:'This project is centered on texturing rather than modeling, with a simple 3D model serving as the foundation. It features a stylized carnivorous sunflower concept inspired by my childhood favorite game, Mario. The sunflower, a predator disguised as a harmless plant, guards a treasure chest brimming with golden coins near her castle. The design explores texture-driven storytelling, showcasing two distinct variations: a clean, vibrant look and a darker, bloodied version. This project allowed me to focus on creating rich textures that bring the character and environment to life.',
    tools:'Maya, Substance Designer, Substance Painter, Unreal, After Effects',
    gal:[{ src:'art/flytrap/concept.webp', cap:'Concept… references', small:true }, { src:'art/flytrap/model.webp', wide:true }, { src:'art/flytrap/materials.webp', wide:true }, { src:'art/flytrap/walls.webp', cap:'Example: castle walls, man-made material' }, { src:'art/flytrap/leaf.webp', cap:'Example: giant leaf, organic material' },
      { src:'art/flytrap/n_refs.webp', cap:'Concept… references', wide:true },
      { src:'art/flytrap/n_uv_castle.webp', cap:'Castle: clay, UV checker and UV layout', wide:true }, { src:'art/flytrap/n_uv_cannon.webp', cap:'Cannons: clay, UV checker and UV layout', wide:true },
      { src:'art/flytrap/n_uv_chest.webp', cap:'Treasure chest: clay, UV checker and UV layout', wide:true }, { src:'art/flytrap/n_uv_plant.webp', cap:'Carnivorous plant: UVs and clay', wide:true },
      { src:'art/flytrap/n_coins.webp', cap:'01 Pile of coins', wide:true }, { src:'art/flytrap/n_planks.webp', cap:'02 Wood planks', wide:true }, { src:'art/flytrap/n_iron.webp', cap:'03 Hammered iron', wide:true }, { src:'art/flytrap/n_gold.webp', cap:'04 Rough gold', wide:true },
      { src:'art/flytrap/n_cleanbloody.webp', cap:'Clean and bloody', wide:true }, { src:'art/flytrap/n_castle_cu.webp', cap:'Little castle close ups', wide:true }, { src:'art/flytrap/n_plant_cu.webp', cap:'Carnivorous plant close ups', wide:true },
      { src:'art/flytrap/p_steel.webp', cap:'05 Steel Panels', wide:true }, { src:'art/flytrap/p_glass.webp', cap:'06 Glass', wide:true }, { src:'art/flytrap/p_rope.webp', cap:'07 Rope', wide:true }, { src:'art/flytrap/p_flags.webp', cap:'08 Flags', wide:true }, { src:'art/flytrap/p_sunflower.webp', cap:'10 Sunflower Leaves', wide:true }, { src:'art/flytrap/p_head.webp', cap:'12 Plant Head', wide:true }, { src:'art/flytrap/p_stem.webp', cap:'13 Plant Stem', wide:true }, { src:'art/flytrap/p_teeth.webp', cap:'14 Plant Teeth', wide:true }, { src:'art/flytrap/p_sand.webp', cap:'15 Sand', wide:true }, { src:'art/flytrap/p_mouth.webp', cap:'16 Inner Mouth', wide:true }],
    steps:[
      ['brief', 'Concept & References', '', [5], 4],
      ['ideate', 'Modeling & UVs', 'Simple Low-Poly modeling:: With a clear vision of the scene in mind, I moved to the modeling phase using Maya. Since the character featured simple shapes and the environment relied on hard surface modeling, I prioritized clean geometry. I chose not to use ZBrush, as most of the details would be added during the texturing process.\nUVs:: I unwrapped the UVs for all the elements in the scene and organized them into four distinct texture sets for clarity and optimization: the castle, the cannons, the plant, and the treasure chest. This approach enabled me to efficiently manage texture resolution, ensuring that each component received the appropriate level of detail.', [1, 6, 7, 8, 9], 4],
      ['prototype', 'Material creation in Substance Designer', '', [], 4],
      ['build', 'Texturing', 'After exporting the SBAR materials from Substance Designer, I textured the clean version of the plant and castle in Substance Painter. Using masks, I added wear, dirt, and aging effects for realism. Finally, I applied blood splatters to enhance the narrative, portraying the plant as a predator and adding a sense of danger to the scene.', [14], 4],
      ['ship', 'Unreal, lighting and rendering', 'Finally, all the models and texture maps were imported into Unreal Engine. I set up basic studio lighting to highlight the scene\'s details and created a final video sequence to showcase the project.', [15, 16], 4]] },
  barbie:{
    view:[['Toy house', ['art/barbie/toy.webp']], ['Real house', ['art/barbie/real.webp']]], hide:[], facts:[['My role', '3D Modeler & Texture Artist', 'role'], ['Company', 'Radical Point Media', 'outcome'], ['Timeline', 'Apr 2023 – Jun 2023', 'time'], ['Tools', 'Cinema 4D, Redshift, After Effects', 'tools']],
    lede:'As part of the art team for the Barbie Dreamhouse Challenge show, I developed stylized, toy-like versions of interior design objects. This project required adapting realistic elements to align with the brand’s playful and vibrant aesthetic, ensuring visual consistency with the overall design language. The focus was on creating models that captured the whimsy and charm of Barbie’s world while adhering to project-specific design guidelines.',
    role:'3D Modeler & Texture Artist', tools:'Cinema 4D, Photoshop, Redshift, After Effects',
    gal:[{ src:'art/barbie/real.webp', cap:'The real house: a curated list of real interior design objects', wide:true }, { src:'art/barbie/toy.webp', cap:'Recreation of the real house as a Barbie toy house.', wide:true },
      { src:'art/barbie/rooms1.webp', cap:'Kitchen, family room and suite: before and after, real and stylized', wide:true }, { src:'art/barbie/rooms2.webp', cap:'Bathroom, front yard, pool and backyard: before and after, real and stylized', wide:true }],
    noHow:true,
    steps:[
      ['render', 'Before and after', 'A version of the \'before and after\' was modeled and animated to create seamless transitions, highlighting the transformation from the old version to the new design. Both versions were crafted in a stylized, toy-like aesthetic to maintain consistency with Barbie’s iconic brand identity. I contributed to modeling the Barbie Suite, Barbie Bathroom, Kitchen, Family Room, Backyard, Pool, and Front Yard.', [2, 3], 4],
      ['info', 'Links', '', [], 4]] },
  iwto:{
    view:[['Final renders', [1, 2, 3, 4, 5, 6].map(k => `art/iwto/r${k}.webp`)]], hide:['platform'],
    lede:'In with the Old follows old-home enthusiasts as they transform abandoned structures across America. I was responsible for creating 3D models, animations, basic lighting, and rendering for the stunning backgrounds and environments featured in the show. The environments were designed to complement the show’s narrative and visually immerse the audience in each transformation project.',
    role:'Digital artist', timeline:'Seasons 2 and 3', tools:'Cinema 4D, After Effects',
    gal:[{ src:'art/iwto/renders.webp', cap:'In With the Old: final renders, seasons 2 and 3, multiple episodes', wide:true }],
    noHow:true,
    steps:[
      ['render', 'Final Renders', 'Here are a few screenshots from episodes I contributed to during Seasons 2 and 3. A version of the \'before and after\' was modeled and animated to create seamless transitions, highlighting the transformation from the old design to the new one.\nBoth versions were crafted in a stylized aesthetic and textured using the toon shader in Cinema 4D, ensuring consistency with the brand\'s visual identity. These transitions effectively showcased the improvements while maintaining the polished look aligned with the show’s overall tone.', [0], 4],
      ['info', 'Links', '', [], 4]] },
  fmf:{
    view:[['Final renders', [1, 2, 3, 4, 5, 6].map(k => `art/fmf/r${k}.webp`)], ['Final style', ['art/fmf/final-style.webp']], ['Previous style', ['art/fmf/previous.webp']]], hide:['platform'],
    lede:'Fix My Flip is a dynamic home renovation show where outdated properties are transformed into stunning, market-ready homes. As a Visual Development Artist, I contributed to establishing the show\'s visual style, presenting multiple design concepts to align with the creative vision. In addition, I was part of the 3D Modeling Team, crafting detailed environments and assets for the show\'s visuals in season 2. My work focused on bringing a cohesive, engaging aesthetic to life, ensuring that each element contributed to the storytelling and overall visual impact of the series.',
    role:'Visual Development Artist and 3D Modeling Team', timeline:'Season 2', tools:'Cinema 4D, Redshift, After Effects',
    gal:[{ src:'art/fmf/previous.webp', cap:'Previous visual style - Fix My Flip episode 01 season 01', wide:true }, { src:'art/fmf/samples.webp', cap:'Visual style samples', wide:true }, { src:'art/fmf/final-style.webp', cap:'Final style: 3D version isometric', wide:true }, { src:'art/fmf/renders.webp', cap:'Fix My Flip final renders, season 2 episode 1', wide:true }],
    noHow:true,
    steps:[
      ['concept', 'Previous Style', '', [0], 4],
      ['ideate', 'Visual Style Samples', '', [1], 4],
      ['texture', 'Final Style', '', [2], 4],
      ['render', 'Final Renders', 'Quality Assurance and feedback was performed to ensure that the models complied with Fix My Flip\'s updated brand design guidelines and seamlessly integrated into the production pipeline.', [3], 4],
      ['info', 'Links', '', [], 4]] }
};
/* the first picture of a 3D piece sits in a model viewer, in the spirit of Sketchfab or Marmoset Toolbag:
   render modes (beauty, clay, wireframe…), drag to orbit between the rendered angles (or tilt when there is one),
   a turntable, double-click to zoom, full screen. The renders are images until the .glb models arrive. */
const VW_IC = {
  play:'<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>',
  pause:'<svg viewBox="0 0 24 24"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor"/></svg>',
  reset:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/></svg>',
  full:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  orbit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><ellipse cx="12" cy="12" rx="9" ry="3.6"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/></svg>'
};
/* 3D pieces with a video: it plays first in the viewer, as its own "Video" mode before the renders */
const A3_VIDEO = { barbie:['art/barbie/video.mp4', 'art/barbie/video-poster.webp'], juju:['art/juju/turntable.mp4', 'art/juju/final.webp'] };
/* a Vimeo video as the first mode of a viewer (the page preview on Claude cannot frame other sites: there it is a picture that opens the video) */
const A3_VIMEO = { iwto:{ id:'792320141', h:'b05663a080', poster:'art/iwto/r1.webp' }, fmf:{ id:'792307303', h:'9401ee64b0', poster:'art/fmf/r1.webp' } };
/* leaving the Video mode stops the Vimeo player (it would keep playing, unseen) */
document.addEventListener('click', e => { const b = e.target.closest('.vw-mode'); if(!b) return; setTimeout(() => b.closest('.vw').querySelectorAll('iframe.vw-vframe:not(.on)').forEach(fr => { const u = fr.src; fr.src = 'about:blank'; fr.src = u; }), 50); });
const vwHTML = q => {
  const f = q.flow || A3_FLOW[q.slug.slice(3)], modes0 = f && f.view ? f.view : [['Beauty', [q.cover]]], vid = A3_VIDEO[q.slug.slice(3)], vim = A3_VIMEO[q.slug.slice(3)], modes = vid ? [['Video', [vid[0]]]] : vim ? [['Video', ['vimeo:']], ...modes0] : modes0;
  const multi = modes.some(m => m[1].length > 1);
  return `<div class="vw${modes.length > 5 ? ' vw-many' : ''}${vid ? ' vw-ready' : ''}" data-vw="${q.slug}" tabindex="0" role="application" aria-label="${escH(q.title)} model viewer. Pick a render mode below${multi ? '; drag or use the arrow keys to orbit' : '; drag to tilt'}. Double-click to zoom.">
    <div class="vw-grid" aria-hidden="true"></div>
    <div class="vw-stage">${modes.map((m, i) => m[1].map((src, j) => src === 'vimeo:' ? (PJ_PREVIEW ? `<a class="vw-img vw-vframe vw-vlink${!i && !j ? ' on' : ''}" data-m="${i}" data-a="${j}" href="https://vimeo.com/${vim.id}/${vim.h}" target="_blank" rel="noopener" aria-label="${escH(q.title)}: watch the video on Vimeo (opens in a new tab)"><img src="${vim.poster}" alt=""><span class="pj-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span></a>` : `<iframe class="vw-img vw-vframe${!i && !j ? ' on' : ''}" data-m="${i}" data-a="${j}" src="https://player.vimeo.com/video/${vim.id}?h=${vim.h}" title="${escH(q.title)} video" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media; web-share" allowfullscreen loading="lazy"></iframe>`) : /\.mp4$/.test(src) ? `<video class="vw-img vw-vid${!i && !j ? ' on' : ''}" data-m="${i}" data-a="${j}" src="${src}" poster="${vid ? vid[1] : ''}" muted loop playsinline autoplay preload="auto" aria-label="${escH(q.title)} video"></video>` : `<img class="vw-img${!i && !j ? ' on' : ''}" data-m="${i}" data-a="${j}" ${!i && !j ? 'src' : 'data-vsrc'}="${src}" alt="" draggable="false">`).join('')).join('')}</div>
    <div class="vw-load" aria-hidden="true"><i></i><span>Loading model</span></div>
    <div class="vw-top"><span class="vw-badge">3D</span><span class="vw-name"><b>${escH(q.title)}</b><small>by Laura Londoño · ${escH(q.kind)}</small></span></div>
    ${multi ? `<div class="vw-dots" aria-hidden="true"></div>` : ''}
    <div class="vw-bar">
      <div class="vw-l">${multi ? `<button type="button" class="vw-btn vw-play" aria-label="Turntable">${VW_IC.pause}</button>` : ''}<span class="vw-hint">${VW_IC.orbit}<span>${multi ? 'Drag to orbit' : 'Drag to tilt'} · double-click to zoom</span></span></div>
      <div class="vw-modes" role="group" aria-label="Render mode">${modes.map((m, i) => `<button type="button" class="vw-mode${i ? '' : ' on'}" data-m="${i}" aria-pressed="${!i}">${escH(m[0])}</button>`).join('')}</div>
      <div class="vw-r"><button type="button" class="vw-btn vw-reset" aria-label="Reset view">${VW_IC.reset}</button><button type="button" class="vw-btn vw-full" aria-label="Full screen">${VW_IC.full}</button></div>
    </div>
  </div>`;
};
function initViewer(sec){
  const v = sec.querySelector('.vw'); if(!v) return;
  const st = v.querySelector('.vw-stage'), imgs = [...v.querySelectorAll('.vw-img')], dots = v.querySelector('.vw-dots'), play = v.querySelector('.vw-play');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let m = 0, a = 0, zoom = 1, ox = 0, oy = 0, tx = 0, ty = 0, spin = !!play && !reduce, timer = 0;
  const angles = () => imgs.filter(i => +i.dataset.m === m).length;
  /* the viewport takes the colour of the render's own backdrop, so the picture melts into it */
  const tone = i => { if(i.dataset.bg) return; try { const c = document.createElement('canvas'); c.width = 12; c.height = 12; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 12, 12);
      const d = x.getImageData(0, 0, 12, 12).data; let r = 0, g = 0, b = 0, n = 0;
      for(let y = 0; y < 12; y++) for(const px of [0, 11]){ const o = (y * 12 + px) * 4; r += d[o]; g += d[o + 1]; b += d[o + 2]; n++; }
      i.dataset.bg = `rgb(${r / n | 0},${g / n | 0},${b / n | 0})`; } catch(e){ i.dataset.bg = ''; } };
  const paint = () => { const i = imgs.find(x => x.classList.contains('on')); if(!i) return; const go = () => { tone(i); if(i.dataset.bg) v.style.setProperty('--vbg', i.dataset.bg); };
    i.complete && i.naturalWidth ? go() : i.addEventListener('load', go, { once:true }); };
  const show = () => {
    imgs.forEach(i => i.classList.toggle('on', +i.dataset.m === m && +i.dataset.a === a)); paint();
    if(dots){ const n = angles(); dots.innerHTML = n > 1 ? Array.from({ length:n }, (_, k) => `<i class="${k === a ? 'on' : ''}"></i>`).join('') : ''; }
    v.querySelectorAll('.vw-mode').forEach(b => { const on = +b.dataset.m === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  };
  const apply = () => { st.style.transform = `translate(${ox}px,${oy}px) scale(${zoom}) rotateY(${tx}deg) rotateX(${ty}deg)`; };
  const step = d => { const n = angles(); if(n < 2) return; a = (a + d + n) % n; st.classList.remove('vw-swing'); void st.offsetWidth; st.style.setProperty('--sw', d > 0 ? '-7deg' : '7deg'); st.classList.add('vw-swing'); show(); };
  const tick = () => { clearInterval(timer); if(spin) timer = setInterval(() => { if(!document.body.contains(v)) return clearInterval(timer); if(angles() > 1) step(1); }, 1700);
    if(play){ play.innerHTML = spin ? VW_IC.pause : VW_IC.play; play.setAttribute('aria-label', spin ? 'Stop the turntable' : 'Play the turntable'); } };
  const stop = () => { if(spin){ spin = false; tick(); } };
  v.querySelectorAll('.vw-mode').forEach(b => b.addEventListener('click', () => { m = +b.dataset.m; a = Math.min(a, angles() - 1); show(); }));
  play && play.addEventListener('click', () => { spin = !spin; tick(); });
  v.querySelector('.vw-reset').addEventListener('click', () => { zoom = 1; ox = oy = tx = ty = 0; a = 0; st.classList.add('vw-ease'); apply(); show(); });
  v.querySelector('.vw-full').addEventListener('click', () => { try { document.fullscreenElement ? document.exitFullscreen() : (v.requestFullscreen || v.webkitRequestFullscreen).call(v); } catch(e){ v.classList.toggle('vw-max'); } });
  /* drag: orbit between angles, or tilt a single render (it springs back); with zoom on, it pans */
  let drag = null;
  st.parentNode.addEventListener('pointerdown', e => { if(e.target.closest('.vw-bar')) return; drag = { x:e.clientX, y:e.clientY, acc:0, ox, oy }; st.classList.remove('vw-ease'); v.classList.add('vw-drag'); try { v.setPointerCapture(e.pointerId); } catch(_){} stop(); });
  v.addEventListener('pointermove', e => { if(!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if(zoom > 1){ ox = drag.ox + dx; oy = drag.oy + dy; }
    else if(angles() > 1){ const k = Math.trunc((dx - drag.acc) / 70); if(k){ drag.acc += k * 70; step(k > 0 ? -1 : 1); } tx = Math.max(-10, Math.min(10, (dx - drag.acc) / 7)); }
    else { tx = Math.max(-14, Math.min(14, dx / 14)); ty = Math.max(-8, Math.min(8, -dy / 18)); }
    apply(); });
  const end = () => { if(!drag) return; drag = null; v.classList.remove('vw-drag'); st.classList.add('vw-ease'); tx = ty = 0; apply(); };
  v.addEventListener('pointerup', end); v.addEventListener('pointercancel', end);
  v.addEventListener('dblclick', e => { if(e.target.closest('.vw-bar')) return; const r = v.getBoundingClientRect(); st.classList.add('vw-ease');
    if(zoom > 1){ zoom = 1; ox = oy = 0; } else { zoom = 1.9; ox = -(e.clientX - r.left - r.width / 2) * .9; oy = -(e.clientY - r.top - r.height / 2) * .9; } stop(); apply(); });
  v.addEventListener('keydown', e => { if(e.key === 'ArrowRight' || e.key === 'ArrowLeft'){ e.preventDefault(); stop(); step(e.key === 'ArrowRight' ? 1 : -1); } });
  /* the first picture loads first; the other modes and angles follow one at a time after it,
     and any picture that is shown before its turn loads straight away */
  const wake = im => { if(im.dataset && im.dataset.vsrc){ im.src = im.dataset.vsrc; im.removeAttribute('data-vsrc'); } };
  new MutationObserver(ms => ms.forEach(m => m.target.classList.contains('on') && wake(m.target))).observe(st, { attributes:true, subtree:true, attributeFilter:['class'] });
  let chained = false; const chain = () => { chained = true; const im = imgs.find(x => x.dataset && x.dataset.vsrc); if(!im) return; wake(im);
    im.complete ? setTimeout(chain, 0) : (im.addEventListener('load', chain, { once:true }), im.addEventListener('error', chain, { once:true })); };
  setTimeout(() => { if(!chained) chain(); }, 1500);
  const first = imgs[0], done = () => { setTimeout(() => v.classList.add('vw-ready'), 450); if(!chained) chain(); };
  first.complete ? done() : (first.addEventListener('load', done), first.addEventListener('error', done));
  show(); tick();
}
/* a slide-like collage for a step: two pictures stacked on the left, a big one in the middle,
   the step's title card and one more picture on the right (after the Queen deck in Figma) */
/* one picture cut from a sheet of 16:9 views, 2 across: c.sp is its place on the sheet, c.rows the sheet's rows */
const a3Sp = (c, title) => `<span class="a3c-sp"${title ? ` role="img" aria-label="${escH(title)}"` : ''} style="background-image:url(${c.sheet});background-size:200% ${(c.rows || 4) * 100}%;background-position:${(c.sp % 2) * 100}% ${Math.floor(c.sp / 2) * 100 / ((c.rows || 4) - 1)}%"></span>`;
const a3Collage = (word, script, cells, title) => {
  const fig = (c, cls) => c.sp != null ? `<figure class="a3c-cell ${cls} a3c-spc">${c.k != null ? `<button type="button" data-zoom="${c.k}" aria-label="Enlarge image">` : '<span>'}${a3Sp(c, title)}${c.k != null ? '</button>' : '</span>'}</figure>` : c.ph ? `<figure class="a3c-cell ${cls} a3c-ph">${a3Placeholder('').replace(/^<figure[^>]*>|<figcaption>.*$/g, '')}</figure>` : c.yt ? `<figure class="a3c-cell ${cls} a3c-yt">${PJ_PREVIEW ? `<a href="https://www.youtube.com/watch?v=${c.yt}&t=${c.start || 0}s" target="_blank" rel="noopener" aria-label="${escH(title)}: watch on YouTube (opens in a new tab)"><img src="${c.src}" alt="${escH(title)}" loading="lazy"><span class="pj-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg></span></a>` : `<iframe referrerpolicy="strict-origin-when-cross-origin" src="https://www.youtube-nocookie.com/embed/${c.yt}?start=${c.start || 0}&end=${c.end || ''}&autoplay=1&mute=1&loop=1&playlist=${c.yt}&controls=0&playsinline=1&rel=0" title="${escH(title)}" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture"></iframe>`}</figure>` : `<figure class="a3c-cell ${cls}">${c.video ? `<video src="${c.video}${c.t1 ? `#t=${c.t0},${c.t1}` : ''}"${c.t1 ? ` class="a3c-clip" data-t0="${c.t0}" data-t1="${c.t1}" style="object-position:${c.pos || '50% 50%'};transform:scale(${c.zoom || 1})"` : ''} poster="${c.src}" muted loop playsinline ${pjReduce ? 'controls' : 'autoplay'} preload="metadata" aria-label="${escH(title)}"></video>` : `<button type="button" data-zoom="${c.k}" aria-label="Enlarge image"><img src="${c.src}" alt="${escH(title)}" loading="lazy"></button>`}</figure>`;
  return `<div class="a3-collage pj-reveal">${fig(cells[0], 'a3c-a')}${fig(cells[1], 'a3c-b')}${fig(cells[2], 'a3c-main')}<div class="a3c-title${cells[4] ? ' a3c-title-img' : ''}" aria-hidden="true">${cells[4] ? (cells[4].sp != null ? a3Sp(cells[4], '') : `<img src="${cells[4].src}" alt="" loading="lazy">`) : `<b>${word}</b><i>${script}</i>`}</div>${fig(cells[3], 'a3c-d')}</div>`;
};
const A3P = ART3D.filter(a => !a.project).map(a => ({
  slug:'3d-' + a.key, thumb:a.thumb, title:a.title, kind:a.kind, cat:'3D', year:'', color:a.color, art3d:true,
  desc:a.desc || `${a.title}: ${a.kind}. The full breakdown of this piece is coming soon.`,
  role:'', tools:'', cover:a.img || a3Cover(a), gallery:A3_FLOW[a.key] ? A3_FLOW[a.key].gal : a.img ? [{ src:a.img }] : [],
  url:a.url || (/^https?:/.test(a.href) ? a.href : 'https://www.artstation.com/lala_londono') }));
ART3D.forEach(a => { a.page = a.project ? '#' + a.project : '#3d-' + a.key; });
A3P.forEach(q => {
  PJ_INFO[q.slug] = Object.assign({ platform:q.kind }, PJ_INFO[q.slug] || {});
  PJ_SKIP[q.slug] = ['test'];
  const a = ART3D.find(x => '3d-' + x.key === q.slug), f = A3_FLOW[a.key];
  PJ_HERO[q.slug] = () => vwHTML(q);
  if(!f){ PJ_RENAME[q.slug] = { brief:'Brief', research:'References', define:'Concept', ideate:'Modeling', prototype:'Texturing', build:'Lighting & Render', ship:'Final' }; return; }
  PJ_FLOW[q.slug] = f.steps.map(x => [x[0], x[1]]); PJ_IMGS[q.slug] = {}; PJ_SPAN[q.slug] = {}; const pr = PJ_PROCESS[q.slug] = PJ_PROCESS[q.slug] || {};
  PJ_SIDE[q.slug] = [];
  f.steps.forEach(([k, , t, im, sp, lay]) => { pr[k] = t; PJ_IMGS[q.slug][k] = im; PJ_SPAN[q.slug][k] = sp; if(lay === 'side') PJ_SIDE[q.slug].push(k); if(lay === 'pair') (PJ_PAIR[q.slug] = PJ_PAIR[q.slug] || []).push(k); if(lay === 'trio') (PJ_TRIO[q.slug] = PJ_TRIO[q.slug] || []).push(k); });
  Object.keys(f.video || {}).forEach(k => { pr[k + '_video'] = f.video[k]; });
  Object.assign(PJ_INFO[q.slug], { lede:f.lede }, ...['role', 'timeline', 'tools', 'hide', 'how', 'facts', 'noHow'].filter(k => f[k]).map(k => ({ [k]:f[k] })));
});
/* Franky and Bad Juju laid out like Queen: the sculpting step as a HIGH Poly collage (two stills, the turntable, the final) */
/* Be Mine: picture spaces for the UVs, the texture sets and the hair guides, like Queen's boards, until the pictures arrive */
const a3Placeholder = cap => `<figure class="a3-ph pj-reveal"><div class="a3-ph-box"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M21 16l-5-5-8 9"/></svg><span>Image coming soon</span></div><figcaption>${escH(cap)}</figcaption></figure>`;
const PJ_A3_BM_SRC = ['art/bemine/1.webp', 'art/bemine/2.webp', 'art/bemine/3.webp', 'art/bemine/4.webp', 'art/bemine/5.webp'];
/* the Extras slideshow: one big picture at a time, changing on its own; the dots pick one */
const a3Show = (s, n) => { const sl = s.querySelectorAll('.a3-show-slide'), d = s.querySelectorAll('.a3-show-dot'); n = (n + sl.length) % sl.length; s.dataset.i = n; sl.forEach((x, k) => x.classList.toggle('on', k === n)); d.forEach((x, k) => x.classList.toggle('on', k === n)); };
document.addEventListener('click', e => { const b = e.target.closest('.a3-show-dot'); if(!b) return; const s = b.closest('.a3-show'); s.dataset.t = Date.now(); a3Show(s, +b.dataset.n); });
setInterval(() => document.querySelectorAll('.a3-show').forEach(s => { if(s.matches(':hover') || Date.now() - (+s.dataset.t || 0) < 6000) return; a3Show(s, +s.dataset.i + 1); }), 3500);
PJ_STEP_ICON.analysis = PJ_STEP_ICON.research;
PJ_STEP_ICON.pose = PJ_STEP_ICON.render; PJ_STEP_ICON.turntable = PJ_STEP_ICON.sculpt; PJ_STEP_ICON.texfinal = PJ_STEP_ICON.texture;
/* a collage video that plays only part of a longer video, over and over */
document.addEventListener('timeupdate', e => { const v = e.target, d = v && v.dataset; if(!d || !d.t1) return; if(v.currentTime >= +d.t1 - .05 || v.currentTime < +d.t0 - .5){ v.currentTime = +d.t0; if(v.paused && v.autoplay) v.play().catch(() => {}); } }, true);
document.addEventListener('pause', e => { const v = e.target, d = v && v.dataset; if(d && d.t1 && v.autoplay && v.currentTime >= +d.t1 - .1){ v.currentTime = +d.t0; v.play().catch(() => {}); } }, true);
PJ_STEP_ICON.rig = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="4.5" r="2"/><path d="M12 6.5v7M12 9l-5 3M12 9l5-2.5M12 13.5l-3.5 6.5M12 13.5l4 6"/><circle cx="7" cy="12" r="1"/><circle cx="17" cy="6.5" r="1"/></svg>';
PJ_STEP_ICON.design = PJ_STEP_ICON.ideate;
/* the Extras step: a picture icon */
PJ_STEP_ICON.extras = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M21 16l-5-5-8 9"/></svg>';
PJ_EXTRA['3d-bemine'] = Object.assign(PJ_EXTRA['3d-bemine'] || {}, { sculpt:() => a3Collage('HIGH', 'Poly', [{ k:12, src:'art/bemine/s_side.webp' }, { k:13, src:'art/bemine/s_back.webp' }, { src:'art/bemine/w_front.webp', video:'art/bemine/turntable.mp4' }, { k:15, src:'art/bemine/s_side2.webp' }, { src:'art/bemine/bake.webp' }], 'Be Mine high-poly sculpt'),
  retopo:() => a3Collage('LOW', 'Poly', [{ k:16, src:'art/bemine/w_side.webp' }, { k:17, src:'art/bemine/w_back.webp' }, { src:'art/bemine/w_front.webp', video:'art/bemine/retopo.mp4' }, { k:18, src:'art/bemine/w_side2.webp' }, { src:'art/bemine/w_front.webp' }], 'Be Mine retopology'),
  render:() => `<figure class="a3-ph a3-reel pj-reveal"><video src="art/bemine/reel.mp4" poster="art/bemine/4.webp" controls playsinline preload="metadata" aria-label="Be Mine Reel"></video><figcaption>Be Mine Reel</figcaption></figure>`,
  extras:() => `<div class="a3-show pj-reveal" data-i="0"><div class="a3-show-stage">${[0, 2, 1, 3, 4].map((k, n) => `<button type="button" class="a3-show-slide${n ? '' : ' on'}" data-zoom="${k}" aria-label="Enlarge image"><img src="${PJ_A3_BM_SRC[k]}" alt="Be Mine extra" loading="lazy"></button>`).join('')}</div><div class="a3-show-dots">${[0, 2, 1, 3, 4].map((k, n) => `<button type="button" class="a3-show-dot${n ? '' : ' on'}" data-n="${n}" aria-label="Show picture ${n + 1}"></button>`).join('')}</div></div>`,
  xgen:() => `<figure class="a3-ph pj-reveal"><div class="a3-ph-split"><div class="a3-ph-media"><video src="art/bemine/xgen.mp4" muted loop playsinline ${pjReduce ? 'controls' : 'autoplay'} preload="metadata" aria-label="Be Mine hair guides"></video></div><div class="a3-ph-media a3-show bm-xg" data-i="0">${[[0, 88, 694, 904, 'The groom on both characters'], [672, 92, 913, 830, 'Male and female groom: eyebrows, sweater fuzz, hair, curls, braids and flyaways']].map(([x, y, w, ht, t], n) => { const S = `min(96cqw / ${w}, 96cqh / ${ht})`; return `<button type="button" class="a3-show-slide${n ? '' : ' on'}" data-zoom="21" aria-label="${t}: enlarge"><span class="bm-xg-r" style="width:calc(${w} * ${S});height:calc(${ht} * ${S});background-size:calc(1600 * ${S}) auto;background-position:calc(-${x} * ${S}) calc(-${y} * ${S})"></span></button>`; }).join('')}</div></div><figcaption>Guides &amp; Simulation</figcaption></figure>` });
/* Zarina: Queen's steps, picture spaces where the process pictures are still to come, and a way into the research at the end */
PJ_EXTRA['3d-zarina'] = Object.assign(PJ_EXTRA['3d-zarina'] || {}, {
  /* the same analysis as on the research page: its paragraph and the tabbed pages of the thesis */
  analysis:() => `<div class="zr-an"><p>For this project, Fernando Botero’s work was analyzed to identify cultural concepts and visual elements that could inform the design or redesign of a Colombian character. Drawing on Magical Realism, art criticism, documentaries, and interviews with Botero, the research identified recurring patterns in his representation of Colombian people and culture. These findings were organized into a conceptual model connecting Botero’s interpretation of Colombianness with its visual expression, establishing a foundation for character design.</p>${cbAnalysis()}<h4 class="rd-h zr-h">Design component</h4><p>With Colombianness conceptualized through Fernando Botero's artistic perspective, the identified concepts validated, and the variables operationalized into measurable criteria, the next step was to apply this framework to character design.</p><p>The design component translated the cultural and visual characteristics identified through the research into concrete design decisions, using them as a foundation for developing a character that could be evaluated against the proposed definition of Colombianness.</p><ol class="cbo-flow" aria-label="The process">${['Cultural definition', 'Design criteria', 'Character development', 'Evaluation'].map((t, i) => `<li style="--i:${i}"><span>${i + 1}</span>${t}</li>`).join('')}</ol></div>`,
  /* the redesign, as on the research page */
  concept:() => `<div class="zr-an zr-rd"><h4 class="rd-h zr-h">The redesign</h4><h5 class="cb-h5">Translating the original character concepts</h5><p>The design process began by identifying the fundamental concepts behind Zarina's original character design and mapping them against the dimensions of Colombianness derived from Botero's artwork.</p><figure class="rd-wire cb-fig cbz"><img src="book/colombianness/zarina-profile.webp" alt="Profile of the original Zarina, the Dazzling Smile, from The King of Fighters XIV: born June 12 in Colombia, 174 cm, 58 kg, blood type B; family and likes, Coco; dislikes bad manners; hobby dance; food sweets; sport beach volley; music samba; fighting style, kicking techniques resembling Capoeira" loading="lazy"><figcaption>The original Zarina, <i>The King of Fighters XIV</i></figcaption></figure><p>Rather than replacing the character's original identity entirely, the objective was to reinterpret her existing attributes through this cultural framework. Each original concept was connected to related characteristics that better aligned with Botero's interpretation of Colombianness.</p><figure class="cbb-fig"><button type="button" class="cbb" aria-label="See Bridging concepts with inspirations large">${cbBridgeSvg()}<img hidden class="cbb-full" src="book/colombianness/bridging.webp" alt="Bridging concepts with inspirations: a wheel around the Zarina redesign silhouette links each part of her original design (head piece, companion, pilot, general look, powers, top, bottom, prop, shoes, accessories, skills, body and face) to Botero concepts such as overflowing nature, exuberant beauty, colorful, pain and violence and ignore reality, and to inspirations such as the vueltiao hat, Colombian birds, the silleteros' flowers, rosaries and pre-Columbian jewelry" loading="lazy"></button><figcaption>Bridging concepts with inspirations · click to enlarge</figcaption></figure><p>This process allowed the research to inform new interpretations of Zarina's appearance, personality, and visual attributes, generating alternative design directions while maintaining a connection to the original character.</p><figure class="rd-wire cb-fig cbz"><img src="book/colombianness/concept-vs.webp" alt="The redesign concept of Zarina beside the original concept from The King of Fighters XIV. The redesign wears a vueltiao hat with a frame of flowers and butterflies on her back, long braids, a woven red shoulder bag, grey cargo pants with a knee pad, plasters and scars, and boots, with a scarlet macaw in a soldier's helmet on her hand. The original wears a yellow bandana and an open yellow outfit with a toucan on her shoulder." loading="lazy"><figcaption>The redesign concept beside the original concept, Zarina in <i>KOF XIV</i></figcaption></figure></div>`,
  sculpt:() => a3Collage('HIGH', 'Poly', [{ k:7, sheet:'art/zarina/sheet.webp', sp:0 }, { k:7, sheet:'art/zarina/sheet.webp', sp:1 }, { src:'', video:'art/zarina/reel.mp4', t0:7, t1:12, pos:'86% 50%', zoom:1.13 }, { k:7, sheet:'art/zarina/sheet.webp', sp:2 }, { sheet:'art/zarina/sheet.webp', sp:3 }], 'Zarina high-poly sculpt'), retopo:() => a3Collage('LOW', 'Poly', [{ k:7, sheet:'art/zarina/sheet.webp', sp:5 }, { k:7, sheet:'art/zarina/sheet.webp', sp:6 }, { src:'', video:'art/zarina/reel.mp4', t0:12, t1:16, pos:'86% 50%', zoom:1.13 }, { k:7, sheet:'art/zarina/sheet.webp', sp:7 }, { sheet:'art/zarina/sheet.webp', sp:4 }], 'Zarina retopology'),
  texture:() => `<figure class="a3-ph pj-reveal"><div class="a3-ph-split"><div class="a3-ph-media zr-tx-l"><span class="sh-crop zr-tx-crop" role="img" aria-label="Zarina, textured" style="aspect-ratio:768 / 1152;background-image:url(art/zarina/tex.webp);background-size:275% auto;background-position:0% 100%"></span></div><div class="a3-ph-media a3-show bm-xg zr-tx" data-i="0">${[[290, 0, 516, 887, 'Base colour (albedo)'], [796, 0, 500, 887, 'Roughness'], [1280, 0, 494, 887, 'Normal (tangent)']].map(([x, y, w, ht, t], n) => { const S = `min(96cqw / ${w}, 96cqh / ${ht})`; return `<button type="button" class="a3-show-slide${n ? '' : ' on'}" data-zoom="11" aria-label="${t} maps, all UV sets: enlarge"><span class="bm-xg-r" style="background-image:url(art/zarina/tex.webp);width:calc(${w} * ${S});height:calc(${ht} * ${S});background-size:calc(2112 * ${S}) auto;background-position:calc(-${x} * ${S}) calc(-${y} * ${S})"></span></button>`; }).join('')}</div></div><figcaption>Baking &amp; Texture Sets</figcaption></figure>`, rig:() => `<figure class="a3-ph pj-reveal"><div class="a3-ph-split"><div class="a3-ph-media zr-rig"><video class="a3c-clip" src="art/zarina/reel.mp4#t=17,21" data-t0="17" data-t1="21" style="object-position:88% 50%;transform:scale(1.13)" muted loop playsinline ${pjReduce ? 'controls' : 'autoplay'} preload="metadata" aria-label="Zarina rigging"></video><span class="zr-rig-t">Rigging</span></div><div class="a3-ph-media zr-rig"><video class="a3c-clip" src="art/zarina/reel.mp4#t=22,23" data-t0="22" data-t1="23" style="object-position:88% 50%;transform:scale(1.13)" muted loop playsinline ${pjReduce ? 'controls' : 'autoplay'} preload="metadata" aria-label="Zarina animation"></video><span class="zr-rig-t">Animation</span></div></div><figcaption>Rigging &amp; Animation</figcaption></figure>`,
  research:() => `<div class="zr-res pj-reveal"><button type="button" class="zr-res-img" data-zoom="5" aria-label="Enlarge image"><img src="art/zarina/cover.webp" alt="Colombianness in Art, the thesis" loading="lazy"></button><div class="zr-res-t"><small>M.F.A. thesis · 2022</small><b>Colombianness in Art</b><p>A thesis project about "Colombianness" in games. Defined "Colombianness" through Fernando Botero's paintings and interviews.</p><a class="zr-res-btn" href="#colombianness">See the research <span aria-hidden="true">→</span></a></div></div>` });
PJ_EXTRA['3d-franky'] = Object.assign(PJ_EXTRA['3d-franky'] || {}, {
  retopo:() => a3Collage('LOW', 'Poly', [{ sheet:'art/franky/wire.webp', sp:0, rows:4, k:9 }, { sheet:'art/franky/wire.webp', sp:1, rows:4, k:9 }, { src:'art/franky/franky-reel_poster.webp', video:'art/franky/franky-reel.mp4', t0:8, t1:11, pos:'37% 50%', zoom:1.3 }, { sheet:'art/franky/wire.webp', sp:3, rows:4, k:9 }, { sheet:'art/franky/wire.webp', sp:2, rows:4 }], 'Franky retopology') + `<figure class="a3-ph pj-reveal fr-props"><div class="a3-ph-split"><div class="a3-ph-media"><video class="a3c-clip" src="art/franky/franky-reel.mp4#t=4,7" data-t0="4" data-t1="7" style="object-position:38% 50%" poster="art/franky/franky-reel_poster.webp" muted loop playsinline ${pjReduce ? 'controls' : 'autoplay'} preload="metadata" aria-label="Franky props retopology"></video></div><div class="a3-ph-media fr-props-img"><button type="button" data-zoom="9" aria-label="Franky props wireframe: enlarge"><span style="--s:min(100cqw / 680, 100cqh / 1080);width:calc(680 * var(--s));height:calc(1080 * var(--s));background-size:calc(1920 * var(--s)) auto;background-position:0 calc(-1080 * var(--s))"></span></button></div></div><figcaption>Props retopology</figcaption></figure>`, uv:() => `<figure class="a3-ph pj-reveal fr-uv"><button type="button" data-zoom="9" aria-label="Franky UVs: enlarge"><span></span></button><figcaption>UVs</figcaption></figure>`, texture:() => `<figure class="a3-ph pj-reveal fr-tpr"><div class="a3-ph-split"><div class="a3-ph-media"><video class="a3c-clip" src="art/franky/franky-reel.mp4#t=11,14" data-t0="11" data-t1="14" style="object-position:34.8% 50%;transform:scale(1.1)" poster="art/franky/franky-reel_poster.webp" muted loop playsinline ${pjReduce ? 'controls' : 'autoplay'} preload="metadata" aria-label="Franky rig controls"></video></div><div class="a3-ph-media"><button type="button" data-zoom="10" aria-label="Franky beauty render: enlarge"><img src="art/franky/f_final.webp" alt="Franky beauty render" loading="lazy"></button></div></div><figcaption>Rig &amp; beauty render</figcaption></figure>` + PJ_EXTRA['3d-franky'].extras(),
  play:() => `<figure class="a3-ph pj-reveal fr-anim"><div class="a3-ph-split">${[['animation', 'Franky animation'], ['turntable', 'Franky animation turntable']].map(([f, t]) => `<div class="a3-ph-media"><video src="art/franky/${f}.mp4" poster="art/franky/${f === 'animation' ? 'animation_poster' : 'f_final'}.webp" muted loop playsinline ${pjReduce ? 'controls' : 'autoplay'} preload="metadata" aria-label="${t}"></video></div>`).join('')}</div><figcaption>Animation &amp; turntable</figcaption></figure>`,
  extras:() => { const S = [[3, 'light1'], [4, 'light2']]; return `<div class="a3-show pj-reveal fr-ex" data-i="0"><div class="a3-show-stage">${S.map(([k, f], n) => `<button type="button" class="a3-show-slide${n ? '' : ' on'}" data-zoom="${k}" aria-label="Enlarge image"><img src="art/franky/${f}.webp" alt="Franky extra" loading="lazy"></button>`).join('')}</div><div class="a3-show-dots">${S.map((_, n) => `<button type="button" class="a3-show-dot${n ? '' : ' on'}" data-n="${n}" aria-label="Show picture ${n + 1}"></button>`).join('')}</div></div>`; } });
const shFig = (src, SW, SH, x, y, w, h, cap) => `<figure class="pj-shot pj-reveal pj-shot-wide sh-fig"><span class="sh-crop" role="img" aria-label="${cap}" style="aspect-ratio:${w} / ${h};background-image:url(${src});background-size:${SW / w * 100}% auto;background-position:${SW === w ? 0 : x / (SW - w) * 100}% ${SH === h ? 0 : y / (SH - h) * 100}%"></span><figcaption>${cap}</figcaption></figure>`;
PJ_EXTRA['3d-zarina'] = Object.assign(PJ_EXTRA['3d-zarina'] || {}, { uv:() => shFig('art/zarina/tex.webp', 2112, 2039, 768, 887, 1344, 756, 'UV sets: head and hair, outfit, props') });
PJ_EXTRA['3d-bemine'] = Object.assign(PJ_EXTRA['3d-bemine'] || {}, { uv:() => shFig('art/bemine/xgen.webp', 1600, 3004, 0, 1984, 1600, 1020, 'UVs'), texture:() => shFig('art/bemine/xgen.webp', 1600, 3004, 0, 992, 1586, 992, 'Baking & Texture Sets') });
PJ_EXTRA['3d-blob'] = Object.assign(PJ_EXTRA['3d-blob'] || {}, { render:() => shFig('art/blob/poses.webp', 1672, 1965, 0, 0, 1536, 1024, 'Blob poses') });
PJ_EXTRA['3d-juju'] = Object.assign(PJ_EXTRA['3d-juju'] || {}, { texture:() => shFig('art/blob/poses.webp', 1672, 1965, 0, 1024, 1672, 941, 'Character textured') });
const TT = {
  wood:{ title:'Realistic wood tileable texture', src:'art/balcony/tex_real.webp', tile:6, steps:[
  ['Original photo', 'Original photo used to create the texture', 1440, 283, 458, 388],
  ['Step 1', 'Crop the image with perspective crop. Fill all the spaces horizontally.', 63, 248, 320, 299],
  ['Step 2', 'Fill the empty spaces vertically, cropping the image into 1024x1024.', 534, 245, 300, 299],
  ['Step 3', 'Offset the image to make it tileable.', 1027, 248, 300, 299],
  ['Step 4', 'Fixing borders of the offset.', 80, 753, 300, 299],
  ['Step 5', 'Offset the image again to check tileability.', 551, 753, 302, 301],
  ['Step 6', 'Fixing little details.', 1021, 754, 302, 300]] },
  base:{ title:'Hand-painted base stylized tileable texture', src:'art/balcony/tex_base.webp', tile:6, steps:[
    ['Original picture', 'Original picture used as reference to create the texture.', 1702, 288, 182, 436],
    ['Skin step 1', 'Create a new file 1K or 4K and 72 ppi. Fill the background with a gradient.', 71, 258, 301, 301],
    ['Skin step 2', 'Use cloud filter.', 550, 258, 301, 301],
    ['Skin step 3', 'Loose brush painting techniques. Offset image and clean borders until tileable.', 1013, 258, 301, 301],
    ['Skin step 4', 'Create initial spots on the skin.', 77, 744, 301, 301],
    ['Skin step 5', 'Add discoloration spots on the skin.', 543, 744, 301, 301],
    ['Skin step 6', 'Add smaller details and spots to the skin.', 1021, 744, 301, 301],
    ['Skin step 7', 'Adjust the curves of the image to fit the colors of the reference image.', 1441, 278, 258, 450]] },
  concrete:{ title:'Hand-painted concrete stylized tileable texture', src:'art/balcony/tex_concrete.webp', tile:6, steps:[
    ['Variation 1', 'Go back to step 3 of skin.', 77, 257, 301, 301],
    ['Variation 2', 'Adjust the tone / saturation of the image to a blue/gray.', 543, 257, 301, 301],
    ['Variation 3', 'Add rough wet brush strokes to imitate humidity on the wall.', 1021, 257, 301, 301],
    ['Variation 4', 'Add smaller splash brush strokes to add more detail to the humidity.', 75, 744, 301, 301],
    ['Variation 5', 'Add bigger splash brush strokes to simulate dirt on the wall.', 552, 744, 301, 301],
    ['Variation 6', 'Add lighter splash brush strokes to simulate time discoloration on the wall.', 1018, 744, 301, 301],
    ['Variation 7', 'Add darker splash brush strokes with bevel and emboss to simulate old paint on the wall.', 1441, 277, 452, 452]] },
  hwood:{ title:'Hand-painted wood stylized tileable texture', src:'art/balcony/tex_wood.webp', tile:6, steps:[
    ['Variation 1', 'Go back to step 6 of skin texture.', 72, 258, 301, 301],
    ['Variation 2', 'Draw the wood lines with a darker color.', 550, 258, 301, 301],
    ['Variation 3', 'Offset the lines of the wood texture to make them tileable.', 1016, 258, 301, 301],
    ['Variation 4', 'Clean the borders to get a seamless pattern.', 77, 745, 302, 302],
    ['Variation 5', 'Add bevel and emboss to the line work to give an effect of tridimensionality.', 544, 745, 302, 302],
    ['Variation 6', 'Play with the hue / saturation and add spots and details in the line work to give a more organic feel.', 1022, 745, 302, 302],
    ['Final', 'Variation of previous texture.', 1442, 277, 453, 452]] } };
const ttCrop = (T, s) => `${s[4] < s[5] ? 'height:100%;width:auto;' : ''}aspect-ratio:${s[4]} / ${s[5]};background-image:url(${T.src});background-size:${1920 / s[4] * 100}% auto;background-position:${s[2] / (1920 - s[4]) * 100}% ${s[3] / (1080 - s[5]) * 100}%`;
const ttHTML = k => { const T = TT[k]; return `<div class="tt pj-reveal" data-tt="${k}" data-i="0"><div class="tt-head"><b>${T.title}</b><span>Photoshop process · interactive</span></div><div class="tt-body"><div class="tt-stage"><span class="tt-img" role="img" aria-label="${T.steps[0][1]}" style="${ttCrop(T, T.steps[0])}"></span><canvas class="tt-tile" aria-label="Final texture tiled 3 by 3"></canvas></div><div class="tt-side"><ol class="tt-steps">${T.steps.map((s, n) => `<li><button type="button" data-tt-i="${n}" class="${n ? '' : 'on'}"><i>${/\d$/.test(s[0]) ? s[0].slice(-1) : '•'}</i>${s[0]}</button></li>`).join('')}</ol><p class="tt-txt">${T.steps[0][1]}</p><div class="tt-nav"><button type="button" class="tt-prev" aria-label="Previous step">←</button><button type="button" class="tt-next" aria-label="Next step">→</button><label class="tt-tg"><input type="checkbox"> See the final texture tile</label></div></div></div></div>`; };
const ttGo = (w, n) => { const T = TT[w.dataset.tt], s = T.steps[n = (n + T.steps.length) % T.steps.length]; w.dataset.i = n; const im = w.querySelector('.tt-img'); im.setAttribute('style', ttCrop(T, s)); im.setAttribute('aria-label', s[1]); w.querySelector('.tt-txt').textContent = s[1]; w.querySelectorAll('[data-tt-i]').forEach(b => b.classList.toggle('on', +b.dataset.ttI === n)); w.querySelector('.tt-tg input').checked = false; w.classList.remove('tiling'); };
const ttTile = w => { const c = w.querySelector('.tt-tile'), on = w.querySelector('.tt-tg input').checked; w.classList.toggle('tiling', on); if(!on) return; const T = TT[w.dataset.tt], s = T.steps[T.tile], img = new Image(); img.onload = () => { const r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); c.width = r.width * d; c.height = r.height * d; const x = c.getContext('2d'), t = Math.ceil(Math.max(c.width, c.height) / 3); for(let i = 0; i < 4; i++) for(let j = 0; j < 4; j++) x.drawImage(img, s[2] + 2, s[3] + 2, s[4] - 4, s[5] - 4, i * t, j * t, t, t); }; img.src = T.src; };
document.addEventListener('click', e => { const w = e.target.closest('[data-tt]'); if(!w) return; const b = e.target.closest('[data-tt-i]'); if(b) ttGo(w, +b.dataset.ttI); else if(e.target.closest('.tt-prev')) ttGo(w, +w.dataset.i - 1); else if(e.target.closest('.tt-next')) ttGo(w, +w.dataset.i + 1); });
document.addEventListener('change', e => { const w = e.target.closest('[data-tt]'); if(w && e.target.closest('.tt-tg')) ttTile(w); });
document.addEventListener('keydown', e => { const w = e.target.closest && e.target.closest('[data-tt]'); if(!w || !/Arrow(Left|Right)/.test(e.key) || e.target.matches('input')) return; ttGo(w, +w.dataset.i + (e.key === 'ArrowRight' ? 1 : -1)); });
PJ_EXTRA['3d-balcony'] = Object.assign(PJ_EXTRA['3d-balcony'] || {}, { texture:() => ['wood', 'base', 'concrete', 'hwood'].map(ttHTML).join(''), sculpt:() => `<figure class="pj-shot pj-reveal pj-shot-wide"><button type="button" data-zoom="1" aria-label="Enlarge image: Colombian colonial balcony"><img src="art/balcony/clay_board.webp" alt="Colombian colonial balcony, clay model" loading="lazy"></button><figcaption>Colombian colonial balcony</figcaption></figure>` + pjText('Following the reference analysis and asset planning, I created the 3D model using the previously identified assets. Architectural elements such as roof tiles, wooden beams, planks, and railings were developed as modular pieces, allowing for efficient repetition and variation throughout the scene. These assets were then assembled to recreate the structure and distinctive architectural features of a traditional Colombian balcony.') });
PJ_EXTRA['3d-bomb'] = Object.assign(PJ_EXTRA['3d-bomb'] || {}, {
  sculpt:() => a3Collage('HIGH', 'Poly', [{ k:8, src:'art/bomb/s_front.webp' }, { k:9, src:'art/bomb/s_side.webp' }, { src:'art/bomb/sculpt-tt.webp', video:'art/bomb/sculpt-tt.mp4' }, { k:10, src:'art/bomb/s_back.webp' }, { src:'art/bomb/s_34.webp' }], 'Swiss Army Bomb modeling').replace('a3-collage pj-reveal', 'a3-collage tk-col bk-col pj-reveal'),
  retopo:() => a3Collage('LOW', 'Poly', [{ k:12, src:'art/bomb/w_34.webp' }, { k:13, src:'art/bomb/w_side.webp' }, { src:'art/bomb/wire-tt.webp', video:'art/bomb/wire-tt.mp4' }, { k:14, src:'art/bomb/w_back.webp' }, { src:'art/bomb/w_side2.webp' }], 'Swiss Army Bomb retopology').replace('a3-collage pj-reveal', 'a3-collage tk-col bk-col pj-reveal'),
  extras:() => { const S = [[4, 'lineup'], [2, 'studio'], [5, 'open'], [6, 'side'], [7, 'ball'], [0, 'title']]; return `<div class="a3-show pj-reveal" data-i="0"><div class="a3-show-stage">${S.map(([k, f], n) => `<button type="button" class="a3-show-slide${n ? '' : ' on'}" data-zoom="${k}" aria-label="Enlarge image"><img src="art/bomb/${f}.webp" alt="Swiss Army Bomb extra" loading="lazy"></button>`).join('')}</div><div class="a3-show-dots">${S.map((_, n) => `<button type="button" class="a3-show-dot${n ? '' : ' on'}" data-n="${n}" aria-label="Show picture ${n + 1}"></button>`).join('')}</div></div>`; } });
PJ_EXTRA['3d-blob'] = Object.assign(PJ_EXTRA['3d-blob'] || {}, {
  concept:() => `<figure class="a3-ph pj-reveal bl-cs"><div class="a3-ph-split">${[[0, 'concept', 'Concept'], [1, 'sketch', 'Turnaround sketches']].map(([k, f, t]) => `<div class="a3-ph-media"><button type="button" data-zoom="${k}" aria-label="${t}: enlarge"><img src="art/blob/${f}.webp" alt="Blob ${t.toLowerCase()}" loading="lazy"></button></div>`).join('')}</div><figcaption>Concept &amp; turnaround sketches</figcaption></figure>` });
/* Metal Slug Tank: Queen's collages for the sculpt and the wireframes (stills and turntable from the reel),
   the texture passes in a carousel like Franky's extras, and a Featured in card like Queen's, in the project's green */
/* Flytrap: the material step. The two lists side by side (each name picks that material below), the full sheet of materials,
   and an explorer: pick a material, and where its Substance Designer process is in the portfolio you see how it was made,
   node graph, then texture maps, then the finished material */
const FT_SHEET = ['art/flytrap/materials.webp', 1482, 1440];
const FT_TILE = [[109, 72, 414, 377], [414, 72, 724, 377], [724, 72, 1044, 377], [1044, 72, 1364, 377], [109, 377, 414, 692], [414, 377, 724, 692], [724, 377, 1044, 692], [1044, 377, 1364, 692], [109, 692, 414, 1017], [414, 692, 724, 1017], [724, 692, 1044, 1017], [1044, 692, 1364, 1017], [109, 1017, 414, 1372], [414, 1017, 724, 1372], [724, 1017, 1044, 1372], [1044, 1017, 1364, 1372]];
const FT_P = (src, W, H, k, graph, maps, mat) => ({ src, W, H, k, graph, maps, mat });
const FT_MATS = [
  ['01', 'Coins', 'm', 0, FT_P('art/flytrap/n_coins.webp', 1911, 1081, 10, [659, 341, 1911, 1081], [659, 0, 1911, 341], [80, 425, 585, 985])],
  ['02', 'Wood Planks', 'm', 1, FT_P('art/flytrap/n_planks.webp', 1911, 1080, 11, [659, 341, 1911, 1080], [659, 0, 1911, 341], [80, 425, 585, 985])],
  ['03', 'Hammered Iron', 'm', 2, FT_P('art/flytrap/n_iron.webp', 1914, 1080, 12, [659, 0, 1620, 1080], [1620, 0, 1914, 1080], [80, 490, 570, 920])],
  ['04', 'Rough Gold', 'm', 3, FT_P('art/flytrap/n_gold.webp', 1914, 1080, 13, [659, 341, 1914, 1080], [659, 0, 1914, 341], [80, 465, 640, 945])],
  ['05', 'Steel Panels', 'm', 8, FT_P('art/flytrap/p_steel.webp', 1600, 900, 17)], ['06', 'Glass', 'm', 4, FT_P('art/flytrap/p_glass.webp', 1600, 900, 18)], ['07', 'Rope', 'm', 5, FT_P('art/flytrap/p_rope.webp', 1600, 900, 19)], ['08', 'Flags', 'm', 15, FT_P('art/flytrap/p_flags.webp', 1600, 900, 20)],
  ['09', 'Stone Wall', 'm', 6, FT_P('art/flytrap/walls.webp', 1914, 1080, 3, [659, 213, 1914, 1080], [659, 0, 1914, 213], [80, 452, 545, 945])],
  ['10', 'Sunflower Leaves', 'o', 14, FT_P('art/flytrap/p_sunflower.webp', 1600, 900, 21)],
  ['11', 'Giant Leaf', 'o', 13, FT_P('art/flytrap/leaf.webp', 1920, 1079, 4, [330, 386, 1920, 1079], [426, 53, 1920, 306], [53, 13, 320, 520])],
  ['12', 'Plant Head', 'o', 7, FT_P('art/flytrap/p_head.webp', 1600, 900, 22)], ['13', 'Plant Stem', 'o', 12, FT_P('art/flytrap/p_stem.webp', 1600, 900, 23)], ['14', 'Plant Teeth', 'o', 9, FT_P('art/flytrap/p_teeth.webp', 1600, 900, 24)], ['15', 'Sand', 'o', 10, FT_P('art/flytrap/p_sand.webp', 1600, 900, 25)], ['16', 'Inner Mouth', 'o', 11, FT_P('art/flytrap/p_mouth.webp', 1600, 900, 26)]];
const ftCrop = (src, W, H, b, label, cls = '') => { const w = b[2] - b[0], h = b[3] - b[1]; return `<span class="ft-crop ${cls}" role="img" aria-label="${label}" style="aspect-ratio:${w} / ${h};background-image:url(${src});background-size:${W / w * 100}% auto;background-position:${W === w ? 0 : b[0] / (W - w) * 100}% ${H === h ? 0 : b[1] / (H - h) * 100}%"></span>`; };
const ftTile = (n, label) => ftCrop(FT_SHEET[0], FT_SHEET[1], FT_SHEET[2], FT_TILE[n], label);
const ftPanel = ([num, name, g, t, p], i) => `<div class="ft-panel${i ? '' : ' on'}" data-mp="${i}"${i ? ' hidden' : ''}>${p ? `<button type="button" class="ft-sheetimg" data-zoom="${p.k}" aria-label="${name}: enlarge the process"><img src="${p.src}" alt="${name}: material, texture maps and Substance Designer node graph" loading="lazy"></button>` : `<div class="ft-solo"><button type="button" class="ft-step ft-mat" data-zoom="2" aria-label="${name}: enlarge the sheet of materials">${ftTile(t, name + ' material')}</button><b>${num} ${name}</b></div>`}</div>`;
const ftList = g => FT_MATS.map((m, i) => [m, i]).filter(([m]) => m[2] === g).map(([m, i]) => `<button type="button" class="ft-chip" data-m="${i}">${m[1]}</button>`).join('<span class="ft-sep">, </span>');
PJ_EXTRA['3d-flytrap'] = Object.assign(PJ_EXTRA['3d-flytrap'] || {}, {
  prototype:() => pjText('I began exploring material creation in Substance Designer, focusing on designing materials that could be used in external programs like Substance Painter. Each material was crafted with key values parametrized and fully editable, allowing for flexibility and customization during the texturing process.\nTo streamline the workflow, I started with the man-made materials, as they are typically easier to simulate, before moving on to the organic ones. The materials created for this project included:')
    + `<div class="ft-lists"><div><h5>Man-Made Materials</h5><p>${ftList('m')}</p></div><div><h5>Organic Materials</h5><p>${ftList('o')}</p></div></div>`
    + pjText('This structured approach ensured consistency across all materials while allowing for creative control in achieving the desired stylized yet semi-realistic look.')
    + `<figure class="pj-shot pj-reveal pj-shot-wide ft-sheet"><button type="button" data-zoom="2" aria-label="Enlarge image: all the materials"><img src="${FT_SHEET[0]}" alt="All the Substance Designer materials made for Flytrap Stone Castle" loading="lazy"></button></figure>`
    + `<div class="ft-mx pj-reveal" data-i="0"><div class="ft-stage">${FT_MATS.map(ftPanel).join('')}</div><div class="ft-pick" role="tablist" aria-label="Materials">${FT_MATS.map((m, i) => `<button type="button" class="ft-tile${i ? '' : ' on'}" data-m="${i}" role="tab" aria-selected="${!i}" title="${m[0]} ${m[1]}">${ftTile(m[3], m[1])}<span>${m[0]}</span>${m[4] ? '<i class="ft-dot" aria-hidden="true"></i>' : ''}</button>`).join('')}</div><div class="ft-nav"><button type="button" class="ft-prev" aria-label="Previous material">←</button><span class="ft-count">01 / 16</span><button type="button" class="ft-next" aria-label="Next material">→</button></div></div>`
});
const ftGo = (box, n) => { n = (n + FT_MATS.length) % FT_MATS.length; box.dataset.i = n;
  box.querySelectorAll('.ft-tile').forEach(b => { const on = +b.dataset.m === n; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  box.querySelectorAll('.ft-panel').forEach(p => { const on = +p.dataset.mp === n; p.classList.toggle('on', on); p.hidden = !on; });
  box.querySelector('.ft-count').textContent = `${FT_MATS[n][0]} / 16`; };
document.addEventListener('click', e => {
  const box = e.target.closest('.ft-mx');
  const chip = e.target.closest('.ft-chip');
  if(chip){ const mx = chip.closest('.pj-step').querySelector('.ft-mx'); if(mx){ ftGo(mx, +chip.dataset.m); mx.scrollIntoView({ behavior:'smooth', block:'center' }); } return; }
  if(!box) return;
  const t = e.target.closest('.ft-tile'); if(t) return ftGo(box, +t.dataset.m);
  if(e.target.closest('.ft-prev')) return ftGo(box, +box.dataset.i - 1);
  if(e.target.closest('.ft-next')) return ftGo(box, +box.dataset.i + 1);
});
document.addEventListener('keydown', e => { const box = e.target.closest && e.target.closest('.ft-mx'); if(!box || !/Arrow(Left|Right)/.test(e.key)) return; e.preventDefault(); ftGo(box, +box.dataset.i + (e.key === 'ArrowRight' ? 1 : -1)); const b = box.querySelector('.ft-tile.on'); if(b && e.target.closest('.ft-pick')) b.focus(); });
const PROJECTS3D_TANK_SRC = {};
const p_tkSrc = f => (PROJECTS3D_TANK_SRC[f] || `art/tank/${f}.webp`);
PJ_EXTRA['3d-tank'] = Object.assign(PJ_EXTRA['3d-tank'] || {}, {
  sculpt:() => a3Collage('HIGH', 'Poly', [{ k:1, src:'art/tank/s_a.webp' }, { k:1, src:'art/tank/s_b.webp' }, { src:'art/tank/sculpt-tt.webp', video:'art/tank/sculpt-tt.mp4' }, { k:1, src:'art/tank/sculpt.webp' }, { src:'art/tank/s_c.webp' }], 'Metal Slug Tank sculpt').replace('a3-collage pj-reveal', 'a3-collage tk-col pj-reveal'),
  retopo:() => a3Collage('LOW', 'Poly', [{ k:2, src:'art/tank/w_a.webp' }, { k:2, src:'art/tank/w_b.webp' }, { src:'art/tank/wire-tt.webp', video:'art/tank/wire-tt.mp4' }, { k:2, src:'art/tank/wires.webp' }, { src:'art/tank/w_c.webp' }], 'Metal Slug Tank wireframes').replace('a3-collage pj-reveal', 'a3-collage tk-col pj-reveal'),
  texture:() => { const S = [[4, 'm_base', 'Base color'], [5, 'm_metal', 'Metalness'], [6, 'm_rough', 'Roughness'], [7, 'm_normal', 'Normal'], [8, 'm_emis', 'Emissive'], [9, 'm_spec', 'Specular']]; return `<div class="a3-show pj-reveal fr-ex tk-tx" data-i="0"><div class="a3-show-stage">${S.map(([k, f, t], n) => `<button type="button" class="a3-show-slide${n ? '' : ' on'}" data-zoom="${k}" aria-label="${t}: enlarge"><img src="art/tank/${f}.webp" alt="Metal Slug Tank, ${t.toLowerCase()} pass" loading="lazy"><span class="tk-lab">${t}</span></button>`).join('')}</div><div class="a3-show-dots">${S.map(([, , t], n) => `<button type="button" class="a3-show-dot${n ? '' : ' on'}" data-n="${n}" aria-label="Show ${t}"></button>`).join('')}</div></div>`; },
  render:() => { const S = [[10, 'r_front', 'Front'], [11, 'r_side', 'Side'], [12, 'r_back', 'Back'], [13, 'r_34', '¾ view (Dirty version)']]; return `<div class="a3-show pj-reveal fr-ex tk-tx" data-i="0"><div class="a3-show-stage">${S.map(([k, f, t], n) => `<button type="button" class="a3-show-slide${n ? '' : ' on'}" data-zoom="${k}" aria-label="${t}: enlarge"><img src="${p_tkSrc(f)}" alt="Metal Slug Tank, ${t}" loading="lazy"><span class="tk-lab">${t}</span></button>`).join('')}</div><div class="a3-show-dots">${S.map(([, , t], n) => `<button type="button" class="a3-show-dot${n ? '' : ' on'}" data-n="${n}" aria-label="Show ${t}"></button>`).join('')}</div></div>`; },
  info:() => `<div class="cbx mk-res qn-feat tk-feat"><div class="mk-awards"><a class="mk-award" style="--i:0" href="https://bacanika.com/articulo/8-artistas-3d-colombianos" target="_blank" rel="noopener"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M16 4h16l-4 14h-8z" fill="#f7c38a"/><path d="M20 4h8l-2 14h-4z" fill="#fff3e2"/><circle cx="24" cy="30" r="13" fill="#f4c542"/><circle cx="24" cy="30" r="9" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/><path d="M24 23.5l2 4.1 4.5.6-3.3 3.1.8 4.5-4-2.2-4 2.2.8-4.5-3.3-3.1 4.5-.6z" fill="#fff"/></svg><div><small>Featured in</small><b>Bacanika magazine</b><span>This project was featured in the magazine Bacanika as part of a showcase of 8 Colombian 3D modelers, celebrating the artistic talent emerging from Colombia. Read the article ↗</span></div></a></div></div>`
});
/* Barbie: only the links, as cards like Queen's Featured in, in the project's pink */
PJ_EXTRA['3d-barbie'] = Object.assign(PJ_EXTRA['3d-barbie'] || {}, {
  info:() => `<div class="cbx mk-res qn-feat bb-feat"><div class="bb-links"><div class="bb-link"><p>The Barbie Dreamhouse Challenge is available to stream on the MAX platform, allowing viewers to explore the vibrant and whimsical world brought to life by the talented production team.</p><div class="mk-awards"><a class="mk-award" style="--i:0" href="https://play.max.com/show/0d6fa54b-76a5-42d9-b106-6c25ab24c9bf" target="_blank" rel="noopener"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19" fill="#fff" opacity=".9"/><path d="M20 15.5v17l14-8.5z" fill="#c2306f"/></svg><div><small>Watch it on</small><b>MAX</b></div></a></div></div><div class="bb-link"><p>My contributions to the project as a digital artist are credited and can be viewed on IMDb.</p><div class="mk-awards"><a class="mk-award" style="--i:1" href="https://www.imdb.com/name/nm14965233/" target="_blank" rel="noopener"><svg viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="10" width="32" height="28" rx="5" fill="#fff" opacity=".9"/><path d="M15 19h18M15 25h18M15 31h11" stroke="#c2306f" stroke-width="3" stroke-linecap="round"/></svg><div><small>Credits</small><b>IMDb</b></div></a></div></div></div></div>`
});
/* Fix My Flip: the Barbie link card (IMDb only), in the project's colour */
PJ_EXTRA['3d-fmf'] = Object.assign(PJ_EXTRA['3d-fmf'] || {}, {
  info:() => `<div class="cbx mk-res qn-feat bb-feat fm-feat"><div class="bb-links"><div class="bb-link"><p>My contributions to the project as a digital artist are credited and can be viewed on IMDb.</p><div class="mk-awards"><a class="mk-award" style="--i:0" href="https://www.imdb.com/name/nm14965233/" target="_blank" rel="noopener"><svg viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="10" width="32" height="28" rx="5" fill="#fff" opacity=".9"/><path d="M15 19h18M15 25h18M15 31h11" stroke="#c2306f" stroke-width="3" stroke-linecap="round"/></svg><div><small>Credits</small><b>IMDb</b></div></a></div></div></div></div>`
});
PJ_EXTRA['3d-iwto'] = Object.assign(PJ_EXTRA['3d-iwto'] || {}, {
  info:() => `<div class="cbx mk-res qn-feat bb-feat iw-feat"><div class="bb-links"><div class="bb-link"><p>In with the Old is available to stream on the MAX platform</p><div class="mk-awards"><a class="mk-award" style="--i:0" href="https://play.max.com/show/ea95b53e-3436-4a95-bbef-ce31e489c83c" target="_blank" rel="noopener"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19" fill="#fff" opacity=".9"/><path d="M20 15.5v17l14-8.5z" fill="#c2306f"/></svg><div><small>Watch it on</small><b>MAX</b></div></a></div></div><div class="bb-link"><p>My contributions to the project as a digital artist are credited and can be viewed on IMDb.</p><div class="mk-awards"><a class="mk-award" style="--i:1" href="https://www.imdb.com/name/nm14965233/" target="_blank" rel="noopener"><svg viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="10" width="32" height="28" rx="5" fill="#fff" opacity=".9"/><path d="M15 19h18M15 25h18M15 31h11" stroke="#c2306f" stroke-width="3" stroke-linecap="round"/></svg><div><small>Credits</small><b>IMDb</b></div></a></div></div></div></div>`
});
PJ_EXTRA['3d-queen'] = Object.assign(PJ_EXTRA['3d-queen'] || {}, {
  /* Featured in: a recognition card like Monuks' Results & Recognition */
  info:() => `<div class="cbx mk-res qn-feat"><div class="mk-awards"><a class="mk-award" style="--i:0" href="https://bacanika.com/articulo/8-artistas-3d-colombianos" target="_blank" rel="noopener"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M16 4h16l-4 14h-8z" fill="#f7c38a"/><path d="M20 4h8l-2 14h-4z" fill="#fff3e2"/><circle cx="24" cy="30" r="13" fill="#f4c542"/><circle cx="24" cy="30" r="9" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/><path d="M24 23.5l2 4.1 4.5.6-3.3 3.1.8 4.5-4-2.2-4 2.2.8-4.5-3.3-3.1 4.5-.6z" fill="#fff"/></svg><div><small>Featured in</small><b>Bacanika magazine</b><span>Part of a showcase of 8 Colombian 3D modelers, celebrating the artistic talent emerging from Colombia. Read the article ↗</span></div></a></div></div>`,
  retopo:() => a3Collage('LOW', 'Poly', [{ k:6, src:'art/queen/v_wire0.webp' }, { k:12, src:'art/queen/v_wire2.webp' }, { src:'art/queen/v_wire0.webp', video:'art/queen/retopo.mp4' }, { k:7, src:'art/queen/v_wire1.webp' }], 'Queen retopology'),
  sculpt:() => a3Collage('HIGH', 'Poly', [{ k:2, src:'art/queen/v_clay0.webp' }, { k:11, src:'art/queen/v_clay2.webp' }, { src:'art/queen/v_clay0.webp', video:'art/queen/turntable.mp4' }, { k:3, src:'art/queen/v_clay1.webp' }], 'Queen high-poly sculpt turntable')
});
const art3dCard = (a, i) => {
  const href = a.page || a.href, ext = /^https?:/.test(href), tag = href ? 'a' : 'div';
  return `<${tag} class="a3-card${a.img ? '' : ' a3-ph'}" style="--c:${a.color};--d:${(i % 6) * .08}s"${href ? ` href="${href}"${ext ? ' target="_blank" rel="noopener"' : ''}` : ''} aria-label="${escH(a.title)}, ${escH(a.kind)}${ext ? ' (opens on ArtStation in a new tab)' : ''}">
    <span class="a3-img">${a.img ? `<img src="${a.img}" alt="" loading="lazy">` : `<b>${escH(a.title)}</b>`}</span>
    <span class="a3-cap"><b>${escH(a.title)}</b><small>${escH(a.kind)}${ext ? ' ↗' : ''}</small></span></${tag}>`; };
function openArt3D(which = 'work'){
  const list = which === 'work' ? ART3D : ART3D.filter(a => MY_GROUP(a) === which), name = { work:['3D', 'work'], characters:['3D', 'characters'], assets:['3D', 'assets'] }[which];
  const sec = $('#project'); sec.style.setProperty('--c', '#e8572e');
  sec.innerHTML = `
    <div class="pj-wrap">
      <nav class="pj-index" aria-label="On this page"><a class="pj-back" href="#">← home</a><ol>${[['work', 'All 3D work'], ['characters', 'Characters'], ['assets', 'Assets']].map(([k, t]) => `<li><a href="#3d-${k}"${k === which ? ' class="on" aria-current="page"' : ''}>${t}</a></li>`).join('')}</ol></nav>
      <article class="pj-main">
        <header class="pjb pjb-title a3-head"><h1>${name[0]} <em>${name[1]}</em></h1><p class="pj-lede">Characters, environments and hard-surface pieces, modelled, sculpted and textured. Click a piece to open its breakdown.</p></header>
        <div class="a3-grid">${list.map(art3dCard).join('')}</div>
      </article>
    </div>
    <aside class="pj-pool" aria-label="3D work"><div class="pj-water"><div class="pj-floats"></div><div class="pj-pool-rim" aria-hidden="true"></div></div><div class="pj-peek" aria-hidden="true"></div></aside>`;
  sec.scrollTop = 0; proj.slug = '3d-' + which; proj.shots = []; proj.links = []; proj.ids = [];
  const ph = c => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${c}"/><path d="M22 40l10-18 10 18z" fill="#fff" opacity=".7"/></svg>`);
  buildPool(sec.querySelector('.pj-pool'), -1, list.map(a => ({ href:a.page || a.href || '#3d-work', title:a.title, sub:a.kind, color:a.color, img:a.thumb || a.img || ph(a.color), cover:a.img || ph(a.color), on:false })));
}

/* ---------- Get in Touch: the floating LET'S TALK balloons, every link, and the slingshot message ----------
   Each balloon letter is cut out of Laura's image and floats on its own. Hovering the title makes them all
   float more; hovering a letter makes that one bob harder still. */
const TALK = [
  ['T', 4.75, 26.89, 27.17, 43.08, 0.0, 1, -7],
  ['A', 25.67, 24.24, 27.25, 40.94, 1.3, 2, 5],
  ['K', 67.08, 23.53, 28.00, 46.22, 3.1, 3, 4],
  ['L', 50.33, 25.08, 23.17, 45.91, 2.2, 4, -3]
];
let talkRAF = 0;
/* ================= STUDENT SAMPLES =================
   A bento of projects by Laura's students, one per portfolio: Design Thinking decks in UX (each a picture of the
   deck with its PDF to download) and 3D, animation and illustration work in 3D (click a picture to see it big). */
/* Student Samples are locked: the project list (titles, names) and every student file are encrypted (AES-GCM, key from the
   password with PBKDF2), so nothing can be seen or downloaded without the password. One password opens the whole page
   for the rest of the visit; files are decrypted one by one as the visitor reaches them. */
const SS_COUNTS = { 'Motion Graphics':7, 'Design Thinking':3, '3D Design':8, 'Animation & Storytelling':7, 'Core Classes':3 };
const SS_LOCKED = 'art/samples/x/list.txt';
const SS_BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
let SS_DATA = null, SS_KEY = null;
async function ssUnlock(pass){
  const b64 = (await (await fetch(SS_LOCKED)).text()).trim(), bin = atob(b64), buf = new Uint8Array(bin.length);
  for(let k = 0; k < bin.length; k++) buf[k] = bin.charCodeAt(k);
  const salt = buf.slice(0, 16), iv = buf.slice(16, 28), data = buf.slice(28);
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name:'PBKDF2', salt, iterations:310000, hash:'SHA-256' }, base, { name:'AES-GCM', length:256 }, false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name:'AES-GCM', iv }, key, data);
  SS_DATA = JSON.parse(new TextDecoder().decode(plain)).items; SS_KEY = key; window.__lockPass = pass;
}
/* a student file, decrypted once into a local address the page can show */
const SS_URLS = {};
const ssUrl = ref => {
  if(!ref || !String(ref).startsWith('enc:')) return Promise.resolve(ref);
  if(SS_URLS[ref]) return SS_URLS[ref];
  const [, id, mime] = ref.split(':');
  return SS_URLS[ref] = (async () => {
    const b = new Uint8Array(await (await fetch(`art/samples/x/${id}.bin`)).arrayBuffer());
    const plain = await crypto.subtle.decrypt({ name:'AES-GCM', iv:b.slice(0, 12) }, SS_KEY, b.slice(12));
    return URL.createObjectURL(new Blob([plain], { type:mime }));
  })();
};
/* a locked video arrives in 64 KB pieces: each piece is unlocked as soon as it lands and handed to the player, so it starts
   after the first pieces instead of the whole file (browsers without MediaSource get the whole video once it is ready) */
const SS_PIECE = 65536 + 28, SS_VTYPE = 'video/mp4; codecs="avc1.64001F, mp4a.40.2"';
async function ssPieces(id, onPiece){
  const res = await fetch(`art/samples/x/${id}.bin`); if(!res.ok) throw new Error('missing');
  const rd = res.body.getReader(); let buf = new Uint8Array(0);
  const take = async b => onPiece(new Uint8Array(await crypto.subtle.decrypt({ name:'AES-GCM', iv:b.slice(0, 12) }, SS_KEY, b.slice(12))));
  for(;;){
    const { done, value } = await rd.read();
    if(value){ const n = new Uint8Array(buf.length + value.length); n.set(buf); n.set(value, buf.length); buf = n; }
    while(buf.length >= SS_PIECE){ await take(buf.slice(0, SS_PIECE)); buf = buf.slice(SS_PIECE); }
    if(done){ if(buf.length) await take(buf); return; }
  }
}
function ssVideoSrc(v, ref){
  const id = ref.split(':')[1], MS = window.ManagedMediaSource || window.MediaSource;
  if(MS && MS.isTypeSupported && MS.isTypeSupported(SS_VTYPE)){
    const ms = new MS();
    if(window.ManagedMediaSource && MS === window.ManagedMediaSource) v.disableRemotePlayback = true;
    ms.addEventListener('sourceopen', () => {
      const sb = ms.addSourceBuffer(SS_VTYPE), queue = []; let finished = false;
      const d = parseFloat(ref.split(':')[2]); if(d > 0) try{ ms.duration = d; }catch(e){}
      const pump = () => { if(sb.updating || ms.readyState !== 'open') return;
        if(queue.length){ try{ sb.appendBuffer(queue.shift()); }catch(e){ setTimeout(pump, 400); } }
        else if(finished){ try{ ms.endOfStream(); }catch(e){} } };
      sb.addEventListener('updateend', pump);
      ssPieces(id, p => { queue.push(p); pump(); }).then(() => { finished = true; pump(); }).catch(() => { try{ ms.endOfStream('network'); }catch(e){} });
    }, { once:true });
    return Promise.resolve(URL.createObjectURL(ms));
  }
  const parts = [];
  return ssPieces(id, p => { parts.push(p); }).then(() => URL.createObjectURL(new Blob(parts, { type:'video/mp4' })));
}
const ssFill = root => {
  root.querySelectorAll('img[data-ref]').forEach(im => { const r = im.dataset.ref; im.removeAttribute('data-ref'); ssUrl(r).then(u => { im.src = u; }).catch(() => {}); });
  root.querySelectorAll('video[data-ref-poster]').forEach(v => { const r = v.dataset.refPoster; v.removeAttribute('data-ref-poster'); ssUrl(r).then(u => { v.poster = u; }).catch(() => {}); });
};

/* the courses, in this order; every sample names one with cat */
const SS_CATS = ['Motion Graphics', 'Design Thinking', '3D Design', 'Animation & Storytelling', 'Core Classes'];
const SS_LIST = () => SS_DATA ? SS_CATS.flatMap(c => SS_DATA.filter(x => x.cat === c)) : [];
/* the Student Samples folder on the home boards holds one icon per course; each opens that course on the page */
const SS_ICON = { 'Motion Graphics':'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><rect width="180" height="180" rx="30" fill="#e0577a"/><path d="M70 58v64l54-32z" fill="#fff"/></svg>'), 'Design Thinking':'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><rect width="180" height="180" rx="30" fill="#e0a32b"/><path d="M90 40a32 32 0 0 0-19 58v12h38V98a32 32 0 0 0-19-58zM74 118h32v8a6 6 0 0 1-6 6H80a6 6 0 0 1-6-6z" fill="#fff"/></svg>'), '3D Design':'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><rect width="180" height="180" rx="30" fill="#4a6cf0"/><path d="M90 38l42 22v52l-42 22-42-22V60zM90 38v48m0 0l42-26M90 86l-42-26M90 86v48" fill="none" stroke="#fff" stroke-width="8" stroke-linejoin="round"/></svg>'), 'Storytelling':'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><rect width="180" height="180" rx="30" fill="#8f6fe0"/><path d="M46 52h40c6 0 4 4 4 10v74c0-6-4-8-10-8H46zM134 52H94c-6 0-4 4-4 10v74c0-6 4-8 10-8h34z" fill="#fff"/></svg>'), 'Animation & Storytelling':'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><rect width="180" height="180" rx="30" fill="#f08a3c"/><rect x="40" y="52" width="100" height="76" rx="10" fill="#fff"/><path d="M52 52v76M128 52v76" stroke="#f08a3c" stroke-width="6"/><path d="M58 62h-6m6 14h-6m6 14h-6m6 14h-6m6 14h-6M128 62h-6m6 14h-6m6 14h-6m6 14h-6m6 14h-6" stroke="#f08a3c" stroke-width="5"/><path d="M82 74v32l26-16z" fill="#f08a3c"/></svg>'), 'Core Classes':'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><rect width="180" height="180" rx="30" fill="#14a3a8"/><path d="M120 42l18 18-64 64-24 6 6-24z" fill="#fff"/><path d="M110 52l18 18" stroke="#14a3a8" stroke-width="6"/></svg>') };
const SS_SLUG = c => 'ss-' + c.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const SS_FILES = () => SS_CATS.map(c => { const L = { length:SS_COUNTS[c] || 0 }; return L.length && { title:`${c} · ${L.length} ${L.length === 1 ? 'project' : 'projects'}`, image:SS_ICON[c], href:'#student-samples', cat:SS_SLUG(c), color:'#14a3a8', file:c }; }).filter(Boolean);
document.addEventListener('click', e => { const g = e.target.closest('.bd-file, [data-cat]'); if(g && g.dataset && g.dataset.cat) window.__ssJump = g.dataset.cat; }, true);
function ssLockScreen(){
  const sec = $('#project');
  sec.style.setProperty('--c', '#14a3a8');
  sec.innerHTML = `<div class="pj-wrap ss-locked"><nav class="pj-index" aria-label="On this page"><a class="pj-back" href="#">← home</a></nav>
    <article class="pj-main pjb-grid">
      <header class="pjb pjb-title ss-titlecard pj-reveal in" id="pj-top"><h1>Student <em>Samples</em></h1>
        <p class="pj-lede">A selection of projects by my students, grouped by course: ${SS_CATS.filter(c => SS_COUNTS[c]).join(', ')}.</p><span class="pjb-fx" aria-hidden="true"></span></header>
      <section class="pjb pj-step pj-reveal in sp4 ss-lockcard rs-locked"><div class="rs-lock"><div class="ss-lock-icons" aria-hidden="true">${SS_CATS.filter(c => SS_COUNTS[c]).map(c => `<img src="${SS_ICON[c]}" alt="">`).join('')}</div>
        <form class="rs-lock-form" autocomplete="off"><span class="rs-lock-tag">${RS_LOCK_IC}Private</span><b>Student work is shared privately</b><p>Enter the password to see the projects.</p>
        <div class="rs-lock-row"><label class="vh" for="ss-pass">Password</label><input id="ss-pass" type="password" placeholder="Password" required><button type="submit">Unlock</button></div>
        <p class="rs-lock-msg" role="status" aria-live="polite"></p></form></div></section>
    </article></div>`;
  proj.slug = 'student-samples'; proj.scrolled = false; proj.shots = []; proj.links = []; proj.ids = []; sec.scrollTop = 0;
  const form = sec.querySelector('form'), inp = form.querySelector('input'), msg = form.querySelector('.rs-lock-msg'), btn = form.querySelector('button');
  form.addEventListener('submit', async e => {
    e.preventDefault(); btn.disabled = true; msg.textContent = 'Checking…';
    try{ await ssUnlock(inp.value); if(proj.slug === 'student-samples') openSamples(); }
    catch(err){ msg.textContent = 'That password isn’t right. Please try again.'; btn.disabled = false; inp.select(); }
  });
  setTimeout(() => { if(document.activeElement === document.body) inp.focus({ preventScroll:true }); }, 400);
}
function openSamples(){
  /* locked until the password is given; the password already used for the research opens it straight away */
  if(!SS_DATA){
    if(window.__lockPass){ const p = window.__lockPass; ssUnlock(p).then(() => { if(proj.slug === 'student-samples' && SS_DATA) openSamples(); }).catch(() => { window.__lockPass = ''; }); }
    return ssLockScreen();
  }
  const sec = $('#project'), ALL = SS_LIST(), CATS = SS_CATS.filter(c => ALL.some(x => x.cat === c));
  const slug = c => 'ss-' + c.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  sec.style.setProperty('--c', '#14a3a8');
  const tile = (x, i) => `<figure class="ss-tile" id="ss-t-${x.key}" style="--i:${i}">
      ${x.video !== undefined ? (x.video ? `<div class="ss-vid"><video data-ref-video="${x.video}" data-ref-poster="${x.img}" playsinline preload="none" aria-label="${escH(x.title)}${x.who ? ', by ' + escH(x.who) : ''}"></video><button type="button" class="ss-play" aria-label="Play ${escH(x.title)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" fill="currentColor"/></svg></button><button type="button" class="ss-full" aria-label="Watch full screen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>` : `<div class="ss-vid ss-vid-off"><img src="${SS_BLANK}" data-ref="${x.img}" alt="${escH(x.title)}${x.who ? ', by ' + escH(x.who) : ''}" loading="lazy"><span class="ss-vnote">Video · plays on the full website</span></div>`) : `<button type="button" class="ss-img" data-k="${x.key}" aria-label="${escH(x.title)}${x.who ? ', by ' + escH(x.who) : ''}: see it bigger"><img src="${SS_BLANK}" data-ref="${x.img}" alt="${escH(x.title)}${x.who ? ', by ' + escH(x.who) : ''}" loading="lazy"></button>`}
      <figcaption class="ss-cap"><b>${escH(x.title)}</b>${x.who ? `<span>${escH(x.who)}</span>` : ''}${x.course ? `<small>${escH(x.course)}</small>` : ''}</figcaption>
      ${x.pdf ? `<a class="ss-dl" href="#" data-ref-pdf="${x.pdf}" data-name="${x.key}.pdf" aria-label="Download ${escH(x.title)} (PDF, ${x.pages} pages)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 19h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>Download PDF</a>` : ''}
    </figure>`;
  const idx = CATS.map((c, n) => [slug(c), `${String(n + 1).padStart(2, '0')} ${c}`]);
  sec.innerHTML = `
    <div class="pj-wrap">
      <nav class="pj-index" aria-label="On this page"><a class="pj-back" href="#">← home</a><ol>${idx.map(([id, t], k) => `<li><a href="#student-samples" data-to="${id}"${k ? '' : ' class="on"'}>${t}</a>${1 ? `<ol class="ss-sub">${ALL.filter(x => slug(x.cat) === id).map(x => `<li><a href="#student-samples" data-ss="${x.key}" title="${escH(x.title)}${x.who ? ', ' + escH(x.who) : ''}">${escH(x.short || x.title)}</a></li>`).join('')}</ol>` : ''}</li>`).join('')}</ol></nav>
      <article class="pj-main pjb-grid">
        <header class="pjb pjb-title ss-titlecard pj-reveal in" id="pj-top">
          <h1>Student <em>Samples</em></h1>
          <p class="pj-lede">A selection of projects by my students, grouped by course. Pick a project under each viewer: press play to watch a video, pictures open bigger, and decks can be downloaded as PDFs.</p>
          <span class="pjb-fx" aria-hidden="true"></span>
        </header>
        ${CATS.map((c, n) => { const L = ALL.filter(x => x.cat === c); return `<section class="pjb pj-step pj-reveal sp4 ss-step" id="${slug(c)}">
          <div class="pj-step-head"><span class="pj-step-n">${String(n + 1).padStart(2, '0')}</span><h3>${c}<small class="pj-step-sub">${L.length} ${L.length === 1 ? 'project' : 'projects'}</small></h3></div>
          <div class="ssv" data-i="0"><div class="ssv-stage">${L.map((x, i) => tile(x, i).replace('<figure class="ss-tile"', `<figure class="ss-tile${i ? '' : ' on'}"`)).join('')}${L.length > 1 ? `<button type="button" class="ssv-nav ssv-prev" aria-label="Previous project">‹</button><button type="button" class="ssv-nav ssv-next" aria-label="Next project">›</button>` : ''}</div>
          ${L.length > 1 ? `<div class="ssv-strip" role="tablist" aria-label="${c} projects">${L.map((x, i) => `<button type="button" class="ssv-th${i ? '' : ' on'}" data-i="${i}" role="tab" aria-selected="${!i}" title="${escH(x.title)}${x.who ? ', ' + escH(x.who) : ''}"><img src="${SS_BLANK}" data-ref="${x.th || x.img}" alt="" decoding="async">${x.video !== undefined ? '<i class="ssv-badge" aria-hidden="true">▶</i>' : x.pdf ? '<i class="ssv-badge" aria-hidden="true">PDF</i>' : ''}</button>`).join('')}</div>` : ''}</div>
          <span class="pjb-fx" aria-hidden="true"></span>
        </section>`; }).join('')}
      </article>
    </div>
    <aside class="pj-pool" aria-label="Student samples"><div class="pj-water"><div class="pj-floats"></div><div class="pj-pool-rim" aria-hidden="true"></div></div><div class="pj-peek" aria-hidden="true"></div></aside>`;
  proj.slug = 'student-samples'; proj.scrolled = false; sec.scrollTop = 0;
  sec.querySelectorAll('.ssv').forEach(box => { const T = box.querySelectorAll('.ss-tile'); T[0] && ssFill(T[0]); T[1] && ssFill(T[1]); const st = box.querySelector('.ssv-strip'); st && ssFill(st); });
  const rev = new IntersectionObserver(es => es.forEach(e => { if(e.isIntersecting) e.target.classList.add('in'); }), { root:sec, threshold:0, rootMargin:'0px 0px -15% 0px' });
  sec.querySelectorAll('.pj-reveal').forEach(el => rev.observe(el));
  const links = [...sec.querySelectorAll('.pj-index a[data-to]')];
  links.forEach(a => a.addEventListener('click', e => { e.preventDefault(); const t = document.getElementById(a.dataset.to); t && t.scrollIntoView({ behavior:pjReduce ? 'auto' : 'smooth', block:a.dataset.to === 'pj-top' ? 'center' : 'start' }); }));
  /* videos load when they come near, play muted while they are on screen; Listen turns on the music of one video at a time */
  const vids = [...sec.querySelectorAll('.ss-vid video')];
  /* videos wait for the play button: nothing downloads until someone chooses to watch, and it plays with sound.
     One video plays at a time, and a video stops when it scrolls away or another project is picked */
  const sound = (v, on) => { v.muted = !on; };
  const start = async v => { vids.forEach(o => o !== v && !o.paused && o.pause()); v.controls = true; v.parentNode.classList.add('playing');
    if(!v.src && v.dataset.refVideo){ v.parentNode.classList.add('ss-loading'); try{ const r = v.dataset.refVideo; v.src = r.startsWith('encv:') ? await ssVideoSrc(v, r) : await ssUrl(r); }catch(e){ v.dispatchEvent(new Event('error')); } v.parentNode.classList.remove('ss-loading'); }
    v.muted = false; const pr = v.play(); if(pr) pr.catch(() => {}); };
  sec.querySelectorAll('.ss-play').forEach(b => b.addEventListener('click', () => start(b.parentNode.querySelector('video'))));
  vids.forEach(v => v.addEventListener('play', () => vids.forEach(o => o !== v && !o.paused && o.pause())));
  const vio = new IntersectionObserver(es => es.forEach(e => { if(!e.isIntersecting && !e.target.paused) e.target.pause(); }), { root:sec, threshold:0 });
  vids.forEach(v => vio.observe(v));
  sec.querySelectorAll('.ss-full').forEach(b => b.addEventListener('click', () => { const v = b.parentNode.querySelector('video');
    const fs = v.requestFullscreen || v.webkitRequestFullscreen; if(fs) try { const r = fs.call(v); r && r.catch && r.catch(() => {}); } catch(e){} start(v); }));
  /* one viewer per course: the strip and the arrows choose what it shows; a video that leaves the viewer stops */
  const pick = (box, n) => { const T = [...box.querySelectorAll('.ss-tile')], B = [...box.querySelectorAll('.ssv-th')]; n = (n + T.length) % T.length; box.dataset.i = n;
    T.forEach((t, k) => { const on = k === n; t.classList.toggle('on', on); if(on || k === (n + 1) % T.length) ssFill(t); const v = t.querySelector('video'); if(v && !on){ v.pause(); if(!v.muted) sound(v, false); } });
    B.forEach((b, k) => { b.classList.toggle('on', k === n); b.setAttribute('aria-selected', k === n); }); const ob = B[n], st = ob && ob.parentNode; if(st){ const l = ob.offsetLeft, r = l + ob.offsetWidth; /* the strip moves only when the chosen project is out of sight */
      if(l < st.scrollLeft) st.scrollTo({ left:l - 8, behavior:pjReduce ? 'auto' : 'smooth' }); else if(r > st.scrollLeft + st.clientWidth) st.scrollTo({ left:r - st.clientWidth + 8, behavior:pjReduce ? 'auto' : 'smooth' }); } };
  sec.querySelectorAll('.ssv').forEach(box => { box.querySelectorAll('.ssv-th').forEach(b => b.addEventListener('click', () => pick(box, +b.dataset.i)));
    const pv = box.querySelector('.ssv-prev'), nx = box.querySelector('.ssv-next'); pv && pv.addEventListener('click', () => pick(box, +box.dataset.i - 1)); nx && nx.addEventListener('click', () => pick(box, +box.dataset.i + 1));
    box.addEventListener('keydown', e => { if(/Arrow(Left|Right)/.test(e.key) && e.target.closest('.ssv-strip')){ e.preventDefault(); pick(box, +box.dataset.i + (e.key === 'ArrowRight' ? 1 : -1)); const b = box.querySelector('.ssv-th.on'); b && b.focus(); } }); });
  /* opened from a course icon in the folder: go straight to that course */
  if(window.__ssJump){ const t = document.getElementById(window.__ssJump); window.__ssJump = ''; if(t) setTimeout(() => t.scrollIntoView({ behavior:pjReduce ? 'auto' : 'smooth', block:'start' }), 350); }
  proj.shots = []; proj.links = links; proj.ids = idx.map(x => x[0]);
  const zoom = x => { $('#lbImg').src = SS_BLANK; ssUrl(x.img).then(u => { $('#lbImg').src = u; }); $('#lbImg').alt = `${x.title}, by ${x.who}`; $('#lightbox').classList.add('show'); };
  sec.querySelectorAll('.ss-img').forEach(b => b.addEventListener('click', () => zoom(ALL.find(z => z.key === b.dataset.k))));
  /* the floating menu on the right lists every sample; a token takes you to its picture */
  buildPool(sec.querySelector('.pj-pool'), -1, CATS.map(c => { const n = ALL.filter(x => x.cat === c).length; return { href:'#student-samples', title:c, sub:`${n} ${n === 1 ? 'project' : 'projects'}`, color:'#14a3a8', img:SS_ICON[c], cover:SS_ICON[c], on:false }; }));
  sec.querySelectorAll('.pj-pool .pj-float').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const t = document.getElementById(slug(CATS[+a.dataset.k])); if(t) t.scrollIntoView({ behavior:pjReduce ? 'auto' : 'smooth', block:'start' }); }));
  /* the left menu lists each course's projects: one opens in its course's viewer */
  sec.querySelectorAll('.ss-sub a[data-ss]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const t = document.getElementById('ss-t-' + a.dataset.ss); if(!t) return;
    const box = t.closest('.ssv'); if(box) pick(box, [...box.querySelectorAll('.ss-tile')].indexOf(t)); (t.closest('.ss-step') || t).scrollIntoView({ behavior:pjReduce ? 'auto' : 'smooth', block:'start' }); }));
  /* PDFs are decrypted, then saved: through Claude's downloads capability inside Claude, as a normal download elsewhere */
  sec.querySelectorAll('.ss-dl').forEach(a => a.addEventListener('click', async e => {
    e.preventDefault(); if(a.dataset.busy) return; a.dataset.busy = '1';
    const lab = a.lastChild, was = lab.textContent; lab.textContent = 'Preparing…';
    try{
      const url = await ssUrl(a.dataset.refPdf), name = a.dataset.name;
      const dl = window.claude && window.claude.use ? await window.claude.use('downloads').catch(() => null) : null;
      if(dl){ const blob = await (await fetch(url)).blob(); await dl.save({ filename:name, data:blob }); }
      else { const t = document.createElement('a'); t.href = url; t.download = name; document.body.appendChild(t); t.click(); t.remove(); }
    }catch(err){ lab.textContent = 'Couldn’t prepare the PDF'; setTimeout(() => { lab.textContent = was; }, 2500); delete a.dataset.busy; return; }
    lab.textContent = was; delete a.dataset.busy;
  }));
}
function openContact(){
  const sec = $('#project');
  cancelAnimationFrame(talkRAF);
  sec.style.setProperty('--c', '#5b2a6e');
  sec.innerHTML = `<div class="ct-wrap">
    <div class="ct-grid">
      <div class="ct-right">
      <div class="ct-card ct-msg">
        ${talkHTML()}
        <p class="ab-end-sub">Got an idea, a collaboration, a fun project, or just want to say hi? My inbox is open. Drop me a message!</p>
        <form class="ab-shoot" id="ctShoot" novalidate>
          <label class="sr" for="ctMsg">Your message</label>
          <textarea id="ctMsg" rows="5" maxlength="1200" placeholder="Hi Lolo, I’d love to…"></textarea>
          <div class="ab-shoot-row">
            <label class="sr" for="ctFrom">Your name</label>
            <input id="ctFrom" type="text" autocomplete="name" placeholder="Your name (optional)">
            <span class="ab-sling" id="ctSling"></span>
          </div>
          <ol class="ab-howto" aria-label="How to send">
            <li><span>1</span>Write your message above.</li>
            <li><span>2</span>Grab the <b>↑</b> button and pull it away, like a slingshot.</li>
            <li><span>3</span>Pull until the purple ring is full, then let go to send it flying.</li>
          </ol>
          <p class="ab-shoot-note" id="ctNote" aria-live="polite">Or just tap the button. It opens your email app with your message ready to send.</p>
        </form>
      </div>
      </div>
      <nav class="ct-rail" aria-label="Portfolio and contact">
        <button class="ct-btn ct-cv" type="button" id="ctCv"><span class="ct-ic">CV</span><span><b>Curriculum vitae</b><small>PDF · 4 pages</small></span><span class="ct-go" aria-hidden="true">↓</span></button>
        ${[...$('#abTiles').querySelectorAll('a')].map(t => `<a class="ct-btn" href="${t.getAttribute('href')}"${t.target ? ' target="_blank" rel="noopener"' : ''}><span class="ct-ic">${t.querySelector('.ab-ico').innerHTML}</span><span><b>${t.querySelector('b:not(.ab-glyph)').textContent}</b><small>${t.querySelector('small').innerHTML}</small></span><span class="ct-go" aria-hidden="true">${ARROW}</span></a>`).join('')}
      </nav>
    </div>
  </div>`;
  sec.scrollTop = 0;
  $('#ctCv').addEventListener('click', () => $('#cvBtn').click());
  /* the slingshot send, the same as on the About page */
  { const msg = $('#ctMsg'), from = $('#ctFrom'), note = $('#ctNote'), form = $('#ctShoot');
    form.addEventListener('submit', e => e.preventDefault());
    createSlingButton($('#ctSling'), { ariaLabel:'Send message', size:56, padColor:'#1f1b1b', iconColor:'#fff', accentColor:'#c9b8ef', wellColor:'#ece8f4', bandColor:'#b9b1ca',
      canSend:() => { const ok = msg.value.trim().length > 0; if(!ok){ note.textContent = 'Write a few words first, then let it fly.'; msg.focus(); } return ok; },
      onSend:() => {
        const body = msg.value.trim() + (from.value.trim() ? `\n\n— ${from.value.trim()}` : '');
        const subject = 'Hello from your portfolio' + (from.value.trim() ? ` (${from.value.trim()})` : '');
        form.classList.add('flying');
        const href = `mailto:lala_londono@hotmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        setTimeout(() => { const a = document.createElement('a'); a.href = href; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); try{ a.click(); }catch(e){} a.remove(); }, 2000);
        setTimeout(() => { form.classList.remove('flying'); note.innerHTML = `Your email app should open with the message. Nothing happened? <a href="${href}" target="_blank" rel="noopener">Open the email draft</a>.`; }, 900);
      } });
  }
  startTalk(sec.querySelector('.ct-talk'));
}

const talkHTML = () => `<div class="ct-talk" role="img" aria-label="Let's talk, written in inflatable balloon letters">
  ${TALK.map(([k, x, y, w, h]) => `<span class="ct-shadow" style="left:${x + w * .12}%;width:${w * .76}%;top:${y + h - 2.5}%"></span>`).join('')}
  ${TALK.map(([k, x, y, w, h, , z, rot]) => `<img loading="lazy" decoding="async" class="ct-l" src="${DATA.eth['tk_' + k]}" alt="" draggable="false" style="left:${x}%;top:${y}%;width:${w}%;z-index:${z};transform:rotate(${rot}deg)">`).join('')}
  <img loading="lazy" decoding="async" class="ct-lets" src="${DATA.eth.tk_lets}" alt="" draggable="false" style="left:30.75%;top:13.2%;width:38.92%">
</div>`;
/* each box floats on its own, only while it is on screen */
function startTalk(box){
  if(!box) return;
  const ls = [...box.querySelectorAll('.ct-l')], sh = [...box.querySelectorAll('.ct-shadow')];
  const st = TALK.map(([k, , , , , ph, , rot]) => ({ ph, rot, amp:1, hot:0, dx:0, dy:0, vx:0, vy:0, drag:null }));
  let over = false, raf = 0, seen = false;
  box.addEventListener('pointerenter', () => over = true);
  box.addEventListener('pointerleave', () => { over = false; st.forEach(s => s.hot = 0); });
  ls.forEach((el, i) => { el.addEventListener('pointerenter', () => st[i].hot = 1); el.addEventListener('pointerleave', () => st[i].hot = 0); });
  /* grab a balloon, drag it away, let go: it springs back to its place */
  ls.forEach((el, i) => {
    el.addEventListener('pointerdown', e => { e.preventDefault(); const s = st[i];
      s.drag = { x:e.clientX - s.dx, y:e.clientY - s.dy, px:e.clientX, py:e.clientY, t:performance.now() };
      el.setPointerCapture(e.pointerId); el.classList.add('grab'); s.hot = 1; if(!raf) raf = requestAnimationFrame(tick); });
    el.addEventListener('pointermove', e => { const s = st[i], d = s.drag; if(!d) return;
      const now = performance.now(), k = Math.max(8, now - d.t);
      s.vx = (e.clientX - d.px) / k * 1000; s.vy = (e.clientY - d.py) / k * 1000; d.px = e.clientX; d.py = e.clientY; d.t = now;
      s.dx = e.clientX - d.x; s.dy = e.clientY - d.y; });
    const drop = () => { const s = st[i]; if(!s.drag) return; s.drag = null; el.classList.remove('grab'); };
    el.addEventListener('pointerup', drop); el.addEventListener('pointercancel', drop);
  });
  let last = 0;
  const tick = now => {
    raf = 0; if(!seen || !document.contains(box)){ last = 0; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
    st.forEach((s, i) => {
      const want = s.hot ? 2.6 : over ? 1.8 : 1;
      s.amp += (want - s.amp) * (1 - Math.exp(-dt * 2.5));
      /* advance each balloon's own clock, so a change of speed never makes it jump */
      s.clk = (s.clk || 0) + dt * (0.9 + s.amp * 0.15);
      const t = s.clk;
      const y = Math.sin(t * 1.6 + s.ph) * 1.4 * s.amp;
      const x = Math.sin(t * 0.9 + s.ph * 1.7) * 0.5 * s.amp;
      const r = Math.sin(t * 1.2 + s.ph * 0.8) * 1.6 * s.amp;
      const up = (s.amp - 1) * 2;
      if(!s.drag){ /* springy return */
        const ax = -90 * s.dx - 9 * s.vx, ay = -90 * s.dy - 9 * s.vy;
        s.vx += ax * dt; s.vy += ay * dt; s.dx += s.vx * dt; s.dy += s.vy * dt;
        if(Math.abs(s.dx) + Math.abs(s.dy) + Math.abs(s.vx) + Math.abs(s.vy) < 0.3){ s.dx = s.dy = s.vx = s.vy = 0; }
      }
      const tilt = Math.max(-25, Math.min(25, s.vx * 0.02 + s.dx * 0.03));
      if(pjReduce){ ls[i].style.transform = `translate(${s.dx}px, ${s.dy}px) rotate(${s.rot + tilt}deg)`; return; }
      ls[i].style.transform = `translate(${s.dx}px, ${s.dy}px) translate(${x}%, ${y - up}%) rotate(${r + s.rot + tilt}deg)`;
      const lift = Math.max(0, -y + up);
      sh[i].style.transform = `scaleX(${1 - lift * 0.035})`; sh[i].style.opacity = String(Math.max(.25, .7 - lift * 0.05));
    });
    raf = requestAnimationFrame(tick);
  };
  new IntersectionObserver(es => es.forEach(e => { seen = e.isIntersecting; if(seen && !raf) raf = requestAnimationFrame(tick); })).observe(box);
}
/* ================= PORTFOLIO: UX or 3D ================= */
const PORTFOLIOS = {
  ux: {
    label:'UX', cats:['UX & Interaction', 'Creative Technology'], wall:'#3552d6',
    role:'Product Designer<br>Creative Technologist', tag:'USEFUL, PLAYFUL INTERFACES', side:'PRODUCT DESIGN · RESEARCH<br>&amp; CREATIVE TECH',
    tagline:'Useful, playful interfaces.', title:'Product Designer / Creative Technologist', chips:['Product design', 'Research', 'AR & installations', 'Creative tech'],
    bio:"I'm a game artist, designer and educator. On the interactive side I design interfaces and experiences, from user research and flows to AR apps, museum installations and games, and I like turning a real problem into something people enjoy using."
  },
  '3d': {
    label:'3D', cats:['3D & Animation', 'Motion & Visual Design'], wall:'#e8572e',
    role:'Game &amp; Character<br>Designer', tag:'FUN CHARACTERS, FUN WORLDS', side:'3D · CHARACTERS<br>&amp; ILLUSTRATION',
    tagline:'Fun characters, fun worlds.', title:'3D Generalist & 2D Artist', chips:['Characters', '3D modeling', 'Game design', 'Illustration'],
    bio:"I'm a 3D generalist, 2D artist and educator. I model, sculpt and texture characters, props and environments for games and television, and I like giving people fun experiences through interesting characters and the worlds they live in."
  }
};
/* projects that live under Research rather than Selected Works */
const RESEARCH_PJ = ['horroroid'];
Object.values(PORTFOLIOS).forEach(pf => pf.ids = P.map((p, i) => i).filter(i => pf.cats.includes(P[i].cat) && !RESEARCH_PJ.includes(P[i].slug)));
let pfKey = 'ux';
try{ const k = localStorage.getItem('lolo-portfolio'); if(PORTFOLIOS[k]) pfKey = k; }catch(e){}
const PF = () => PORTFOLIOS[pfKey];

/* ================= HOME ================= */
/* the games shown in the 3D portfolio's Games section */
const GAMES = [['play-ponshot', 'unity'], ['repair', 'uproject'], ['monuks', 'apk'], ['horroroid', 'jar']].map(([slug, ext]) => { const p = P.find(q => q.slug === slug); return p && { slug, title:p.title, kind:p.kind, src:slug === 'horroroid' ? 'art/research/horroroid-btn.webp' : slug === 'repair' ? 'img/833667816de6.webp' : slug === 'play-ponshot' ? 'img/29b6b863b919.webp' : PJ_LOGO[slug] ? PJ_LOGO[slug]() : p.cover, color:p.color, ext }; }).filter(Boolean);
const SECTIONS = [
  { id:'about',      label:'about',          name:'About',          kind:'interactive character',    scene:new AboutScene() },
  { id:'works',      label:'selected works', name:'Selected Works', kind:'tumble wall', scene:new BlankScene() },
  { id:'research',   label:'research',       name:'Research',       kind:'methods board',            scene:new BlankScene() },
  { id:'experiments', label:'student samples', name:'Student Samples', kind:'student projects',     scene:new BlankScene() },
  { id:'press',      label:'press',          name:'Press',          kind:'interviews & exhibitions',  scene:new BlankScene() },
  { id:'contact',    label:'get in touch',   name:'Get in Touch',   kind:'inflatable type',           scene:new HelloScene() }
];
/* the posters of the circular gallery */
const HOME = SECTIONS.slice();
/* the 3D portfolio's home shows the same five places as its menu and its design board: four folders and Let's Talk */
const HOME3D = [
  { id:'characters', label:'characters', name:'Characters', kind:'stylized & realistic', link:() => A3_FIRST('characters'), color:'#8f6fe0' },
  { id:'assets', label:'assets', name:'Assets', kind:'hard surface & props', link:() => A3_FIRST('assets'), color:'#4a6cf0' },
  { id:'anim', label:'animation', name:'Animation', kind:'3D & motion', link:() => '#3d-barbie', color:'#e0577a' },
  { id:'games', label:'games', name:'Games', kind:'game art & design', link:() => GAMES.length ? '#' + GAMES[0].slug : '#games', color:'#2f9e7a' },
  { id:'press', label:'press', name:'Press', kind:'interviews & exhibitions', link:() => '#about', color:'#e0a32b' },
  { id:'contact', label:'let\u2019s talk', name:'Let\u2019s Talk', kind:'balloon letters', link:() => '#contact' }];
/* one slot per poster: what it is called, where it goes and how it is drawn follow the portfolio being shown */
const HSLOT = HOME.map((S, i) => ({ i, scene:S.scene,
  get d3(){ return pfKey === '3d'; },
  get id(){ return this.d3 ? HOME3D[i].id : S.id; }, get label(){ return this.d3 ? HOME3D[i].label : S.label; },
  get name(){ return this.d3 ? HOME3D[i].name : S.name; }, get kind(){ return this.d3 ? HOME3D[i].kind : S.kind; },
  get link(){ return this.d3 ? HOME3D[i].link() : '#' + S.id; },
  get hide(){ return this.d3 ? this.id !== 'contact' : ['works', 'research', 'experiments', 'press'].includes(S.id); },
  get clear(){ return this.id === 'about' || this.id === 'contact'; } }));
const POSTER = { w:640, h:800 };
const MODES = ['circular', 'board'];
let viewG = null, navG = null, pfG = null;
let homeMode = 'circular', gallery = null, board = null, maya = null, activeIdx = 0, view = null;

function setCount(i){
  activeIdx = i;
  const S = HSLOT[i] || HSLOT[0]; $('#count').textContent = `${String(i + 1).padStart(2, '0')} / ${String(HOME.length).padStart(2, '0')} · ${S.kind}`;
}
function posterize(){
  SECTIONS.forEach(s => { s.scene.setMode('poster'); s.scene.resize(POSTER.w, POSTER.h, 1); });
}
/* map a pointer event onto a scene's canvas, in the scene's own CSS pixels */

/* the About poster is a sticker that lives on its own layer above the home views: it starts in the About poster's
   slot and follows it, peels on hover, can be grabbed and dropped anywhere on the screen, and a click opens About */
/* where a section's poster sits on screen in the circular gallery */
function cardAt(i){
  if(homeMode === 'circular') return gallery && gallery.cardRect(i);
  return null;
}
const STK = (() => {
  const AB = () => SECTIONS[0].scene;
  let layer = null, hit = null, g = null, anchorOK = false;
  const active = () => view === 'home' && homeMode === 'circular' && pfKey !== '3d';
  const anchor = () => cardAt(0);
  function build(){
    const stk = AB().stk;
    layer = stk.canvas; layer.className = 'stk-layer'; layer.setAttribute('aria-hidden', 'true'); $('#home').appendChild(layer);
    /* a real element over the sticker takes the pointer, so the views underneath never see presses on it */
    hit = document.createElement('a'); hit.className = 'stk-hit'; hit.href = '#about'; hit.setAttribute('aria-label', 'About Laura'); hit.draggable = false;
    $('#home').appendChild(hit);
    hit.addEventListener('pointermove', e => {
      stk.move(e.clientX, e.clientY);
      if(g && g.id === e.pointerId){ if(Math.hypot(e.clientX - g.cx, e.clientY - g.cy) > 4) g.moved = true; }
      else hit.classList.toggle('solid', stk.over(e.clientX, e.clientY));
    });
    hit.addEventListener('pointerleave', () => { if(!g) stk.leave(); });
    hit.addEventListener('pointerdown', e => {
      if(e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      stk.move(e.clientX, e.clientY);
      if(!stk.down(e.clientX, e.clientY)){ g = { id:e.pointerId, cx:e.clientX, cy:e.clientY, moved:false, miss:true }; return; }
      g = { id:e.pointerId, cx:e.clientX, cy:e.clientY, moved:false };
      hit.setPointerCapture(e.pointerId); hit.classList.add('grab');
    });
    const end = e => {
      if(!g || g.id !== e.pointerId) return;
      const { moved, miss } = g; g = null; stk.up(); hit.classList.remove('grab');
      if(hit.hasPointerCapture(e.pointerId)) hit.releasePointerCapture(e.pointerId);
      if(!moved && !miss && e.type === 'pointerup') go('#about');
    };
    hit.addEventListener('pointerup', end); hit.addEventListener('pointercancel', end);
    hit.addEventListener('click', e => e.preventDefault());
    hit.addEventListener('keydown', e => { if(e.key === 'Enter'){ e.preventDefault(); go('#about'); } });
    addEventListener('pointermove', e => { if(active() && e.target !== hit) stk.move(e.clientX, e.clientY); }, { passive:true });
  }
  function frame(now){
    const on = active(); STICKER_PTR.overlay = on;
    if(!layer) build();
    layer.hidden = hit.hidden = !on; if(!on) return;
    const stk = AB().stk, s = DATA.sticker[AB().hair()]; stk.setImages(s.open, s.closed);
    stk.setDraggable(false);
    stk.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 1.5));
    const a = anchor(); anchorOK = !!a;
    if(a) stk.anchor(a.x, a.y, a.w, a.h, a.angle);
    const op = stk.free ? 1 : a ? Math.max(0, Math.min(1, a.alpha)) : 0;
    layer.style.opacity = op; hit.style.visibility = op > 0.3 ? '' : 'hidden';
    stk.render(now);
    const d = stk.size();
    hit.style.width = d.w + 'px'; hit.style.height = d.h + 'px';
    hit.style.transform = `translate(${(d.x - d.w / 2).toFixed(1)}px,${(d.y - d.h / 2).toFixed(1)}px) rotate(${d.angle.toFixed(4)}rad) scale(${d.scale.toFixed(3)})`;
  }
  return { frame, reset:() => AB().stk.release() };
})();

/* the Get in Touch / Let's Talk poster on the design boards is a die-cut sticker of the LET'S TALK balloon letters.
   It behaves like the About sticker: the same peel shader curls the edge nearest the pointer and lifts it off the board */
let TALK_URL = null; const talkWait = [];
const TALK_STICKER = (() => {
  const W = 640, H = 800, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const stk = createStickerPeel({ y:0.5, widthFrac:0.84, heightFrac:0.84, rotate:-4, loose:true });
  stk.setDraggable(false);
  let ready = false;
  const sc = { w:W, h:H, move(x, y){ stk.move(x, y); }, leave(){ stk.leave(); }, onImage(f){ TALK_URL ? f(TALK_URL) : talkWait.push(f); },
    get cvPoster(){ if(ready){ const now = performance.now(); stk.resize(W, H, 1); stk.anchor(W / 2, H / 2, W, H, 0); c.clearRect(0, 0, W, H); c.drawImage(stk.render(now), 0, 0, W, H); } return cv; } };
  /* the sticker art: the balloon letters laid out as on the contact page, with a thick white die-cut edge, cropped tight */
  const parts = [...TALK.map(t => ['tk_' + t[0], t[1], t[2], t[3], t[7], t[6]]), ['tk_lets', 30.75, 13.2, 38.92, 0, 9]].sort((a, b) => a[5] - b[5]);
  const AW = 1200, AH = 1000, bw = 1100, bh = bw * 896 / 1200, ox = (AW - bw) / 2, oy = AH / 2 - bh * .43;
  let left = parts.length;
  const imgs = parts.map(k => { const im = new Image(); im.onload = im.onerror = () => { if(!--left) build(); }; im.src = DATA.eth[k[0]]; return im; });
  function build(){
    const mk = (w = AW, h = AH) => { const x = document.createElement('canvas'); x.width = w; x.height = h; return x; };
    const art = mk(), a = art.getContext('2d');
    parts.forEach((k, i) => { const im = imgs[i]; if(!im.naturalWidth) return; const w = bw * k[3] / 100, h = w * im.naturalHeight / im.naturalWidth, x = ox + bw * k[1] / 100, y = oy + bh * k[2] / 100;
      a.save(); a.translate(x + w / 2, y + h / 2); a.rotate(k[4] * Math.PI / 180); a.drawImage(im, -w / 2, -h / 2, w, h); a.restore(); });
    const mask = mk(), m = mask.getContext('2d'); m.drawImage(art, 0, 0); m.globalCompositeOperation = 'source-in'; m.fillStyle = '#fff'; m.fillRect(0, 0, AW, AH);
    const out = mk(), o = out.getContext('2d');
    [30, 20, 10].forEach(r => { for(let t = 0; t < 40; t++){ const g = t / 40 * Math.PI * 2; o.drawImage(mask, Math.cos(g) * r, Math.sin(g) * r); } });
    o.drawImage(art, 0, 0);
    /* crop to the sticker's own bounds so the peel works on the shape, not on empty space */
    const px = o.getImageData(0, 0, AW, AH).data; let l = AW, t = AH, r = 0, btm = 0;
    for(let y = 0; y < AH; y += 2) for(let x = 0; x < AW; x += 2) if(px[(y * AW + x) * 4 + 3] > 8){ if(x < l) l = x; if(x > r) r = x; if(y < t) t = y; if(y > btm) btm = y; }
    const cw = r - l + 8, ch = btm - t + 8, crop = mk(cw, ch); crop.getContext('2d').drawImage(out, -l + 4, -t + 4);
    const url = crop.toDataURL('image/png'); stk.setImages(url, url); ready = true; TALK_URL = url; talkWait.forEach(f => f(url)); talkWait.length = 0;
  }
  return sc;
})();
/* the Let's Talk poster is a sticker too: in the circular gallery it floats on its own layer like
   the About sticker, follows its slot, peels on hover, can be picked up and dropped anywhere, and a click opens the contact page */
const TALK_BLANK = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 80; return c; })();
const TSTK = (() => {
  let layer = null, hit = null, g = null, stk = null;
  const idx = () => HOME.findIndex(s => s.id === 'contact');
  const active = () => view === 'home' && homeMode === 'circular';
  function build(){
    stk = createStickerPeel({ y:0.5, widthFrac:1.08, heightFrac:0.94, rotate:-4, loose:true });
    TALK_STICKER.onImage(url => stk.setImages(url, url));
    layer = stk.canvas; layer.className = 'stk-layer stk-talk'; layer.setAttribute('aria-hidden', 'true'); $('#home').appendChild(layer);
    hit = document.createElement('a'); hit.className = 'stk-hit'; hit.href = '#contact'; hit.setAttribute('aria-label', 'Get in touch'); hit.draggable = false;
    $('#home').appendChild(hit);
    hit.addEventListener('pointermove', e => {
      stk.move(e.clientX, e.clientY);
      if(g && g.id === e.pointerId){ if(Math.hypot(e.clientX - g.cx, e.clientY - g.cy) > 4) g.moved = true; }
      else hit.classList.toggle('solid', stk.over(e.clientX, e.clientY));
    });
    hit.addEventListener('pointerleave', () => { if(!g) stk.leave(); });
    hit.addEventListener('pointerdown', e => {
      if(e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      stk.move(e.clientX, e.clientY);
      if(!stk.down(e.clientX, e.clientY)){ g = { id:e.pointerId, cx:e.clientX, cy:e.clientY, moved:false, miss:true }; return; }
      g = { id:e.pointerId, cx:e.clientX, cy:e.clientY, moved:false };
      hit.setPointerCapture(e.pointerId); hit.classList.add('grab');
    });
    const end = e => {
      if(!g || g.id !== e.pointerId) return;
      const { moved, miss } = g; g = null; stk.up(); hit.classList.remove('grab');
      if(hit.hasPointerCapture(e.pointerId)) hit.releasePointerCapture(e.pointerId);
      if(!moved && !miss && e.type === 'pointerup') go('#contact');
    };
    hit.addEventListener('pointerup', end); hit.addEventListener('pointercancel', end);
    hit.addEventListener('click', e => e.preventDefault());
    hit.addEventListener('keydown', e => { if(e.key === 'Enter'){ e.preventDefault(); go('#contact'); } });
    addEventListener('pointermove', e => { if(active() && e.target !== hit) stk.move(e.clientX, e.clientY); }, { passive:true });
  }
  function frame(now){
    const on = active();
    if(!layer){ if(!on) return; build(); }
    layer.hidden = hit.hidden = !on; if(!on) return;
    stk.setDraggable(false);
    stk.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 1.5));
    const a = cardAt(idx());
    if(a) stk.anchor(a.x, a.y, a.w, a.h, a.angle);
    const op = stk.free ? 1 : a ? Math.max(0, Math.min(1, a.alpha)) : 0;
    layer.style.opacity = op; hit.style.visibility = op > 0.3 ? '' : 'hidden';
    stk.render(now);
    const d = stk.size();
    hit.style.width = d.w + 'px'; hit.style.height = d.h + 'px';
    hit.style.transform = `translate(${(d.x - d.w / 2).toFixed(1)}px,${(d.y - d.h / 2).toFixed(1)}px) rotate(${d.angle.toFixed(4)}rad) scale(${d.scale.toFixed(3)})`;
  }
  return { frame, reset:() => stk && stk.release() };
})();

/* in the circular gallery and the horizontal scroller, Selected Works, Research and Experiments (Games in 3D) are
   the design board's folders: they ride along in their poster's slot; click to open, click a file to go to it */
let FILES = null, FILES3D = null;
/* Press, interviews & exhibitions: the same list as the About page, as a folder on the home page.
   Each article gets a small clipping card as its file picture; a click opens the article in a new tab */
const PRESS_COL = { Exhibition:'#2f9e7a', Talk:'#4a6cf0', Interview:'#8f6fe0', Feature:'#e0577a', Press:'#e0a32b', Podcast:'#1db954', Radio:'#d9481c', IMDb:'#f5c518' };
let PRESS_CACHE = null;
function pressCard(p){
  const W = 360, H = 450, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), col = PRESS_COL[p.kind] || '#e0a32b';
  g.fillStyle = '#fbf7f1'; g.fillRect(0, 0, W, H);
  /* three parts: the coloured kind band, the outlet as a big title, the headline as a readable subtitle */
  g.fillStyle = col; g.fillRect(0, 0, W, 112);
  g.fillStyle = p.kind === 'IMDb' ? '#1f1b1b' : '#fff'; g.font = '800 36px Inter, Arial, sans-serif'; g.fillText(p.kind === 'IMDb' ? 'CREDITS' : p.kind.toUpperCase(), 28, 70);
  g.font = '600 19px Inter, Arial, sans-serif'; g.textAlign = 'right'; g.fillText(p.date, W - 26, 68); g.textAlign = 'left';
  const wrap = (t, x, y, maxW, lh, maxL) => { const words = t.split(' '); const lines = []; let line = '';
    words.forEach(w => { const tt = line ? line + ' ' + w : w; if(g.measureText(tt).width > maxW && line){ lines.push(line); line = w; } else line = tt; });
    if(line) lines.push(line);
    const out = lines.slice(0, maxL); if(lines.length > maxL) out[maxL - 1] = out[maxL - 1].replace(/\s*\S*$/, '') + '…';
    out.forEach((l, k) => g.fillText(l, x, y + k * lh)); return y + out.length * lh; };
  g.fillStyle = '#1f1b1b'; g.font = '800 46px Inter, Arial, sans-serif';
  let y = wrap(p.outlet, 28, 178, W - 56, 52, 2);
  g.fillStyle = col; g.fillRect(28, y - 22, 56, 5);
  g.fillStyle = '#3a3331'; g.font = '600 29px Inter, Arial, sans-serif';
  wrap(p.title, 28, y + 24, W - 56, 37, H - y - 40 > 37 * 5 ? 5 : 4);
  return c.toDataURL('image/png');
}
/* the folder holds the press coverage and interviews (not the exhibition), plus the IMDb credits, laid out in rows of 4 */
const PRESS_IMDB = { kind:'IMDb', outlet:'IMDb Credits', title:'Laura Londoño', date:'', href:'https://www.imdb.com/name/nm14965233/' };
const PRESS_FILES = () => PRESS_CACHE || (PRESS_CACHE = [...ABOUT_MORE.press.filter(p => p.href && p.kind !== 'Exhibition'), PRESS_IMDB].map(p => ({
  title:p.date ? `${p.outlet}, ${p.kind} · ${p.date}` : p.outlet, image:pressCard(p), href:p.href, color:PRESS_COL[p.kind] || '#e0a32b', grid:4,
  file:p.outlet.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.url' })));
/* the side menu on a project page lists exactly what the home folder holding that page lists */
function folderOf(href){
  const ids = pfKey === '3d' ? ['characters', 'assets', 'anim', 'games'] : ['works', 'research', 'experiments'], get = pfKey === '3d' ? FILES3D : FILES;
  if(!get) return null;
  for(const id of ids){ const l = get(id) || []; if(l.some(f => f.href === href)) return l.every(f => f.image) ? l : null; }
  return null;
}
const folderPool = (href, on) => { const l = folderOf(href); return l && l.map(f => { const k = f.title.lastIndexOf(', ');
  return { href:f.href, title:k > 0 ? f.title.slice(0, k) : f.title, sub:k > 0 ? f.title.slice(k + 2) : '', color:f.color, img:f.image, cover:f.image, on:f.href === (on || href) }; }); };
const boardFile = x => window.BOARD_OPTS && window.BOARD_OPTS.onFile(x);
const FOLD = (() => {
  const IDS = () => pfKey === '3d' ? ['characters', 'assets', 'anim', 'games', 'press'] : ['works', 'research', 'experiments', 'press'];
  let host = null, list = [], builtFor = '';
  function build(){
    if(!host){ host = document.createElement('div'); host.className = 'fd-layer'; $('#home').appendChild(host); }
    host.innerHTML = ''; builtFor = pfKey;
    list = IDS().map(id => {
      const i = HSLOT.findIndex(s => s.id === id), S = HSLOT[i];
      const wrap = document.createElement('div'); wrap.className = 'fd-float'; wrap.tabIndex = 0; wrap.style.visibility = 'hidden';
      const name = S.name;
      wrap.setAttribute('role', 'group'); wrap.setAttribute('aria-label', `${name} folder. Press Enter to open it.`);
      const inner = document.createElement('div'); wrap.appendChild(inner); host.appendChild(wrap);
      const f = createFolder(inner, { label:name, color:pfKey === '3d' ? HOME3D[i].color : { works:'#8f6fe0', research:'#4a6cf0', experiments:'#2f9e7a', press:'#e0a32b' }[id], size:1, items:pfKey === '3d' ? (FILES3D ? FILES3D(id) : []) : FILES ? FILES(id) : [],
        onItemClick:x => { f.setOpen(false); boardFile(x); }, onOpenChange:v => wrap.classList.toggle('open', v) });
      wrap.addEventListener('pointerdown', e => e.stopPropagation());
      wrap.addEventListener('click', e => { e.stopPropagation(); f.press(e.target); });
      wrap.addEventListener('keydown', e => { if(e.key === 'Enter' && e.target === wrap){ e.preventDefault(); f.setOpen(!f.isOpen()); } if(e.key === 'Escape') f.setOpen(false); });
      return { id, i, wrap, f, shown:false, at:null };
    });
  }
  function frame(){
    const on = view === 'home' && homeMode === 'circular';
    if(!on){ if(host) host.hidden = true; list.forEach(o => o.f.setOpen(false)); return; }
    if(!host || builtFor !== pfKey) build();
    host.hidden = false;
    list.forEach(o => {
      const a = cardAt(o.i);
      if(!a || a.alpha < 0.3){ if(o.shown){ o.wrap.style.visibility = 'hidden'; o.f.setOpen(false); o.shown = false; } return; }
      if(!o.shown){ o.wrap.style.visibility = ''; o.shown = true; o.f.intro(); }
      const s = Math.min(a.w * 0.92 / 224, a.h * 0.62 / 196);
      if(o.f.isOpen() && o.at && Math.hypot(a.x - o.at.x, a.y - o.at.y) > 40) o.f.setOpen(false);
      if(!o.f.isOpen()) o.at = { x:a.x, y:a.y };
      o.wrap.style.transform = `translate(${(a.x - 112).toFixed(1)}px,${(a.y - 98 + a.h * 0.08).toFixed(1)}px) rotate(${(a.angle || 0).toFixed(4)}rad) scale(${s.toFixed(4)})`;
    });
  }
  return { frame };
})();

/* The circular gallery without WebGL: the same curved row of posters and labels, drawn with plain elements and
   CSS transforms. Drag, scroll, arrow keys and clicks behave like the WebGL version, and it answers the same calls. */
function createCssGallery(container, options){
  const s = Object.assign({ items:[], bend:3, itemSize:1, itemAspect:0.78, gap:0.26, textColor:'#8d7f7d', label:'Image gallery', onOpen:null, onActiveChange:null }, options);
  const n = s.items.length, wrapN = v => ((v % n) + n) % n;
  const root = document.createElement('div'); root.className = 'cssg'; root.setAttribute('role', 'group'); root.setAttribute('aria-label', s.label);
  const cards = s.items.map((it, i) => {
    const el = document.createElement('button'); el.type = 'button'; el.className = 'cssg-card';
    el.setAttribute('aria-label', `${it.alt || it.text}, ${i + 1} of ${n}`);
    const cv = document.createElement('canvas'); cv.className = 'cssg-pic'; cv.setAttribute('aria-hidden', 'true');
    const lb = document.createElement('span'); lb.className = 'cssg-label'; lb.style.color = s.textColor; lb.setAttribute('aria-hidden', 'true');
    el.append(cv, lb); root.appendChild(el);
    el.addEventListener('click', e => { if(moved > 6) return; e.preventDefault(); if(i === wrapN(Math.round(pos))) s.onOpen && s.onOpen(i); else goTo(i); });
    return { el, cv, lb, it, x:0, y:0, w:0, h:0, angle:0, alpha:1 };
  });
  container.appendChild(root);
  const paint = () => cards.forEach(c => {
    const src = c.it.canvas; c.lb.textContent = c.it.text || '';
    c.cv.style.visibility = c.it.hide ? 'hidden' : '';
    if(!src || !src.width) return;
    if(c.cv.width !== src.width || c.cv.height !== src.height){ c.cv.width = src.width; c.cv.height = src.height; }
    const g = c.cv.getContext('2d'); g.clearRect(0, 0, c.cv.width, c.cv.height); try{ g.drawImage(src, 0, 0); }catch(e){}
  });
  let pos = 0, target = 0, raf = 0, paused = false, active = -1, moved = 0;
  const geo = () => {
    const r = container.getBoundingClientRect(), H = r.height || innerHeight * 0.7, W = r.width || innerWidth;
    const h = Math.min(H * 0.5, W * 0.62 / s.itemAspect, W < 760 ? W * 0.9 / s.itemAspect : W * 0.26 / s.itemAspect) * s.itemSize;
    const w = h * s.itemAspect; return { W, H, w, h, spacing:w * (1 + s.gap), R:W * (1.4 + 3 / Math.max(.5, s.bend)) };
  };
  const layout = () => {
    const g = geo();
    cards.forEach((c, i) => {
      let d = i - pos; d = d - Math.round(d / n) * n;
      const x = d * g.spacing, angle = Math.asin(Math.max(-0.9, Math.min(0.9, x / g.R))), y = g.R - Math.sqrt(Math.max(0, g.R * g.R - x * x));
      const edge = Math.abs(x) / (g.W / 2), alpha = Math.max(0, Math.min(1, (1.25 - edge) / 0.35));
      Object.assign(c, { x, y, w:g.w, h:g.h, angle, alpha });
      c.el.style.width = g.w + 'px'; c.el.style.height = g.h + 'px';
      c.el.style.transform = `translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${angle.toFixed(4)}rad)`;
      c.el.style.opacity = alpha.toFixed(3); c.el.style.zIndex = String(100 - Math.round(Math.abs(d) * 10));
      c.el.tabIndex = Math.abs(d) < 0.5 ? 0 : -1; c.el.style.pointerEvents = alpha < 0.2 ? 'none' : '';
      c.lb.style.fontSize = Math.max(16, g.h * 0.075) + 'px';
    });
    const a = wrapN(Math.round(pos)); if(a !== active){ active = a; s.onActiveChange && s.onActiveChange(a); }
  };
  const tick = () => { raf = 0; pos += (target - pos) * 0.16; if(Math.abs(target - pos) < 0.001) pos = target; layout(); if(pos !== target && !paused) raf = requestAnimationFrame(tick); };
  const wake = () => { if(!raf && !paused) raf = requestAnimationFrame(tick); };
  const goTo = i => { let d = i - wrapN(target); d = d - Math.round(d / n) * n; target = Math.round(target) + d; wake(); };
  root.addEventListener('wheel', e => { if(paused) return; e.preventDefault(); target += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / 400; clearTimeout(root._snap); root._snap = setTimeout(() => { target = Math.round(target); wake(); }, 140); wake(); }, { passive:false });
  let dragX = null, start = 0;
  root.addEventListener('pointerdown', e => { dragX = e.clientX; start = target; moved = 0; });
  addEventListener('pointermove', e => { if(dragX === null) return; const dx = e.clientX - dragX; moved = Math.max(moved, Math.abs(dx)); target = start - dx / geo().spacing; wake(); });
  addEventListener('pointerup', () => { if(dragX === null) return; dragX = null; target = Math.round(target); wake(); });
  addEventListener('resize', () => layout());
  paint(); layout();
  return {
    wake,
    pause: b => { paused = b; root.hidden = !!b; if(!b){ paint(); layout(); } },
    focus: i => goTo(i),
    step: k => { target = Math.round(target) + k; wake(); },
    activeIndex: () => wrapN(Math.round(target)),
    contains: el => root.contains(el),
    cardRect: index => {
      const r = container.getBoundingClientRect(); let best = null;
      cards.forEach((c, i) => { if(i === index) best = c; });
      return best && { x:r.left + r.width / 2 + best.x, y:r.top + r.height / 2 + best.y, w:best.w, h:best.h, angle:best.angle, alpha:best.alpha };
    }
  };
}

function initHome(){
  posterize();
  const galleryOpts = {
    items: HSLOT.map(sl => ({ canvas:HOME[sl.i].id === 'contact' ? TALK_BLANK : sl.scene.cvPoster, get text(){ return sl.label; }, get alt(){ return sl.name; }, get clear(){ return sl.clear; }, get hide(){ return sl.hide; } })),
    live: true,
    label: 'LOLO sections',
    bend: 3,
    itemSize: innerWidth < 760 ? 0.78 : 0.92,
    itemAspect: POSTER.w / POSTER.h,
    gap: 0.18,
    borderRadius: 0.035,
    wave: 1.2,
    fadeEdges: 0.08,
    shadow: 0.22,
    textColor: '#8d7f7d',
    font: '700 30px Inter',
    onOpen: i => go(HSLOT[i].link),
    onActiveChange: i => { if(homeMode === 'circular') setCount(i); },
    onCardPointer: (i, u, v) => HOME.forEach((s, j) => {
      if(i === j) s.scene.move(u * s.scene.w, v * s.scene.h);
      else if(s.scene.p.in) s.scene.leave();
    })
  };
  gallery = createCircularGallery($('#stage'), galleryOpts) || createCssGallery($('#stage'), galleryOpts);
  const boardOpts = window.BOARD_OPTS = {
    items: SECTIONS.map(s => ({ scene:s.id === 'contact' ? TALK_STICKER : s.scene, name:s.name, num:SECTIONS.indexOf(s) + 1, get kind(){ return s.kind; }, link:'#' + s.id, id:s.id, sticker:s.id === 'about' || s.id === 'contact', folder:['works', 'research', 'experiments', 'press'].includes(s.id), folderColor:{ research:'#4a6cf0', experiments:'#2f9e7a', press:'#e0a32b' }[s.id] || '#8f6fe0' })),
    files: id => {
      if(id === 'press') return PRESS_FILES();
      if(id === 'research'){
        /* the same research, in the same order, as the side menu on a research page */
        const IMG = { colombianness:'art/research/colombianness-btn.webp', 'radio-drama':'art/research/radio-btn.webp', horroroid:'art/research/horroroid-btn.webp' };
        return RESEARCH.map(r => ({ title:`${r.title}, ${r.kind}`, image:IMG[r.slug] || r.cover(), href:'#' + r.slug, color:r.color, file:r.slug + (r.locked ? '.lock' : '.pdf') }));
      }
      if(id === 'experiments') return SS_FILES(pfKey === '3d' ? '3d' : 'ux');
      if(id !== 'works') return [];
      if(pfKey === '3d') return ART3D.map(a => ({ title:`${a.title}, ${a.kind}`, image:a.img || EXP_IC, href:a.href || '#3d-work', color:a.color, file:a.key + '.ma' }));
      return PF().ids.map(k => ({ title:P[k].title, image:(PJ_LOGO[P[k].slug] || (() => P[k].cover))(), href:'#' + P[k].slug, color:P[k].color, file:P[k].slug + (pfKey === '3d' ? '.blend' : '.fig') }));
    },
    onFile: f => { if(f.cat) window.__ssJump = f.cat; if(/^https?:/.test(f.href)) window.open(f.href, '_blank', 'noopener'); else if(P.some(p => '#' + p.slug === f.href)) boardToProject(f.href); else go(f.href); },
    label: 'Design board with the six sections as artboards',
    active: () => view === 'home' && homeMode === 'board',
    role: () => PF().title,
    onOpen: i => go(board.items[i].link),
    onSelect: i => { setCount(board.items[i].num - 1); const pt = SECTIONS[0].scene.pt; pt && pt.mood && pt.mood('grin', 900); }
  };
  board = createBoard($('#board'), boardOpts);
  FILES = boardOpts.files;
  /* the 3D portfolio's board: the same simple design board as UX, dark, with one folder per category and Let's Talk */
  const CT = SECTIONS.find(s => s.id === 'contact');
  const a3file = x => ({ title:`${x.title}, ${x.kind}`, image:x.thumb || x.img || EXP_IC, href:x.page || '#3d-work', color:x.color, file:x.key + '.ma' });
  const B3 = [
    { id:'about', name:'About', kind:'interactive character', link:'#about', scene:SECTIONS.find(s => s.id === 'about').scene, sticker:true },
    { id:'characters', name:'Characters', kind:'stylized & realistic', link:A3_FIRST('characters'), folder:true, folderColor:'#8f6fe0' },
    { id:'assets', name:'Assets', kind:'hard surface & props', link:A3_FIRST('assets'), folder:true, folderColor:'#4a6cf0' },
    { id:'anim', name:'Animation', kind:'3D & motion', link:'#3d-barbie', folder:true, folderColor:'#e0577a' },
    { id:'games', name:'Games', kind:'game art & design', link:GAMES.length ? '#' + GAMES[0].slug : '#games', folder:true, folderColor:'#2f9e7a' },
    { id:'samples', name:'Student Samples', kind:'student projects', link:'#student-samples', folder:true, folderColor:'#14a3a8' },
    { id:'press', name:'Press', kind:'interviews & exhibitions', link:'#about', folder:true, folderColor:'#e0a32b' },
    { id:'contact', name:'Let’s Talk', kind:'inflatable type', link:'#contact', scene:TALK_STICKER, sticker:true }
  ].map((it, k) => Object.assign({ num:k + 1 }, it));
  FILES3D = id => id === 'characters' || id === 'assets' ? ART3D.filter(x => MY_GROUP(x) === id).map(a3file)
      : id === 'anim' ? ART3D.filter(x => MY_GROUP(x) === 'anim').map(a3file)
      : id === 'press' ? PRESS_FILES()
      : id === 'samples' ? SS_FILES('3d')
      : id === 'games' ? GAMES.map(g => { const p = P.find(z => z.slug === g.slug) || {}; return { title:`${g.title}, ${g.kind}`, image:g.src, href:'#' + g.slug, color:g.color, file:g.slug + '.' + g.ext }; }) : [];
  maya = createBoard($('#maya'), Object.assign({}, boardOpts, {
    items:B3, storeKey:'lolo-board3d-v3', doc:'lolo-3d-portfolio.ma', docTag:'M',
    stickies:['Hi! I’m Lolo. Click a folder to open it, then pick a piece →', 'Drag the folders around, leave me a note, doodle. I won’t mind.', 'start here ↓'],
    label:'3D design board with Characters, Assets, Animation, Games, Student Samples and Let’s Talk',
    files:FILES3D,
    onOpen:i => go(B3[i].link),
    onSelect:() => { const pt = SECTIONS[0].scene.pt; pt && pt.mood && pt.mood('grin', 900); }
  }));
  let saved = null;
  try{ saved = localStorage.getItem('lolo-view'); }catch(e){}
  if(!gallery){ const vc = $('#viewCircular'); if(vc) vc.disabled = true; saved = 'board'; }
  homeMode = 'board';
  viewG = createGooeyNav($('#viewMount'), {
    tag:'div', label:'Gallery view', pressed:true, theme:'light', size:'sm', className:'view-gooey',
    color:'#1f1b1b', colors:['#1f1b1b', '#3552d6'],
    active:MODES.indexOf(homeMode),
    items:[
      { id:'viewCircular', label:'circular', title:'circular', icon:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 11.5Q8 3 14.5 11.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="3" cy="9.6" r="1.6" fill="currentColor"/><circle cx="8" cy="6.6" r="1.6" fill="currentColor"/><circle cx="13" cy="9.6" r="1.6" fill="currentColor"/></svg>' },
      { id:'viewBoard', label:'design board', title:'design board', icon:'<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1" y="1.5" width="14" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="3.4" y="4" width="4" height="5" rx=".6" fill="currentColor"/><path d="M9.2 6.2l4.4 2.6-2 .5 1 1.9-.8.4-1-1.9-1.6 1.3z" fill="currentColor"/></svg>' },
    ],
    onSelect: i => setHomeMode(MODES[i])
  });
  syncSwitch();

  addEventListener('keydown', e => {
    if(view !== 'home' || homeMode !== 'circular' || !gallery || gallery.contains(document.activeElement)) return;
    if(e.target.closest && e.target.closest('input,textarea,button,a,[tabindex]')) return;
    if(e.key === 'ArrowRight' || e.key === 'ArrowDown'){ e.preventDefault(); gallery.step(1); }
    if(e.key === 'ArrowLeft' || e.key === 'ArrowUp'){ e.preventDefault(); gallery.step(-1); }
    if(e.key === 'Enter') go(HSLOT[gallery.activeIndex()].link);
  });
}
function syncSwitch(){
  viewG && viewG.set(MODES.indexOf(homeMode));
  $('#stage').hidden = homeMode !== 'circular';
  $('#board').hidden = homeMode !== 'board' || pfKey === '3d';
  $('#maya').hidden = homeMode !== 'board' || pfKey !== '3d';
  $('#home').classList.toggle('is-board', homeMode === 'board');
  syncTone();
  $('#hint').textContent = homeMode === 'circular' ? 'drag or scroll · click the center poster to enter'
    : pfKey === '3d' ? 'click a folder to open it · scroll to pan · ctrl + scroll to zoom' : 'scroll to pan · ctrl + scroll to zoom · double-click an artboard to enter';
}
function setHomeMode(m){
  if(m === homeMode || (m === 'circular' && !gallery)){ viewG && viewG.set(MODES.indexOf(homeMode)); return; }
  homeMode = m;
  try{ localStorage.setItem('lolo-view', m); }catch(e){}
  syncSwitch();
  if(view === 'home') applyHome();
}
function applyHome(){
  STK.reset(); TSTK.reset();
  if(homeMode === 'circular' && gallery){
    posterize();
    SECTIONS.forEach(s => s.scene.free('live'));
    gallery.pause(false);
    setCount(gallery.activeIndex());
  } else if(homeMode === 'board'){
    gallery && gallery.pause(true);
    posterize();
    SECTIONS.forEach(s => s.scene.free('live'));
    charTip = 0; showCharTip(true);
    TOUR.maybe();
    requestAnimationFrame(() => { activeBoard().attach(); boardPortrait(); });
  }
}

/* on the design board, the line under the views is a tiny tutorial for playing with Lolo: one short step at a time, on a loop */
const CHAR_TIPS = ['Poke Lolo to say hi ✦', 'Poke her hair', 'Poke her clothes', 'Drag her around', 'Touch her nose', 'Touch her mouth', 'Move the mouse around her'];
let charTip = 0;
function showCharTip(now){
  const el = $('#count'); if(!el) return;
  const set = () => { el.textContent = `${charTip + 1}. ${CHAR_TIPS[charTip]}`; el.classList.remove('ct-fade'); };
  if(now) return set();
  el.classList.add('ct-fade'); setTimeout(set, 260);
}
setInterval(() => { if(document.hidden || view !== 'home' || homeMode !== 'board') return; charTip = (charTip + 1) % CHAR_TIPS.length; showCharTip(); }, 4000);

const EXP_IC = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#14112b"/><g fill="none" stroke-width="3" stroke-linecap="round"><path d="M6 40C20 18 40 18 58 30" stroke="#ef476f"/><path d="M6 46C22 26 42 28 58 38" stroke="#ffd166"/><path d="M6 34C18 14 38 12 58 22" stroke="#06d6a0"/><path d="M8 52C24 36 44 38 58 46" stroke="#5c7cfa"/></g></svg>');

/* ================= LAURA'S CHARACTER ================= */
/* her 3D renders: three looks (hairstyles), each a body plus one face patch per expression, all aligned */
(() => {
  const C = DATA.lolo, NAMES = { buns:'Space buns', curls:'Big curls', headband:'Headband', jacket:'Puffer jacket', olive:'Olive jacket', pink:'Pink sweater' };
  const toast = (msg, ms) => { const t = $('#toast'); if(!t) return; t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); };
  const img = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  let saved = 0;
  try{ saved = Math.max(0, C.looks.findIndex(l => l.id === localStorage.getItem('lolo-look'))); }catch(e){}
  /* the saved look decodes first so she appears right away; the others follow */
  const order = [saved, ...C.looks.map((_, i) => i).filter(i => i !== saved)];
  const looks = [];
  (async () => {
    for(const i of order){
      const l = C.looks[i], base = await img(l.base), patches = {};
      await Promise.all(Object.entries(l.patches).map(async ([k, [src, x, y]]) => { const im = await img(src); if(im) patches[k] = [im, x, y]; }));
      if(base) looks[i] = { id:l.id, hair:l.hair, outfit:l.outfit, base, patches };
      if(i === saved && looks[i]) start();
      /* the other looks wait until the page has settled, so the first visit loads only what it shows */
      if(i === saved) await new Promise(r => setTimeout(r, 5000));
    }
  })();
  let shown = false;
  function start(){
    const pt = SECTIONS[0].scene.pt;
    if(!pt.setCharacter) return;
    pt.onLook = (i, id) => {
      try{ localStorage.setItem('lolo-look', id); }catch(e){}
      if(!shown) return;
      const l = C.looks[i]; toast(`${NAMES[l.hair]} \u00b7 ${NAMES[l.outfit]}`, 1700);
    };
    pt.onNote = z => {
      const l = C.looks[pt.look()];
      toast(z === 'hair' ? `The ${NAMES[l.outfit].toLowerCase()} comes with ${NAMES[l.hair].toLowerCase()} only` : 'More outfits are on the way', 2200);
    };
    /* the looks array fills in as the other hairstyles decode */
    pt.setCharacter({ size:C.size, layout:C.layout, looks }, saved);
    shown = true;
  }
})();

/* ================= ABOUT PAGE CHARACTER ================= */
/* The living portrait's own WebGL canvas sits in the About page; her eyes follow the pointer anywhere on the page
   and she can be grabbed wherever her picture is solid. */
/* without WebGL she can't move, so her rendered picture stands in (the look the visitor last picked) */
function charStill(){
  const C = DATA.lolo; let i = 0;
  try{ i = Math.max(0, C.looks.findIndex(l => l.id === localStorage.getItem('lolo-look'))); }catch(e){}
  return C.looks[i].base;
}
function showStill(host, alt){
  if(!host || host.querySelector('img.char-still')) return;
  const im = new Image(); im.className = 'char-still'; im.alt = alt; im.decoding = 'async'; im.src = charStill(); host.prepend(im);
}
const aboutChar = { pt:null };
function aboutPortrait(){
  const pt = aboutChar.pt = aboutChar.pt || (SECTIONS[0].scene.pt);
  const cv = pt.canvas;
  if(!pt.ok){
    /* no WebGL: show her resting picture instead */
    if(cv.parentNode === $('#mascot')) cv.remove();
    showStill($('#mascot'), "Laura's 3D character: curly brown hair, white puffer jacket and colourful sneakers");
    return pt;
  }
  if(cv.parentNode !== $('#mascot')){
    cv.removeAttribute('style'); cv.className = 'portrait-gl';
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', "Laura's 3D character: curly brown hair, white puffer jacket and colourful sneakers. She leans toward your pointer; poke her or grab and stretch her.");
    $('#mascot').prepend(cv);
  }
  return pt;
}
/* the same living portrait stands in the design board's character card */
const boardChar = { pt:null };
/* opening a project from the board: the character card slides away, the file tucks back into its folder,
   and the board itself shrinks into the project page's side rail before the page appears */
let morphing = false;
/* keep the nav's little sticker in step with the hairstyle picked for the character */
function syncNavSticker(){
  const im = document.querySelector('.nav-sticker'); if(!im) return;
  const src = DATA.sticker[SECTIONS[0].scene.hair()].open; if(im.getAttribute('src') !== src) im.src = src;
}
setInterval(syncNavSticker, 1500);
function boardToProject(href){
  const root = pfKey === '3d' ? $('#maya') : $('#board'), ab = activeBoard();
  if(view !== 'home' || homeMode !== 'board' || root.hidden || morphing || matchMedia('(prefers-reduced-motion: reduce)').matches){ go(href); return; }
  morphing = true;
  const canvas = root.querySelector('.bd-canvas'), r = canvas.getBoundingClientRect();
  /* timings: exits speed up, arrivals settle, each step overlaps the last (about 0.75 s in all) */
  const CARD = 320, FADE = 160, SLIDE_AT = 160, SLIDE = 420, PAGE_AT = 450;
  const ch = root.querySelector('.bd-char'), cr = ch.getBoundingClientRect();
  root.classList.remove('bd-enter');
  const slide = ch.animate([{ transform:'none' }, { transform:`translateX(${-(cr.right + 80)}px) rotate(-5deg)` }], { duration:CARD, easing:'cubic-bezier(.55,0,.8,.2)', fill:'forwards' });
  ab.leave && ab.leave(); root.classList.add('bd-leaving');
  const W = innerWidth, H = innerHeight, phone = W <= 760;
  const pw = Math.max(150, Math.min(190, W * 0.13));
  const t = phone ? { l:10, t:H - 114, w:W - 20, h:104, br:24 } : { l:W - 20 - pw, t:84, w:pw, h:H - 104, br:30 };
  const ov = document.createElement('div'); ov.className = 'pj-morph' + (pfKey === '3d' ? ' dark' : '');
  ov.setAttribute('aria-hidden', 'true');
  Object.assign(ov.style, { left:r.left + 'px', top:r.top + 'px', width:r.width + 'px', height:r.height + 'px', opacity:0 });
  /* the stand-in sits under the views, so the project page's real menu is drawn over it as it fades in */
  document.body.prepend(ov);
  const box = x => ({ left:x.l + 'px', top:x.t + 'px', width:x.w + 'px', height:x.h + 'px', borderRadius:x.br + 'px', opacity:1 });
  const from = { l:r.left, t:r.top, w:r.width, h:r.height, br:pfKey === '3d' ? 14 : 26 };
  /* the empty paper takes over from the real board once its contents have faded, then slides right into the menu's spot */
  const to = phone ? t : { l:t.l, t:t.t, w:from.w, h:t.h, br:t.br };
  setTimeout(() => { ov.style.opacity = 1; }, FADE);
  const a = ov.animate([box(from), box(to)], { duration:SLIDE, delay:SLIDE_AT, easing:'cubic-bezier(.22,1,.36,1)', fill:'forwards' });
  /* the project page starts arriving before the paper has quite landed */
  setTimeout(() => {
    document.body.classList.add('pj-quick');
    go(href);
    const pj = $('#project'); pj.classList.add('pj-arrive');
    setTimeout(() => { pj.classList.remove('pj-arrive'); document.body.classList.remove('pj-quick'); root.classList.remove('bd-leaving'); slide.cancel(); }, 1100);
  }, PAGE_AT);
  /* no fade-out: the real menu is drawn on the same paper, so the stand-in simply goes once the page is in */
  a.onfinish = () => { ov.style.width = to.w === from.w ? t.w + 'px' : ov.style.width; setTimeout(() => { ov.remove(); morphing = false; }, 200); };
}
const activeBoard = () => pfKey === '3d' ? maya : board;
/* the home page goes dark with the 3D viewport */
function syncTone(){ const dark = view === 'home' && homeMode === 'board' && pfKey === '3d'; document.body.classList.toggle('maya-on', dark); if(view === 'home' || view === 'about' || view === 'project') document.body.dataset.tone = pfKey === '3d' ? 'dark' : 'light'; }
function boardPortrait(){
  const pt = boardChar.pt = SECTIONS[0].scene.pt, host = activeBoard().mascot;
  if(!pt) return;
  pt.onFail = () => { boardPortrait(); if($('#mascot') && pt.canvas.parentNode === $('#mascot')) aboutPortrait(); };
  if(!pt.ok){
    if(pt.canvas.parentNode === host) pt.canvas.remove();
    showStill(host, "Laura's 3D character");
    return;
  }
  if(pt.canvas.parentNode !== host){
    pt.canvas.removeAttribute('style'); pt.canvas.className = 'portrait-gl';
    pt.canvas.setAttribute('role', 'img');
    pt.canvas.setAttribute('aria-label', "Laura's 3D character. She follows your pointer; poke her or grab and stretch her.");
    host.prepend(pt.canvas);
  }
}
const homeSec = $('#home');
let boardDown = false, boardLast = null;
homeSec.addEventListener('pointermove', e => {
  if(view !== 'home' || homeMode !== 'board' || !boardChar.pt || !boardChar.pt.ok) return;
  const pt = boardChar.pt, [u, v, Z] = pt.toUv(e.clientX, e.clientY);
  const du = boardLast ? (e.clientX - boardLast[0]) / Z : 0, dv = boardLast ? (e.clientY - boardLast[1]) / Z : 0;
  boardLast = [e.clientX, e.clientY];
  pt.move(u, v, du, dv);
  if(board && e.target.closest('.bd-char')) activeBoard().char.style.cursor = pt.cursor();
});
[$('#board'), $('#maya')].forEach(boardEl => boardEl.addEventListener('pointerdown', e => {
  const ch = e.target.closest('.bd-char');
  if(!ch || e.button !== 0 || !boardChar.pt || !boardChar.pt.ok) return;
  const [u, v] = boardChar.pt.toUv(e.clientX, e.clientY);
  if(boardChar.pt.down(u, v)){ boardDown = true; ch.setPointerCapture(e.pointerId); ch.style.cursor = 'grabbing'; e.preventDefault(); }
}));
const boardUp = () => { if(!boardDown) return; boardDown = false; boardChar.pt.up(); activeBoard().char.style.cursor = boardChar.pt.cursor(); };
[$('#board'), $('#maya')].forEach(el => { el.addEventListener('pointerup', boardUp); el.addEventListener('pointercancel', boardUp); });

const aboutSec = $('#about');
let aboutDown = false, aboutLast = null;
addEventListener('pointermove', e => {
  if(view !== 'about' || !aboutChar.pt) return;
  const pt = aboutChar.pt, [u, v, Z] = pt.toUv(e.clientX, e.clientY);
  const du = aboutLast ? (e.clientX - aboutLast[0]) / Z : 0, dv = aboutLast ? (e.clientY - aboutLast[1]) / Z : 0;
  aboutLast = [e.clientX, e.clientY];
  pt.move(u, v, du, dv);
  aboutSec.style.cursor = pt.cursor();
});
document.documentElement.addEventListener('pointerleave', () => { aboutLast = null; aboutChar.pt && aboutChar.pt.leave(); });
aboutSec.addEventListener('pointerdown', e => {
  if(e.button !== 0 || !aboutChar.pt || e.target.closest('a,button')) return;
  const [u, v] = aboutChar.pt.toUv(e.clientX, e.clientY);
  if(aboutChar.pt.down(u, v)){ aboutDown = true; aboutSec.setPointerCapture(e.pointerId); aboutSec.style.cursor = 'grabbing'; e.preventDefault(); }
});
const aboutUp = () => { if(!aboutDown) return; aboutDown = false; aboutChar.pt.up(); aboutSec.style.cursor = aboutChar.pt.cursor(); };
aboutSec.addEventListener('pointerup', aboutUp);
aboutSec.addEventListener('pointercancel', aboutUp);
aboutSec.addEventListener('scroll', () => aboutChar.pt && aboutChar.pt.scrolled(), { passive:true });
/* on larger screens the About page reads sideways: the wheel scrolls it horizontally, a line shows how far along you are */
const aboutWide = matchMedia('(min-width:901px) and (min-height:560px)');
aboutSec.addEventListener('wheel', e => {
  if(!aboutWide.matches || e.ctrlKey) return;
  if(e.target.closest('.ar-ticks')) return;
  { const v = e.target.closest('.animated-list__viewport'); if(v && v.scrollHeight > v.clientHeight + 1){ const d = e.deltaY; if((d > 0 && v.scrollTop + v.clientHeight < v.scrollHeight - 1) || (d < 0 && v.scrollTop > 0)) return; } }
  const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
  if(Math.abs(dy) <= Math.abs(e.deltaX)) return;
  e.preventDefault();
  aboutSec.scrollLeft += dy;
}, { passive:false });
const abProg = $('#abProg');
const aboutProgress = () => { const m = aboutSec.scrollWidth - aboutSec.clientWidth; abProg.style.width = (m > 0 ? aboutSec.scrollLeft / m * 100 : 0) + '%'; };
aboutSec.addEventListener('scroll', aboutProgress, { passive:true });
addEventListener('resize', aboutProgress);
document.querySelectorAll('#about .contact, .main-gooey a[href="#contact"]').forEach(b => {
  b.addEventListener('pointerenter', () => aboutChar.pt && aboutChar.pt.mood('hearts', 1e7));
  b.addEventListener('pointerleave', () => aboutChar.pt && aboutChar.pt.mood('grin', 700));
});

/* ================= HEADER ================= */
const menuBtn = $('#menuBtn'), nav = $('#nav');
const NAV = ['about', 'characters', 'works', 'research', 'experiments', 'samples', 'contact'];
/* the first piece of a 3D category: its own page, or its project page (Zarina) */
const A3_FIRST = g => { const x = ART3D.find(z => MY_GROUP(z) === g); return x ? '#' + (x.project || '3d-' + x.key) : '#3d-' + g; };
navG = createGooeyNav($('#navMount'), {
  label:'Main', theme:'light', size:'sm', className:'main-gooey', color:'#1f1b1b',
  colors:['#1f1b1b', '#ff9a1f', '#ef476f', '#3bceac'], active:-1,
  items:[{ label:'About', href:'#about' }, { label:'Characters', href:'#3d-characters' }, { label:'Selected Works', href:'#works' }, { label:'Research', href:'#research' }, { label:'Student Samples', href:'#experiments' }, { label:'Student Samples', href:'#student-samples' }, { label:'Get in Touch', href:'#contact' }]
});
/* in 3D, "Characters" opens the first 3D character (the menu has About too; Characters only shows in 3D) */
document.addEventListener('click', e => { if(pfKey !== '3d') return; const a = e.target.closest('.main-gooey a[href="#3d-characters"]'); if(!a) return; e.preventDefault(); e.stopPropagation(); location.hash = A3_FIRST('characters'); }, true);
/* in 3D, "Games" opens the first game */
document.addEventListener('click', e => { if(pfKey !== '3d') return; const a = e.target.closest('.main-gooey a[href="#games"], .main-gooey a[href="#experiments"]'); if(!a || !GAMES.length) return; e.preventDefault(); e.stopPropagation(); location.hash = '#' + GAMES[0].slug; }, true);
/* in 3D, "Animation" in the text menu opens the animation project */
document.addEventListener('click', e => { if(pfKey !== '3d') return; const a = e.target.closest('.main-gooey a[href="#research"]'); if(!a) return; e.preventDefault(); e.stopPropagation(); location.hash = '#3d-barbie'; }, true);
/* "Selected Works" in the top menu opens the first project straight away: Cook Book in UX, the first 3D project in 3D */
document.addEventListener('click', e => { const a = e.target.closest('.main-gooey a[href="#works"], .cn a[href="#works"]'); if(!a) return;
  e.preventDefault(); e.stopPropagation();
  if(pfKey === '3d'){ location.hash = A3_FIRST('assets'); return; }
  const first = P.find(p => p.slug === 'cook-book'); if(first) location.hash = '#' + first.slug; }, true);
pfG = createGooeyNav($('#pfMount'), {
  tag:'div', label:'Portfolio', pressed:true, theme:'light', size:'sm', className:'pf-gooey', color:'#1f1b1b',
  colors:['#3552d6', '#e8572e', '#1f1b1b'], active:pfKey === 'ux' ? 0 : 1, spread:40,
  items:[{ label:'UX', title:'UX portfolio' }, { label:'3D', title:'3D portfolio' }],
  onSelect: () => setPortfolio(pfKey === 'ux' ? '3d' : 'ux')
});
function applyPortfolio(){
  const pf = PF();
  document.body.dataset.pf = pfKey;
  SECTIONS[1].kind = `tumble wall · ${pf.ids.length} ${pf.label} projects`;
  Object.assign(SECTIONS[3], pfKey === '3d' ? { label:'games', name:'Games', kind:'arcade cabinets' } : { label:'student samples', name:'Student Samples', kind:'student projects' });
  document.querySelectorAll('#nav a[href="#experiments"], #nav a[href="#games"]').forEach(a => { a.href = pfKey === '3d' ? '#games' : '#experiments'; });
  /* the text menu (used on narrow screens) follows the 3D labels too */
  const L3 = { 'Selected Works':'Assets', Research:'Animation', 'Student Samples':'Games', 'Get in Touch':'Let\u2019s Talk' }, LU = Object.fromEntries(Object.entries(L3).map(([a, b]) => [b, a]));
  document.querySelectorAll('.main-gooey .gooey-nav__list > li:not(:nth-child(6)) .gooey-nav__label').forEach(l => { const t = l.textContent; if(pfKey === '3d' && L3[t]) l.textContent = L3[t]; else if(pfKey === 'ux' && LU[t]) l.textContent = LU[t]; });
  navG.pill(pfKey === '3d' ? '#f4f3f0' : '#1f1b1b'); pfG.pill(pfKey === '3d' ? '#f4f3f0' : '#1f1b1b');
  $('#aboutRole').textContent = pf.title;
  aboutTiles(pf, pf.ids.length);
  $('#aboutTag').textContent = pf.tagline;
  /* the 3D portfolio restyles every poster: clay toys on electric blue, and Laura in clay */
  SECTIONS.forEach(s => s.scene.setStyle(pfKey === '3d' ? '3d' : 'flat'));
  const pt = SECTIONS[0].scene.pt; if(pt.setStyle) pt.setStyle(pfKey === '3d' ? 'clay' : 'flat');
  setCount(activeIdx);
}
function setPortfolio(k){
  if(k === pfKey) return;
  pfKey = k;
  try{ localStorage.setItem('lolo-portfolio', k); }catch(e){}
  pfG.set(k === 'ux' ? 0 : 1);
  applyPortfolio();
  /* both buttons always land on that portfolio's home */
  { syncSwitch(); if(location.hash) history.pushState(null, '', location.pathname + location.search); route(); return; }
  if(view === 'project'){
    const h = location.hash.slice(1), i = P.findIndex(p => p.slug === h);
    if(RESEARCH.some(r => r.slug === h)) openResearch(h); else
    if(!PF().ids.includes(i)) go('#works'); else openProject(h);
  }
  syncSwitch();
  if(view === 'home' && homeMode === 'board') applyHome();
}
menuBtn.addEventListener('click', () => { const open = nav.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', open); });
let toastT;

/* ================= ROUTER ================= */
function go(h){ if(location.hash === h || (h === '#' && !location.hash)) route(); else location.hash = h; }
function route(){
  let h = location.hash.slice(1);
  /* Games (3D) opens the first game; the old Experiments and Playground links open Student Samples */
  if(h === 'games'){ h = GAMES.length ? GAMES[0].slug : ''; history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); }
  /* Selected Works opens the first project, like the top menu */
  if(h === 'works'){ h = pfKey === '3d' ? A3_FIRST('assets').slice(1) : 'cook-book'; history.replaceState(null, '', '#' + h); }
  if(h === 'experiments' || h === 'playground' || h === 'samples'){ history.replaceState(null, '', '#student-samples'); h = 'student-samples'; }
  /* Research has no page of its own any more: it opens the first research in the folder */
  if(h === 'research'){ history.replaceState(null, '', '#' + RESEARCH[0].slug); h = RESEARCH[0].slug; }
  let next;
  if(!h) next = 'home';
  else if(h === 'about') next = 'about';
  else if(h === 'contact' || h === 'student-samples') next = 'project';
  else if(P.some(p => p.slug === h) || A3P.some(p => p.slug === h) || RESEARCH.some(r => r.slug === h) || /^3d-(work|characters|assets)$/.test(h)) next = 'project';
  else { history.replaceState(null, '', location.pathname + location.search); next = 'home'; }
  nav.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false');
  const prev = view;
  view = next;
  document.body.dataset.view = next;
  document.body.dataset.tone = pfKey === '3d' ? 'dark' : 'light';
  { const dk = next === 'home' && homeMode === 'board' && pfKey === '3d'; document.body.classList.toggle('maya-on', dk); if(dk) document.body.dataset.tone = 'dark'; }
  [['home', 'home'], ['project', 'project'], ['about', 'about']].forEach(([v, id]) => $('#' + id).classList.toggle('show', v === next));
  const isRs = RESEARCH.some(r => r.slug === h);
  if(next === 'project') h === 'contact' ? openContact() : h === 'student-samples' ? openSamples() : /^3d-(work|characters|assets)$/.test(h) ? openArt3D(h.slice(3)) : isRs ? openResearch(h) : openProject(h);
  if(next === 'home') applyHome(); else gallery && gallery.pause(true);
  if(next === 'about' || next === 'project') SECTIONS.forEach(s => { s.scene.free('poster'); s.scene.free('live'); });
  if(next === 'about'){ aboutPortrait(); const ab = $('#about'); ab.scrollLeft = 0; ab.scrollTop = 0; }
  const navKey = h === 'contact' ? 'contact' : h === 'student-samples' ? (pfKey === '3d' ? 'samples' : 'experiments') : next === 'project' ? (isRs || RESEARCH_PJ.includes(h) ? 'research' : 'works') : h;
  { let k = NAV.indexOf(navKey);
    if(pfKey === '3d'){ const a3 = ART3D.find(x => '3d-' + x.key === h); const g = h === '3d-characters' || h === '3d-assets' ? h.slice(3) : a3 ? MY_GROUP(a3) : null;
      k = g === 'characters' ? 1 : g === 'assets' ? 2 : g === 'anim' ? 3 : GAMES.some(x => x.slug === h) ? 4 : k; }
    navG.set(k); }
  const S = SECTIONS.find(s => s.id === h);
  document.title = h === 'contact' ? 'Get in Touch · LOLO' : h === 'student-samples' ? 'Student Samples · LOLO' : next === 'project' ? `${(P.find(p => p.slug === h) || A3P.find(p => p.slug === h) || RESEARCH.find(r => r.slug === h) || { title:'3D work' }).title} · LOLO` : S ? `${S.name} · LOLO` : 'LOLO · Laura Londoño';
  if(next === 'project') $('#project').focus({ preventScroll:true });
}
addEventListener('hashchange', route);
$('#homeLink').addEventListener('click', e => { e.preventDefault(); history.replaceState(null, '', location.pathname + location.search); route(); });

/* ================= DESIGN BOARD TOUR =================
   A short spotlight tour the first time someone lands on the design board: each step lights up one part of the
   board with a small card beside it. Arrow keys or the buttons move through it, Esc or "Skip" ends it, and the
   "tour" button on the board plays it again. */
const TOUR = (() => {
  const KEY = 'lolo-tour-v1';
  let ov = null, hole = null, card = null, at = 0, steps = [];
  const board = () => pfKey === '3d' ? $('#maya') : $('#board');
  const rectOf = el => { if(!el) return null; const r = el.getBoundingClientRect(); return r.width > 8 && r.height > 8 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth ? r : null; };
  const head = () => { try{ return DATA.sticker[SECTIONS[0].scene.hair()].open; }catch(e){ return ''; } };
  const defs = () => { const B = board(), d3 = pfKey === '3d'; return [
    { t:'Welcome to my design board', d:`Everything in my ${d3 ? '3D' : 'UX'} portfolio lives here. Let me show you around, it only takes a few seconds.`, hi:true },
    { el:B.querySelector('.bd-folder'), t:'Open a folder', d:d3 ? 'Click a folder to open it, then pick a piece. It shows up in the viewer, where you can jump to the full project.' : 'Click a folder to peek inside, then pick a project to open it.' },
    { el:B.querySelector('.bd-char'), t:'Say hi to Lolo', d:'Poke her, drag her around, or tap her hair and clothes to change her look.' },
    { el:B.querySelector('.bd-tools'), t:'Make it yours', d:'Draw, leave a sticky note or erase. You can also drag the folders and notes anywhere on the board.' },
    { el:B.querySelector('.bd-layers'), t:'Find your way', d:d3 ? 'Scroll to move around the board and Ctrl + scroll to zoom. The Layers panel jumps straight to any section.' : 'Scroll to move around, Ctrl + scroll to zoom, and double-click an artboard to go in. The Layers panel jumps straight to any section.' },
    { el:$('.view-gooey'), t:'Change the view', d:'Prefer a gallery? Switch between the design board and the circular view here, anytime.' },
    { el:rectOf($('.pf-gooey')) ? $('.pf-gooey') : $('#menuBtn'), t:'Two portfolios in one', d:d3 ? 'You are in my 3D portfolio: characters, assets, animation and games. Tap UX to see my product and UX design work.' : 'You are in my UX portfolio: product, UX and research work. Tap 3D to see my characters, assets, animation and games.', alt:rectOf($('.pf-gooey')) ? null : d3 ? 'This is my 3D portfolio. Open the menu at the top and choose UX to see my product and UX design work.' : 'This is my UX portfolio. Open the menu at the top and choose 3D to see my characters, assets, animation and games.' }
  ]; };
  function place(){
    if(!ov) return;
    const s = steps[at], r = rectOf(s.el), pad = 10, narrow = innerWidth <= 700;
    if(r){ Object.assign(hole.style, { left:r.left - pad + 'px', top:r.top - pad + 'px', width:r.width + pad * 2 + 'px', height:r.height + pad * 2 + 'px', opacity:1 }); }
    else Object.assign(hole.style, { left:innerWidth / 2 + 'px', top:innerHeight / 2 + 'px', width:'0px', height:'0px', opacity:1 });
    hole.classList.toggle('none', !r);
    const cw = card.offsetWidth, chh = card.offsetHeight, m = 16;
    let x, y;
    if(narrow || !r){ x = (innerWidth - cw) / 2; y = narrow ? innerHeight - chh - m : (innerHeight - chh) / 2;
      if(narrow && r && r.bottom + pad > y - 8 && r.top > chh + m * 2) y = m + 70; }
    else {
      const right = innerWidth - r.right - pad - m, left = r.left - pad - m;
      if(right >= cw + 8){ x = r.right + pad + 18; y = r.top + r.height / 2 - chh / 2; }
      else if(left >= cw + 8){ x = r.left - pad - 18 - cw; y = r.top + r.height / 2 - chh / 2; }
      else { x = r.left + r.width / 2 - cw / 2; y = r.top - pad - 18 - chh; if(y < m) y = r.bottom + pad + 18; }
    }
    card.style.left = Math.max(m, Math.min(innerWidth - cw - m, x)) + 'px';
    card.style.top = Math.max(m, Math.min(innerHeight - chh - m, y)) + 'px';
  }
  function show(k){
    at = Math.max(0, Math.min(steps.length - 1, k)); const s = steps[at], last = at === steps.length - 1;
    card.innerHTML = `${s.hi && head() ? `<img class="tour-lolo" src="${head()}" alt="">` : ''}
      <p class="tour-n">${at + 1} / ${steps.length}</p><h3 class="tour-t" id="tourT">${s.t}</h3><p class="tour-d">${s.alt || s.d}</p>
      <div class="tour-foot"><span class="tour-dots" aria-hidden="true">${steps.map((_, j) => `<i class="${j === at ? 'on' : ''}"></i>`).join('')}</span>
        ${last ? '' : '<button type="button" class="tour-skip">Skip</button>'}${at ? '<button type="button" class="tour-back">Back</button>' : ''}
        <button type="button" class="tour-next">${last ? 'Start exploring' : at ? 'Next' : 'Show me'}</button></div>`;
    card.querySelector('.tour-next').onclick = () => last ? end() : show(at + 1);
    const b = card.querySelector('.tour-back'); if(b) b.onclick = () => show(at - 1);
    const sk = card.querySelector('.tour-skip'); if(sk) sk.onclick = end;
    card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
    place(); card.querySelector('.tour-next').focus({ preventScroll:true });
  }
  const onKey = e => { if(!ov) return; if(e.key === 'Escape'){ e.preventDefault(); end(); } else if(e.key === 'ArrowRight'){ e.preventDefault(); at < steps.length - 1 ? show(at + 1) : end(); } else if(e.key === 'ArrowLeft'){ e.preventDefault(); show(at - 1); } };
  function start(){
    if(ov || view !== 'home' || homeMode !== 'board') return;
    steps = defs().filter((s, k) => !k || s.hi || s.alt || rectOf(s.el));
    ov = document.createElement('div'); ov.className = 'tour'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'tourT');
    ov.innerHTML = '<div class="tour-hole" aria-hidden="true"></div><div class="tour-card"></div>';
    document.body.appendChild(ov); hole = ov.querySelector('.tour-hole'); card = ov.querySelector('.tour-card');
    ov.addEventListener('click', e => { if(e.target === ov) e.stopPropagation(); });
    addEventListener('keydown', onKey, true); addEventListener('resize', place);
    requestAnimationFrame(() => { ov.classList.add('on'); show(0); });
  }
  function end(){
    if(!ov) return; try{ localStorage.setItem(KEY, '1'); }catch(e){}
    removeEventListener('keydown', onKey, true); removeEventListener('resize', place);
    const o = ov; ov = null; o.classList.remove('on'); setTimeout(() => o.remove(), 300);
  }
  function maybe(){ let seen = false; try{ seen = !!localStorage.getItem(KEY); }catch(e){}
    if(!seen) setTimeout(() => { if(view === 'home' && homeMode === 'board') start(); }, 1400); }
  window.LOLO_TOUR = { start };
  return { start, maybe, end };
})();
$('#project').tabIndex = -1;
buildAbout();
applyPortfolio();
/* ================= VIDEO SAFETY NETS =================
   Embedded players (YouTube, Vimeo, Marvel) get a plain link underneath, in case the player is blocked or slow.
   One of her own videos that fails to load is replaced by its picture with a link to open the video directly. */
(() => {
  const EXT = src => {
    let m = src.match(/youtube(?:-nocookie)?\.com\/embed\/([\w-]+)/); if(m) return ['https://www.youtube.com/watch?v=' + m[1], 'Watch on YouTube'];
    m = src.match(/player\.vimeo\.com\/video\/(\d+)(?:\?h=(\w+))?/); if(m) return ['https://vimeo.com/' + m[1] + (m[2] ? '/' + m[2] : ''), 'Watch on Vimeo'];
    m = src.match(/marvelapp\.com\/prototype\/(\w+)/); if(m) return ['https://marvelapp.com/prototype/' + m[1], 'Open the prototype on Marvel'];
    return null;
  };
  const linkFrames = root => (root.querySelectorAll ? root.querySelectorAll('iframe:not([data-ext-done])') : []).forEach(fr => {
    fr.dataset.extDone = '1'; const e = EXT(fr.getAttribute('src') || ''); if(!e) return;
    const box = fr.closest('.vw') || fr.closest('.pj-video, .ps-hero-vid, .pj-mv-phone') || fr.parentElement; if(!box || !box.parentNode) return;
    if(box.nextElementSibling && box.nextElementSibling.classList.contains('ext-watch')) return;
    const a = document.createElement('a'); a.className = 'ext-watch'; a.href = e[0]; a.target = '_blank'; a.rel = 'noopener';
    a.innerHTML = `${e[1]} <span aria-hidden="true">↗</span><span class="sr"> (opens in a new tab)</span>`; box.after(a);
  });
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && linkFrames(n)))).observe(document.body, { childList:true, subtree:true });
  linkFrames(document);
  const failVideo = v => {
    if(!v || v.dataset.failed) return; v.dataset.failed = '1';
    const url = v.dataset.src || v.currentSrc || v.getAttribute('src') || (v.querySelector('source') || {}).src || '';
    const poster = v.getAttribute('poster') || v.dataset.lposter || '';
    const host = v.parentElement; if(!host) return;
    if(getComputedStyle(host).position === 'static') host.style.position = 'relative';
    const d = document.createElement('div'); d.className = 'vid-fail';
    if(poster) d.style.backgroundImage = `url("${poster}")`;
    d.innerHTML = `<p>This video couldn’t play here.</p>${url ? `<a href="${url}" target="_blank" rel="noopener">Open the video <span aria-hidden="true">↗</span></a>` : ''}`;
    host.appendChild(d); host.classList.add('vid-failed');
  };
  document.addEventListener('error', e => {
    const t = e.target;
    if(t && t.tagName === 'VIDEO' && t.error) failVideo(t);
    else if(t && t.tagName === 'SOURCE' && t.parentElement && t.parentElement.tagName === 'VIDEO' && !t.nextElementSibling) failVideo(t.parentElement);
  }, true);
})();

initHome();
route();
document.documentElement.classList.add('app-ready');
let lastT = performance.now();
(function loop(now){
  const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000)); lastT = now;
  if(!document.hidden){
    STK.frame(now); TSTK.frame(now); FOLD.frame();
    if(view === 'home'){ SECTIONS.forEach(s => s.scene.frame(dt)); if(homeMode === 'board'){ activeBoard().frame(dt); boardChar.pt && !boardChar.pt.ok && boardChar.pt.canvas.isConnected && boardPortrait(); } }
    else if(view === 'about' && aboutChar.pt){ aboutChar.pt.tick(now); if(!aboutChar.pt.ok && aboutChar.pt.canvas.isConnected) aboutPortrait(); }
    else if(view === 'project') tickProject();
  }
  requestAnimationFrame(loop);
})(lastT);


})();
