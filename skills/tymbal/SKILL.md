---
name: tymbal
description: Add interface sounds to a Blood terminal app or to a website with tymbal. Use when asked to add sound, audio cues, earcons, notification or typing sounds, or when a project already uses tymbal and a cue has to be chosen, changed or turned off.
---

# tymbal

Fifteen cues, one for each thing an app does. The same Blood code makes them in a terminal and in a browser. No recordings, no dependencies.

First find out which kind of project this is: `package.blood` means a terminal app, a web page or `package.json` means the web. Then follow that part, and "Choosing cues" for both.

## A Blood terminal app

1. Install it, in the folder of the app's `package.blood`:

   ```sh
   blood pkg add github:ouaickaka/tymbal@v0.4.0 --path tymbal --caps Clock,Fs,Process --allow-ffi
   ```

2. Open the sound system in `main`. **It has to be `main`:** Blood refuses `provide { tymbal.AudioSys }` in any other function. If the app already has a `provide` there, add `tymbal.AudioSys` to it.

   ```blood
   pub fn main() needs { std.sys.Host } {
       provide { tymbal.AudioSys } {
           let sound = tymbal.Speaker.new("${std.sys.Env.var("HOME") ?? "/tmp"}/.cache/YOUR-APP/sounds", tymbal.Blood {})
           // What main did before goes here, given `mut sound` where it plays something.
       }
   }
   ```

3. Make one speaker and pass it on as `mut`. Functions that play need these:

   ```blood
   fn finish(mut sound: tymbal.Speaker<tymbal.Blood>) needs { tymbal.AudioSys, std.sys.Clock, std.sys.Fs, std.sys.Process } {
       sound.play(.Success)
       sound.play(.Ready, tymbal.How { who: "fabre", weight: .Subtle })
   }
   ```

   `play` returns at once and never fails. In an app that keeps its state in a struct, keep the speaker there.

4. A sound stops when the program ends. A command that exits straight after its last cue has to wait for it, but only if sound is on:

   ```blood
   if sound_is_on { std.sys.Clock.sleep(std.time.seconds(1)) }
   ```

5. Check it: `blood check`, then run the app and make each cue happen. A cue that was played has left a `.wav` in the cache folder. Commit `package.lock` with the rest.

It needs Blood 0.0.21 or newer.

Sets: `tymbal.Blood {}` (drops, heartbeats, flow) and `tymbal.Chimes {}` (glass and wood). For an app's own set, see "Your own sounds" in the README.

It plays on macOS and Linux. On Windows it is silent.

## A website

1. Load it. Use the project's own way of adding a module; with no build step, use the link:

   ```html
   <script type="module">
     import { bind } from 'https://cdn.jsdelivr.net/gh/ouaickaka/tymbal@v0.4.0/web/tymbal.js';
     bind();
   </script>
   ```

   With a `package.json` and a bundler, `npm install tymbal` (use the project's own package manager) and `import { bind } from 'tymbal'`. Types for TypeScript come with it.

   A page whose code is a plain `<script>` cannot see a module's imports. Load it like this instead, which also leaves the page working if the file cannot be fetched:

   ```js
   let play = () => {};
   import('https://cdn.jsdelivr.net/gh/ouaickaka/tymbal@v0.4.0/web/tymbal.js').then(t => { play = t.play; t.bind(); }, () => {});
   ```

2. Mark what should make a sound. `bind()` also covers what is added later, so call it once. In React: `useEffect(() => bind(), [])`, in a client component if the framework has them. Vue: `onMounted`. Svelte: `onMount(() => bind())`.

   ```html
   <button data-tymbal="tap">Save</button>
   <select data-tymbal="select">…</select>
   <label data-tymbal="toggle"><input type="checkbox"> Dark mode</label>
   <button data-tymbal="close" data-tymbal-weight="strong">Delete</button>
   ```

3. Play outcomes from code, where they are known, not on the click that started them:

   ```js
   // import { bind, play } from the same file
   play('loading');
   try { await deploy(); play('success', { weight: 'strong' }); } catch { play('error'); }
   ```

4. Browsers allow no sound before the first click or key press. Do not try to play on page load.

Other calls: `setEnabled(on)`, `setVolume(0 to 1)`, `setSounds('blood' | 'chimes' | 'midge')`, `unlock()`.

## Choosing cues

Pick by the job, not by how it sounds. Names are `.Tap` in Blood and `'tap'` on the web; `AllDone` is `'all-done'`.

| Cue | Job |
| --- | --- |
| `Tap` | Something is pressed or sent |
| `Type` | A key is typed |
| `Select` | The choice moves. `way` back for up or earlier |
| `Toggle` | On or off. `way` back for off |
| `Open`, `Close` | A menu or dialog. `Close`, strong, for deleting. `Close` for stopping work |
| `Navigate` | Another page or tab. `way` back for the previous one |
| `Loading` | Slow work starts |
| `Success` | It is done. Subtle for saved or copied, strong for deployed or paid |
| `Ready` | There is something to read: an answer, a message |
| `Attention` | It cannot go on without the user |
| `Warning` | Done, but look at it |
| `Error` | It did not work. Subtle for something typed that is not valid |
| `Join` | Someone new |
| `AllDone` | Several things were running, and all of them went well |

- `weight`: subtle, normal or strong. How much it matters, not how loud.
- `who`: a name. `Ready`, `Attention` and `Join` then always have the same voice for it. Use it when there are several agents or people.

## Rules

- **Start with few.** On by default: how something ended or that someone is needed (`Success`, `Error`, `Warning`, `Ready`, `Attention`, `AllDone`). Off until asked for: everything that answers a key or a click (`Type`, `Select`, `Toggle`, `Open`, `Close`, `Navigate`, `Tap`), unless the user asked for those sounds.
- **One end, one cue.** When a run ends, play only the one that matters most: `Error` if anything failed, then `Warning`, then `AllDone` for several things or `Success` for one.
- **Always give a way to turn sound off,** and save that choice in the app's own settings. tymbal saves nothing. Terminal: `sound.set_on(false)`; a small command with no settings can read an environment variable, such as `MYAPP_SOUND=off`. Web: `setEnabled(false)`.
- **One cue per thing that happens.** Never one per word of a reply, line of a log, command an agent runs, or pointer passing over something.
- **Never `Type` in a password field.** The web version sees to that by itself; a terminal app has to.
- Do not play a sound where a message is needed. Sound comes on top of what is on the screen.

When done, tell the user which moments have which cue, how to turn it off, and that they should listen: you cannot hear whether it is right.
