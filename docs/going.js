// Going in. The page is skin and holding the artery takes you through it: along it, into the heart, and back. On a
// phone a tap goes in and a tap comes out, because a phone gives sound only when a finger is lifted.
const sky = document.querySelector('.deep'), deep = deepInk(sky), track = soundtrack(bruit);
const artery = document.querySelector('.artery'), swarm = document.querySelector('.swarm');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const songs = ['ready', 'attention', 'join', 'success', 'all-done'];
let song = 0, held = null, mouse = null, woken = false, rested = 0;
const waves = [], resting = [];
let pointer = [innerWidth * 0.7, innerHeight * 0.4];

/** The words on the screen, as copies that can fly. The page itself is only hidden, never changed. */
function lift() {
  const words = [], mx = innerWidth / 2, my = innerHeight / 2;
  const add = (copy, r, stamped) => {
    copy.style.transform = `translate(${r.x}px,${r.y}px)`;
    words.push({ copy, x: r.x, y: r.y, w: r.width, h: r.height, stamped, lane: -1, a: Math.random() * 6.283, ring: 0.35 + Math.random() * 0.65, far: Math.hypot(r.x - mx, r.y - my), shake: Math.random() * 6.283 });
  };
  for (const block of document.querySelectorAll('nav a, .lead, .why, .out a, .artery, .side h2, .side p, .main > p, .weight span, .back, tbody th, tbody td')) {
    const box = block.getBoundingClientRect();
    if (box.bottom < 0 || box.top > innerHeight || !box.width) continue;
    const walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT), range = document.createRange();
    for (let node; (node = walk.nextNode());) for (const m of node.data.matchAll(/\S+/g)) {
      if (words.length > 220) break;
      range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
      const r = range.getBoundingClientRect(), look = getComputedStyle(node.parentElement);
      if (!r.width || r.bottom < 0 || r.top > innerHeight) continue;
      const copy = document.createElement('span'), stamped = node.parentElement.closest('strong');
      copy.textContent = m[0];
      copy.style.cssText = `font:${look.font};letter-spacing:${look.letterSpacing};text-transform:${look.textTransform};color:${look.color};${stamped ? 'background:var(--blood);padding:.2em .3em;margin:-.2em -.3em;' : ''}`;
      add(copy, r, Boolean(stamped || node.parentElement.closest('h2')));
    }
    for (const icon of block.querySelectorAll('svg')) {
      const copy = document.createElement('span');
      copy.style.color = getComputedStyle(icon).color;
      copy.append(icon.cloneNode(true));
      add(copy, icon.getBoundingClientRect(), false);
    }
    block.classList.add('away');
    held.blocks.push(block);
  }
  // Only a few go down the artery, each in a lane of its own.
  [...words].sort((a, b) => (b.stamped - a.stamped) || (b.w - a.w)).slice(0, innerWidth < 700 ? 6 : 10).forEach((w, k) => { w.lane = k; });
  swarm.append(...words.map(w => w.copy));
  held.words = words;
}

function begin(at, touch) {
  if (held) return;
  const set = bruitSet();
  const weight = ['subtle', 'normal', 'strong'].indexOf(document.querySelector('[name=weight]:checked').value);
  const back = document.getElementById('back').checked;
  held = { set, at, touch, back, sound: track.journey({ set, weight, back }), words: [], blocks: [], scroll: scrollY, over: null, travel: 0, last: 0, lit: 0 };
  document.documentElement.classList.add('singing');
}

/** Let go. Early on the skin only closes again. */
function end() {
  if (!held || held.over !== null || held.banged) return;
  if (held.sound.time() >= held.sound.bang) return;
  const t = held.sound.time(), gentle = calm.matches || t < 3.2;
  held.over = t; held.gentle = gentle; held.ended = performance.now();
  held.was = moment(t);
  // The page stays under the drawing until it is done: the dark must cover all of it.
  held.sound.end(gentle);
}

function finish() {
  for (const b of held.blocks) b.classList.remove('away');
  swarm.replaceChildren();
  document.documentElement.classList.remove('singing', 'through');
  held = null;
}

/** At once, leaving nothing: the page was left or changed size. */
function stop() {
  clearTimeout(waiting); waiting = 0; pressed = false;
  if (!held) return;
  held.sound.stop();
  finish();
}

