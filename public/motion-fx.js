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

  // ---------- Abertura (splash) ----------
  function splitLetters(el) {
    if (el.dataset.split) return [...el.children];
    const text = el.textContent;
    el.textContent = "";
    el.dataset.split = "1";
    return [...text].map((ch) => {
      const sp = document.createElement("span");
      sp.textContent = ch;
      el.appendChild(sp);
      return sp;
    });
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  fx.intro = async function (splash, { showLoad = true } = {}) {
    const $ = (q) => splash.querySelector(q);
    const logo = $(".sp-logo"), glow = $(".sp-glow"), rings = splash.querySelectorAll(".sp-ring");
    const word = $(".sp-word"), load = $(".sp-load"), sparks = $(".sp-sparks");
    const varL = splitLetters($(".sp-var")), agL = [$(".sp-agente")];
    const fullW = word.scrollWidth;
    M.animate(word, { maxWidth: 0, opacity: 0 }, { duration: 0 });
    M.animate([...varL, ...agL], { opacity: 0 }, { duration: 0 });

    // 1) o ícone entra girando, saindo do desfoque
    window.sfx?.play("logoIn");
    M.animate(glow, { opacity: [0, 0.6], scale: [0.4, 1] }, { duration: 0.6, ease: "easeOut" });
    await M.animate(logo, { opacity: [0, 1], scale: [0.25, 1.12], rotate: [-24, 0], filter: ["blur(10px)", "blur(0px)"] }, { duration: 0.55, ease: [0.2, 0.9, 0.3, 1.25] });

    // 2) estouro: o ícone comprime e volta, anéis de onda e faíscas douradas
    window.sfx?.play("burst");
    M.animate(logo, { scale: [1.12, 0.84, 1.06, 1] }, { duration: 0.55, ease: [0.2, 0.9, 0.3, 1.2] });
    M.animate(glow, { opacity: [1, 0], scale: [1, 2.2] }, { duration: 0.8, ease: "easeOut" });
    M.animate(rings[0], { opacity: [0.95, 0], scale: [0.7, 2.6] }, { duration: 0.75, ease: [0.1, 0.8, 0.2, 1] });
    M.animate(rings[1], { opacity: [0.6, 0], scale: [0.7, 3.6] }, { duration: 0.95, delay: 0.08, ease: [0.1, 0.8, 0.2, 1] });
    sparks.innerHTML = "";
    const n = 26;
    for (let i = 0; i < n; i++) {
      const sp = document.createElement("i");
      if (i % 5 === 0) sp.className = "star";
      sparks.appendChild(sp);
      const ang = (i / n) * Math.PI * 2 + Math.random() * 0.3;
      const dist = 70 + Math.random() * 90;
      M.animate(sp,
        { x: [0, Math.cos(ang) * dist], y: [0, Math.sin(ang) * dist], opacity: [1, 1, 0], scale: [1.3, 0.2], rotate: [0, (Math.random() - 0.5) * 360] },
        { duration: 0.7 + Math.random() * 0.35, ease: [0.05, 0.7, 0.2, 1] });
    }
    await wait(260);

    // 3) o nome abre ao lado do ícone, letra por letra
    // estilo "kinetic": cada letra cai, amassa ao bater e volta (squash & stretch)
    M.animate(word, { maxWidth: [0, fullW + 8], opacity: [0, 1] }, { duration: 0.45, ease: [0.16, 1, 0.3, 1] });
    varL.forEach((l, i) => setTimeout(() => window.sfx?.play("plop"), 120 + i * 110 + 230));
    M.animate(varL,
      { opacity: [0, 1, 1, 1, 1], y: [-90, 0, -14, 0, 0], scaleY: [1.35, 0.62, 1.12, 0.96, 1], scaleX: [0.8, 1.28, 0.94, 1.02, 1], rotate: [-8, 0, 2, 0, 0] },
      { duration: 0.7, times: [0, 0.38, 0.62, 0.82, 1], ease: "easeOut", delay: M.stagger(0.11, { startDelay: 0.12 }) });
    await wait(120 + varL.length * 110 + 350);
    // selo "AGENTE" estoura no lugar
    window.sfx?.play("reveal");
    await M.animate(agL, { opacity: [0, 1], scale: [0.2, 1.18, 0.94, 1], rotate: [-12, 4, -3] }, { duration: 0.5, ease: [0.2, 0.9, 0.3, 1.25] });
    // a palavra inteira dá um "pulinho" final junto com o ícone
    M.animate([...varL, ...agL, logo], { y: [0, -6, 0] }, { duration: 0.32, ease: "easeOut" });

    // 4) aparece a barra de carregamento (ou, se tiver senha, o cadeado — ver authIn)
    if (showLoad) {
      M.animate(load, { opacity: [0, 1], y: [10, 0] }, { duration: 0.4, ease: "easeOut" });
      await wait(150);
    }
  };

  // Quando o navegador bloqueia som, espera um toque antes da abertura (para ela tocar com som).
  fx.gate = function (splash) {
    return new Promise((resolve) => {
      const logo = splash.querySelector(".sp-logo");
      const tap = splash.querySelector(".sp-tap");
      tap.classList.add("on");
      M.animate(splash.querySelector(".sp-word"), { maxWidth: 0, opacity: 0 }, { duration: 0 });
      M.animate(logo, { opacity: [0, 0.9], scale: [0.8, 0.92] }, { duration: 0.8, ease: "easeOut" });
      const breathe = M.animate(logo, { scale: [0.92, 0.98, 0.92], opacity: [0.9, 1, 0.9] }, { duration: 2.4, repeat: Infinity, ease: "easeInOut", delay: 0.8 });
      M.animate(tap, { opacity: [0, 1], y: [10, 0] }, { duration: 0.6, delay: 0.4, ease: "easeOut" });
      const go = async () => {
        splash.removeEventListener("pointerdown", go);
        document.removeEventListener("keydown", go);
        breathe.stop();
        await M.animate([logo, tap], { opacity: 0, scale: 0.8 }, { duration: 0.22, ease: "easeIn" });
        tap.classList.remove("on");
        tap.style.opacity = ""; tap.style.transform = "";
        resolve();
      };
      splash.addEventListener("pointerdown", go);
      document.addEventListener("keydown", go);
    });
  };

  fx.showLoad = async function (splash) {
    await M.animate(splash.querySelector(".sp-load"), { opacity: [0, 1], y: [10, 0] }, { duration: 0.4, ease: "easeOut" });
  };

  // Tela travada sem repetir a abertura (ex.: depois de "Sair").
  fx.lockedState = function (splash) {
    splash.classList.remove("gone");
    splash.style.opacity = "";
    splash.style.transform = "";
    const word = splash.querySelector(".sp-word");
    // limpa o que sobrou da saída (desfoque e zoom) antes de mostrar de novo
    M.animate(splash, { opacity: [0, 1], scale: [1.04, 1], filter: ["blur(8px)", "blur(0px)"] }, { duration: 0.4, ease: [0.16, 1, 0.3, 1] }).then(() => (splash.style.filter = ""));
    M.animate(word, { maxWidth: "none", opacity: 1 }, { duration: 0 });
    M.animate(splash.querySelectorAll(".sp-word span, .sp-logo"), { opacity: 1 }, { duration: 0 });
    M.animate(splash.querySelector(".sp-load"), { opacity: 0 }, { duration: 0 });
  };

  // Cadeado cai do alto e o campo da senha sobe de baixo.
  fx.authIn = async function (splash) {
    const form = splash.querySelector(".sp-auth");
    const lock = form.querySelector(".sp-lock"), shackle = form.querySelector(".sp-shackle"), field = form.querySelector(".sp-field");
    form.classList.add("on");
    M.animate(shackle, { rotate: 0, y: 0 }, { duration: 0 });
    // zera o que sobrou de um desbloqueio anterior (brilho e desfoque)
    M.animate([lock, field], { filter: "blur(0px)" }, { duration: 0 });
    lock.style.filter = ""; field.style.filter = "";
    window.sfx?.play("open");
    M.animate(lock, { opacity: [0, 1], y: [-26, 0], scale: [0.6, 1], rotate: [-14, 0], filter: ["drop-shadow(0 6px 16px rgba(214,183,122,.35))", "drop-shadow(0 6px 16px rgba(214,183,122,.35))"] }, { type: "spring", stiffness: 420, damping: 16 });
    await M.animate(field, { opacity: [0, 1], y: [70, 0], scale: [0.94, 1], filter: ["blur(8px)", "blur(0px)"] }, { type: "spring", stiffness: 300, damping: 26, delay: 0.12 });
    field.style.filter = "";
  };

  // Senha errada: o campo balança e o cadeado treme.
  fx.authFail = function (splash) {
    const form = splash.querySelector(".sp-auth");
    M.animate(form.querySelector(".sp-field"), { x: [0, -14, 12, -9, 6, -3, 0] }, { duration: 0.5, ease: "easeOut" });
    M.animate(form.querySelector(".sp-lock"), { rotate: [0, -12, 10, -7, 4, 0] }, { duration: 0.5, ease: "easeOut" });
  };

  // Senha certa: a alça do cadeado levanta e gira, tudo brilha e desce.
  fx.authUnlock = async function (splash) {
    const form = splash.querySelector(".sp-auth");
    const lock = form.querySelector(".sp-lock"), shackle = form.querySelector(".sp-shackle"), field = form.querySelector(".sp-field");
    splash.classList.add("unlocked");
    await M.animate(shackle, { y: [0, -5], rotate: [0, 0] }, { duration: 0.16, ease: "easeOut" });
    M.animate(shackle, { rotate: [0, -32] }, { type: "spring", stiffness: 380, damping: 12 });
    M.animate(lock, { scale: [1, 1.18, 1], filter: ["drop-shadow(0 0 0 rgba(243,226,184,0))", "drop-shadow(0 0 18px rgba(243,226,184,.9))", "drop-shadow(0 6px 16px rgba(214,183,122,.35))"] }, { duration: 0.6 });
    await wait(420);
    await M.animate([lock, field], { opacity: 0, y: 30, filter: "blur(6px)" }, { duration: 0.35, ease: "easeIn", delay: M.stagger(0.05) });
    form.classList.remove("on");
    [lock, field].forEach((e) => ["opacity", "transform", "filter"].forEach((p) => (e.style[p] = "")));
    splash.classList.remove("unlocked");
  };



  fx.splashProgress = function (splash, pct, text) {
    const bar = splash.querySelector(".sp-bar i");
    M.animate(bar, { width: `${pct}%` }, { duration: 0.5, ease: [0.16, 1, 0.3, 1] });
    if (text) splash.querySelector(".sp-status").textContent = text;
  };

  fx.outro = async function (splash) {
    fx.splashProgress(splash, 100, "Pronto");
    await wait(380);
    await M.animate(splash, { opacity: [1, 0], scale: [1, 1.06], filter: ["blur(0px)", "blur(12px)"] }, { duration: 0.5, ease: [0.4, 0, 0.2, 1] });
    splash.classList.add("gone");
    splash.style.filter = "";
  };

  if (!on) {
    for (const k of Object.keys(fx)) if (typeof fx[k] === "function") fx[k] = k === "unlock" ? async () => {} : k === "panel" ? (el, open) => el.classList.toggle("open", open) : k === "tabPill" ? tabPillStatic : k === "countUp" ? (el, to, f) => el && (el.textContent = f(to)) : noop;
  } else {
    bindPress();
  }

  if (!on) {
    fx.intro = async () => {};
    fx.showLoad = async (splash) => (splash.querySelector(".sp-load").style.opacity = 1);
    fx.gate = async () => {};
    fx.lockedState = (splash) => splash.classList.remove("gone");
    fx.authIn = async (splash) => splash.querySelector(".sp-auth").classList.add("on");
    fx.authFail = () => {};
    fx.authUnlock = async (splash) => splash.querySelector(".sp-auth").classList.remove("on");
    fx.splashProgress = (splash, pct, text) => {
      const bar = splash.querySelector(".sp-bar i");
      bar.style.width = pct + "%";
      if (text) splash.querySelector(".sp-status").textContent = text;
      splash.querySelector(".sp-load").style.opacity = 1;
    };
    fx.outro = async (splash) => splash.classList.add("gone");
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
