// The journey's sound, one clock for it and the picture. Everything heard is one of Bruit's own cues, made by the
// engine above; what is the page's own is where it is placed, how muffled it is, and the room.

/** When each part begins, in seconds from the press. */
const PARTS = { opens: 2.4, through: 4.4, song: 4.8, breath: 10.6, heart: 11.3, held: 17.3, bang: 17.8, rest: 19.8 };
/** The heart's beats as it builds, closer and closer, and never more than three in a second. */
const BUILD = [12.15, 12.95, 13.65, 14.3, 14.9, 15.45, 15.95, 16.4, 16.8, 17.15];
const NAMES = ['fabre', 'treat', 'bates', 'wallace', 'merian', 'ross'];
const MUFFLED = 420, OPEN = 18000;

/** Each set has its own piece. `on` adds a cue; `w` is 0 for subtle, 1, or 2 for strong. Something joins every bar. */
const PIECES = {
  // A heart, and what drips to it.
  blood: { bpm: 112, play(bar, step, w, on) {
    if (w === 0) {
      if (step === 0) on('tap', 0.9, { beat: 2 });
      if (step === 3) on('close', 0.6, { beat: 1 });
    } else {
      if (step % 8 === 0 || (w === 2 && step % 4 === 0) || (bar > 4 && step === 10)) on('tap', 0.95, { weight: 'strong', beat: 2 });
      if (step % 8 === 4) on('close', 0.7, { weight: 'strong', beat: 1 });
    }
    if (w && bar > 0 && step % 4 === 2) on('type', 0.7);
    if (w && bar > 2 && step % 2 === 1) on('type', 0.35, { key: step % 4 === 1 ? 'space' : 'letter' });
    if (bar > 1 && step % 2 === 0 && [0, 2, 3, 5, 6][(step / 2 + bar * 3) % 8 % 5] % (3 - w) === 0) on('ready', 0.55, { weight: 'subtle', who: NAMES[(step / 2 + bar) % 6] });
    if (w && bar > 3 && [3, 6, 11, 14].includes(step)) on('select', 0.6, { way: step > 8 ? 'back' : 'forward' });
    if (bar > 2 && bar % 2 === 1 && step === 12) on('navigate', 0.7);
    if (bar > 3 && bar % 4 === 0 && step === 0) on('success', 0.6);
    if (w === 2 && bar > 3 && bar % 2 === 1 && step === 14) on('error', 0.6);
    if (bar > 5 && bar % 2 === 0 && step === 0) on('attention', 0.5);
  } },
  // A music box that winds itself up.
  chimes: { bpm: 88, play(bar, step, w, on) {
    if (step === 0) on('loading', 0.8, { beat: 2 });
    if (step % 8 === 4) on('tap', 0.7, { beat: 1 });
    const every = [4, 2, 1][w];
    if (step % every === 0 && (bar + step) % 5 !== 4) on('ready', step % 4 ? 0.4 : 0.65, { weight: 'subtle', who: NAMES[(step / every * 2 + bar * 3) % 6] });
    if (bar > 1 && step === 8) on('toggle', 0.5, { way: bar % 2 ? 'back' : 'forward' });
    if (bar > 1 && bar % 2 === 0 && step === 0) on('success', 0.75);
    if (w && bar > 2 && step % 4 === 2) on('select', 0.45, { way: step > 8 ? 'back' : 'forward' });
    if (bar > 3 && bar % 4 === 3 && step === 0) on('join', 0.7);
    if (w === 2 && bar > 3 && step % 8 === 0) on('close', 0.6, { weight: 'strong', beat: 1 });
    if (bar > 4 && bar % 4 === 1 && step === 0) on('all-done', 0.6);
  } },
  // A swarm on a warm evening: a hum underneath, calls and answers over it, and fly-pasts.
  midge: { bpm: 132, play(bar, step, w, on) {
    if (step % 8 === 0) on('loading', 0.75, { beat: 2 });
    if (step === 4 || (w && step === 12)) on('close', 0.55, { beat: 1 });
    if (bar > 0 && [0, 6, 10].slice(0, w + 1).includes(step)) on('ready', 0.6, { who: NAMES[(bar * 2 + step / 2) % 6] });
    if (w && bar > 1 && step % 4 === 3) on('select', 0.6, { way: step > 8 ? 'back' : 'forward' });
    if (w === 2 && bar > 1 && step % 2 === 1) on('type', 0.5, { key: step % 4 === 1 ? 'enter' : 'letter' });
    if (bar > 1 && step === 14) on('navigate', 0.8, { way: bar % 2 ? 'back' : 'forward' });
    if (bar > 2 && bar % 2 === 1 && step === 8) on('success', 0.7);
    if (bar > 3 && bar % 4 === 2 && step === 0) on('warning', 0.5);
    if (bar > 3 && bar % 4 === 0 && step === 0) on('all-done', 0.8);
  } },
};

