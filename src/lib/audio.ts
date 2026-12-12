import { SONG_CATALOG } from '../types/raxify';

class RaxifyAudioEngine {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private currentTrackTitle: string | null = null;
  private currentAudioUrl: string | null = null;

  playTrack(songTitle: string, audioUrl?: string) {
    this.stop();
    if (!songTitle && !audioUrl) return;

    this.currentTrackTitle = songTitle || 'Original Audio';
    this.currentAudioUrl = audioUrl || null;

    if (audioUrl) {
      const audio = new Audio(audioUrl);
      audio.loop = true;
      audio.volume = 1.0;
      this.audioEl = audio;
      audio.play().catch(() => {
        // Autoplay may wait for next tap
      });
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.42, ctx.currentTime);
    masterGain.connect(ctx.destination);

    const track =
      SONG_CATALOG.find((s) => s.title.toLowerCase() === songTitle.toLowerCase()) || SONG_CATALOG[0];
    let step = 0;
    const intervalMs = Math.round((60 / track.bpm) * 500);

    const playBeat = () => {
      if (!this.ctx || this.ctx.state === 'closed') return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      const now = this.ctx.currentTime;
      const rootFreq = track.notes[step % track.notes.length];
      const harmonyFreq = track.notes[(step + 2) % track.notes.length] * 1.5;

      // Warm melodic lead
      const leadOsc = this.ctx.createOscillator();
      const leadGain = this.ctx.createGain();
      leadOsc.type = 'triangle';
      leadOsc.frequency.setValueAtTime(rootFreq, now);
      leadGain.gain.setValueAtTime(0.001, now);
      leadGain.gain.exponentialRampToValueAtTime(0.32, now + 0.04);
      leadGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      leadOsc.connect(leadGain);
      leadGain.connect(masterGain);
      leadOsc.start(now);
      leadOsc.stop(now + 0.58);

      // Soft chord pad every 2 steps
      if (step % 2 === 0) {
        const padOsc = this.ctx.createOscillator();
        const padGain = this.ctx.createGain();
        padOsc.type = 'sine';
        padOsc.frequency.setValueAtTime(harmonyFreq / 2, now);
        padGain.gain.setValueAtTime(0.001, now);
        padGain.gain.exponentialRampToValueAtTime(0.18, now + 0.08);
        padGain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
        padOsc.connect(padGain);
        padGain.connect(masterGain);
        padOsc.start(now);
        padOsc.stop(now + 0.9);
      }

      // Soft bass pulse on downbeat
      if (step % 4 === 0) {
        const bassOsc = this.ctx.createOscillator();
        const bassGain = this.ctx.createGain();
        bassOsc.type = 'sine';
        bassOsc.frequency.setValueAtTime(rootFreq / 2, now);
        bassOsc.frequency.exponentialRampToValueAtTime(rootFreq / 4, now + 0.22);
        bassGain.gain.setValueAtTime(0.4, now);
        bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        bassOsc.connect(bassGain);
        bassGain.connect(masterGain);
        bassOsc.start(now);
        bassOsc.stop(now + 0.3);
      }

      step += 1;
    };

    playBeat();
    this.timer = window.setInterval(playBeat, intervalMs);
  }

  stop() {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.src = '';
      this.audioEl = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.currentTrackTitle = null;
    this.currentAudioUrl = null;
  }

  getActiveTrack() {
    return this.currentTrackTitle;
  }

  getActiveAudioUrl() {
    return this.currentAudioUrl;
  }
}

export const audioEngine = new RaxifyAudioEngine();
