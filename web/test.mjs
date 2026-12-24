// The browser's sounds are the terminal's, sample for sample. Usage: node web/test.mjs FOLDER, where FOLDER
// was filled by `tymbal write`.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const source = readFileSync(new URL('./tymbal.js', import.meta.url), 'utf8');
const { cues, play, bind, samples } = await import('data:text/javascript;base64,' + Buffer.from(source.replace('async function samples', 'export async function samples')).toString('base64'));

for (const cue of cues) {
  const file = readFileSync(`${process.argv[2]}/${cue}.wav`), n = (file.length - 44) / 2;
  const x = await samples('blood', cue, { weight: 'normal', way: 'forward', key: 'letter', who: '' }, 0);
  assert.equal(x.length, n, cue);
  for (let k = 0; k < n; k++) assert.ok(Math.abs(x[k] * 32767 - file.readInt16LE(44 + k * 2)) <= 0.51, `${cue} at ${k}`);
  assert.ok((await samples('chimes', cue, { weight: 'normal', way: 'forward', key: 'letter', who: '' }, 0)).length > 0);
  const midge = await samples('midge', cue, { weight: 'strong', way: 'back', key: 'enter', who: 'fabre' }, 1);
  assert.ok(midge.length > 0 && midge.every(v => Math.abs(v) <= 0.81), `midge ${cue}`);
}
// The same name is the same voice, and names matter.
const as = who => samples('blood', 'ready', { weight: 'normal', way: 'forward', key: 'letter', who }, 0);
assert.deepEqual(await as('fabre'), await as('fabre'));
assert.notDeepEqual(await as('fabre'), await as('treat'));
// On a server there is nothing to play and nothing to bind, and neither is an error.
assert.equal(await play('success'), false);
bind()();
console.log(`${cues.length} cues are the same in the browser`);
