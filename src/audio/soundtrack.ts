import songUrl from '../assets/love-you.mp3';

/**
 * Soundtrack for the rose.
 * - The song (25 s) plays in sync with the 25 s timeline: it follows play, pause, seek and replay.
 * - A soft bell chime plays when a word is tapped.
 * Browsers only allow sound after the viewer taps, so `unlock()` is called from the start screen.
 */
class Soundtrack {
  private music: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {
    try {
      this.muted = window.localStorage.getItem('lol-muted') === '1';
    } catch {
      /* storage unavailable */
    }
  }

  private ensureMusic(): HTMLAudioElement {
    if (!this.music) {
      this.music = new Audio(songUrl);
      this.music.preload = 'auto';
      this.music.volume = 0.9;
      this.music.muted = this.muted;
    }
    return this.music;
  }

  /** Call from a tap/click so the browser lets us play sound. */
  unlock(): void {
    const m = this.ensureMusic();
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!this.ctx && AC) this.ctx = new AC();
    void this.ctx?.resume();
    // a silent play/pause primes the element on iOS/Android
    const p = m.play();
    if (p) p.then(() => m.pause()).catch(() => undefined);
  }

  /** Keep the song lined up with the animation clock. */
  sync(elapsed: number, playing: boolean): void {
    const m = this.music;
    if (!m) return;
    const dur = Number.isFinite(m.duration) ? m.duration : 25;
    const shouldPlay = playing && elapsed < dur - 0.05;
    if (shouldPlay) {
      if (m.paused) {
        m.currentTime = elapsed;
        m.play().catch(() => undefined);
      }
    } else if (!m.paused) {
      m.pause();
    }
  }

  /**
   * While the song is playing it is the master clock: the animation reads the song's time,
   * so even on a slow phone the picture never drifts away from the music.
   */
  clock(): number | null {
    const m = this.music;
    if (!m || m.paused || m.ended || m.readyState < 2) return null;
    return m.currentTime;
  }

  /** Jump the song to a moment (seek / replay). */
  seek(elapsed: number): void {
    if (this.music) this.music.currentTime = Math.max(0, elapsed);
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.music) this.music.muted = muted;
    try {
      window.localStorage.setItem('lol-muted', muted ? '1' : '0');
    } catch {
      /* storage unavailable */
    }
  }

  /** Soft glassy bell for tapping a word: a random note from a gentle pentatonic scale. */
  chime(): void {
    if (this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const notes = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0]; // C6 D6 E6 G6 A6
    const f = notes[Math.floor(Math.random() * notes.length)];
    const t0 = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t0);
    out.gain.exponentialRampToValueAtTime(0.12, t0 + 0.01);
    out.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.6);
    out.connect(ctx.destination);
    // fundamental + a bell-like overtone
    [
      [1, 1],
      [2.76, 0.35],
      [5.4, 0.12],
    ].forEach(([mul, amp]) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f * mul;
      g.gain.value = amp;
      o.connect(g).connect(out);
      o.start(t0);
      o.stop(t0 + 1.7);
    });
  }
}

export const soundtrack = new Soundtrack();
