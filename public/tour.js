// Tour guiado e ajuda por página do Var Agente.
// - Boas-vindas na primeira visita (opcional)
// - Holofote que desliza entre os elementos, cartão explicativo, progresso
// - Botão "?" fixo: explica a página atual e pode mostrar na tela
(function () {
  const M = window.Motion;
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const anim = (el, kf, opt) => (M && !reduce ? M.animate(el, kf, opt) : (Object.assign(el.style, flat(kf)), Promise.resolve()));
  function flat(kf) {
    const o = {};
    for (const [k, v] of Object.entries(kf)) {
      const val = Array.isArray(v) ? v[v.length - 1] : v;
      if (["x", "y", "scale"].includes(k)) continue;
      o[k] = typeof val === "number" && !["opacity"].includes(k) ? val + "px" : val;
    }
    return o;
  }
  const SPRING = { type: "spring", stiffness: 260, damping: 28 };
  const $ = (s, el = document) => el.querySelector(s);
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
  };
  const sfx = (n) => window.sfx?.play(n);
  const isMobile = () => innerWidth <= 860;
  const ICON = {
    help: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M9.3 9.2a2.8 2.8 0 0 1 5.4 1c0 1.9-2.7 2.4-2.7 4.1M12 17.6h.01"/></svg>',
    close: '<svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    play: '<svg class="i" viewBox="0 0 24 24"><path d="m8 5 11 7-11 7z"/></svg>',
    spark: '<svg class="i" viewBox="0 0 24 24"><path d="M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4z"/></svg>',
  };

  // ---------------- Conteúdo ----------------
  // Cada página: para que serve, como usar e os passos do holofote.
  const PAGES = {
    ideias: {
      title: "Radar de ideias",
      about: "Encontra vídeos que bombaram muito acima da média do próprio canal. Esses temas já provaram que o público quer ver.",
      how: ["Digite um nicho (ex.: mistérios do mar) e toque em Buscar.", "Veja o selo dourado: \"41x a média\" quer dizer que o vídeo teve 41 vezes mais views que o normal do canal.", "Selecione as ideias que quer transformar em vídeo.", "Toque em \"Produzir selecionadas\"."],
      tip: "Prefira canais pequenos (até 50 mil inscritos): quando um canal pequeno explode, o tema é forte e não depende da fama do dono.",
      steps: [
        { sel: "#hf", title: "Busque um nicho", text: "Escreva o assunto do seu canal, escolha Shorts ou vídeos longos e o período. O radar procura no YouTube inteiro." },
        { sel: "#hf [name=maxSubs]", title: "Só canais pequenos", text: "Limite o tamanho dos canais. Um vídeo que explodiu num canal pequeno mostra que o tema é bom de verdade." },
        { sel: "#manual", title: "Tem uma ideia sua?", text: "Adicione um tema à mão. Ele entra na lista de ideias salvas igual aos encontrados pelo radar." },
      ],
    },
    moldes: {
      title: "Moldes de canal",
      about: "Um molde guarda a identidade de cada canal: nicho, público, tom, voz, duração e estilo de edição. Todo vídeo feito com ele sai com a mesma cara.",
      how: ["Toque em \"Novo molde\".", "Preencha nome, nicho, público e tom de voz.", "Escolha o estilo de edição e a voz.", "Ligue o Piloto automático para o canal postar sozinho todo dia."],
      tip: "Crie um molde por canal. Canais com estilos diferentes ficam menos repetitivos aos olhos do YouTube.",
      steps: [
        { sel: "#newM", title: "Crie um molde por canal", text: "Aqui você cadastra cada canal: nicho, tom, voz, estilo e formato (Short ou vídeo longo)." },
        { sel: "#view .card", title: "Seus moldes", text: "Cada cartão é um canal. O status do Piloto automático aparece aqui: horários, canal e o que ele fez por último.", optional: true },
      ],
    },
    estilos: {
      title: "Estilos de edição",
      about: "Os estilos definem como o Claude anima os vídeos: cores, fontes, ritmo, legendas e transições. Tem 14 prontos e você pode criar novos a partir de qualquer vídeo.",
      how: ["Cole o link de um vídeo de referência (YouTube, TikTok, Instagram) ou envie o arquivo.", "O Claude assiste a alguns quadros e cria um estilo novo.", "Escolha o estilo dentro do molde do canal."],
      tip: "Use vídeos de referência só como inspiração de estilo. O sistema descreve o visual de forma genérica, sem copiar marcas ou personagens.",
      steps: [
        { sel: "#lsf", title: "Aprenda com um vídeo", text: "Cole um link de um vídeo com a edição que você gosta. Em cerca de 1 minuto vira um estilo seu." },
        { sel: ".card.estilo", title: "Estilos prontos", text: "14 estilos prontos para usar. Toque em \"Ver o guia\" para ler como o Claude anima cada um." },
      ],
    },
    produzir: {
      title: "Linha de produção",
      about: "Transforma ideias em vídeos prontos: roteiro, narração, animação, legendas, capa, título, descrição e tags.",
      how: ["Escolha o molde (o canal).", "Use as ideias selecionadas ou escreva um tema rápido.", "Se quiser, marque \"Postar automaticamente\" e escolha horário e intervalo.", "Toque em Produzir e acompanhe na ilha lá em cima."],
      tip: "Dá para produzir vários de uma vez: selecione várias ideias e agende um por dia.",
      steps: [
        { sel: "#pf [name=moldeId]", title: "Escolha o canal", text: "O molde define o estilo, a voz e o tom do vídeo." },
        { sel: "#pf [name=quick]", title: "Tema rápido", text: "Além das ideias selecionadas, você pode escrever um tema direto aqui." },
        { sel: "#pf [name=auto]", title: "Postar sozinho", text: "Marque para o vídeo ir direto ao YouTube quando ficar pronto, agendado nos horários que você escolher." },
        { sel: "#island", title: "Acompanhe na ilha", text: "A ilha mostra a produção em tempo real. Toque nela para ver a fila inteira." },
      ],
    },
    videos: {
      title: "Estúdio de upload",
      about: "Aqui ficam os vídeos prontos. Você assiste, ajusta título, descrição, tags e capa, e publica ou agenda no YouTube.",
      how: ["Assista ao vídeo.", "Revise título, descrição e tags e toque em Salvar textos.", "Em Capa: copie o prompt, gere a imagem no Gemini/Flow e envie.", "Escolha o canal e a data e toque em Upload."],
      tip: "Revisar antes de postar mantém o canal longe da regra de conteúdo repetitivo do YouTube.",
      steps: [
        { sel: "#vlist .video", title: "Seus vídeos", text: "Cada cartão é um vídeo. Os que estão sendo feitos mostram o progresso; os prontos têm o player.", optional: true },
        { sel: "details.capa", title: "Capa com o Gemini", text: "Copie o prompt, gere a imagem no Gemini ou no Flow e envie. O texto grande é escrito por cima.", optional: true },
      ],
    },
    painel: {
      title: "Visão geral",
      about: "Mostra como estão os canais conectados: inscritos, views, horas assistidas e receita dos últimos 28 dias, além do andamento da produção.",
      how: ["Conecte cada canal com a conta Google dele.", "Acompanhe os números de todos os canais juntos.", "Os gráficos mostram as views dia a dia."],
      tip: "A receita só aparece em canais monetizados.",
      steps: [
        { sel: "#dash .kpi", title: "Tudo somado", text: "Inscritos, views e receita somando todos os canais.", optional: true },
        { sel: ".page-head .btn", title: "Conecte seus canais", text: "Entre com a conta Google de cada canal. O Var Agente posta e lê os números com a permissão dela." },
      ],
    },
    config: {
      title: "Configurações",
      about: "Chaves das ferramentas (Claude, YouTube, Pexels…), senha de acesso, sons e papel de parede.",
      how: ["Cole a chave do Claude: ela escreve roteiros e anima os vídeos.", "Cole a chave do YouTube para buscar ideias reais.", "Configure o Google OAuth para conectar canais.", "Ligue a senha quando o site estiver na internet."],
      tip: "As chaves ficam só no seu servidor; o site nunca mostra o valor de volta.",
      steps: [
        { sel: "#cf", title: "Chaves de API", text: "Cada chave libera uma parte do sistema. Sem elas, o site funciona em modo demonstração." },
        { sel: "#pw", title: "Senha", text: "Quando publicar o site, ligue a senha. Cada aparelho digita uma vez e fica lembrado por 30 dias." },
      ],
    },
  };

  // Tour completo: começa pelo menu e passa pelas páginas na ordem do trabalho.
  const FULL = [
    { page: "ideias", sel: "#tabs", title: "Bem-vindo ao seu estúdio", text: "Este é o menu. O caminho é sempre este: Ideias → Moldes → Estilos → Produzir → Upload → Painel." },
    ...["ideias", "moldes", "estilos", "produzir", "videos", "painel"].flatMap((p) => PAGES[p].steps.slice(0, 2).map((s) => ({ page: p, ...s }))),
    { page: "config", sel: "#cf", title: "Último passo: as chaves", text: "Cole a chave do Claude aqui para os roteiros e animações de verdade. Sem ela, tudo funciona com exemplos." },
    { page: "config", sel: "#helpBtn", title: "Esqueceu algo?", text: "Toque neste \"?\" em qualquer página para ver o que ela faz e um mini tour só dela." },
  ];

  // ---------------- Holofote ----------------
  let ui = null;
  function mount() {
    if (ui) return ui;
    const root = document.createElement("div");
    root.id = "tour";
    root.innerHTML = `
      <div class="tour-block"></div>
      <div class="tour-spot"><div class="tour-ring"></div></div>
      <div class="tour-card glass" role="dialog" aria-live="polite">
        <div class="tour-top"><span class="tour-count"></span><button class="tour-x icon-btn ghost" aria-label="Sair do tour">${ICON.close}</button></div>
        <h3 class="tour-title"></h3>
        <p class="tour-text"></p>
        <div class="tour-dots"></div>
        <div class="tour-nav"><button class="ghost sm tour-prev">Voltar</button><button class="sm tour-next">Próximo</button></div>
      </div>`;
    document.body.appendChild(root);
    ui = { root, spot: $(".tour-spot", root), card: $(".tour-card", root), block: $(".tour-block", root) };
    return ui;
  }

  const waitFor = async (sel, ms = 2500) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      const el = document.querySelector(sel);
      if (el && el.getBoundingClientRect().width > 0) return el;
      await new Promise((r) => setTimeout(r, 120));
    }
    return null;
  };

  let running = null;
  async function run(steps, { onEnd } = {}) {
    if (running) running.stop();
    const u = mount();
    let i = 0;
    let alive = true;
    const ctrl = {
      stop: () => {
        alive = false;
        cleanup();
      },
    };
    running = ctrl;
    u.root.classList.add("on");
    document.body.classList.add("touring");
    // sempre volta a camada a 100% (o fechamento anterior pode ter deixado em 0)
    anim(u.root, { opacity: [0, 1] }, { duration: 0.3 });

    function cleanup() {
      removeEventListener("keydown", onKey);
      removeEventListener("resize", onResize);
      anim(u.root, { opacity: [1, 0] }, { duration: 0.25 }).then?.(() => {
        u.root.classList.remove("on");
        u.root.style.opacity = "";
      });
      if (!M || reduce) u.root.classList.remove("on");
      document.body.classList.remove("touring");
      running = null;
    }
    const onKey = (e) => {
      if (e.key === "Escape") finish(false);
      if (e.key === "ArrowRight") go(i + 1);
      if (e.key === "ArrowLeft") go(i - 1);
    };
    const onResize = () => place(steps[i], false);
    addEventListener("keydown", onKey);
    addEventListener("resize", onResize);
    $(".tour-x", u.root).onclick = () => finish(false);
    $(".tour-prev", u.root).onclick = () => go(i - 1);
    $(".tour-next", u.root).onclick = () => go(i + 1);

    async function finish(done) {
      if (!alive) return;
      ctrl.stop();
      if (done) celebrate();
      onEnd?.(done);
    }

    async function place(step, animate = true) {
      const el = step._el;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const pad = 8;
      const box = { x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: Math.min(r.height + pad * 2, innerHeight * 0.7) };
      const spotKF = { left: box.x + "px", top: box.y + "px", width: box.w + "px", height: box.h + "px", opacity: 1 };
      if (animate && M && !reduce) M.animate(u.spot, spotKF, SPRING);
      else Object.assign(u.spot.style, spotKF);
      // cartão: no celular, em cima ou embaixo do holofote; no PC, ao lado se couber
      const card = u.card;
      const cw = Math.min(360, innerWidth - 32);
      card.style.width = cw + "px";
      const ch = card.offsetHeight || 200;
      let left, top;
      if (!isMobile() && box.x + box.w + 16 + cw < innerWidth - 16) {
        left = box.x + box.w + 16;
        top = Math.min(Math.max(16, box.y), innerHeight - ch - 16);
      } else if (!isMobile() && box.x - 16 - cw > 16) {
        left = box.x - 16 - cw;
        top = Math.min(Math.max(16, box.y), innerHeight - ch - 16);
      } else {
        left = (innerWidth - cw) / 2;
        const below = box.y + box.h + 14;
        top = below + ch < innerHeight - 90 ? below : Math.max(12, box.y - ch - 14);
        if (top + ch > innerHeight - 12) top = 12;
      }
      const cardKF = { left: left + "px", top: top + "px" };
      if (animate && M && !reduce) M.animate(card, cardKF, SPRING);
      else Object.assign(card.style, cardKF);
    }

    async function go(n) {
      if (!alive) return;
      if (n < 0) return;
      if (n >= steps.length) return finish(true);
      const dir = n > i ? 1 : -1;
      i = n;
      const step = steps[i];
      if (step.page && location.hash.replace("#", "").split("?")[0] !== step.page) {
        location.hash = "#" + step.page;
        await new Promise((r) => setTimeout(r, 450));
      }
      const el = await waitFor(step.sel);
      if (!alive) return;
      if (!el) {
        // elemento não existe agora (ex.: lista vazia): pula esse passo
        return go(i + dir);
      }
      step._el = el;
      el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
      await new Promise((r) => setTimeout(r, 380));
      $(".tour-count", u.root).textContent = `${i + 1} de ${steps.length}`;
      $(".tour-title", u.root).textContent = step.title;
      $(".tour-text", u.root).textContent = step.text;
      $(".tour-dots", u.root).innerHTML = steps.map((_, k) => `<i class="${k === i ? "on" : k < i ? "done" : ""}"></i>`).join("");
      $(".tour-prev", u.root).style.visibility = i === 0 ? "hidden" : "visible";
      $(".tour-next", u.root).textContent = i === steps.length - 1 ? "Concluir" : "Próximo";
      sfx(i === 0 ? "open" : "tab");
      if (M && !reduce) {
        M.animate($(".tour-card", u.root).querySelectorAll(".tour-title, .tour-text"), { opacity: [0, 1], x: [dir * 14, 0] }, { duration: 0.35, ease: [0.16, 1, 0.3, 1] });
        M.animate($(".tour-ring", u.root), { scale: [1.12, 1], opacity: [0.2, 1] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] });
      }
      await place(step, true);
      $(".tour-next", u.root).focus({ preventScroll: true });
    }

    if (M && !reduce) M.animate(u.card, { opacity: [0, 1], scale: [0.92, 1], y: [20, 0] }, SPRING);
    i = -1;
    go(0);
    return ctrl;
  }

  // Faíscas douradas no fim do tour
  function celebrate() {
    sfx("done");
    if (!M || reduce) return;
    const box = document.createElement("div");
    box.className = "tour-confetti";
    document.body.appendChild(box);
    const cx = innerWidth / 2, cy = innerHeight / 2;
    for (let k = 0; k < 46; k++) {
      const p = document.createElement("i");
      if (k % 4 === 0) p.className = "star";
      box.appendChild(p);
      const ang = Math.random() * Math.PI * 2;
      const dist = 120 + Math.random() * Math.min(innerWidth, innerHeight) * 0.45;
      M.animate(p,
        { x: [cx, cx + Math.cos(ang) * dist], y: [cy, cy + Math.sin(ang) * dist + 80], opacity: [1, 1, 0], scale: [1.4, 0.3], rotate: [0, (Math.random() - 0.5) * 540] },
        { duration: 1.1 + Math.random() * 0.6, ease: [0.05, 0.7, 0.2, 1] });
    }
    const msg = document.createElement("div");
    msg.className = "tour-done glass";
    msg.innerHTML = `${ICON.spark}<b>Tudo pronto!</b><span>Toque no “?” quando quiser rever uma página.</span>`;
    box.appendChild(msg);
    M.animate(msg, { opacity: [0, 1, 1, 0], scale: [0.8, 1, 1, 0.96] }, { duration: 2.8, times: [0, 0.12, 0.85, 1] });
    setTimeout(() => box.remove(), 2900);
  }

  // ---------------- Boas-vindas ----------------
  function welcome() {
    if (store.get("va-tour")) return;
    const w = document.createElement("div");
    w.className = "tour-welcome";
    w.innerHTML = `
      <div class="tw-card glass">
        <img src="logo.svg" alt="" class="tw-logo">
        <h2>Bem-vindo ao <em>Var Agente</em></h2>
        <p class="muted">Quer um tour rápido? Em 1 minuto você vê onde fica cada coisa: ideias, moldes, estilos, produção, upload e painel.</p>
        <div class="tw-actions"><button class="tw-yes">${ICON.play} Fazer o tour</button><button class="ghost tw-no">Explorar sozinho</button></div>
        <p class="small muted" style="margin:10px 0 0">Você pode rever quando quiser no “?” de cada página.</p>
      </div>`;
    document.body.appendChild(w);
    sfx("open");
    if (M && !reduce) {
      M.animate(w, { opacity: [0, 1] }, { duration: 0.3 });
      M.animate($(".tw-card", w), { opacity: [0, 1], y: [60, 0], scale: [0.94, 1] }, { type: "spring", stiffness: 300, damping: 24, delay: 0.1 });
      M.animate($(".tw-logo", w), { rotate: [-20, 0], scale: [0.5, 1] }, { type: "spring", stiffness: 260, damping: 12, delay: 0.25 });
    }
    const close = async (start) => {
      store.set("va-tour", start ? "feito" : "pulado");
      if (M && !reduce) await M.animate(w, { opacity: 0 }, { duration: 0.22 });
      w.remove();
      if (start) run(FULL);
    };
    $(".tw-yes", w).onclick = () => close(true);
    $(".tw-no", w).onclick = () => close(false);
  }

  // ---------------- Botão "?" e painel de ajuda ----------------
  let current = "ideias";
  function mountHelp() {
    if ($("#helpBtn")) return;
    const b = document.createElement("button");
    b.id = "helpBtn";
    b.className = "help-btn";
    b.setAttribute("aria-label", "Ajuda desta página");
    b.innerHTML = ICON.help;
    b.onclick = openHelp;
    document.body.appendChild(b);
  }

  function setPage(page) {
    current = PAGES[page] ? page : "ideias";
    mountHelp();
    const b = $("#helpBtn");
    b.classList.remove("hide");
    // na primeira visita a cada página, o "?" brilha para chamar atenção
    const seenKey = "va-help-" + current;
    b.classList.toggle("fresh", !store.get(seenKey));
  }

  function openHelp() {
    const info = PAGES[current];
    store.set("va-help-" + current, "1");
    $("#helpBtn").classList.remove("fresh");
    sfx("open");
    const sheet = document.createElement("div");
    sheet.className = "help-sheet";
    sheet.innerHTML = `
      <div class="hs-bg"></div>
      <div class="hs-panel glass" role="dialog" aria-label="Ajuda: ${info.title}">
        <div class="hs-grab"></div>
        <div class="row" style="justify-content:space-between;align-items:flex-start">
          <div><div class="eyebrow">Ajuda</div><h2 style="margin:4px 0 0">${info.title}</h2></div>
          <button class="icon-btn ghost hs-x" aria-label="Fechar">${ICON.close}</button>
        </div>
        <p class="hs-about">${info.about}</p>
        <div class="hs-label">Como usar</div>
        <ol class="hs-steps">${info.how.map((h) => `<li><span>${h}</span></li>`).join("")}</ol>
        <div class="hs-tip">${ICON.spark}<span>${info.tip}</span></div>
        <div class="tw-actions"><button class="hs-show">${ICON.play} Mostrar na tela</button><button class="ghost hs-full">Tour completo</button></div>
      </div>`;
    document.body.appendChild(sheet);
    const panel = $(".hs-panel", sheet);
    if (M && !reduce) {
      M.animate($(".hs-bg", sheet), { opacity: [0, 1] }, { duration: 0.25 });
      M.animate(panel, isMobile() ? { y: ["100%", "0%"] } : { opacity: [0, 1], x: [40, 0], scale: [0.97, 1] }, { type: "spring", stiffness: 320, damping: 32 });
      M.animate(sheet.querySelectorAll(".hs-steps li"), { opacity: [0, 1], x: [-12, 0] }, { duration: 0.35, delay: M.stagger(0.06, { startDelay: 0.15 }) });
    }
    const close = async () => {
      sfx("close");
      if (M && !reduce) {
        M.animate($(".hs-bg", sheet), { opacity: 0 }, { duration: 0.2 });
        await M.animate(panel, isMobile() ? { y: "100%" } : { opacity: 0, x: 40 }, { duration: 0.22, ease: "easeIn" });
      }
      sheet.remove();
    };
    $(".hs-bg", sheet).onclick = close;
    $(".hs-x", sheet).onclick = close;
    $(".hs-show", sheet).onclick = async () => {
      await close();
      run(info.steps.map((s) => ({ page: current, ...s })));
    };
    $(".hs-full", sheet).onclick = async () => {
      await close();
      run(FULL);
    };
    // arrastar para baixo fecha (celular)
    let y0 = null;
    panel.addEventListener("touchstart", (e) => (y0 = e.touches[0].clientY), { passive: true });
    panel.addEventListener("touchend", (e) => {
      if (y0 != null && e.changedTouches[0].clientY - y0 > 80) close();
      y0 = null;
    });
  }

  window.tour = {
    setPage,
    welcome,
    start: () => run(FULL),
    hideHelp: () => $("#helpBtn")?.classList.add("hide"),
  };
})();