/** What the journey looks like `t` seconds in. */
function moment(t) {
  // The heart builds, holds its breath, and bursts: how far along each is.
  const build = Math.min(1, Math.max(0, (t - 11.3) / 6)), breath = ease((t - 17.3) / 0.3), after = t - 17.8;
  if (calm.matches) return { near: 0, hole: 0, heart: 0, veil: 0, gentle: (0.45 * ease(t / 3) + 0.4 * build) * (1 - ease(after / 1.6)), speed: 0, build: 0, breath: 0, burst: 0 };
  return {
    near: ease(t / 3.6), veil: 0.66 * ease((t - 0.2) / 3.4), gentle: 0,
    // Slow to open, then it takes you.
    hole: Math.min(1, Math.max(0, (t - 2.4) / 2) ** 2.4),
    heart: ease((t - 10.8) / 1.1),
    speed: 0.2 + 3.4 * ease((t - 3) / 5),
    build, breath, burst: after < 0 ? 0 : Math.min(1, after / 1.1 + 0.02),
  };
}

/** The wall closes as the beat is heard, and lets go after. */
const swell = age => age < 0 ? Math.max(0, 1 + age / 0.09) : Math.exp(-age * 6);

/** Each word loosens, goes down the artery or out of sight, circles in the heart, and comes home. */
function fly(t, passed, m) {
  const mx = innerWidth / 2, my = innerHeight / 2, slid = held.scroll - scrollY;
  const beat = held.beat;
  const gone = held.over === null ? 0 : t - held.over;
  for (const w of held.words) {
    let x = w.x, y = w.y + slid, size = 1, seen = 1;
    if (held.banged) {
      // Thrown out past the edges from the middle, then home.
      const since = t - held.sound.bang, out = 1 - (1 - Math.min(1, since / 0.3)) ** 3, home = ease((since - 0.45) / 1.3);
      const dx = (w.sx ?? x) + w.w / 2 - mx || Math.cos(w.a), dy = (w.sy ?? y) + w.h / 2 - my || Math.sin(w.a);
      const reach = Math.hypot(innerWidth, innerHeight) * (0.55 + w.ring * 0.35) / Math.hypot(dx, dy);
      const fx = (w.sx ?? x) + dx * reach * out, fy = (w.sy ?? y) + dy * reach * out;
      x = fx + (x - fx) * home; y = fy + (y - fy) * home; size = 1 + 0.8 * out * (1 - home);
    } else if (held.over === null) {
      const loose = 3.5 * ease((t - 0.8) / 2);
      x += Math.sin(t * 5 + w.shake) * loose; y += Math.cos(t * 4 + w.shake * 2) * loose;
      // Drawn off as the skin opens.
      const off = ease((t - 3 - w.far / 1400) / 1.4);
      let tx = x, ty = y, ts = 1, tseen = 0;
      if (w.lane >= 0) {
        const phase = (w.lane * 0.37 + Math.max(0, t - 3) * 0.085) % 1, a = w.lane / (innerWidth < 700 ? 6 : 10) * 6.283 + 0.3, rr = 0.24 + 0.24 * phase;
        tx = mx + Math.cos(a) * rr * innerWidth - w.w / 2; ty = my + Math.sin(a) * rr * innerHeight * 1.05 - w.h / 2;
        ts = 0.75 + 0.6 * phase; tseen = Math.min(1, phase * 6, (1 - phase) * 6);
      }
      x += (tx - x) * off; y += (ty - y) * off; size = 1 + (ts - 1) * off; seen = 1 + (tseen - 1) * off;
      // In the heart, all of them, circling.
      if (m.heart > 0) {
        // As it builds they circle faster and closer, and at the held breath they are all but in the middle.
        w.turn = (w.turn ?? w.a) + passed * (0.25 + w.ring * 0.3) * (1 + 5 * m.build * m.build) * (1 - m.breath) * m.heart * (held.back ? -1 : 1);
        const tight = (1 - 0.4 * m.build) * (1 - 0.8 * m.breath);
        const hx = mx + Math.cos(w.turn) * w.ring * tight * innerWidth * (0.4 - beat * 0.02) - w.w / 2, hy = my + Math.sin(w.turn) * w.ring * tight * innerHeight * (0.38 - beat * 0.02) - w.h / 2;
        x += (hx - x) * m.heart; y += (hy - y) * m.heart; size += (1 - size) * m.heart; seen += (1 - seen) * m.heart;
      }
      w.sx = x; w.sy = y; w.ssize = size; w.sseen = seen;
    } else {
      // Gently they settle where they are. Thrown out, they go dark first and then fly home.
      const home = held.gentle ? ease(gone / 0.7) : 1 - (1 - Math.min(1, Math.max(0, (gone - 0.75) / 0.8))) ** 3;
      x = (w.sx ?? x) + (x - (w.sx ?? x)) * home; y = (w.sy ?? y) + (y - (w.sy ?? y)) * home;
      size = (w.ssize ?? 1) + (1 - (w.ssize ?? 1)) * home;
      const was = w.sseen ?? 1;
      seen = held.gentle ? was + (1 - was) * home : gone < 0.75 ? was * Math.max(0, 1 - gone / 0.25) : Math.min(1, (gone - 0.75) / 0.2);
    }
    w.copy.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${size.toFixed(3)})`;
    w.copy.style.opacity = seen.toFixed(2);
  }
}

/** Where the words are, so the blood keeps down behind them. */
let quiet = new Float32Array(40), quietAt = 0, quietScroll = -1;
function hushed(now) {
  if (now - quietAt < 500 && scrollY === quietScroll) return quiet;
  quietAt = now; quietScroll = scrollY; quiet = new Float32Array(40);
  ['nav ul', 'h1', '.lead', '.why', '.ask', '.out', '.artery span:not([hidden])', '#hear-them .side', '#hear-them .bends'].forEach((q, i) => {
    const r = document.querySelector(q)?.getBoundingClientRect(); if (r) quiet.set([r.x, r.y, r.width, r.height], i * 4);
  });
  return quiet;
}

let drawn = 0, flow = 0, cleared = false;
/** How long each beat was from being heard when it was first drawn, in milliseconds. */
const off = [];
function paint(now) {
  const passed = Math.min(0.05, (now - drawn) / 1000 || 0); drawn = now;
  const box = artery.getBoundingClientRect(), header = artery.closest('header').getBoundingClientRect(), wide = innerWidth >= 960;
  if (!held && (header.bottom + 200 < 0 || header.top - 250 > innerHeight)) { if (!cleared) { deep.clear(); cleared = true; } return; }
  cleared = false;
  while (waves.length && now - waves[0] > 2600) waves.shift();
  const middle = [innerWidth / 2, innerHeight / 2];
  const s = {
    flow, travel: 0, T: now / 1000, mouse, pulseX: calm.matches ? -999 : ((now / 1000 * 210) % (innerWidth + 900)) - 400,
    // Across the whole header, and where that is all words, on a phone, in the room left under them.
    mid: wide ? header.top + header.height * 0.56 : box.y + box.height * 0.4,
    hole: 0, heart: 0, squeeze: 0, burst: 0, dark: 0, gentle: 0, near: 0, dent: 0, veil: 0,
    from: [box.x + box.width / 2, box.y + box.height * 0.45], vp: middle, beats: [], waves: calm.matches ? [] : waves.map(at => (now - at) / 1000 * 900 - 100),
    quiet: hushed(now), look: ['blood', 'chimes', 'midge'].indexOf(held ? held.set : bruitSet()),
  };
  if (held) {
    const t = held.sound.time(), m = held.over === null ? moment(t) : { ...held.was };
    const ages = held.sound.beats.map(at => t - at);
    held.beat = Math.max(0, ...ages.filter(a => a > -0.09 && a < 1.5).map(swell));
    for (const at of held.sound.beats) if (at > held.lit && at <= t && held.over === null) { held.lit = at; off.push((t - at) * 1000); }
    if (held.over === null && !held.banged && t >= held.sound.bang) {
      // The end comes by itself. Nothing more is asked of whoever is holding.
      held.banged = true;
      off.push((t - held.sound.bang) * 1000);
      document.documentElement.classList.remove('singing');
    }
    if (held.over !== null) {
      const gone = t - held.over;
      if (held.gentle) { const left = 1 - ease(gone / 0.7); for (const k of ['near', 'veil', 'hole', 'gentle']) m[k] *= left; held.beat *= left; }
      else if (gone < 0.75) s.dark = ease(gone / 0.25);
      else { Object.assign(m, { near: 0, veil: 0, hole: 0, heart: 0, speed: 0.2 }); s.dark = 1 - ease((gone - 0.75) / 0.35); }
    }
    held.travel += passed * m.speed;
    Object.assign(s, { near: m.near, veil: m.veil, hole: m.hole, heart: m.heart, gentle: m.gentle, travel: held.travel });
    // Each beat of the build closes the walls further, and the held breath draws them right in.
    s.squeeze = calm.matches ? 0 : held.banged ? 0 : Math.max(held.beat * (1 + 1.3 * m.build), 2.7 * m.breath);
    s.burst = m.burst ?? 0;
    s.dent = calm.matches ? 0 : held.beat * Math.min(1, t * 1.4) * (1 - m.hole);
    s.beats = calm.matches ? [] : ages.filter(a => a >= 0 && a < 2.5).slice(-8);
    s.from = held.at;
    const in_ = ease(m.hole * 1.5);
    s.vp = [held.at[0] + (middle[0] - held.at[0]) * in_, held.at[1] + (middle[1] - held.at[1]) * in_];
    s.mouse = m.near > 0.3 ? null : mouse;
    flow += passed * (26 + held.beat * 90 + m.speed * 30) * (calm.matches ? 0 : 1);
    if (!calm.matches && !held.words.length && !held.blocks.length && t > 0.7 && held.over === null) lift();
    fly(t, passed, m);
    // Once through the wall the page is gone from behind, so that none of it shows round a phone's own bars.
    document.documentElement.classList.toggle('through', m.hole >= 1 && !held.banged);
    if (held.over !== null && t - held.over > (held.gentle ? 0.8 : 1.9) || held.over !== null && now - held.ended > 4000 || held.banged && t >= held.sound.rest) finish();
  } else if (!calm.matches) {
    flow += passed * 26;
    // At rest the stethoscope hears it, once something has been pressed.
    if (woken && mouse && Math.hypot(mouse[0] - s.from[0], mouse[1] - s.mid) < 260 && now - rested > 1300) { rested = now; track.beat(bruitSet()); resting.push(now); }
    while (resting.length && now - resting[0] > 900) resting.shift();
    s.squeeze = resting.length ? swell((now - resting.at(-1)) / 1000 - 0.08) * 0.6 : 0;
  }
  deep.draw(s);
}

// One loop. Full speed on the journey, gently at rest, and not at all in a hidden tab.
function loop(now) {
  requestAnimationFrame(loop);
  const busy = held || waves.length;
  if (document.hidden || now - drawn < (busy ? 0 : mouse ? 30 : 60)) return;
  if (calm.matches && !busy && now - drawn < 500) return;
  if (held) deep.frame(now);
  paint(now);
}
addEventListener('resize', () => { if (Math.abs(innerWidth - loop.wide) > 2 || !matchMedia('(pointer: coarse)').matches) stop(); loop.wide = innerWidth; deep.fit(); quietAt = 0; });
loop.wide = innerWidth;
requestAnimationFrame(loop);
/** For measuring. */
sky.stats = () => ({ off, t: held?.sound.time() ?? null, detail: deep.detail?.() ?? null });

addEventListener('pointermove', e => { mouse = e.pointerType === 'mouse' ? [e.clientX, e.clientY] : null; });
document.documentElement.addEventListener('pointerleave', () => { mouse = null; });
const hear = () => { track.wake(); woken = true; };
const empty = t => t === artery || artery.contains(t) || !t.closest?.('a, button, input, label, pre, code, table, ul, p, h1, h2, h3, span, svg, strong, fieldset, .ask');

// A mouse: a press is one cue and one wave. Held for longer, you go in until you let go.
let waiting = 0, sang = false, pressed = false, touched = false, tapping = false;
const press = at => { hear(); sang = false; pressed = true; clearTimeout(waiting); waiting = setTimeout(() => { sang = true; begin(at); }, 320); };
const release = () => { clearTimeout(waiting); waiting = 0; pressed = false; end(); };
// Nothing answers while a journey is still coming to its end.
const one = () => { if (held) return; waves.push(performance.now()); sing(songs[song++ % songs.length]); };
addEventListener('pointerdown', e => {
  touched = e.pointerType === 'touch';
  if (touched) { tapping = Boolean(held && held.over === null && !held.banged); return; }
  pointer = [e.clientX, e.clientY];
  if (held || !e.isPrimary || e.button || !empty(e.target)) return;
  press([e.clientX, e.clientY]);
  if (artery.contains(e.target)) artery.setPointerCapture(e.pointerId); else e.preventDefault();
});
addEventListener('pointerup', e => {
  // A finger: a tap anywhere comes out.
  if (e.pointerType === 'touch') { if (tapping && held) { track.wake(); end(); } tapping = false; return; }
  if (!pressed) return;
  const short = !sang;
  release();
  if (short && !artery.contains(e.target)) one();
});
for (const type of ['pointercancel', 'blur']) addEventListener(type, e => { if (e.pointerType !== 'touch' && !held?.touch) release(); });
addEventListener('scroll', () => { if (waiting && !sang) { clearTimeout(waiting); pressed = false; } }, { passive: true });
// While in, a finger does not scroll the page away.
addEventListener('touchmove', e => { if (held && held.over === null && !held.banged) e.preventDefault(); }, { passive: false });
artery.addEventListener('contextmenu', e => e.preventDefault());
artery.addEventListener('click', e => {
  if (touched && e.detail) {
    // A tap goes in. It is the finger leaving that lets a phone make sound.
    if (!held) { hear(); const box = artery.getBoundingClientRect(); begin([e.clientX || box.x + box.width / 2, e.clientY || box.y + box.height / 2], true); }
    return;
  }
  if (sang) sang = false; else { hear(); one(); }
});
const plays = e => !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === 'ArrowRight' ? !e.target.closest?.('input, textarea, select, pre, [role="region"]') : e.key === ' ' && e.target === artery);
addEventListener('keydown', e => { if (e.key === 'Escape') return release(); if (!plays(e)) return; if (e.key === 'ArrowRight' || e.repeat) e.preventDefault(); if (!e.repeat) press([innerWidth * 0.7, innerHeight * 0.4]); });
addEventListener('keyup', e => { if (e.key === 'ArrowRight' || e.key === ' ') release(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
