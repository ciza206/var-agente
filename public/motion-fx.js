// Animações do Var Agente com a biblioteca Motion (motion.dev).
// Tudo aqui é opcional: se a Motion não carregar ou o aparelho pedir "menos movimento", o site funciona igual, sem animar.
(function () {
  const M = window.Motion;
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const on = Boolean(M) && !reduce;
  const noop = () => {};

  // Molas usadas em todo o site (parecidas com as do sistema do celular).
  const SPRING = { type: "spring", stiffness: 420, damping: 30, mass: 0.9 };
  const SOFT = { type: "spring", stiffness: 260, damping: 26 };
  const BOUNCY = { type: "spring", stiffness: 520, damping: 18 };

  const PRESSABLE = "button, .btn, nav.tabs a, .style-opt, .wall-opt, .ip-item, .island, .idea .thumb";

  function bindPress() {
    // Toque/clique: encolhe com mola e volta. Usa delegação para valer também nos elementos criados depois.
    let current = null;
    const release = () => {
      if (!current) return;
      M.animate(current, { scale: 1 }, BOUNCY);
      current = null;
    };
    document.addEventListener("pointerdown", (e) => {
      const el = e.target.closest(PRESSABLE);
      if (!el || el.disabled) return;
      current = el;
      M.animate(el, { scale: el.classList.contains("island") ? 0.95 : 0.94 }, { type: "spring", stiffness: 700, damping: 30 });
    });
    ["pointerup", "pointercancel", "pointerleave", "dragend"].forEach((t) => document.addEventListener(t, release, true));
    window.addEventListener("blur", release);
  }

  // Remove estilos que sobram depois da animação (filter/transform quebram o vidro e o menu fixo).
  const clean = (anim, els, props = ["filter"]) => {
    const list = els instanceof Element ? [els] : [...els];
    anim.then(() => list.forEach((e) => props.forEach((p) => (e.style[p] = ""))));
    return anim;
  };

  const fx = {
    enabled: on,

    /** Entrada da página: título e blocos sobem e aparecem em sequência. */
    page(root) {
      const items = [...root.children];
      if (!items.length) return;
      clean(M.animate(items, { opacity: [0, 1], y: [18, 0], filter: ["blur(6px)", "blur(0px)"] }, { ...SOFT, delay: M.stagger(0.05) }), items, ["filter", "transform"]);
    },

    /** Listas (ideias, vídeos, moldes): cartões entram em cascata. */
    list(elements, delay = 0.08) {
      const els = [...elements].slice(0, 24);
      if (!els.length) return;
      clean(M.animate(els, { opacity: [0, 1], y: [24, 0], scale: [0.96, 1] }, { ...SOFT, delay: M.stagger(0.04, { startDelay: delay }) }), els, ["transform"]);
    },

    /** "Pulo" de confirmação (ex.: ao selecionar uma ideia). */
    pop(el) {
      if (!el) return;
      M.animate(el, { scale: [0.92, 1.04, 1] }, { duration: 0.45, ease: [0.2, 0.9, 0.3, 1.2] });
    },

    /** Balança para indicar erro (ex.: senha errada). */
    shake(el) {
      if (!el) return;
      M.animate(el, { x: [0, -12, 10, -8, 6, -3, 0] }, { duration: 0.45, ease: "easeOut" });
    },

    /** Aviso que desce da ilha. */
    toast(el) {
      M.animate(el, { opacity: [0, 1], y: [-24, 0], scale: [0.8, 1] }, BOUNCY);
    },

    /** Ilha: dá um pulinho quando o texto muda. */
    island(el) {
      M.animate(el, { scaleX: [0.94, 1.02, 1], scaleY: [0.96, 1] }, { duration: 0.5, ease: [0.2, 0.9, 0.3, 1.25] });
    },

    /** Painel que abre a partir da ilha. */
    panel(el, open) {
      if (open) {
        el.classList.add("open");
        clean(M.animate(el, { opacity: [0, 1], scale: [0.6, 1], y: [-40, 0], filter: ["blur(10px)", "blur(0px)"] }, { ...SPRING, stiffness: 380 }), el);
        M.animate(el.querySelectorAll(".ip-item"), { opacity: [0, 1], x: [-12, 0] }, { ...SOFT, delay: M.stagger(0.04, { startDelay: 0.1 }) });
      } else {
        M.animate(el, { opacity: 0, scale: 0.7, y: -30 }, { duration: 0.2, ease: "easeIn" }).then(() => {
          el.classList.remove("open");
          el.style.filter = "";
        });
      }
    },

    /** Indicador branco do menu que desliza até a aba ativa. */
    tabPill(nav, active, instant) {
      const pill = nav.querySelector(".tab-pill");
      if (!pill || !active) return;
      const n = nav.getBoundingClientRect();
      const a = active.getBoundingClientRect();
      const target = { x: a.left - n.left, y: a.top - n.top, width: a.width, height: a.height, opacity: 1 };
      if (instant || !pill.dataset.ready) {
        M.animate(pill, target, { duration: 0 });
        pill.dataset.ready = "1";
      } else {
        M.animate(pill, target, { type: "spring", stiffness: 500, damping: 36 });
      }
    },

    /** Números que contam até o valor final (painel). */
    countUp(el, to, format) {
      if (!el || !isFinite(to)) return;
      M.animate(0, to, { duration: 1.1, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => (el.textContent = format(v)) });
    },

    /** Barras de progresso deslizam com mola. */
    progress(root) {
      root.querySelectorAll(".progress i[data-w]").forEach((bar) => {
        const prev = bar.dataset.prev || "0";
        M.animate(bar, { width: [`${prev}%`, `${bar.dataset.w}%`] }, SOFT);
      });
    },

    /** Desbloqueio: o cartão some para cima e o app aparece. */
    async unlock(box) {
      const kids = [...box.children];
      await M.animate(kids, { opacity: 0, y: -40, scale: 0.94, filter: "blur(8px)" }, { duration: 0.35, ease: "easeIn", delay: M.stagger(0.04) });
      kids.forEach((e) => ["opacity", "transform", "filter"].forEach((p) => (e.style[p] = "")));
    },
    appIn(app) {
      // Sem transform no #app: ele contém o menu fixo, e transform quebraria a posição fixa.
      M.animate(app, { opacity: [0, 1] }, { duration: 0.45, ease: [0.16, 1, 0.3, 1] });
    },

    /** Tela de bloqueio entrando. */
    lockIn(box) {
      clean(M.animate(box.children, { opacity: [0, 1], y: [30, 0] }, { ...SOFT, delay: M.stagger(0.07) }), box.children, ["transform"]);
    },
  };

  if (!on) {
    for (const k of Object.keys(fx)) if (typeof fx[k] === "function") fx[k] = k === "unlock" ? async () => {} : k === "panel" ? (el, open) => el.classList.toggle("open", open) : k === "tabPill" ? tabPillStatic : k === "countUp" ? (el, to, f) => el && (el.textContent = f(to)) : noop;
  } else {
    bindPress();
  }

  function tabPillStatic(nav, active) {
    const pill = nav.querySelector(".tab-pill");
    if (!pill || !active) return;
    const n = nav.getBoundingClientRect();
    const a = active.getBoundingClientRect();
    Object.assign(pill.style, { transform: `translate(${a.left - n.left}px, ${a.top - n.top}px)`, width: a.width + "px", height: a.height + "px", opacity: 1 });
  }

  window.fx = fx;
})();
