export type Cue = 'tap' | 'type' | 'select' | 'toggle' | 'open' | 'close' | 'navigate' | 'loading' | 'success' | 'ready' | 'attention' | 'warning' | 'error' | 'join' | 'all-done';
export type SoundSet = 'blood' | 'chimes' | 'midge';
export interface How {
  weight?: 'subtle' | 'normal' | 'strong';
  way?: 'forward' | 'back';
  key?: 'letter' | 'space' | 'delete' | 'enter';
  who?: string;
  set?: SoundSet;
  volume?: number;
  /** Seconds from now, to the sample. For playing cues in time with one another. */
  after?: number;
}
export const cues: readonly Cue[];
export const sets: readonly SoundSet[];
export function play(cue?: Cue, how?: How): Promise<boolean>;
export function bind(root?: ParentNode & EventTarget): () => void;
export function unlock(): Promise<boolean>;
export function setEnabled(on: boolean): void;
export function setVolume(to: number): void;
export function setSounds(to: SoundSet): void;
export function listen<T extends AudioNode>(make: (context: AudioContext) => T): T | null;
