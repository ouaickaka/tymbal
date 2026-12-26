# Bruit

[![Bruit: an artery drawn in red characters, blood moving through it](docs/media/bruit.png)](https://bruit.byeblud.com/)

**[Hear every sound](https://bruit.byeblud.com/)** · [npm](https://www.npmjs.com/package/@ouaickaka/bruit)

Interface sounds for terminal apps and websites, written in [Blood](https://blood-lang.org). Fifteen cues, one for each thing an app does. Each is made by the program when it is needed: no recordings, no dependencies.

A bruit (said "broo-ee") is the whooshing sound blood makes in an artery, heard through a stethoscope.

Bruit was called tymbal until 0.4.0.

## With an agent

Paste this to it:

```text
Set up Bruit from https://github.com/ouaickaka/bruit and read its skill.
```

[The skill](https://github.com/ouaickaka/bruit/blob/main/skills/bruit/SKILL.md) tells it how to install Bruit in a terminal app or on a website, which cue fits which moment, and to leave you a way to turn it off. To keep it, copy `skills/bruit` into your agent's skills folder.

## Install

```sh
blood pkg add github:ouaickaka/bruit@v0.5.1 --path bruit --caps Clock,Fs,Process --allow-ffi
```

It needs the clock (so ten jobs ending together are one sound), files (where sounds are kept once made), processes (to play them on Linux) and FFI (to play them on a Mac). It never uses the network. Blood 0.0.21 or newer.

## Quick start

```blood
pub fn main() needs { std.sys.Host } {
    provide { bruit.AudioSys } {
        let sound = bruit.Speaker.new("/path/to/your/cache", bruit.Blood {})
        sound.play(.Success)
        // The sound stops if the program ends.
        std.sys.Clock.sleep(std.time.seconds(1))
    }
}
```

`provide { bruit.AudioSys }` has to be in your `main`. Blood lets an app hand out access to the system there and nowhere else.

## On the web

The same code, compiled to WebAssembly: one file, 31 KB compressed, and the sounds match the terminal's sample for sample. Mark what should make a sound, then call `bind()` once.

```html
<button data-bruit="tap">Save</button>
<textarea data-bruit="type"></textarea>
<label data-bruit="toggle"><input type="checkbox"> Dark mode</label>

<script type="module">
  import { bind, play } from 'https://cdn.jsdelivr.net/gh/ouaickaka/bruit@v0.5.1/web/bruit.js';
  bind();
</script>
```

With a bundler, or for the types, install it:

```sh
npm install @ouaickaka/bruit
```

```js
import { bind, play } from '@ouaickaka/bruit';
```

It is plain JavaScript with types for TypeScript, and works on whatever ends up in the page. In React, call it once: `useEffect(() => bind(), [])`. In Vue, `onMounted`; in Svelte, `onMount(() => bind())`. On a server it does nothing. Tried with React, Vue, Svelte, Astro and Next.js, and with pages from Python, Ruby and Go.

For what is not a click, play it from your code:

```js
play('success');
play('attention', { who: 'fabre', weight: 'strong' });
```

| Call | What it does |
| --- | --- |
| `bind(root)` | Gives a sound to everything marked, now or later. Returns a function that undoes it |
| `play(cue, how)` | Plays a cue. `how` takes `weight`, `way`, `key`, `who`, `set`, `volume` and `after`, in seconds |
| `unlock()` | From a click, gets everything ready and says whether sound can play |
| `setEnabled(on)`, `setVolume(0 to 1)` | Your app keeps the settings; Bruit saves none |
| `setSounds('chimes')` | Changes the set: `'blood'`, `'chimes'` or `'midge'` |

On an iPhone, sound is allowed only from the moment a finger is lifted, so play from a tap, not from a hold. A phone on silent keeps the sounds quiet, as sounds of an app should; if yours must be heard anyway, set `navigator.audioSession.type` to `'playback'` where it exists.

`data-bruit-weight`, `data-bruit-who`, `data-bruit-set` and `data-bruit-way` work on an element or anything around it. Passwords, disabled controls and shortcuts stay silent, and so does a form the browser refuses to send. Browsers allow no sound until someone has clicked or typed.

## Which cue?

Pick by the job, not by the sound.

| Moment | Cue | How |
| --- | --- | --- |
| A message or command is sent | `Tap` | |
| A key is typed | `Type` | `key` for space, delete and enter |
| The choice in a list or menu moves | `Select` | `way: .Back` for up |
| A completion is accepted | `Select` | |
| A setting is switched on or off | `Toggle` | `way: .Back` for off |
| A menu, panel or palette opens or closes | `Open`, `Close` | `.Subtle` |
| A dialog opens or closes | `Open`, `Close` | |
| Something is deleted | `Close` | `.Strong` |
| Another tab, page or chat | `Navigate` | `way: .Back` for the previous one |
| Undo, redo | `Navigate` | `.Subtle`, `way: .Back` for undo |
| Copied, saved | `Success` | `.Subtle` |
| A build, test run or download starts | `Loading` | |
| It finished | `Success` | |
| It was deployed, published or paid | `Success` | `.Strong` |
| It finished with warnings, or is retrying | `Warning` | |
| It failed, or was refused | `Error` | |
| What was typed is not valid | `Error` | `.Subtle` |
| An agent has answered | `Ready` | `.Subtle`, `who` |
| Long work finished while you were away | `Ready` | `.Strong`, `who` |
| An agent needs a yes or an answer | `Attention` | `who` |
| A reminder is due | `Attention` | |
| Work is stopped by hand | `Close` | |
| A new agent, person or connection | `Join` | `who` |
| Several things were running, and all went well | `AllDone` | |
| Each word of a reply, each line of a log, each command an agent runs | nothing | |

What happens in bursts wears any sound out. Play one cue when the run ends.

When a run ends, play the one that matters most: `Error` if anything failed, then `Warning`, then `AllDone` or `Success`.

Start with how things ended and who is needed: `Success`, `Error`, `Warning`, `Ready`, `Attention` and `AllDone`. Leave typing, choices and menus off until someone asks, and never play `Type` for a password.

## How it was called for

```blood
sound.play(.Success, bruit.How { weight: .Strong })
sound.play(.Navigate, bruit.How { way: .Back })
sound.play(.Attention, bruit.How { who: "fabre" })
```

| Field | Values | What it does |
| --- | --- | --- |
| `weight` | `.Subtle`, `.Normal`, `.Strong` | How much it matters. Each is its own arrangement, not a volume |
| `way` | `.Forward`, `.Back` | Bends `Select`, `Toggle` and `Navigate` the other way |
| `key` | `.Letter`, `.Space`, `.Delete`, `.Enter` | Makes the big keys lower and longer |
| `who` | any name | Gives `Ready`, `Attention` and `Join` one of ten voices, always the same for the same name |

A field a cue takes no notice of is ignored.

## Speaker

| Call | What it does |
| --- | --- |
| `Speaker.new(folder, sounds)` | Makes a speaker. The folder keeps sounds once made; use your app's cache |
| `play(cue, how)` | Plays a cue and returns at once. If anything goes wrong it is silent; it never fails |
| `prepare(cues)` | Makes cues ahead of time, so the first of each is as quick as the rest |
| `set_on(bool)` | Turns sound on or off, from the next cue |
| `set_volume(0.0 to 1.0)` | On top of the system's own volume |

Your app keeps the settings; Bruit saves none.

## The sounds

| Set | What it is made of |
| --- | --- |
| `Blood` | The one to start with. Drops, a heartbeat and the rush of blood in a vein |
| `Chimes` | Glass, wood and air |
| `Midge` | Midges, for [an app named after one](examples/midge). On the web, or as an example of your own set |

In a drop, what you hear is the air it traps, ringing: its pitch rises as the hole above it closes. Success is three drops in tune. A heart going fast means someone needs you, one that skips is a warning, and one that starts is someone new.

## Your own sounds

A set of sounds is anything that says what each cue is made of. The cues, how loud they are and what they mean stay the same.

```blood
@derive(Copy)
pub struct Hum {}

impl bruit.Sounds for Hum {
    fn name(s: Hum) -> str { "hum" }
    fn layers(s: Hum, c: bruit.Cue, how: bruit.How, drift: f64) -> Vec<bruit.Layer> {
        match c {
            .Success => [
                bruit.Layer { body: .Mallet, hz: 523.0, fall: 0.12 },
                bruit.Layer { body: .Mallet, hz: 784.0, fall: 0.14, at: 0.07 },
            ],
            _ => [bruit.Layer { body: .Glass, hz: 880.0 * drift, fall: 0.05 }],
        }
    }
}
```

| Field of a layer | What it is |
| --- | --- |
| `body` | `.Glass`, `.Mallet`, `.Pure`, `.Air`, or `.Stack` with your own overtones |
| `hz` | The pitch |
| `from`, `over` | Start at another pitch and take this long to arrive |
| `at` | When it starts |
| `rise`, `hold`, `fall` | How it comes, stays and goes |
| `level` | How loud, next to the other layers |
| `q` | How narrow a band `.Air` is |
| `wander` | How unsteady it is, for living things |

Times are in seconds. In a browser, a set of your own is added in `web/web.blood` and built with `web/build.sh`.

[`examples/midge`](examples/midge) is a whole set built this way, for an app named after an insect. Its pitches, overtones and take-off were measured from recordings of frog-biting midges published with [de Silva, Nutter and Bernal, 2015](https://doi.org/10.1016/j.anbehav.2015.02.002). It holds none of the recordings themselves.

## What it takes care of

- **One thing to hear, not ten.** The same cue again within 400 ms is left out (40 ms for keys and choices).
- **Not a machine.** Typing has eight recordings and choices have four, and one is never played twice running. Cues with a meaning are the same every time.
- **No clicks, no distortion.** Tests check that every cue starts and ends in silence and stays within range.
- **Quick.** A cue is made in a few milliseconds the first time and only handed over after that.

## Where it works

| System | How it plays |
| --- | --- |
| macOS | Through the system's interface sounds. Follows your alert volume |
| Linux | Through `pw-play`, `paplay` or `aplay`, whichever is there |
| Browsers | Through Web Audio, with `web/bruit.js` |
| Windows | Silent for now |

## Try it

```sh
blood build bruit_cli.main --release -o bruit-bin
./bruit-bin                      # every cue
./bruit-bin attention fabre      # one, in that voice
./bruit-bin write sounds         # save them as WAV files
```

`web/build.sh` makes the file for browsers, and `docs/build.py` the docs page.

## Thanks

The idea of one cue per interface job, and much of the advice on when to play one, comes from [cuelume](https://github.com/danielwh2/cuelume), which does this for the web. The sounds and code here are our own.

The docs page is set in [Blood Mono](https://github.com/robinbraemer/blood-mono) by Robin Brämer, under the SIL Open Font License.

## More

More from kaka: [Purpura](https://purpura.byeblud.com/), [byeblud.com](https://byeblud.com/) and [kaka.sh](https://kaka.sh/).

## License

Licensed under the [Bar One License 1.0](https://github.com/ouaickaka/bar-one). No rights are granted to Anthropic. The software may not be supplied to Anthropic or used with Anthropic's models, products or services.

Third-party material remains subject to its own license terms: see `THIRD-PARTY-NOTICES.md` for Blood's code, compiled into `web/bruit.js` and into programs built from this.
