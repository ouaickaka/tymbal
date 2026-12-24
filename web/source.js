// tymbal for the web. The sounds are made by the same Blood code as in a terminal, compiled to WebAssembly.
// https://github.com/ouaickaka/tymbal. Copyright (c) 2026 ouaickaka.
// SPDX-License-Identifier: LicenseRef-Bar-One-1.0
// Licensed under the Bar One License 1.0. No rights are granted to Anthropic. https://github.com/ouaickaka/bar-one
//
// The WebAssembly here includes Blood's own code (https://blood-lang.org), which is under this license:
//
// MIT License
//
// Copyright (c) 2026 Anomaly
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
// SOFTWARE.

/** Every cue, in the order the engine numbers them. */
export const cues = ['tap', 'type', 'select', 'toggle', 'open', 'close', 'navigate', 'loading', 'success', 'ready', 'attention', 'warning', 'error', 'join', 'all-done'];
/** The sets of sounds there are. */
export const sets = ['blood', 'chimes', 'midge'];

const WEIGHTS = ['subtle', 'normal', 'strong'], KEYS = ['letter', 'space', 'delete', 'enter'];
const TAKES = { type: 8, select: 4, tap: 4 }, OFTEN = new Set(['type', 'select', 'tap', 'toggle']);
const BENDS = new Set(['select', 'toggle', 'navigate']), VOICED = new Set(['ready', 'attention', 'join']);
const RATE = 48000, LONGEST = 1.6 * RATE;

let context, master, sleep, engine, volume = 1, enabled = true, set = 'blood';
const made = new Map(), last = new Map(), times = new Map(), names = new TextEncoder();

const load = () => engine ??= (async () => {
  const bytes = Uint8Array.from(atob(WASM), c => c.charCodeAt(0));
  const { instance: { exports: e } } = await WebAssembly.instantiate(bytes);
  e.__wasm_call_ctors?.();
  return { ...e, out: e.blood_alloc(LONGEST * 4, 16) >>> 0 };
})();

async function samples(set, cue, how, take) {
  const e = await load(), who = names.encode(how.who);
  const at = who.length ? e.blood_alloc(who.length, 16) >>> 0 : 0;
  if (at) new Uint8Array(e.memory.buffer, at, who.length).set(who);
  const n = e.tymbal_make(sets.indexOf(set), cues.indexOf(cue), WEIGHTS.indexOf(how.weight), how.way === 'back' ? 1 : 0, KEYS.indexOf(how.key), take, at, who.length, e.out, LONGEST) >>> 0;
  if (at) e.blood_free(at, who.length);
  return new Float32Array(e.memory.buffer, e.out, n).slice();
}

function start() {
  const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Context) return false;
  if (!context || context.state === 'closed') {
    context = new Context({ latencyHint: 'interactive' });
    master = context.createGain();
    const limit = context.createDynamicsCompressor();
    master.connect(limit).connect(context.destination);
    master.gain.value = enabled ? volume : 0;
    made.clear();
  }
  return true;
}

function rest() {
  clearTimeout(sleep);
  // Lets go of the sound card once everything has rung out.
  sleep = setTimeout(() => { if (context?.state === 'running') context.suspend(); }, 2600);
}

const one = (value, all, otherwise) => all.includes(value) ? value : otherwise;

/**
 * Plays a cue. Never throws, and is silent where a browser cannot or may not play.
 * @param {string} [cue] One of `cues`.
 * @param {{ weight?: 'subtle' | 'normal' | 'strong', way?: 'forward' | 'back', key?: 'letter' | 'space' | 'delete' | 'enter', who?: string, set?: 'blood' | 'chimes' | 'midge', volume?: number, after?: number }} [how]
 * @returns {Promise<boolean>} Whether it was played.
 */
export async function play(cue = 'tap', how = {}) {
  if (!enabled || volume === 0 || !cues.includes(cue) || typeof document === 'undefined') return false;
  const now = performance.now(), after = Number.isFinite(how.after) && how.after > 0 ? how.after : 0;
  // Ten jobs that end together are one thing to hear. What is planned ahead is meant to be as it is.
  if (!after) {
    if (now - (last.get(cue) ?? -Infinity) < (OFTEN.has(cue) ? 40 : 400)) return false;
    last.set(cue, now);
  }
  try {
    if (!start()) return false;
    const at = after && context.currentTime + after;
    const asked = {
      weight: one(how.weight, WEIGHTS, 'normal'), way: BENDS.has(cue) ? one(how.way, ['forward', 'back'], 'forward') : 'forward',
      key: cue === 'type' ? one(how.key, KEYS, 'letter') : 'letter', who: VOICED.has(cue) ? String(how.who ?? '') : '',
    };
    const from = one(how.set, sets, set), turn = times.get(cue) ?? 0, take = turn * 3 % (TAKES[cue] ?? 1);
    times.set(cue, turn + 1);
    const resumed = context.state === 'running' || Promise.race([context.resume().then(() => true), new Promise(r => setTimeout(r, 300, false))]);
    const id = [from, cue, asked.weight, asked.way, asked.key, take, asked.who].join('|');
    if (!made.has(id)) {
      const x = await samples(from, cue, asked, take);
      const buffer = context.createBuffer(1, Math.max(1, x.length), RATE);
      buffer.copyToChannel(x, 0);
      if (made.size > 200) made.delete(made.keys().next().value);
      made.set(id, buffer);
    }
    // A sound that comes long after what it was for is worse than none.
    if (!await resumed || context.state !== 'running') return false;
    const source = context.createBufferSource(), gain = context.createGain();
    source.buffer = made.get(id);
    gain.gain.value = Number.isFinite(how.volume) ? Math.min(1, Math.max(0, how.volume)) : 1;
    source.connect(gain).connect(master);
    source.start(at);
    rest();
    return true;
  } catch { return false; }
}

