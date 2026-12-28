// Short Web Audio cues. cueNotes is pure; play() needs a browser.
const CUES = {
  pick: [[660, 0, 0.08]],
  lock: [[440, 0, 0.12]],
  tick: [[880, 0, 0.05]],
  clash: [[196, 0, 0.1], [147, 0.09, 0.16]],
  win: [[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.22]],
  lose: [[392, 0, 0.16], [311, 0.16, 0.26]],
};

export function cueNotes(type) {
  return (CUES[type] || []).map(([freq, at, dur]) => ({ freq, at, dur }));
}

export function createSound(storage) {
  const KEY = 'tsd.muted.v1';
  let ctx = null;
  let muted = false;
  try { muted = storage?.getItem(KEY) === '1'; } catch { /* ignore */ }
  return {
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      try { storage?.setItem(KEY, muted ? '1' : '0'); } catch { /* ignore */ }
      return muted;
    },
    play(type) {
      if (muted || typeof AudioContext === 'undefined') return;
      try {
        ctx = ctx || new AudioContext();
        if (ctx.state === 'suspended') ctx.resume();
        const t0 = ctx.currentTime;
        for (const n of cueNotes(type)) {
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.type = 'triangle'; o.frequency.value = n.freq;
          g.gain.setValueAtTime(0.0001, t0 + n.at);
          g.gain.exponentialRampToValueAtTime(0.18, t0 + n.at + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.at + n.dur);
          o.connect(g).connect(ctx.destination);
          o.start(t0 + n.at); o.stop(t0 + n.at + n.dur + 0.02);
        }
      } catch { /* audio unavailable: stay silent */ }
    },
  };
}