function soundtrack(engine) {
  let context = null, master = null, room = null, giving = 0;
  const made = new Map();
  const perf = () => performance.now() / 1000;

  /** Asks the phone to be heard even when it is on silent, and hands it back `after` seconds from now. */
  function session(after) {
    const s = navigator.audioSession;
    if (!s) return;
    clearTimeout(giving);
    s.type = 'playback';
    if (after) giving = setTimeout(() => { s.type = 'auto'; context?.suspend(); }, after * 1000);
  }
  /** Only from a press, a lift or a key: a phone allows sound from nothing else. */
  function wake() {
    const Context = window.AudioContext ?? window.webkitAudioContext;
    if (!Context) return;
    session();
    // A call or another app leaves it interrupted, and the surest way back is a new one.
    if (context && (context.state === 'closed' || context.state === 'interrupted')) { context.close?.().catch(() => {}); context = null; }
    if (!context) {
      context = new Context({ latencyHint: 'interactive' });
      const limit = context.createDynamicsCompressor();
      limit.threshold.value = -10; limit.knee.value = 6; limit.ratio.value = 12; limit.attack.value = 0.003; limit.release.value = 0.2;
      master = context.createGain();
      master.gain.value = 0.9;
      master.connect(limit).connect(context.destination);
      // A very large room: noise that dies away.
      const tail = context.createBuffer(2, context.sampleRate * 3.2, context.sampleRate);
      for (const k of [0, 1]) { const d = tail.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3 * 0.16; }
      room = tail;
      made.clear();
    }
    if (context.state !== 'running') context.resume().catch(() => {});
  }
  const running = () => context?.state === 'running';
  /** The time of what is at the speakers this moment, on the context's clock. */
  function heard() {
    const at = context.getOutputTimestamp?.();
    if (at?.performanceTime > 0 && at.contextTime > 0) return at.contextTime + (performance.now() - at.performanceTime) / 1000;
    return context.currentTime - (context.outputLatency || 0);
  }

  function buffer(set, cue, how) {
    const id = [set, cue, how.weight, how.way, how.key, how.who].join('|');
    let one = made.get(id);
    if (!one) {
      const owner = context;
      one = { ready: null, later: engine.samples(set, cue, how, 0).then((x) => { one.ready = owner.createBuffer(1, Math.max(1, x.length), 48000); one.ready.copyToChannel(x, 0); return one.ready; }) };
      made.set(id, one);
    }
    return one;
  }
  /** One cue into `to`, at a time, a speed and a place. */
  function voice(to, when, set, cue, { weight = 'normal', way = 'forward', key = 'letter', who = '', gain = 1, rate = 1, pan = 0 } = {}) {
    const owner = context, one = buffer(set, cue, { weight, way, key, who });
    const start = (b) => {
      if (owner !== context) return;
      const source = owner.createBufferSource(), level = owner.createGain(), side = owner.createStereoPanner();
      source.buffer = b;
      source.playbackRate.value = rate;
      level.gain.value = gain;
      side.pan.value = pan;
      source.connect(level).connect(side).connect(to);
      source.start(Math.max(when, owner.currentTime));
    };
    if (one.ready) start(one.ready); else one.later.then(start);
  }
  const node = (to, gain = 1) => { const g = context.createGain(); g.gain.value = gain; g.connect(to); return g; };
  const muffle = (to, hz) => { const f = context.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = hz; f.connect(to); return f; };
  /** A heartbeat: two strokes. */
  function thud(to, when, set, gain, rate = 0.6) {
    voice(to, when, set, 'tap', { weight: 'strong', gain, rate });
    voice(to, when + 0.22, set, 'close', { gain: gain * 0.6, rate: rate * 0.9 });
  }

  /**
   * The bang as one sound: four strong cues on top of each other, low and lower, brought up to nearly all there is.
   * Each cue is small, and how loud they come out differs from set to set; this way the end is as loud in all three.
   */
  async function loud(set, way) {
    const parts = [['tap', 0.3, 1], ['tap', 0.55, 0.65], ['close', 0.42, 0.75], ['error', 0.5, 0.55]];
    const made_ = await Promise.all(parts.map(([cue]) => { const one = buffer(set, cue, { weight: 'strong', way, key: 'letter', who: '' }); return one.ready ?? one.later; }));
    const out = new Float32Array(Math.max(...parts.map(([, rate], k) => Math.floor(made_[k].length / rate))));
    parts.forEach(([, rate, gain], k) => {
      const x = made_[k].getChannelData(0);
      for (let i = 0; i < out.length; i++) { const at = i * rate, n = Math.floor(at); if (n + 1 < x.length) out[i] += (x[n] + (x[n + 1] - x[n]) * (at - n)) * gain; }
    });
    let top = 0;
    for (const v of out) top = Math.max(top, Math.abs(v));
    const b = context.createBuffer(1, out.length, 48000);
    b.copyToChannel(out.map((v) => v / (top || 1) * 0.82), 0);
    return b;
  }

  /** At rest, through a stethoscope: far off and muffled. */
  function beat(set) {
    if (!running()) return;
    session(2);
    thud(muffle(master, MUFFLED), context.currentTime + 0.03, set, 0.5);
  }

  /**
   * One journey. `time()` is how long it has been going as it is heard; `beats` holds when each beat sounds on that
   * same scale, for the picture to close on. With no sound to be had it keeps time by itself.
   */
  function journey({ set, weight, back }) {
    const began = perf(), beats = [];
    let t0 = context ? context.currentTime + 0.02 : 0, silent = !context, last = 0, step = 0, rush = 0, cell = 4.6, done = false, inHeart = false;
    let all, wall, bus, song, air, send, boom, burst, hit = null, gone = false;
    const climb = [...BUILD];
    const way = back ? 'back' : 'forward';
    const clock = () => context.currentTime - t0;
    if (!silent) {
      session();
      all = node(master);
      wall = muffle(all, MUFFLED);
      bus = node(wall);
      song = node(bus, 0);
      air = node(bus, 0);
      const hall = context.createConvolver();
      hall.buffer = room;
      send = node(hall, 0);
      hall.connect(all);
      bus.connect(send);
      const f = wall.frequency, g = (p, v, at, over) => p.setTargetAtTime(v, t0 + at, over);
      f.setValueAtTime(MUFFLED, t0 + PARTS.opens);
      f.exponentialRampToValueAtTime(OPEN, t0 + PARTS.through);
      // The rush of blood comes up with the way in, and the song grows out of it.
      g(air.gain, 0.5, PARTS.opens, 0.8);
      g(song.gain, 0.8, PARTS.song, 1.6);
      // A held breath, then the room of the heart.
      g(bus.gain, 0.06, PARTS.breath, 0.1);
      g(bus.gain, 1, PARTS.heart - 0.02, 0.01);
      g(send.gain, 0.55, PARTS.heart - 0.02, 0.01);
      // The build stays under, to leave room for the bang, and rises all the way. Then nearly nothing.
      bus.gain.setTargetAtTime(0.5, t0 + PARTS.heart + 0.6, 0.2);
      bus.gain.setTargetAtTime(0.72, t0 + 13.5, 1.6);
      g(bus.gain, 0.02, PARTS.held, 0.05);
      g(air.gain, 0.02, PARTS.held, 0.05);
      g(send.gain, 0.05, PARTS.held, 0.05);
      // The bang goes past the limiter, which would flatten it, into the room and straight out.
      boom = node(context.destination, 1);
      burst = context.createConvolver();
      burst.buffer = room;
      const echo = node(boom, 0.7);
      burst.connect(echo);
      hit = loud(set, way);
      for (const [cue, w] of [['tap', 'strong'], ['close', 'normal'], ['close', 'strong']]) buffer(set, cue, { weight: w, way: 'forward', key: 'letter', who: '' });
    }
    const size = ['subtle', 'normal', 'strong'][weight], pace = [0.86, 1, 1.1][weight], long = 60 / (PIECES[set].bpm * pace) / 4;
    // Slow and faint at first, then nearer and quicker.
    const early = [0.4, 1.55, 2.65, 3.65, 4.5].map((at) => ({ at, gain: 0.55 + at * 0.09 }));
    const push = (at) => { beats.push(at); if (beats.length > 24) beats.shift(); };

    /** The heart bursts: everything at once, then the room, and one soft beat to end on. */
    function bang() {
      gone = true;
      if (silent) return;
      const at = t0 + PARTS.bang;
      hit.then((one) => {
        for (const to of [boom, burst]) {
          const source = context.createBufferSource();
          source.buffer = one;
          source.connect(to);
          source.start(Math.max(at, context.currentTime));
        }
      });
      thud(muffle(boom, MUFFLED * 3), t0 + PARTS.rest + 0.15, set, 0.22);
      const old = [all, boom];
      setTimeout(() => { for (const n of old) n.disconnect(); }, (PARTS.rest + 3.5 - clock()) * 1000);
    }

    /** Hands over what is due in the next third of a second. */
    function ahead() {
      if (done) return;
      const now = silent ? perf() - began : clock(), until = now + 0.3;
      if (gone) return;
      while (climb.length && climb[0] < until) {
        const at = climb.shift(), up = (at - PARTS.heart) / 6;
        push(at);
        if (!silent) thud(bus, t0 + at, set, 0.7 + 0.45 * up, 0.5 + 0.22 * up);
      }
      if (until > PARTS.bang) { bang(); return; }
      while (early.length && early[0].at < until) {
        const { at, gain } = early.shift();
        push(at);
        if (!silent) thud(bus, t0 + at, set, gain);
      }
      // The blood going past: the same breath of a cue, over and over, swelling on each beat and with the speed.
      for (; PARTS.opens + rush * 0.13 < Math.min(until, PARTS.held); rush++) {
        const at = PARTS.opens + rush * 0.13, fast = Math.min(1, (at - PARTS.opens) / 5) + Math.max(0, (at - PARTS.heart) / 6), on = beats.some((b) => at >= b - 0.02 && at < b + 0.2);
        if (!silent) voice(air, t0 + at, 'blood', 'navigate', { weight: 'subtle', rate: 0.28 + fast * 0.3 + Math.random() * 0.08, gain: on ? 1.1 : 0.45, pan: Math.random() * 1.2 - 0.6 });
      }
      // Cells going by, on one side and the other.
      for (; cell < until && cell < PARTS.breath; cell += 0.42 + Math.random() * 0.4) {
        if (!silent) voice(bus, t0 + cell, set, Math.random() < 0.5 ? 'type' : 'select', { weight: 'subtle', rate: 0.5 + Math.random() * 0.3, gain: 0.55, pan: (beats.length % 2 ? 1 : -1) * (0.55 + Math.random() * 0.35) });
      }
      if (!inHeart && until > PARTS.heart) {
        inHeart = true; step = 0;
        push(PARTS.heart);
        if (!silent) { voice(all, t0 + PARTS.heart, set, 'tap', { weight: 'strong', rate: 0.36, gain: 1.3 }); voice(send, t0 + PARTS.heart, set, 'tap', { weight: 'strong', rate: 0.36, gain: 1.6 }); voice(bus, t0 + PARTS.heart + 0.3, set, 'close', { weight: 'strong', rate: 0.45, gain: 0.9 }); }
      }
      // The song: from the artery on, and from its first beat again in the heart, fuller.
      for (let at; (at = (inHeart ? PARTS.heart : PARTS.song) + step * long) < until; step++) {
        if (!inHeart && at >= PARTS.breath || at >= PARTS.held) break;
        const bar = Math.floor(step / 16) + (inHeart ? 4 : 0), s = step % 16;
        PIECES[set].play(bar, back ? 15 - s : s, weight, (cue, volume, how = {}) => {
          // In the heart the picture follows the build's own beats.
          if (how.beat && !inHeart) push(at);
          if (!silent) voice(inHeart || how.beat ? bus : song, t0 + at, set, cue, { weight: size, ...how, gain: volume * (how.beat ? 0.85 : 0.6), way: back ? (how.way === 'back' ? 'forward' : 'back') : how.way });
        });
      }
    }
    const timer = setInterval(ahead, 40);
    ahead();

    return {
      beats,
      bang: PARTS.bang,
      rest: PARTS.rest,
      time() {
        // A context that will not start must not leave the picture standing.
        if (!silent && !running() && perf() - began > 0.6 && last < 0.05) silent = true;
        if (silent) return (last = perf() - began);
        return (last = Math.max(last, heard() - t0));
      },
      /** `gentle` closes the skin again. Otherwise: one last beat, silence, the rush out, and the words coming to rest. */
      end(gentle) {
        done = true;
        clearInterval(timer);
        if (silent) return;
        boom.disconnect();
        const now = context.currentTime;
        session(6);
        if (gentle) {
          wall.frequency.cancelScheduledValues(now);
          wall.frequency.setTargetAtTime(MUFFLED, now, 0.12);
          all.gain.setTargetAtTime(0, now + 0.15, 0.16);
          setTimeout(() => all.disconnect(), 1500);
          return;
        }
        voice(all, now + 0.02, set, 'tap', { weight: 'strong', rate: 0.42, gain: 1 });
        all.gain.setValueAtTime(1, now + 0.2);
        all.gain.linearRampToValueAtTime(0, now + 0.26);
        const after = node(master);
        for (let k = 0; k < 6; k++) voice(after, now + 0.75 + k * 0.07, 'blood', 'navigate', { weight: 'subtle', way: 'back', rate: 0.5 + k * 0.14, gain: 0.75 - k * 0.08 });
        for (let k = 0; k < 9; k++) voice(after, now + 1.15 + k * 0.085 + Math.random() * 0.03, set, 'type', { weight: 'subtle', rate: 1.1 + Math.random() * 0.6, gain: 0.3, pan: Math.random() * 1.4 - 0.7 });
        const far = muffle(after, MUFFLED);
        thud(far, now + 2.3, set, 0.45);
        thud(far, now + 3.45, set, 0.3);
        setTimeout(() => { all.disconnect(); after.disconnect(); }, 5500);
      },
      /** At once: the page was left, or changed size. */
      stop() {
        done = true;
        clearInterval(timer);
        if (!silent) boom.disconnect();
        if (!silent) { all.gain.setTargetAtTime(0, context.currentTime, 0.02); setTimeout(() => all.disconnect(), 300); session(0.4); }
      },
    };
  }
  return { wake, beat, journey, session, running };
}