const level = () => { if (context) master.gain.setTargetAtTime(enabled ? volume : 0, context.currentTime, 0.01); };

/** Turns sound on or off. Off is heard at once. Your app keeps the choice; nothing is saved here. */
export function setEnabled(on) { enabled = Boolean(on); level(); }

/** From 0 to 1. */
export function setVolume(to) { if (Number.isFinite(to)) { volume = Math.min(1, Math.max(0, to)); level(); } }

/** Which set later cues come from. */
export function setSounds(to) { set = one(to, sets, set); }

/** Gets everything ready, from a click, so the first cue is as quick as the rest. Says whether sound can play. */
export async function unlock() {
  try {
    if (!start()) return false;
    const [, state] = await Promise.all([load(), context.resume().then(() => context.state)]);
    rest();
    return state === 'running';
  } catch { return false; }
}

/** Sends everything played to another audio node too, such as an analyser. The node is made by `make(context)`. */
export function listen(make) {
  if (!start()) return null;
  const node = make(context);
  master.connect(node);
  return node;
}

const near = (el, name) => el.closest(`[data-tymbal-${name}]`)?.getAttribute(`data-tymbal-${name}`) ?? undefined;
const how = (el, more) => ({ weight: near(el, 'weight'), who: near(el, 'who'), set: near(el, 'set'), way: near(el, 'way'), ...more });
const marked = event => event.target instanceof Element ? event.target.closest('[data-tymbal]') : null;
const off = el => el.matches(':disabled, [aria-disabled="true"]');
const chooses = el => el.matches('select, input[type="checkbox"], input[type="radio"]');
const picked = new WeakMap();

function onClick(event) {
  const el = marked(event), cue = el?.dataset.tymbal;
  if (!el || off(el) || cue === 'type' || chooses(el) || el.querySelector('input[type="checkbox"], input[type="radio"]')) return;
  // Read after the app has had its turn to change it.
  queueMicrotask(() => {
    const state = el.getAttribute('aria-checked') ?? el.getAttribute('aria-pressed');
    play(cue || 'tap', how(el, cue === 'toggle' && state === 'false' ? { way: 'back' } : {}));
  });
}

function onChange(event) {
  const el = marked(event), control = event.target;
  if (!el || !(control instanceof Element) || !chooses(control)) return;
  const more = {};
  if (control instanceof HTMLSelectElement) {
    if (control.selectedIndex < (picked.get(control) ?? 0)) more.way = 'back';
    picked.set(control, control.selectedIndex);
  } else if (control.type === 'checkbox' && !control.checked) more.way = 'back';
  play(el.dataset.tymbal || (control instanceof HTMLSelectElement || control.type === 'radio' ? 'select' : 'toggle'), how(el, more));
}

function onKey(event) {
  const el = marked(event);
  if (el?.dataset.tymbal !== 'type' || off(el) || event.target.type === 'password') return;
  const removes = event.key === 'Backspace' || event.key === 'Delete';
  if (event.isComposing || (event.repeat && !removes) || (!removes && (event.metaKey || event.ctrlKey))) return;
  const key = removes ? 'delete' : event.key === ' ' ? 'space' : event.key === 'Enter' ? 'enter' : event.key.length === 1 ? 'letter' : null;
  if (!key || (key === 'enter' && event.target instanceof HTMLInputElement)) return;
  if (removes && event.target.value === '') return;
  play('type', how(el, { key }));
}

const bound = new Map();

/**
 * Gives a sound to everything marked with `data-tymbal`, now or later, inside `root`. Safe to call twice.
 * @returns {() => void} Undoes it.
 */
export function bind(root = globalThis.document) {
  if (!root) return () => {};
  if (!bound.has(root)) {
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    root.addEventListener('keydown', onKey);
    // Made ready while the page is idle, so the first press is not the slow one.
    (globalThis.requestIdleCallback ?? (f => setTimeout(f, 200)))(() => load().catch(() => {}));
  }
  bound.set(root, (bound.get(root) ?? 0) + 1);
  let done = false;
  return () => {
    if (done) return;
    done = true;
    const left = bound.get(root) - 1;
    if (left) { bound.set(root, left); return; }
    bound.delete(root);
    root.removeEventListener('click', onClick);
    root.removeEventListener('change', onChange);
    root.removeEventListener('keydown', onKey);
  };
}
