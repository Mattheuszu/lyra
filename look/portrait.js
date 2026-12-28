// Shows the 3D Lyra in the portrait. The page still picks the mood (8 eyes, 7 mouths, 6 movements) and writes it
// under the portrait; this script reads that line and moves her face there. Without WebGL2 the old drawing stays.
(() => {
  const box = document.querySelector('.portrait'), old = box && box.querySelector('.orb-svg'), mood = document.getElementById('mood');
  if (!box || !old || !mood || !window.Lyra3D) return;
  const cv = document.createElement('canvas');
  cv.className = 'lyra3d';
  let lyra = null;
  try { lyra = Lyra3D.createLyra(cv, { powerPreference: 'low-power' }); } catch (e) { console.warn('Lyra 3D is off:', e.message); }
  if (!lyra) return;
  box.appendChild(cv);
  box.classList.add('is3d');
  cv.addEventListener('webglcontextlost', () => { lyra = null; cv.remove(); box.classList.remove('is3d'); });

  // open left, open right, happy left, happy right, brow height, brow angle
  const EYES = { 'open': [1,1,0,0,.2,0], 'wide': [1.16,1.16,0,0,.9,0], 'happy': [1,1,1,1,.5,0], 'sleepy': [.34,.34,0,0,-.1,-.25], 'closed': [.10,.10,0,0,0,0], 'wink left': [1,1,1,0,.4,0], 'wink right': [1,1,0,1,.4,0], 'focused': [.78,.78,0,0,-.2,.9] };
  // open, width, smile, roundness, skew, wave
  const MOUTHS = { smile: [0,1,1,0,0,0], grin: [.6,1.15,1.3,0,0,0], flat: [0,.75,0,0,0,0], o: [.5,.5,0,1,0,0], frown: [0,.85,-1,0,0,0], smirk: [0,.95,.55,0,.8,0], wavy: [0,1.05,0,0,0,1] };
  const W = Math.PI * 2;
  const MOVES = { // x, y, roll, size
    bob: t => [0, Math.sin(t * W / 2.4) * .10, 0, 1], sway: t => [Math.sin(t * W / 3) * .14, 0, Math.sin(t * W / 3) * -.05, 1], tilt: t => [0, 0, Math.sin(t * W / 2.6) * .16, 1],
    hop: t => [0, Math.pow(Math.abs(Math.sin(t * W / 3.2)), 1.5) * .22, 0, 1], pulse: t => [0, 0, 0, 1 + Math.sin(t * W / 2) * .035], wobble: t => [Math.sin(t * W / 1.8) * .05, 0, Math.sin(t * W / 1.8) * .11, 1]
  };
  let want = [...EYES.open, ...MOUTHS.smile], now = want.slice(), move = 'bob', pos = [0, 0, 0, 1];
  function read() {
    const p = mood.textContent.replace('mood:', '').split('·').map(s => s.trim());
    if (EYES[p[0]] && MOUTHS[p[1]]) { want = [...EYES[p[0]], ...MOUTHS[p[1]]]; move = MOVES[p[2]] ? p[2] : 'bob'; }
  }
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const level = () => { const m = /(\d+)\s*%/.exec((document.getElementById('lvl') || {}).textContent || ''); return m ? m[1] / 100 : 0; };
  let gaze = [0, 0], last = 0, seen = true, raf = 0;
  addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); gaze = [(e.clientX - r.left - r.width / 2) / 420, -(e.clientY - r.top - r.height / 2) / 420].map(v => Math.max(-1, Math.min(1, v))); }, { passive: true });
  let look = [0, 0];
  function draw(t, dt) {
    const w = box.clientWidth, h = box.clientHeight, k = Math.min(2.5, (devicePixelRatio || 1) * 1.5);
    if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); }
    const e = 1 - Math.exp(-dt * 9); now = now.map((v, i) => v + (want[i] - v) * e); look = look.map((v, i) => v + (gaze[i] - v) * e * .6);
    const aim = MOVES[move](t); pos = pos.map((v, i) => v + (aim[i] - v) * (1 - Math.exp(-dt * 7)));
    const R = Math.min(w / 4.9, h / 3.6) * k, b = t % 4.3, blink = b < .18 ? 1 - Math.sin(b / .18 * Math.PI) * .95 : 1;
    const hp = x => Math.max(0, Math.min(1, (x - .46) * 10)), op = (o, x) => Math.max(.07, o * blink * (1 - Math.min(1, Math.max(0, x) * 2)));
    lyra.draw({ pos: [pos[0] * R, pos[1] * R], scale: R * pos[3], time: t, spin: .5 + t * .09, energy: .1 + .6 * level(),
      head: [look[0] * .22 + Math.sin(t * .5) * .06, look[1] * .14 + Math.sin(t * .7) * .03, pos[2]],
      eye: [op(now[0], now[2]), op(now[1], now[3]), hp(now[2]), hp(now[3])], gaze: [look[0], look[1], 1, .92], brow: [now[4], now[5], .75, 0],
      mouth: now.slice(6, 10), lip: now.slice(10, 12), ring: [.27 + Math.sin(t * .4) * .02, -.26 + pos[2] * -.4, 1, t * .2],
      moon: [Math.cos(.7 + t * .13) * 1.85, .42 + Math.sin(.7 + t * .13) * .78, -Math.sin(.7 + t * .13) * 1.4, .155] });
  }
  // 30 pictures a second are enough here, and none while nobody can see her.
  function loop(ms) {
    raf = 0; if (!lyra) return;
    const dt = (ms - last) / 1000;
    if (dt >= 1 / 32) { draw(ms / 1000 % 3600, Math.min(dt, .1)); last = ms; }
    if (seen && !document.hidden && !still.matches) raf = requestAnimationFrame(loop);
  }
  const wake = () => { if (!lyra) return; if (still.matches) { now = want.slice(); draw(6, 0); } else if (!raf && seen && !document.hidden) raf = requestAnimationFrame(loop); };
  new MutationObserver(() => { read(); wake(); }).observe(mood, { childList: true, characterData: true, subtree: true });
  new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; wake(); }).observe(box);
  document.addEventListener('visibilitychange', wake); still.addEventListener('change', wake);
  new ResizeObserver(wake).observe(box);
  read(); wake();
  window.lyraPortrait = { set(text) { mood.textContent = text; }, frame(t) { read(); now = want.slice(); draw(t, 1); } };
})();
