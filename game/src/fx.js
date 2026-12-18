// fx.js — drifting embers behind the table, floating combat numbers,
// and a burst of sparks when a card falls. Pure decoration, no rules.
const canvas = document.getElementById('embers');
const ctx = canvas.getContext('2d');
let motes = [];
let sparks = [];

function resize() {
  canvas.width = innerWidth;
  canvas.height = innerHeight;
}
addEventListener('resize', resize);
resize();

for (let i = 0; i < 70; i++) {
  motes.push({
    x: Math.random(), y: Math.random(),
    r: 0.8 + Math.random() * 2.2, v: 0.00012 + Math.random() * 0.0004,
    sway: Math.random() * Math.PI * 2,
    hue: 18 + Math.random() * 30,
  });
}

export function burst(x, y, color = '#ffb287', n = 22) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 0.6 + Math.random() * 2.6;
    sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.2, life: 1, color });
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (const m of motes) {
    m.y -= m.v * dt;
    m.sway += dt * 0.001;
    if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
    const x = (m.x + Math.sin(m.sway) * 0.006) * canvas.width;
    const y = m.y * canvas.height;
    ctx.beginPath();
    ctx.arc(x, y, m.r, 0, Math.PI * 2);
    ctx.fillStyle = `hsla(${m.hue}, 95%, 62%, ${0.25 + 0.35 * Math.abs(Math.sin(m.sway))})`;
    ctx.fill();
  }
  sparks = sparks.filter((s) => s.life > 0);
  for (const s of sparks) {
    s.x += s.vx; s.y += s.vy; s.vy += 0.05; s.life -= dt * 0.0016;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 2.4 * s.life + 0.4, 0, Math.PI * 2);
    ctx.fillStyle = s.color;
    ctx.globalAlpha = Math.max(0, s.life);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

export function floaterAt(el, text, cls = '') {
  if (!el) return;
  const r = el.getBoundingClientRect();
  const d = document.createElement('div');
  d.className = 'floater ' + cls;
  d.textContent = text;
  d.style.left = (r.left + r.width / 2) + 'px';
  d.style.top = (r.top + r.height / 2) + 'px';
  document.getElementById('floaters').appendChild(d);
  setTimeout(() => d.remove(), 1100);
}

export function centerOf(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}
