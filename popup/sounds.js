/* Tiny synthesized sound effects — no audio files needed. */
(function (root) {
  let ac = null;
  function ctx() {
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }

  function tone(out, f, start, dur, type = 'sine', vol = 1, f2 = null) {
    const a = out.context;
    const o = a.createOscillator();
    const g = a.createGain();
    const t = a.currentTime + start;
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.setValueAtTime(vol, t + Math.max(0.01, dur - 0.02));
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  function noise(out, start, dur, freq = 1800, vol = 0.6) {
    const a = out.context;
    const len = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, len, a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = a.createBufferSource();
    src.buffer = buf;
    const bp = a.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = 0.7;
    const g = a.createGain();
    const t = a.currentTime + start;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.05);
    g.gain.setValueAtTime(vol, t + dur - 0.1);
    g.gain.linearRampToValueAtTime(0, t + dur);
    src.connect(bp).connect(g).connect(out);
    src.start(t);
  }

  function master(vol) {
    const a = ctx();
    const g = a.createGain();
    g.gain.value = vol;
    g.connect(a.destination);
    return g;
  }

  const SFX = {
    /* ~2.4 s dial-up handshake */
    modem() {
      const out = master(0.09);
      const dtmf = [[697, 1209], [770, 1336], [852, 1477], [697, 1336], [941, 1336], [770, 1209], [852, 1336]];
      dtmf.forEach((p, i) => { tone(out, p[0], i * 0.085, 0.065); tone(out, p[1], i * 0.085, 0.065); });
      tone(out, 2100, 0.72, 0.32, 'sine', 0.7);
      for (let i = 0; i < 12; i++) tone(out, i % 2 ? 1650 : 1850, 1.08 + i * 0.045, 0.045, 'square', 0.22);
      noise(out, 1.6, 0.75, 1900, 0.8);
      tone(out, 980, 1.62, 0.6, 'sawtooth', 0.12);
      tone(out, 1180, 1.62, 0.6, 'sawtooth', 0.1);
      tone(out, 600, 2.3, 0.12, 'square', 0.25);
    },
    /* whoosh for switching eras mid-trip */
    zap() {
      const out = master(0.07);
      tone(out, 1400, 0, 0.28, 'sawtooth', 0.6, 90);
      tone(out, 700, 0.02, 0.24, 'square', 0.25, 60);
    },
    powerDown() {
      const out = master(0.08);
      tone(out, 620, 0, 0.42, 'sine', 0.8, 50);
      tone(out, 310, 0, 0.42, 'triangle', 0.4, 40);
    },
    click() {
      const out = master(0.05);
      tone(out, 1800, 0, 0.03, 'square', 0.6);
    },
    tick() {
      const out = master(0.035);
      tone(out, 2600 + Math.random() * 600, 0, 0.018, 'square', 0.5);
    }
  };

  root.SFX = SFX;
})(self);
