// Efeitos sonoros do Var Agente, sintetizados com Web Audio (sem arquivos de áudio).
// O navegador só libera som depois do primeiro toque; por isso o contexto é criado no primeiro toque.
// No iPhone, a chave de silencioso desliga estes sons.
(function () {
  let ctx = null, master = null;
  const KEY = "va-sfx";
  const enabled = () => {
    try { return localStorage.getItem(KEY) !== "off"; } catch { return true; }
  };

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.8;
      // compressor leve: sons consistentes e sem estourar
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18; comp.ratio.value = 3;
      master.connect(comp).connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  // Nota com envelope rápido. type: "sine" | "triangle" | ...
  function tone(freq, start, dur, { type = "sine", gain = 0.2, attack = 0.004, glide = null, detune = 0 } = {}) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, start + dur);
    o.detune.value = detune;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g).connect(master);
    o.start(start);
    o.stop(start + dur + 0.02);
  }

  // Ruído filtrado (para "whoosh" e cliques com textura)
  function noise(start, dur, { from = 400, to = 3000, gain = 0.12, q = 1.2, type = "bandpass" } = {}) {
    const len = Math.ceil(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(from, start);
    f.frequency.exponentialRampToValueAtTime(to, start + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(f).connect(g).connect(master);
    src.start(start);
    src.stop(start + dur);
  }

  // Sino suave: fundamental + parciais (som "premium", tipo vidro/cristal)
  function bell(freq, start, dur = 0.9, gain = 0.12) {
    tone(freq, start, dur, { gain, attack: 0.003 });
    tone(freq * 2.01, start, dur * 0.6, { gain: gain * 0.35, attack: 0.003 });
    tone(freq * 3.02, start, dur * 0.35, { gain: gain * 0.15, attack: 0.002 });
  }

  const SOUNDS = {
    tap: (t) => { tone(1900, t, 0.035, { type: "triangle", gain: 0.06, attack: 0.001 }); noise(t, 0.025, { from: 3500, to: 2500, gain: 0.03, q: 2 }); },
    tab: (t) => { tone(1300, t, 0.05, { type: "sine", gain: 0.07, glide: 1700, attack: 0.002 }); },
    select: (t) => { bell(1046.5, t, 0.35, 0.09); bell(1568, t + 0.06, 0.4, 0.07); },
    success: (t) => { bell(783.99, t, 0.6, 0.1); bell(1174.66, t + 0.09, 0.8, 0.09); },
    error: (t) => { tone(330, t, 0.16, { type: "triangle", gain: 0.12 }); tone(262, t + 0.13, 0.22, { type: "triangle", gain: 0.12 }); },
    unlock: (t) => { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bell(f, t + i * 0.07, 0.9, 0.08)); noise(t, 0.45, { from: 600, to: 6000, gain: 0.05 }); },
    open: (t) => { noise(t, 0.28, { from: 500, to: 4500, gain: 0.07 }); tone(520, t, 0.25, { gain: 0.04, glide: 880 }); },
    close: (t) => { noise(t, 0.22, { from: 4000, to: 500, gain: 0.05 }); tone(700, t, 0.2, { gain: 0.03, glide: 420 }); },
    done: (t) => { [659.25, 830.61, 987.77, 1318.51].forEach((f, i) => bell(f, t + i * 0.09, 1.2, 0.09)); },
    upload: (t) => { tone(440, t, 0.35, { gain: 0.06, glide: 1320 }); bell(1318.51, t + 0.3, 0.9, 0.08); },

    // ---- Abertura ----
    // o ícone entra girando: sopro subindo
    logoIn: (t) => {
      noise(t, 0.55, { from: 250, to: 3200, gain: 0.07, q: 0.8 });
      tone(196, t, 0.55, { type: "sine", gain: 0.05, glide: 392, attack: 0.2 });
    },
    // o estouro: impacto grave + brilho de faíscas
    burst: (t) => {
      tone(110, t, 0.45, { type: "sine", gain: 0.32, glide: 38, attack: 0.003 });
      noise(t, 0.18, { from: 1800, to: 600, gain: 0.12, q: 0.7, type: "lowpass" });
      noise(t, 0.5, { from: 6000, to: 9000, gain: 0.025, q: 0.5, type: "highpass" });
      for (let i = 0; i < 12; i++) {
        const f = 2600 + Math.random() * 3200;
        tone(f, t + 0.03 + i * 0.045 + Math.random() * 0.03, 0.12 + Math.random() * 0.12, { gain: 0.03 + Math.random() * 0.02, attack: 0.002 });
      }
    },
    // o nome aparece: acorde suave que abre
    reveal: (t) => {
      [329.63, 415.3, 493.88, 622.25].forEach((f, i) => {
        tone(f, t + i * 0.035, 1.6, { type: "sine", gain: 0.045, attack: 0.18 });
        tone(f * 2, t + i * 0.035, 1.1, { type: "sine", gain: 0.012, attack: 0.25 });
      });
    },
    // letra caindo no chão (abertura): "plop" curto e grave
    plop: (t) => {
      tone(260, t, 0.12, { type: "sine", gain: 0.22, glide: 120, attack: 0.002 });
      noise(t, 0.05, { from: 1200, to: 400, gain: 0.05, q: 1, type: "lowpass" });
    },
    // senha certa: clique duplo de fechadura + brilho quente subindo
    enter: (t) => {
      noise(t, 0.03, { from: 2600, to: 1800, gain: 0.16, q: 3 });
      tone(1500, t, 0.04, { type: "triangle", gain: 0.07, attack: 0.001 });
      noise(t + 0.085, 0.045, { from: 1400, to: 900, gain: 0.18, q: 3 });
      tone(900, t + 0.085, 0.06, { type: "triangle", gain: 0.08, attack: 0.001 });
      tone(55, t + 0.085, 0.18, { type: "sine", gain: 0.18, glide: 40, attack: 0.002 });
      noise(t + 0.15, 0.7, { from: 800, to: 7000, gain: 0.035, q: 0.6 });
      [587.33, 880, 1174.66].forEach((f, i) => tone(f, t + 0.18 + i * 0.06, 1.2, { gain: 0.05, attack: 0.08 }));
    },
  };

  const last = {};
  function play(name) {
    if (!enabled() || !SOUNDS[name]) return;
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    if (last[name] && now - last[name] < 0.04) return; // evita sons empilhados
    last[name] = now;
    try { SOUNDS[name](now + 0.005); } catch {}
  }

  // Desbloqueia o áudio no primeiro toque e toca o "tap" nos elementos clicáveis.
  const TAPPABLE = "button, .btn, nav.tabs a, .style-opt, .wall-opt, .ip-item, .island, summary, label.check, .switch";
  document.addEventListener("pointerdown", (e) => {
    ensure();
    const el = e.target.closest(TAPPABLE);
    if (!el || el.disabled) return;
    play(el.closest("nav.tabs") ? "tab" : "tap");
  }, true);

  // Renderiza uma sequência de sons num buffer (usado para gerar prévias em áudio).
  async function renderOffline(seq, seconds = 6, rate = 44100) {
    const prev = [ctx, master];
    const off = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate);
    ctx = off;
    master = off.createGain();
    master.gain.value = 0.8;
    const comp = off.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 3;
    master.connect(comp).connect(off.destination);
    for (const [name, at] of seq) SOUNDS[name](at);
    [ctx, master] = prev;
    const buf = await off.startRendering();
    return [Array.from(buf.getChannelData(0)), Array.from(buf.getChannelData(1))];
  }

  window.sfx = {
    play,
    renderOffline,
    enabled,
    // true se o navegador já deixa tocar som (sem precisar de um toque antes)
    ready() {
      const c = ensure();
      return Boolean(c) && c.state === "running";
    },
    set(on) {
      try { localStorage.setItem(KEY, on ? "on" : "off"); } catch {}
      if (on) { ensure(); play("success"); }
    },
  };
})();
