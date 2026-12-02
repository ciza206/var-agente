// Var Agente — interface (JavaScript puro, sem build).
const $ = (s, el = document) => el.querySelector(s);
const view = $("#view");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace(".0", "") + " mi" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(".0", "") + " mil" : String(n ?? 0));
const fmtDate = (d) => (d ? new Date(d).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "");

const ICONS = {
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  users: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M17 3.5a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3"/>',
  note: '<path d="M4 4h16v12l-4 4H4z"/><path d="M16 20v-4h4"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12 19 5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  bot: '<rect x="4" y="8" width="16" height="12" rx="4"/><path d="M12 8V4M9 14h.01M15 14h.01"/>',
  alert: '<path d="M12 3 2 21h20z"/><path d="M12 10v4M12 17h.01"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  upload: '<path d="M12 16V4M6 10l6-6 6 6M4 20h16"/>',
  bulb: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V16h8v-1.3A7 7 0 0 0 12 2z"/>',
  play: '<path d="m7 4 13 8-13 8z"/>',
  download: '<path d="M12 4v12M6 10l6 6 6-6M4 20h16"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  spin: '<path d="M12 3a9 9 0 1 0 9 9"/>',
  link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  money: '<rect x="2" y="6" width="20" height="12" rx="3"/><circle cx="12" cy="12" r="2.5"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  edit: '<path d="M4 20h4L20 8l-4-4L4 16z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3"/>',
};
const ic = (n, cls = "i") => `<svg class="${cls}" viewBox="0 0 24 24">${ICONS[n] || ""}</svg>`;

const S = { status: null, moldes: [], ideas: [], hunt: null, selected: new Map(), channels: [] };
let pollTimer = null;

async function api(path, opts = {}) {
  const r = await fetch(path, {
    method: opts.method || (opts.body ? "POST" : "GET"),
    headers: opts.body ? { "content-type": "application/json" } : {},
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401 && !path.startsWith("/api/login") && !path.startsWith("/api/password")) {
    if (!window._relocking) {
      window._relocking = true;
      setTimeout(() => boot().finally(() => (window._relocking = false)));
    }
    throw new Error("Digite a senha para continuar.");
  }
  if (!r.ok) throw new Error(data.error || `Erro ${r.status}`);
  return data;
}

function toast(msg, err = false, sound) {
  window.sfx?.play(sound || (err ? "error" : "success"));
  const t = $("#toast");
  t.textContent = msg;
  t.className = "show" + (err ? " err" : "");
  fx.toast(t);
  clearTimeout(t._h);
  t._h = setTimeout(() => (t.className = ""), 3500);
}

async function busy(btn, fn) {
  const old = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = "Aguarde…";
  try {
    return await fn();
  } catch (e) {
    toast(e.message, true);
  } finally {
    btn.disabled = false;
    btn.innerHTML = old;
  }
}

/* ---------------- Papel de parede ---------------- */
const WALLS = [
  ["ouro", "Black Premium", "radial-gradient(circle at 70% 20%,rgba(255,236,205,.25),transparent 45%),linear-gradient(135deg,#1c1a17,#050505)"],
  ["rubi", "Rubi", "linear-gradient(135deg,#ff2d55,#c2185b,#ff6a3d)"],
  ["por-do-sol", "Pôr do sol", "linear-gradient(135deg,#f97316,#ec4899,#facc15)"],
  ["aurora", "Aurora", "linear-gradient(135deg,#7c3aed,#06b6d4,#22c55e)"],
  ["oceano", "Oceano", "linear-gradient(135deg,#0ea5e9,#2563eb,#14b8a6)"],
  ["grafite", "Grafite", "linear-gradient(135deg,#52525b,#27272a,#71717a)"],
];
function getWall() {
  try { return localStorage.getItem("va-wall") || "ouro"; } catch { return "ouro"; }
}
function setWall(w) {
  try { localStorage.setItem("va-wall", w); } catch {}
  document.body.dataset.wall = w;
}
document.body.dataset.wall = getWall();

/* ---------------- Progresso animado ---------------- */
const PREV = new Map();
const bar = (v) => `<div class="progress"><i data-w="${v.progress || 0}" data-prev="${PREV.get(v.id) ?? v.progress ?? 0}" style="width:${v.progress || 0}%"></i></div>`;
function animateBars(root, vids) {
  fx.progress(root);
  for (const v of vids) PREV.set(v.id, v.progress || 0);
}

/* ---------------- Ilha dinâmica ---------------- */
let islandTimer = null;
let islandData = [];
async function refreshIsland() {
  const before = new Map(islandData.map((v) => [v.id, v.status]));
  try {
    islandData = await api("/api/videos");
  } catch {
    return;
  }
  // Avisa (com som) quando um vídeo termina de ser produzido.
  const justDone = islandData.find((v) => v.status === "pronto" && before.get(v.id) && before.get(v.id) !== "pronto");
  if (justDone) toast(`Vídeo pronto: ${justDone.title || justDone.idea?.title || ""}`, false, "done");
  const active = islandData.filter((v) => v.status === "produzindo" || v.status === "na_fila");
  const doing = islandData.find((v) => v.status === "produzindo");
  const el = $("#island");
  el.classList.remove("hide");
  el.classList.toggle("busy", Boolean(active.length));
  const dot = $("#islandDot");
  if (doing) {
    dot.className = "dot busy";
    dot.innerHTML = ic("spin");
    $("#islandTxt").textContent = `${doing.progress || 0}% · ${active.length > 1 ? active.length + " na fila" : "produzindo"}`;
  } else if (active.length) {
    dot.className = "dot busy";
    dot.innerHTML = ic("clock");
    $("#islandTxt").textContent = `${active.length} na fila`;
  } else {
    dot.className = "dot ok";
    dot.innerHTML = ic("check");
    $("#islandTxt").textContent = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }
  const sig = $("#islandTxt").textContent.replace(/\d+%/, "%") + dot.className;
  if (el.dataset.sig && el.dataset.sig !== sig) fx.island(el);
  el.dataset.sig = sig;
  if ($("#islandPanel").classList.contains("open")) renderIslandPanel();
}
function renderIslandPanel() {
  const active = islandData.filter((v) => v.status === "produzindo" || v.status === "na_fila");
  const recent = islandData.filter((v) => v.status === "pronto" || v.status === "erro").slice(0, 3);
  const item = (v) => `<a class="ip-item" href="#videos" style="text-decoration:none;color:inherit">
      <div class="ip-art">${v.files ? `<img src="${v.files.thumb}" alt="">` : ic(v.status === "erro" ? "alert" : "film")}</div>
      <div style="min-width:0">
        <div class="ip-title">${esc(v.title || v.idea?.title || "Vídeo")}</div>
        <div class="small muted">${esc(v.moldeName)} · ${esc(v.status === "erro" ? "Erro" : v.step || "")}</div>
        ${v.status === "produzindo" || v.status === "na_fila" ? bar(v) : ""}
      </div></a>`;
  $("#islandPanel").innerHTML = `
    <div class="row" style="justify-content:space-between;margin-bottom:6px"><h3 style="margin:0">Produção</h3><span class="small muted">${active.length} em andamento</span></div>
    ${active.length ? active.map(item).join("") : `<p class="small muted" style="margin:6px 0">Nada sendo produzido agora.</p>`}
    ${recent.length ? `<div class="small muted" style="margin-top:10px">Recentes</div>${recent.map(item).join("")}` : ""}`;
  fx.progress($("#islandPanel"));
}
function startIsland() {
  $("#island").onclick = () => {
    const p = $("#islandPanel");
    const open = !p.classList.contains("open");
    if (open) renderIslandPanel();
    window.sfx?.play(open ? "open" : "close");
    fx.panel(p, open);
  };
  $("#islandPanel").onclick = () => {
    window.sfx?.play("close");
    fx.panel($("#islandPanel"), false);
  };
  clearInterval(islandTimer);
  refreshIsland();
  islandTimer = setInterval(refreshIsland, 4000);
}

/* ---------------- Login ---------------- */
async function boot() {
  const splash = $("#splash");
  const firstTime = !splash.classList.contains("gone");
  const s = await api("/api/session");
  S.session = s;
  if (firstTime) {
    // Sem permissão de som (iPhone, primeira visita): "Toque para entrar" antes da abertura.
    if (window.sfx?.enabled() && !window.sfx.ready()) await fx.gate(splash);
    // A abertura roda junto com o carregamento; com senha, termina no cadeado.
    await fx.intro(splash, { showLoad: s.logged });
  } else if (!s.logged) {
    // Depois de "Sair": volta a tela travada sem repetir a abertura.
    $("#app").classList.add("hide");
    $("#island").classList.add("hide");
    $("#islandPanel").classList.remove("open");
    clearInterval(islandTimer);
    window.tour?.hideHelp();
    fx.lockedState(splash);
  }
  if (!s.logged) {
    await unlock(splash);
    window._fromLogin = true;
    await fx.showLoad(splash);
  }
  fx.splashProgress(splash, 45, "Carregando seus canais…");
  await loadBase();
  fx.splashProgress(splash, 85, "Quase lá…");
  $("#app").classList.remove("hide");
  startIsland();
  const out = splash.classList.contains("gone") ? null : fx.outro(splash);
  route();
  window._fromLogin = false;
  await out;
  window.tour?.welcome(); // primeira visita: oferece o tour
}

/* Cadeado da abertura: espera a senha certa. */
function unlock(splash) {
  return new Promise(async (resolve) => {
    const form = $("#spAuth");
    const input = $("#spPass");
    const msg = form.querySelector(".sp-msg");
    input.value = "";
    msg.textContent = "";
    await fx.authIn(splash);
    if (matchMedia("(hover: hover)").matches) input.focus(); // no celular, o teclado abre ao tocar
    form.onsubmit = async (e) => {
      e.preventDefault();
      const btn = form.querySelector(".sp-go");
      if (!input.value) {
        msg.textContent = "Digite a senha.";
        fx.authFail(splash);
        window.sfx?.play("error");
        return;
      }
      btn.disabled = true;
      try {
        await api("/api/login", { body: { password: input.value } });
        msg.textContent = "";
        window.sfx?.play("enter");
        await fx.authUnlock(splash);
        form.onsubmit = null;
        resolve();
      } catch (err) {
        msg.textContent = err.message;
        input.value = "";
        fx.authFail(splash);
        window.sfx?.play("error");
      } finally {
        btn.disabled = false;
      }
    };
  });
}

async function loadBase() {
  [S.status, S.moldes, S.ideas, S.channels, S.estilos] = await Promise.all([api("/api/status"), api("/api/moldes"), api("/api/ideas"), api("/api/channels"), api("/api/estilos")]);
}

/* ---------------- Rotas ---------------- */
const PAGES = { ideias: pageIdeias, moldes: pageMoldes, estilos: pageEstilos, produzir: pageProduzir, videos: pageVideos, painel: pagePainel, config: pageConfig };
function route() {
  clearInterval(pollTimer);
  const tab = (location.hash.slice(1).split("?")[0] || "ideias").trim();
  const page = PAGES[tab] ? tab : "ideias";
  document.querySelectorAll("#tabs a").forEach((a) => a.classList.toggle("active", a.dataset.tab === page));
  window.scrollTo(0, 0);
  PAGES[page]();
  fx.page(view);
  window.tour?.setPage(page);
  requestAnimationFrame(() => fx.tabPill($("#tabs"), $("#tabs a.active")));
}
window.addEventListener("resize", () => fx.tabPill($("#tabs"), $("#tabs a.active"), true));
window.addEventListener("hashchange", route);

function demoNotice() {
  const s = S.status;
  const missing = [];
  if (!s.claude) missing.push("Claude (roteiros)");
  if (!s.youtubeSearch) missing.push("YouTube Data API (ideias reais)");
  if (!s.oauth) missing.push("Google OAuth (postar)");
  if (!missing.length) return "";
  return `<div class="notice">${ic("alert")}<div><b>Modo demonstração.</b> Faltam chaves: ${missing.join(", ")}. Tudo funciona com exemplos até você cadastrar em <a href="#config">Config</a>.</div></div>`;
}

/* ---------------- Ideias ---------------- */
function ideaCard(i, saved) {
  const key = saved ? `s:${i.id}` : `h:${i.videoId}`;
  const sel = S.selected.has(key);
  return `<div class="idea ${sel ? "sel" : ""}">
    <div class="thumb">${i.thumbnail ? `<img src="${esc(i.thumbnail)}" alt="" loading="lazy">` : "sem imagem"}
      ${i.outlier ? `<span class="badge hot">${i.outlier}x a média</span>` : ""}
    </div>
    <div class="body">
      <div class="title">${esc(i.title)}</div>
      <div class="stats">
        ${i.views ? `<span>${ic("eye")} ${num(i.views)}</span>` : ""}
        ${i.subs ? `<span>${ic("users")} ${num(i.subs)}</span>` : ""}
        ${i.channelTitle ? `<span>${esc(i.channelTitle)}</span>` : ""}
        ${i.demo ? `<span class="badge demo">DEMO</span>` : ""}
      </div>
      ${i.notes ? `<div class="small muted">${esc(i.notes)}</div>` : ""}
      <div class="actions">
        <button class="sm ${sel ? "green" : "ghost"}" data-sel="${esc(key)}">${sel ? ic("check") + " Selecionada" : "Selecionar"}</button>
        ${saved ? `<button class="sm danger" data-del="${i.id}">Apagar</button>` : `<button class="sm ghost" data-save="${esc(i.videoId)}">Salvar</button>`}
        ${i.url ? `<a class="btn ghost sm" href="${esc(i.url)}" target="_blank" rel="noopener">Ver</a>` : ""}
      </div>
    </div>
  </div>`;
}

function pageIdeias() {
  const h = S.hunt;
  view.innerHTML = `
    <div class="page-head"><div><div class="eyebrow">Passo 1</div><h1>Radar de <em>ideias</em></h1><p class="muted">Escolha um nicho e o radar mostra vídeos que passaram muito da média do próprio canal — sinal de tema com demanda.</p></div></div>
    ${demoNotice()}
    <form class="card" id="hf">
      <div class="grid cols-4">
        <div style="grid-column: span 2"><label>Nicho</label><input name="niche" placeholder="ex: curiosidades sobre o espaço" value="${esc(h?.niche || "")}" required></div>
        <div><label>Formato</label><select name="format"><option value="short">Shorts</option><option value="long">Vídeos longos</option><option value="any">Todos</option></select></div>
        <div><label>Publicados nos últimos</label><select name="days"><option>7</option><option selected>30</option><option>90</option><option>365</option></select></div>
        <div><label>Idioma</label><select name="language"><option value="pt">Português</option><option value="en">Inglês</option><option value="es">Espanhol</option></select></div>
        <div><label>Só canais pequenos (máx. inscritos)</label><input name="maxSubs" type="number" placeholder="ex: 50000 (vazio = todos)"></div>
        <div style="align-self:end"><button style="width:100%">${ic("radar")} Buscar</button></div>
      </div>
    </form>
    <div class="row" style="justify-content:space-between;margin:6px 0 12px">
      <h2 style="margin:0">${h ? `Resultados (${h.items.length})` : "Ideias salvas"}</h2>
      <div class="row">
        <button class="ghost sm" id="manual">${ic("plus")} Ideia manual</button>
        ${S.selected.size ? `<a class="btn sm" href="#produzir">Produzir ${S.selected.size} selecionada(s) →</a>` : ""}
      </div>
    </div>
    <div id="manualBox" class="card hide">
      <div class="grid cols-2">
        <div><label>Tema / título de referência</label><input id="mTitle" placeholder="ex: 5 mistérios do fundo do mar"></div>
        <div><label>Observações (opcional)</label><input id="mNotes" placeholder="ângulo, fatos que quer incluir…"></div>
      </div>
      <div style="height:10px"></div><button class="sm" id="mSave">Salvar ideia</button>
    </div>
    ${h ? (h.items.length ? `<div class="ideas" id="hunt">${h.items.map((i) => ideaCard(i, false)).join("")}</div>` : `<div class="empty">Nada encontrado. Tente outro nicho ou período.</div>`) : ""}
    ${h ? `<h2 style="margin:22px 0 12px">Ideias salvas</h2>` : ""}
    ${S.ideas.length ? `<div class="ideas" id="saved">${S.ideas.map((i) => ideaCard(i, true)).join("")}</div>` : `<div class="empty">Nenhuma ideia salva ainda.</div>`}
  `;
  const f = $("#hf");
  if (h) for (const k of ["format", "days", "language"]) f[k].value = h[k];
  if (h?.maxSubs) f.maxSubs.value = h.maxSubs;
  f.onsubmit = (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(f));
    busy(e.submitter, async () => {
      const r = await api("/api/ideas/hunt", { body });
      S.hunt = { ...body, items: r.items, demo: r.demo };
      pageIdeias();
      fx.list(view.querySelectorAll("#hunt .idea"));
    });
  };
  $("#manual").onclick = () => $("#manualBox").classList.toggle("hide");
  $("#mSave").onclick = (e) =>
    busy(e.target, async () => {
      const title = $("#mTitle").value.trim();
      if (!title) throw new Error("Escreva o tema.");
      S.ideas.unshift(await api("/api/ideas", { body: { title, notes: $("#mNotes").value.trim() } }));
      pageIdeias();
    });
  view.querySelectorAll("[data-sel]").forEach((b) =>
    (b.onclick = () => {
      const key = b.dataset.sel;
      if (S.selected.has(key)) S.selected.delete(key);
      else {
        const [kind, id] = [key[0], key.slice(2)];
        const item = kind === "s" ? S.ideas.find((x) => x.id === id) : S.hunt.items.find((x) => x.videoId === id);
        S.selected.set(key, item);
      }
      pageIdeias();
      fx.pop(view.querySelector(`[data-sel="${CSS.escape(key)}"]`)?.closest(".idea"));
      if (S.selected.has(key)) window.sfx?.play("select");
    })
  );
  view.querySelectorAll("[data-save]").forEach((b) =>
    (b.onclick = () =>
      busy(b, async () => {
        const item = S.hunt.items.find((x) => x.videoId === b.dataset.save);
        S.ideas.unshift(await api("/api/ideas", { body: item }));
        toast("Ideia salva.");
        pageIdeias();
      }))
  );
  view.querySelectorAll("[data-del]").forEach((b) =>
    (b.onclick = () =>
      busy(b, async () => {
        await api(`/api/ideas/${b.dataset.del}`, { method: "DELETE" });
        S.ideas = S.ideas.filter((x) => x.id !== b.dataset.del);
        S.selected.delete(`s:${b.dataset.del}`);
        pageIdeias();
      }))
  );
}

/* ---------------- Moldes ---------------- */
function gradientCss(g) {
  return `linear-gradient(135deg, ${g.map((c) => c.replace("0x", "#")).join(", ")})`;
}

const TIMEZONES = [
  ["America/Sao_Paulo", "Brasília (BRT)"],
  ["America/Manaus", "Manaus (AMT)"],
  ["America/Noronha", "Fernando de Noronha"],
  ["Europe/Lisbon", "Lisboa"],
  ["America/New_York", "Nova York (EUA leste)"],
  ["America/Los_Angeles", "Los Angeles (EUA oeste)"],
  ["America/Mexico_City", "Cidade do México"],
  ["Europe/Madrid", "Madri"],
];

/* Estilo de um molde: "ai:<id>" (animado pelo Claude) ou id clássico. */
function styleInfo(value) {
  if (String(value || "").startsWith("ai:")) {
    const e = (S.estilos || []).find((x) => x.id === value.slice(3));
    const sw = e?.swatch?.length ? e.swatch : ["#333", "#555", "#777"];
    return { label: e ? e.name : "Estilo apagado", bg: `linear-gradient(135deg, ${sw.join(", ")})`, ai: true };
  }
  const c = S.status.styles.find((x) => x.id === value) || S.status.styles[0];
  return { label: c.label, bg: gradientCss(c.gradient), ai: false };
}
function defaultStyle() {
  const d = (S.estilos || []).find((e) => e.key === "dinamico" && e.status === "pronto");
  return d ? "ai:" + d.id : "dinamico";
}
function estiloThumb(e) {
  if (e.previews?.length) return `<div class="sw sw-frames">${e.previews.slice(0, 4).map((u) => `<img src="${esc(u)}" alt="" loading="lazy">`).join("")}</div>`;
  const sw = e.swatch?.length ? e.swatch : ["#333", "#555", "#777"];
  return `<div class="sw sw-k" data-k="${esc(e.key || "")}" style="--c1:${sw[0]};--c2:${sw[1]};--c3:${sw[2] || sw[1]};background:linear-gradient(135deg, ${sw.join(", ")})"><i></i></div>`;
}

function moldeForm(m = {}) {
  const st = S.status;
  const ap = m.autopilot || {};
  return `<form class="card" id="mf">
    <h2>${m.id ? "Editar molde" : "Novo molde"}</h2>
    <p class="muted small">O molde guarda o jeito do canal. Todo vídeo produzido com ele segue esse estilo e vai para o canal abaixo.</p>
    <div class="channel-pick">
      <label>Este molde posta no canal</label>
      ${S.channels.length
        ? `<select name="channelId"><option value="">Nenhum (só produzir, eu posto)</option>${S.channels.map((c) => `<option value="${c.id}" ${c.id === (m.channelId || ap.channelId) ? "selected" : ""}>${esc(c.title)}</option>`).join("")}</select>`
        : `<input type="hidden" name="channelId" value=""><div class="small muted">Nenhum canal conectado ainda. <a href="#painel">Conecte no Painel</a> e volte aqui.</div>`}
    </div>
    <div class="grid cols-3">
      <div><label>Nome do canal / molde</label><input name="name" required value="${esc(m.name)}" placeholder="ex: Mistérios do Universo"></div>
      <div><label>Nicho</label><input name="niche" value="${esc(m.niche)}" placeholder="ex: astronomia e espaço"></div>
      <div><label>Público</label><input name="audience" value="${esc(m.audience)}" placeholder="ex: jovens curiosos 16-30"></div>
      <div><label>Tom de voz</label><input name="tone" value="${esc(m.tone)}" placeholder="ex: misterioso e empolgante"></div>
      <div><label>Idioma do vídeo</label><input name="language" value="${esc(m.language || "português do Brasil")}"></div>
      <div><label>Chamada final (CTA)</label><input name="cta" value="${esc(m.cta)}" placeholder="ex: siga o canal para a parte 2"></div>
      <div><label>Formato</label><select name="format"><option value="short">Short (vertical)</option><option value="long">Vídeo longo (horizontal)</option></select></div>
      <div id="durShort"><label>Duração do Short (segundos)</label><input name="seconds" type="number" min="15" max="180" value="${esc(m.seconds || 50)}"></div>
      <div id="durLong"><label>Duração do vídeo (minutos)</label><input name="minutes" type="number" min="2" max="30" value="${esc(m.minutes || 8)}"></div>
      <div><label>Voz</label><select name="voice">${st.voices.map((v) => `<option value="${v.id}">${esc(v.label)}</option>`).join("")}<option value="none">Sem voz (só legendas)</option></select></div>
      <div><label>Velocidade da voz</label><select name="voiceRate"><option value="">Normal</option><option value="+10%">Um pouco rápida</option><option value="+20%">Rápida</option><option value="-10%">Um pouco lenta</option></select></div>
      <div><label>ID de voz ElevenLabs (opcional)</label><input name="elevenVoiceId" value="${esc(m.elevenVoiceId)}" placeholder="usa ElevenLabs se tiver chave"></div>
    </div>
    <div style="height:12px"></div>
    <div class="row" style="justify-content:space-between;align-items:flex-end"><label style="margin:0">Estilo de edição · animado pelo Claude</label><a class="small" href="#estilos">${ic("plus")} aprender estilo de um vídeo</a></div>
    <div class="styles" id="styles" style="margin-top:8px">${(S.estilos || [])
      .filter((e) => e.status === "pronto")
      .map((e) => `<div class="style-opt" data-style="ai:${e.id}">${estiloThumb(e)}<b>${esc(e.name)}${e.builtin ? "" : ` <span class="badge" style="display:inline;padding:1px 6px;font-size:10px">seu</span>`}</b><span>${esc(e.desc)}</span></div>`)
      .join("")}</div>
    <details style="margin-top:12px"><summary>Estilos clássicos (rápidos, sem IA na edição)</summary>
      <div class="styles" style="margin-top:10px">${st.styles
        .map((s) => `<div class="style-opt" data-style="${s.id}"><div class="sw" style="background:${gradientCss(s.gradient)}"></div><b>${esc(s.label)}</b><span>${esc(s.desc)}</span></div>`)
        .join("")}</div>
    </details>
    <input type="hidden" name="style" value="${esc(m.style || defaultStyle())}">
    <div style="height:12px"></div>
    <div class="ap-box">
      <div class="row" style="justify-content:space-between">
        <div><h3 class="ap-title" style="margin:0">${ic("bot")} Piloto automático</h3><p class="muted small" style="margin:2px 0 0">Todo dia busca ideias novas, produz e agenda nos horários escolhidos. Sem você clicar.</p></div>
        <label class="switch"><input type="checkbox" name="ap_enabled" ${ap.enabled ? "checked" : ""}><span></span></label>
      </div>
      <div class="grid cols-3" style="margin-top:12px">

        <div><label>Horários de postagem</label><input name="ap_times" value="${esc((ap.times || ["12:00", "18:00"]).join(", "))}" placeholder="ex: 09:00, 15:00, 21:00"></div>
        <div><label>Fuso horário</label><select name="ap_timezone">${TIMEZONES.map(([v, l]) => `<option value="${v}" ${v === (ap.timezone || "America/Sao_Paulo") ? "selected" : ""}>${l}</option>`).join("")}</select></div>
        <div><label>Termo de busca das ideias (vazio = nicho)</label><input name="ap_searchNiche" value="${esc(ap.searchNiche)}" placeholder="ex: mistérios não resolvidos"></div>
        <div><label>Buscar vídeos dos últimos</label><select name="ap_days">${[7, 14, 30, 90, 180].map((d) => `<option value="${d}" ${d === (+ap.days || 30) ? "selected" : ""}>${d} dias</option>`).join("")}</select></div>
        <div><label>Só canais com até (inscritos)</label><input name="ap_maxSubs" type="number" min="0" value="${esc(ap.maxSubs || "")}" placeholder="vazio = qualquer tamanho"></div>
      </div>
      <p class="small muted" id="apPreview" style="margin:10px 0 0"></p>
    </div>
    <div style="height:12px"></div>
    <div class="grid cols-2">
      <div><label>Instruções extras para o roteiro</label><textarea name="extra" placeholder="ex: sempre termine com uma pergunta para os comentários">${esc(m.extra)}</textarea></div>
      <div><label>Rodapé da descrição (links, produtos, redes)</label><textarea name="descriptionFooter" placeholder="ex: 📚 Meu e-book: https://…">${esc(m.descriptionFooter)}</textarea></div>
    </div>
    <div style="height:12px"></div>
    <div class="row"><button>${m.id ? "Salvar alterações" : "Criar molde"}</button><button type="button" class="ghost" id="mfCancel">Cancelar</button></div>
  </form>`;
}

function apStatus(m) {
  const ap = m.autopilot;
  if (!ap?.enabled) return `<p class="small muted" style="display:flex;gap:6px;align-items:center">${ic("bot")} Piloto desligado</p>`;
  const ch = S.channels.find((c) => c.id === (m.channelId || ap.channelId));
  return `<div class="ap-status ${ap.lastError ? "bad" : ""}">
    <b>Piloto ligado</b> · ${(ap.times || []).join(", ")} · ${ch ? "posta em " + esc(ch.title) : "só produz"}
    ${ap.lastError ? `<div>${esc(ap.lastError)}</div>` : ap.lastMessage ? `<div>${esc(ap.lastMessage)}</div>` : `<div>Aguardando a primeira verificação (a cada 10 min).</div>`}
    ${ap.lastRun ? `<div class="muted">Última verificação: ${fmtDate(ap.lastRun)}</div>` : ""}
  </div>`;
}

function pageMoldes(editing) {
  view.innerHTML = `
    <div class="page-head"><div><div class="eyebrow">Passo 2</div><h1>Moldes de <em>canal</em></h1><p class="muted">Um molde por canal: nicho, público, tom, voz e estilo visual. Configure uma vez e reutilize sempre.</p></div>
      <button id="newM">${ic("plus")} Novo molde</button></div>
    <div id="formBox">${editing !== undefined ? moldeForm(editing) : ""}</div>
    ${S.moldes.length ? `<div class="grid cols-3">${S.moldes
      .map((m) => {
        const st = styleInfo(m.style);
        return `<div class="card">
          <div class="sw" style="height:8px;border-radius:6px;background:${st.bg};margin-bottom:10px"></div>
          <h3>${esc(m.name)}</h3>
          ${(() => { const c = S.channels.find((x) => x.id === (m.channelId || m.autopilot?.channelId)); return c ? `<div class="mch">${c.thumbnail ? `<img src="${esc(c.thumbnail)}" alt="">` : ""}<span>Posta em <b>${esc(c.title)}</b></span></div>` : `<div class="mch muted">Sem canal ligado</div>`; })()}
          <p class="muted small">${esc(m.niche || "sem nicho")} · ${m.format === "long" ? `longo ~${m.minutes || 8} min` : `Short ~${m.seconds || 50}s`} · ${esc(st.label)}${st.ai ? " · animado" : ""}</p>
          ${apStatus(m)}
          <div class="row"><button class="sm ghost" data-edit="${m.id}">Editar</button>${m.autopilot?.enabled ? `<button class="sm" data-run="${m.id}">Rodar agora</button>` : ""}<button class="sm danger" data-delm="${m.id}">Apagar</button></div>
        </div>`;
      })
      .join("")}</div>` : editing === undefined ? `<div class="empty">Crie seu primeiro molde para começar a produzir.</div>` : ""}
  `;
  $("#newM").onclick = () => pageMoldes({});
  view.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => pageMoldes(S.moldes.find((m) => m.id === b.dataset.edit))));
  view.querySelectorAll("[data-run]").forEach((b) =>
    (b.onclick = () =>
      busy(b, async () => {
        try {
          const r = await api(`/api/moldes/${b.dataset.run}/autopilot/run`, { body: {} });
          toast(r.created ? `${r.created} vídeo(s) na fila.` : "Tudo em dia: os próximos horários já têm vídeo.");
        } finally {
          S.moldes = await api("/api/moldes");
          pageMoldes();
        }
      }))
  );
  view.querySelectorAll("[data-delm]").forEach((b) =>
    (b.onclick = () => {
      if (!confirm("Apagar este molde?")) return;
      busy(b, async () => {
        await api(`/api/moldes/${b.dataset.delm}`, { method: "DELETE" });
        S.moldes = S.moldes.filter((m) => m.id !== b.dataset.delm);
        pageMoldes();
      });
    })
  );
  const f = $("#mf");
  if (!f) return;
  f.format.value = editing.format || "short";
  f.voice.value = editing.voice || "pt-BR-AntonioNeural";
  f.voiceRate.value = editing.voiceRate || "";
  const syncDur = () => {
    $("#durShort").classList.toggle("hide", f.format.value === "long");
    $("#durLong").classList.toggle("hide", f.format.value !== "long");
  };
  syncDur();
  f.format.onchange = syncDur;
  const syncStyle = () => view.querySelectorAll("[data-style]").forEach((el) => el.classList.toggle("sel", el.dataset.style === f.style.value));
  syncStyle();
  view.querySelectorAll("[data-style]").forEach((el) => (el.onclick = () => ((f.style.value = el.dataset.style), syncStyle())));
  const preview = async () => {
    const r = await api(`/api/autopilot/preview?times=${encodeURIComponent(f.ap_times.value)}&tz=${encodeURIComponent(f.ap_timezone.value)}`).catch(() => null);
    const el = $("#apPreview");
    if (!el || !r) return;
    el.innerHTML = r.slots.length
      ? "Próximas postagens: " + r.slots.map((x) => `<b>${new Date(x).toLocaleString("pt-BR", { weekday: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" })}</b>`).join(" · ") + ` <span class="muted">(no horário deste aparelho)</span>`
      : "Escreva horários no formato 09:00, 18:30.";
  };
  f.ap_times.oninput = preview;
  f.ap_timezone.onchange = preview;
  preview();
  $("#mfCancel").onclick = () => pageMoldes();
  f.onsubmit = (e) => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(f));
    const body = {};
    for (const [k, v] of Object.entries(raw)) if (!k.startsWith("ap_")) body[k] = v;
    body.autopilot = {
      enabled: f.ap_enabled.checked,
      channelId: raw.channelId,
      times: raw.ap_times,
      timezone: raw.ap_timezone,
      searchNiche: raw.ap_searchNiche,
      days: raw.ap_days,
      maxSubs: raw.ap_maxSubs,
    };
    busy(e.submitter, async () => {
      if (editing.id) await api(`/api/moldes/${editing.id}`, { method: "PUT", body });
      else await api("/api/moldes", { body });
      S.moldes = await api("/api/moldes");
      toast("Molde salvo.");
      pageMoldes();
    });
  };
}

/* ---------------- Produzir ---------------- */
function pageProduzir() {
  const sel = [...S.selected.values()];
  const channelOpts = S.channels.map((c) => `<option value="${c.id}">${esc(c.title)}</option>`).join("");
  const tomorrow = new Date(Date.now() + 864e5);
  tomorrow.setHours(12, 0, 0, 0);
  const local = new Date(tomorrow.getTime() - tomorrow.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  view.innerHTML = `
    <div class="page-head"><div><div class="eyebrow">Passo 3</div><h1>Linha de <em>produção</em></h1><p class="muted">Junte ideias + molde e o agente cuida do roteiro, narração, edição, capa e SEO. Dá para produzir vários de uma vez.</p></div></div>
    ${demoNotice()}
    ${!S.moldes.length ? `<div class="notice">Você ainda não tem moldes. <a href="#moldes">Crie um molde</a> primeiro.</div>` : ""}
    <form class="card" id="pf">
      <div class="grid cols-2">
        <div><label>Molde</label><select name="moldeId" required>${S.moldes.map((m) => `<option value="${m.id}">${esc(m.name)}</option>`).join("")}</select></div>
        <div><label>Tema rápido (opcional, além das selecionadas)</label><input name="quick" placeholder="ex: o planeta onde chove diamante"></div>
      </div>
      <div style="height:14px"></div>
      <h3>Ideias selecionadas (${sel.length})</h3>
      ${sel.length ? `<ul class="small" style="margin:6px 0 0;padding-left:18px">${sel.map((i) => `<li>${esc(i.title)}</li>`).join("")}</ul>` : `<p class="muted small">Nenhuma. Selecione na aba <a href="#ideias">Ideias</a> ou escreva um tema rápido acima.</p>`}
      <div style="height:14px"></div>
      <label class="check"><input type="checkbox" name="auto" ${S.channels.length ? "" : "disabled"}> Postar automaticamente quando ficar pronto ${S.channels.length ? "" : `<span class="muted small">(conecte um canal no <a href="#painel">Painel</a>)</span>`}</label>
      <div id="autoBox" class="grid cols-4 hide" style="margin-top:10px">
        <div><label>Canal</label><select name="channelId">${channelOpts}</select></div>
        <div><label>Primeira publicação</label><input type="datetime-local" name="startAt" value="${local}"></div>
        <div><label>Intervalo entre vídeos</label><select name="everyHours"><option value="6">6 horas</option><option value="12">12 horas</option><option value="24" selected>1 por dia</option><option value="48">a cada 2 dias</option></select></div>
        <div><label>Ou publicar</label><select name="mode"><option value="schedule">Agendado (acima)</option><option value="now">Na hora</option></select></div>
      </div>
      <div style="height:16px"></div>
      <button ${S.moldes.length ? "" : "disabled"}>${ic("bolt")} Produzir</button>
    </form>
    <h2 style="margin-top:20px">Fila agora</h2>
    <div id="queue" class="videos"></div>
  `;
  const f = $("#pf");
  f.auto.onchange = () => $("#autoBox").classList.toggle("hide", !f.auto.checked);
  const syncChannel = () => {
    const m = S.moldes.find((x) => x.id === f.moldeId.value);
    const cid = m?.channelId || m?.autopilot?.channelId;
    if (cid && f.channelId) f.channelId.value = cid;
  };
  f.moldeId.onchange = syncChannel;
  syncChannel();
  f.onsubmit = (e) => {
    e.preventDefault();
    const ideas = [...sel];
    if (f.quick.value.trim()) ideas.push({ title: f.quick.value.trim() });
    if (!ideas.length) return toast("Selecione ideias ou escreva um tema.", true);
    const autoUpload = f.auto.checked
      ? { channelId: f.channelId.value, startAt: f.mode.value === "schedule" ? new Date(f.startAt.value).toISOString() : null, everyHours: f.everyHours.value }
      : null;
    busy(e.submitter, async () => {
      const out = await api("/api/produce", { body: { moldeId: f.moldeId.value, ideas, autoUpload } });
      S.selected.clear();
      toast(`${out.length} vídeo(s) na fila.`);
      location.hash = "#videos";
    });
  };
  renderQueue();
  pollTimer = setInterval(renderQueue, 3000);
}

async function renderQueue() {
  const el = $("#queue");
  if (!el) return;
  const vids = (await api("/api/videos")).filter((v) => v.status === "na_fila" || v.status === "produzindo");
  el.innerHTML = vids.length ? vids.map(videoCard).join("") : `<div class="empty">Nada sendo produzido.</div>`;
  animateBars(el, vids);
}

/* ---------------- Vídeos / Upload ---------------- */
function statusBadge(v) {
  if (v.status === "erro") return `<span class="badge err">Erro</span>`;
  if (v.upload) return `<span class="badge ok">${v.upload.publishAt ? "Agendado " + fmtDate(v.upload.publishAt) : "Publicado"}</span>`;
  if (v.status === "pronto") return `<span class="badge ok">Pronto</span>`;
  return `<span class="badge">${v.status === "na_fila" ? "Na fila" : "Produzindo"}</span>`;
}

/* Data/hora editável no cartão: agendados (muda no YouTube) e fila (antes de enviar). */
function scheduleRow(v) {
  const chName = (id) => S.channels.find((c) => c.id === id)?.title || "canal";
  if (v.upload?.publishAt && new Date(v.upload.publishAt) > new Date())
    return `<div class="sched"><span>${ic("clock")} Agendado no canal <b>${esc(chName(v.upload.channelId))}</b></span>
      <input type="datetime-local" data-when value="${toLocalInput(v.upload.publishAt)}"><button class="sm ghost" data-act="sched">Mudar data</button></div>`;
  const plan = v.uploadPending || v.autoUpload;
  if (!v.upload && plan?.channelId)
    return `<div class="sched"><span>${ic("upload")} ${v.uploadPending ? "Esperando o limite do dia zerar ·" : "Vai sozinho para"} <b>${esc(chName(plan.channelId))}</b></span>
      <input type="datetime-local" data-when value="${toLocalInput(plan.publishAt)}" title="Vazio = publicar assim que enviar"><button class="sm ghost" data-act="sched">Salvar data</button>
      <button class="sm ghost" data-act="unqueue">Tirar da fila</button></div>`;
  return "";
}

function capaBlock(v) {
  return `
        <details class="capa"><summary>Capa · ${v.customThumb ? "enviada por você" : v.aiThumb ? "criada por IA" : "automática"}</summary>
          <div class="capa-box">
            <img src="${v.files?.thumb}" alt="Capa do vídeo" loading="lazy">
            <div class="capa-side">
              <p class="small muted" style="margin:0">A capa já está pronta. Se quiser, mude o texto ou troque a imagem.</p>
              <label style="margin-top:2px">Texto da capa</label>
              <div class="row"><input class="grow" data-capa-text value="${esc(v.thumbnailText || "")}" placeholder="ex: ELE SUMIU">
                <label class="check small" style="margin:0"><input type="checkbox" data-capa-overlay ${S.status.settings?.COVER_TEXT === "off" ? "" : "checked"}> escrever</label></div>
              <div class="row">
                ${S.status.imageAI ? `<button class="sm" data-act="aithumb">${ic("bolt")} Nova imagem com IA</button>` : ""}
                <button class="sm ghost" data-act="retext" ${v.customThumb || v.aiThumb ? "" : "disabled"}>Aplicar texto</button>
                <label class="btn sm ghost" style="margin:0;cursor:pointer">${ic("upload")} Enviar minha imagem<input type="file" accept="image/*" data-capa-file hidden></label>
              </div>
              ${v.thumbnailPrompt ? `<details><summary>Prefere criar a imagem você mesmo?</summary>
                <p class="small muted" style="margin:6px 0">Use este pedido em qualquer gerador de imagem (Gemini, ChatGPT, Midjourney…) e envie o resultado acima.</p>
                <p class="small prompt-text" style="margin:0 0 8px">${esc(v.thumbnailPrompt)}</p>
                <button class="sm ghost" data-act="copyprompt">${ic("note")} Copiar pedido</button></details>` : ""}
              ${v.thumbError ? `<p class="small" style="color:var(--danger);margin:0">YouTube: ${esc(v.thumbError)}</p>` : ""}
            </div>
          </div>
        </details>
`;
}

function videoCard(v) {
  const long = v.format === "long";
  const pv = v.files ? `<video src="${v.files.video}" poster="${v.files.thumb}" controls preload="none" playsinline></video>` : v.status === "erro" ? "falhou" : "produzindo…";
  const moldeCh = S.moldes.find((m) => m.id === v.moldeId)?.channelId;
  const channelOpts = S.channels.map((c) => `<option value="${c.id}" ${c.id === moldeCh ? "selected" : ""}>${esc(c.title)}</option>`).join("");
  return `<div class="video" data-id="${v.id}">
    <div class="pv ${long ? "long" : ""}">${pv}</div>
    <div>
      <div class="row" style="justify-content:space-between">
        <span class="small muted">${esc(v.moldeName)} · ${fmtDate(v.createdAt)}</span>
        <div class="row">${v.source === "piloto" ? `<span class="badge">${ic("bot")} piloto${v.plannedFor ? " · " + fmtDate(v.plannedFor) : ""}</span>` : ""}${v.demoScript ? `<span class="badge demo">roteiro demo</span>` : ""}${(v.voiceEngines || []).includes("silencio") ? `<span class="badge">sem voz</span>` : ""}${statusBadge(v)}</div>
      </div>
      <div class="vtitle">${esc(v.title || v.idea?.title || "Vídeo")}</div>
      ${v.status !== "pronto" && v.status !== "erro" ? `${bar(v)}<div class="progress-meta"><span>${esc(v.step)}</span><span>${v.progress || 0}%</span></div>` : ""}
      ${v.error ? `<p class="small" style="color:var(--danger)">${esc(v.error)}</p>` : ""}
      ${v.uploadError ? `<p class="small" style="color:var(--danger)">Envio: ${esc(v.uploadError)}</p>` : ""}
      ${v.status === "pronto" ? `
        <div style="height:8px"></div>
        <label>Título</label><input data-f="title" value="${esc(v.title)}">
        <div style="height:8px"></div>
        <details><summary>Descrição e tags</summary>
          <div style="height:6px"></div>
          <label>Descrição</label><textarea data-f="description">${esc(v.description)}</textarea>
          <label style="margin-top:8px">Tags (separadas por vírgula)</label><input data-f="tags" value="${esc((v.tags || []).join(", "))}">
        </details>
        ${capaBlock(v)}
        <div style="height:10px"></div>
        <div class="row">
          <button class="sm ghost" data-act="save">${ic("edit")} Salvar textos</button>
          <a class="btn sm ghost" href="${v.files?.video}" download="video.mp4">${ic("download")} Vídeo</a>
          <a class="btn sm ghost" href="${v.files?.thumb}" download="thumb.jpg">${ic("download")} Capa</a>
          ${v.upload ? `<a class="btn sm green" href="${esc(v.upload.url)}" target="_blank" rel="noopener">Abrir no YouTube</a>` : ""}
        </div>
        ${scheduleRow(v)}
        ${!v.upload && !v.autoUpload && !v.uploadPending ? `<div class="upload-box">
          ${S.channels.length ? `<div class="row">
            <div class="grow"><label>Canal</label><select data-u="channel">${channelOpts}</select></div>
            <div class="grow"><label>Agendar (vazio = publicar agora)</label><input type="datetime-local" data-u="when"></div>
            <button class="sm" data-act="upload" style="align-self:end">${ic("upload")} Upload</button>
          </div>` : `<span class="small muted">Para postar direto, conecte um canal no <a href="#painel">Painel</a>.</span>`}
        </div>` : ""}` : ""}
      <div class="row" style="margin-top:10px">
        ${v.status === "erro" ? `<button class="sm" data-act="retry">${ic("refresh")} Tentar de novo</button>` : ""}
        <button class="sm danger" data-act="delete">${ic("trash")} Apagar</button>
      </div>
      <details style="margin-top:8px"><summary>Ideia e registro</summary>
        <p class="small" style="margin-top:6px">${esc(v.idea?.title)} ${v.idea?.url ? `· <a href="${esc(v.idea.url)}" target="_blank" rel="noopener">referência</a>` : ""}</p>
        <div class="log">${esc((v.log || []).join("\n"))}</div>
      </details>
    </div>
  </div>`;
}

/* ---------------- Postagens: linha do tempo ----------------
   Uma lista só, por ordem de quando vai ao ar. Cada vídeo tem uma trilha:
   Criando → Pronto → Agendado → No ar. Tocar num vídeo abre o painel dele. */
const STAGES = ["Criando", "Pronto", "Agendado", "No ar"];
const toLocalInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
};
const hhmm = (d) => new Date(d).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
function dayLabel(d) {
  const x = new Date(d), t = new Date();
  const k = (z) => new Date(z.getFullYear(), z.getMonth(), z.getDate()).getTime();
  const diff = Math.round((k(x) - k(t)) / 864e5);
  if (diff === 0) return "Hoje";
  if (diff === 1) return "Amanhã";
  if (diff === -1) return "Ontem";
  const s = x.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
const chOf = (id) => S.channels.find((c) => c.id === id);
const moldeChannel = (v) => {
  const m = S.moldes.find((x) => x.id === v.moldeId);
  return m?.channelId || m?.autopilot?.channelId || "";
};

/** Em que etapa o vídeo está e quando vai ao ar. */
function stageOf(v, q) {
  if (v.status === "erro") return { stage: 0, group: "atencao", chip: "Deu erro", tone: "err" };
  if (v.status !== "pronto") return { stage: 0, group: "criando", chip: `${v.progress || 0}%`, when: v.autoUpload?.publishAt || v.plannedFor || null, tone: "busy" };
  if (v.upload) {
    const future = v.upload.publishAt && new Date(v.upload.publishAt) > new Date();
    return future
      ? { stage: 2, group: "dia", when: v.upload.publishAt, chip: "Agendado", onYT: true, tone: "gold" }
      : { stage: 3, group: "noar", when: v.upload.publishAt || v.upload.at, chip: "No ar", tone: "ok" };
  }
  const plan = v.uploadPending || v.autoUpload;
  if (plan?.channelId) {
    const note = v.uploadPending && q ? `Sobe às ${hhmm(q.resetAt)}, quando o limite diário do YouTube liberar.` : "";
    return { stage: 2, group: plan.publishAt ? "dia" : "logo", when: plan.publishAt || null, chip: "Agendado", note, tone: "gold" };
  }
  return { stage: 1, group: "semhorario", chip: "Pronto", tone: "" };
}

const track = (stage, big) => `<div class="ptrack ${big ? "big" : ""}">${STAGES.map((n, i) => `<span class="${i < stage ? "done" : i === stage ? "now" : ""}"><i></i>${big ? `<b>${n}</b>` : ""}</span>`).join("")}</div>`;

function postRow(v, st) {
  const ch = chOf(st.onYT ? v.upload?.channelId : (v.uploadPending || v.autoUpload || v.upload)?.channelId || moldeChannel(v));
  const thumb = v.files ? `<img src="${v.files.thumb}" alt="" loading="lazy">` : `<div class="pthumb-ph">${st.stage === 0 && st.group !== "atencao" ? `<svg class="ring" viewBox="0 0 36 36"><circle cx="18" cy="18" r="15"/><circle cx="18" cy="18" r="15" style="stroke-dasharray:${(v.progress || 0) * 0.942} 100"/></svg>` : ic("film")}</div>`;
  const when = st.when ? (st.group === "dia" || st.group === "criando" ? hhmm(st.when) : `${dayLabel(st.when)} ${hhmm(st.when)}`) : st.group === "logo" ? "assim que possível" : "";
  const sub = st.group === "criando" ? esc(v.step || "Na fila") : st.group === "atencao" ? esc(v.error || "Toque para ver") : [ch ? esc(ch.title) : esc(v.moldeName), when].filter(Boolean).join(" · ");
  return `<button class="prow" data-open="${v.id}">
    <div class="pthumb">${thumb}</div>
    <div class="pmain">
      <div class="ptitle">${esc(v.title || v.idea?.title || "Vídeo")}</div>
      <div class="psub">${sub}</div>
      ${track(st.stage)}
      ${st.note ? `<div class="pnote">${ic("clock")} ${esc(st.note)}</div>` : ""}
    </div>
    <span class="pchip ${st.tone}">${st.chip}</span>
  </button>`;
}

let lastPostSig = "";
const prevGroup = new Map();
async function pageVideos() {
  view.innerHTML = `
    <div class="page-head"><div><div class="eyebrow">Passo 4</div><h1><em>Postagens</em></h1><p class="muted">Tudo o que está sendo criado, o que vai ao ar e quando. Toque num vídeo para ver, ajustar ou mudar o horário.</p></div>
      <a class="btn" href="#produzir">${ic("plus")} Produzir mais</a></div>
    <div id="quota"></div>
    <div id="vlist" class="ptimeline"><div class="empty">Carregando…</div></div>`;
  lastPostSig = "";
  await renderVideos(true);
  pollTimer = setInterval(() => renderVideos(false), 4000);
}

async function renderVideos(force) {
  const el = $("#vlist");
  if (!el) return;
  const [all, q] = await Promise.all([api("/api/videos"), api("/api/quota").catch(() => null)]);
  S.quota = q;
  if ($("#quota") && q) {
    const dots = Array.from({ length: Math.min(q.limit, 12) }, (_, i) => `<i class="${i < q.used ? "on" : ""}"></i>`).join("");
    $("#quota").innerHTML = `<div class="quota"><span class="qdots">${dots}</span><span>Hoje: <b>${q.used}</b> de ${q.limit} envios ao YouTube</span><span class="muted">· renova às ${hhmm(q.resetAt)}</span></div>`;
  }
  const items = all.map((v) => ({ v, st: stageOf(v, q) }));
  const sig = JSON.stringify(items.map(({ v, st }) => [v.id, st.group, st.chip, st.when, v.step, v.thumbVersion]));
  if (!force && sig === lastPostSig) return;
  lastPostSig = sig;

  const sections = [];
  const add = (key, title, list, hint) => list.length && sections.push({ key, title, list, hint });
  add("atencao", "Precisa de atenção", items.filter((x) => x.st.group === "atencao"));
  add("criando", "Criando agora", items.filter((x) => x.st.group === "criando"));
  add("logo", "Vai ao ar assim que possível", items.filter((x) => x.st.group === "logo"));
  const byDay = items.filter((x) => x.st.group === "dia").sort((a, b) => new Date(a.st.when) - new Date(b.st.when));
  const days = [...new Set(byDay.map((x) => dayLabel(x.st.when)))];
  for (const d of days) add("dia-" + d, d, byDay.filter((x) => dayLabel(x.st.when) === d));
  add("semhorario", "Prontos, sem horário", items.filter((x) => x.st.group === "semhorario"), "Toque para postar agora ou escolher um horário.");
  add("noar", "No ar", items.filter((x) => x.st.group === "noar").sort((a, b) => new Date(b.st.when) - new Date(a.st.when)).slice(0, 20));

  el.innerHTML = sections.length
    ? sections.map((s) => `<section class="psec" data-sec="${s.key}"><div class="psec-h"><h3>${s.title}</h3><span>${s.list.length}</span></div>${s.hint ? `<p class="small muted" style="margin:-4px 0 8px">${s.hint}</p>` : ""}<div class="plist">${s.list.map(({ v, st }) => postRow(v, st)).join("")}</div></section>`).join("")
    : `<div class="empty">Nenhum vídeo ainda. Ligue o piloto automático num molde ou vá em <a href="#produzir">Produzir</a>.</div>`;

  if (force) fx.list(el.querySelectorAll(".prow"));
  // vídeo que mudou de etapa dá um "pulo" para chamar atenção
  for (const { v, st } of items) {
    const before = prevGroup.get(v.id);
    if (before && before !== st.group) {
      fx.pop(el.querySelector(`[data-open="${v.id}"]`));
      if (st.group === "noar") window.sfx?.play("upload");
    }
    prevGroup.set(v.id, st.group);
  }
  el.querySelectorAll("[data-open]").forEach((b) => (b.onclick = () => openPost(b.dataset.open)));
}

/* ---------- Painel do vídeo ---------- */
function nextSlots(v) {
  const m = S.moldes.find((x) => x.id === v.moldeId);
  const times = m?.autopilot?.times?.length ? m.autopilot.times : ["12:00", "18:00", "21:00"];
  const out = [];
  for (let d = 0; d < 3 && out.length < 3; d++) {
    for (const t of times) {
      const [h, mi] = t.split(":").map(Number);
      const x = new Date();
      x.setDate(x.getDate() + d);
      x.setHours(h, mi, 0, 0);
      if (x.getTime() > Date.now() + 20 * 60e3 && out.length < 3) out.push(x);
    }
  }
  return out;
}

function whenBlock(v, st) {
  const chs = S.channels;
  const defCh = (v.uploadPending || v.autoUpload)?.channelId || moldeChannel(v);
  const chips = `<div class="tchips">
      <button type="button" class="tchip" data-when="now">${ic("upload")} Agora</button>
      ${nextSlots(v).map((d) => `<button type="button" class="tchip" data-when="${d.toISOString()}">${dayLabel(d)} ${hhmm(d)}</button>`).join("")}
      <button type="button" class="tchip" data-when="custom">Outro horário…</button>
    </div>
    <input type="datetime-local" class="tcustom hide" value="${toLocalInput(st.when)}">`;
  if (st.stage === 3)
    return `<div class="pwhen"><p>No ar desde <b>${dayLabel(st.when)} ${hhmm(st.when)}</b> em <b>${esc(chOf(v.upload.channelId)?.title || "")}</b>.</p>
      ${v.upload.url ? `<a class="btn sm" href="${esc(v.upload.url)}" target="_blank" rel="noopener">Abrir no YouTube</a>` : ""}</div>`;
  if (st.stage === 0) return `<div class="pwhen"><p>${st.group === "atencao" ? "Algo deu errado ao criar este vídeo." : `Sendo criado: <b>${esc(v.step || "na fila")}</b>.`}${st.when ? ` Vai ao ar ${dayLabel(st.when).toLowerCase()} às ${hhmm(st.when)}.` : ""}</p></div>`;
  if (!chs.length) return `<div class="pwhen"><p>Para postar, conecte um canal no <a href="#painel">Painel</a>.</p></div>`;
  const head = st.stage === 2
    ? `<p>${st.onYT ? "Agendado no YouTube" : "Vai ao ar"} ${st.when ? `<b>${dayLabel(st.when).toLowerCase()} às ${hhmm(st.when)}</b>` : "<b>assim que possível</b>"} em <b>${esc(chOf(st.onYT ? v.upload.channelId : (v.uploadPending || v.autoUpload).channelId)?.title || "")}</b>.</p>${st.note ? `<p class="small muted">${esc(st.note)}</p>` : ""}<label>Mudar para</label>`
    : `<label>Canal</label><select data-pch>${chs.map((c) => `<option value="${c.id}" ${c.id === defCh ? "selected" : ""}>${esc(c.title)}</option>`).join("")}</select><label style="margin-top:10px">Quando vai ao ar</label>`;
  const foot = st.stage === 2
    ? `<div class="row"><button class="sm" data-act="pwhen">Salvar horário</button>${!st.onYT ? `<button class="sm ghost" data-act="unqueue">Cancelar postagem</button>` : ""}</div>`
    : `<button data-act="pwhen" style="width:100%">${ic("upload")} Postar</button>`;
  return `<div class="pwhen">${head}${chips}${foot}</div>`;
}

let postSheet = null;
async function openPost(id) {
  const [v] = await Promise.all([api(`/api/videos/${id}`)]);
  const st = stageOf(v, S.quota);
  postSheet?.remove();
  const sh = document.createElement("div");
  sh.className = "help-sheet post-sheet";
  sh.innerHTML = `<div class="hs-bg"></div>
    <div class="hs-panel glass" data-id="${v.id}">
      <div class="hs-grab"></div>
      <div class="row" style="justify-content:space-between;align-items:flex-start;flex-wrap:nowrap">
        <div style="min-width:0"><div class="eyebrow">${esc(v.moldeName || "")}</div><h2 style="margin:4px 0 0">${esc(v.title || v.idea?.title || "Vídeo")}</h2></div>
        <button class="icon-btn ghost hs-x" aria-label="Fechar">${ic("plus").replace("<svg", '<svg style="transform:rotate(45deg)"')}</button>
      </div>
      ${track(st.stage, true)}
      ${whenBlock(v, st)}
      ${v.files ? `<div class="ppv ${v.format === "long" ? "long" : ""}"><video src="${v.files.video}" poster="${v.files.thumb}" controls playsinline preload="none"></video></div>` : ""}
      ${v.status === "pronto" ? `
        <details class="pdet"><summary>Título, descrição e tags</summary>
          <label style="margin-top:8px">Título</label><input data-f="title" value="${esc(v.title)}">
          <label style="margin-top:8px">Descrição</label><textarea data-f="description">${esc(v.description)}</textarea>
          <label style="margin-top:8px">Tags (separadas por vírgula)</label><input data-f="tags" value="${esc((v.tags || []).join(", "))}">
          <button class="sm ghost" data-act="save" style="margin-top:10px">${ic("edit")} Salvar textos</button>
        </details>
        ${capaBlock(v)}
        <div class="row" style="margin-top:12px"><a class="btn sm ghost" href="${v.files?.video}" download="video.mp4">${ic("download")} Baixar vídeo</a><button class="sm danger" data-act="delete">${ic("trash")} Apagar</button></div>` : `
        <div class="row" style="margin-top:12px">${v.status === "erro" ? `<button class="sm" data-act="retry">${ic("refresh")} Tentar de novo</button>` : ""}<button class="sm danger" data-act="delete">${ic("trash")} Apagar</button></div>
        <details class="pdet"><summary>Registro</summary><div class="log">${esc((v.log || []).join("\n"))}</div></details>`}
    </div>`;
  document.body.appendChild(sh);
  postSheet = sh;
  const panel = $(".hs-panel", sh);
  window.sfx?.play("open");
  const mobile = innerWidth <= 860;
  M_anim(panel, mobile ? { y: ["100%", "0%"] } : { opacity: [0, 1], x: [40, 0] });
  M_anim($(".hs-bg", sh), { opacity: [0, 1] }, { duration: 0.2 });
  const close = async () => {
    window.sfx?.play("close");
    await M_anim(panel, mobile ? { y: "100%" } : { opacity: 0, x: 40 }, { duration: 0.22, ease: "easeIn" });
    sh.remove();
    if (postSheet === sh) postSheet = null;
  };
  $(".hs-bg", sh).onclick = close;
  $(".hs-x", sh).onclick = close;

  // atalhos de horário
  let chosen = null;
  sh.querySelectorAll(".tchip").forEach((c) => (c.onclick = () => {
    sh.querySelectorAll(".tchip").forEach((x) => x.classList.toggle("on", x === c));
    chosen = c.dataset.when;
    $(".tcustom", sh).classList.toggle("hide", chosen !== "custom");
    if (chosen === "custom") $(".tcustom", sh).focus();
  }));
  bindVideoActions(sh, async () => {
    await renderVideos(true);
    if (document.body.contains(sh)) { sh.remove(); openPost(id); }
  }, () => {
    if (chosen === "custom") {
      const val = $(".tcustom", sh).value;
      if (!val) throw new Error("Escolha a data e a hora.");
      return new Date(val).toISOString();
    }
    if (!chosen) throw new Error("Escolha quando vai ao ar.");
    return chosen === "now" ? null : chosen;
  });
}
const M_anim = (el, kf, opt = { type: "spring", stiffness: 320, damping: 32 }) =>
  window.Motion && !matchMedia("(prefers-reduced-motion: reduce)").matches ? window.Motion.animate(el, kf, opt) : Promise.resolve();

/* Ações do painel do vídeo (e dos cartões da produção). */
function bindVideoActions(root, refresh, pickWhen) {
  root.querySelectorAll("[data-capa-file]").forEach((inp) => {
    inp.onchange = async () => {
      const file = inp.files[0];
      if (!file) return;
      const card = inp.closest("[data-id]");
      const text = card.querySelector("[data-capa-text]").value;
      const overlay = card.querySelector("[data-capa-overlay]").checked ? "1" : "0";
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      toast("Enviando a capa…", false, "tap");
      try {
        const r = await fetch(`/api/videos/${card.dataset.id}/capa?ext=${encodeURIComponent(ext)}&text=${encodeURIComponent(text)}&overlay=${overlay}`, { method: "POST", headers: { "content-type": file.type || "application/octet-stream" }, body: file });
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(data.error || `Erro ${r.status}`);
        toast(data.pushed ? "Capa trocada aqui e no YouTube." : data.pushed === false ? "Capa trocada aqui; o YouTube recusou (veja o aviso)." : "Capa trocada.");
        refresh();
      } catch (e) {
        toast(e.message, true);
      }
    };
  });
  root.querySelectorAll("[data-act]").forEach((b) => {
    const card = b.closest("[data-id]");
    const id = card.dataset.id;
    b.onclick = () =>
      busy(b, async () => {
        const act = b.dataset.act;
        if (act === "pwhen") {
          const when = pickWhen();
          const v = await api(`/api/videos/${id}`);
          const st = stageOf(v, S.quota);
          if (st.onYT) {
            if (!when) throw new Error("Esse vídeo já está no YouTube; escolha um horário no futuro.");
            await api(`/api/videos/${id}/schedule`, { body: { publishAt: when } });
            toast("Horário atualizado no YouTube.");
          } else {
            const channelId = card.querySelector("[data-pch]")?.value || (v.uploadPending || v.autoUpload)?.channelId || moldeChannel(v);
            const r = await api(`/api/videos/${id}/upload`, { body: { channelId, publishAt: when } });
            if (r.queued) toast(`Agendado. Sobe às ${hhmm(S.quota?.resetAt || Date.now())}, quando o limite do dia liberar.`);
            else toast(when ? `Agendado para ${dayLabel(when).toLowerCase()} às ${hhmm(when)}.` : "Publicado no YouTube!", false, "upload");
          }
        } else if (act === "copyprompt") {
          const v = await api(`/api/videos/${id}`);
          try {
            await navigator.clipboard.writeText(v.thumbnailPrompt);
            toast("Pedido copiado.");
          } catch {
            const p = card.querySelector(".prompt-text");
            p?.closest("details")?.setAttribute("open", "");
            if (p) getSelection().selectAllChildren(p);
            toast("Selecionei o pedido: toque em Copiar.");
          }
          return;
        } else if (act === "unqueue") {
          await api(`/api/videos/${id}/unqueue`, { body: {} });
          toast("Postagem cancelada. O vídeo continua pronto.");
        } else if (act === "aithumb" || act === "retext") {
          const text = card.querySelector("[data-capa-text]").value;
          const overlay = card.querySelector("[data-capa-overlay]").checked ? "1" : "0";
          if (act === "aithumb") toast("Criando a imagem com IA…", false, "tap");
          await api(`/api/videos/${id}/capa${act === "aithumb" ? "/ia" : ""}?text=${encodeURIComponent(text)}&overlay=${overlay}`, { body: {} });
          toast("Capa atualizada.");
        } else if (act === "save") {
          const body = {};
          card.querySelectorAll("[data-f]").forEach((i) => (body[i.dataset.f] = i.value));
          await api(`/api/videos/${id}`, { method: "PATCH", body });
          toast("Textos salvos.");
          return;
        } else if (act === "retry") {
          await api(`/api/videos/${id}/retry`, { body: {} });
        } else if (act === "delete") {
          if (!confirm("Apagar este vídeo?")) return;
          await api(`/api/videos/${id}`, { method: "DELETE" });
          root.classList.contains("post-sheet") && root.remove();
          renderVideos(true);
          return;
        }
        refresh();
      });
  });
}

/* ---------------- Painel ---------------- */
function sparkline(values) {
  if (!values.length) return "";
  const max = Math.max(...values, 1);
  const w = 300, h = 48;
  const pts = values.map((v, i) => `${((i / Math.max(1, values.length - 1)) * w).toFixed(1)},${(h - 4 - (v / max) * (h - 8)).toFixed(1)}`).join(" ");
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="#fff" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
}

async function pagePainel() {
  view.innerHTML = `
    <div class="page-head"><div><div class="eyebrow">Seus canais</div><h1>Visão <em>geral</em></h1><p class="muted">Desempenho dos canais conectados nos últimos 28 dias e o andamento da produção.</p></div>
      ${S.status.oauth ? `<a class="btn" href="/auth/google">${ic("plus")} Conectar canal</a>` : `<a class="btn ghost" href="#config">Configurar Google para conectar canais</a>`}</div>
    <div id="dash"><div class="empty">Carregando…</div></div>`;
  try {
    const d = await api("/api/dashboard");
    S.channels = await api("/api/channels");
    const p = d.production;
    const tot = d.channels.reduce((a, c) => ({ subs: a.subs + (c.subscribers || 0), views: a.views + (c.last28?.views || 0), rev: a.rev + (c.last28?.revenue || 0) }), { subs: 0, views: 0, rev: 0 });
    $("#dash").innerHTML = `
      <div class="grid cols-4" style="margin-bottom:14px">
        <div class="kpi"><div class="k-ic">${ic("users")}</div><div class="v" data-count="${tot.subs}">${num(tot.subs)}</div><div class="l">inscritos (todos os canais)</div></div>
        <div class="kpi"><div class="k-ic">${ic("eye")}</div><div class="v" data-count="${tot.views}">${num(tot.views)}</div><div class="l">views em 28 dias</div></div>
        <div class="kpi"><div class="k-ic">${ic("money")}</div><div class="v">${tot.rev ? "US$ " + tot.rev.toFixed(2) : "—"}</div><div class="l">receita estimada 28 dias</div></div>
        <div class="kpi"><div class="k-ic">${ic("film")}</div><div class="v">${p.prontos}<span class="muted" style="font-size:15px"> / ${p.total}</span></div><div class="l">vídeos prontos · ${p.naFila} na fila · ${p.enviados} enviados</div></div>
      </div>
      ${d.channels.length ? d.channels
        .map((c) => `<div class="card">
          <div class="row" style="justify-content:space-between">
            <div class="channel">${c.thumbnail ? `<img src="${esc(c.thumbnail)}" alt="">` : ""}<div><h3 style="margin:0">${esc(c.title)}</h3>
              <span class="small muted">${num(c.subscribers)} inscritos · ${num(c.views)} views totais · ${num(c.videos)} vídeos</span></div></div>
            <button class="sm danger" data-delc="${c.id}">Desconectar</button>
          </div>
          ${c.error ? `<p class="small" style="color:var(--danger);margin-top:8px">${esc(c.error)}</p>` : ""}
          ${c.last28 ? `<div class="grid cols-4" style="margin-top:12px">
            <div><div class="small muted">Views 28d</div><b>${num(c.last28.views)}</b></div>
            <div><div class="small muted">Novos inscritos</div><b>${num(c.last28.subs)}</b></div>
            <div><div class="small muted">Horas assistidas</div><b>${num(Math.round(c.last28.minutes / 60))}</b></div>
            <div><div class="small muted">Receita</div><b>${c.last28.revenue != null ? "US$ " + c.last28.revenue : "não monetizado"}</b></div>
          </div>${sparkline(c.daily.map((x) => x.views))}` : c.analyticsError ? `<p class="small muted" style="margin-top:8px">Analytics indisponível: ${esc(c.analyticsError)}</p>` : ""}
        </div>`)
        .join("") : `<div class="empty">Nenhum canal conectado. ${S.status.oauth ? "Clique em “Conectar canal” e entre com a conta Google do canal." : "Cadastre o Google OAuth em Config para conectar."}</div>`}
    `;
    fx.list($("#dash").querySelectorAll(".kpi, .card, .empty"));
    $("#dash").querySelectorAll("[data-count]").forEach((el) => fx.countUp(el, +el.dataset.count, (v) => num(Math.round(v))));
    view.querySelectorAll("[data-delc]").forEach((b) =>
      (b.onclick = () => {
        if (!confirm("Desconectar este canal do Var Agente?")) return;
        busy(b, async () => {
          await api(`/api/channels/${b.dataset.delc}`, { method: "DELETE" });
          S.channels = await api("/api/channels");
          pagePainel();
        });
      })
    );
  } catch (e) {
    $("#dash").innerHTML = `<div class="notice">${esc(e.message)}</div>`;
  }
}

/* ---------------- Config ---------------- */
const KEY_HELP = {
  ANTHROPIC_API_KEY: `Crie em <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener">console.anthropic.com</a> → API Keys. É cobrado pelo uso (à parte da assinatura do Claude).`,
  YOUTUBE_API_KEY: `Grátis. No <a href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noopener">Google Cloud</a>, ative a "YouTube Data API v3" e crie uma "Chave de API" em Credenciais.`,
  GOOGLE_CLIENT_ID: `Grátis. No Google Cloud → Credenciais → "ID do cliente OAuth" do tipo "Aplicativo da Web". Ative também a "YouTube Analytics API".`,
  GOOGLE_CLIENT_SECRET: `Aparece junto com o ID do cliente.`,
  GEMINI_API_KEY: `Crie em <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com</a> → Get API key. É cobrado à parte da assinatura do Gemini.`,
  OPENAI_API_KEY: `Crie em <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener">platform.openai.com</a>. Use esta ou a do Gemini, não precisa das duas.`,
  PEXELS_API_KEY: `Grátis em <a href="https://www.pexels.com/api/" target="_blank" rel="noopener">pexels.com/api</a>. Só para os estilos clássicos.`,
  ELEVENLABS_API_KEY: `Sem ela, a narração usa vozes neurais grátis. Com ela, coloque o ID da voz no molde.`,
  PUBLIC_URL: `O endereço onde o site está publicado. O Google usa para devolver você ao site depois de conectar um canal.`,
};

/* Proteção por senha (opcional). Sem senha, quem tiver o endereço do site consegue usar. */
function pwCard() {
  const ss = S.session || {};
  if (ss.passwordFromEnv) return `<div class="card"><h2>Senha</h2><p class="muted small">A senha está definida no servidor (variável APP_PASSWORD).</p><button type="button" class="ghost" id="logout">${ic("logout")} Sair</button></div>`;
  if (!ss.hasPassword)
    return `<form class="card" id="pw">
      <div class="row" style="justify-content:space-between"><h2 style="margin:0">Senha de acesso</h2><span class="badge">desligada</span></div>
      <p class="muted small" style="margin-top:8px">O site abre direto, sem senha. Quando ele estiver na internet, qualquer pessoa com o endereço consegue entrar, gastar seus créditos e postar nos seus canais. Recomendo ligar a senha depois de publicar.</p>
      <div class="grid cols-2"><div><label>Criar senha</label><input type="password" name="next" autocomplete="new-password" minlength="6" required placeholder="mínimo 6 caracteres"></div></div>
      <div style="height:12px"></div>
      <button>${ic("lock")} Ligar senha</button>
    </form>`;
  return `<form class="card" id="pw">
      <div class="row" style="justify-content:space-between"><h2 style="margin:0">Senha de acesso</h2><span class="badge ok">ligada</span></div>
      <div class="grid cols-2" style="margin-top:12px">
        <div><label>Senha atual</label><input type="password" name="current" autocomplete="current-password" required></div>
        <div><label>Nova senha (para trocar)</label><input type="password" name="next" autocomplete="new-password" minlength="6"></div>
      </div>
      <div style="height:12px"></div>
      <div class="row"><button>Trocar senha</button><button type="button" class="ghost" id="pwOff">Desligar senha</button><button type="button" class="ghost" id="logout">${ic("logout")} Sair</button></div>
    </form>`;
}

function bindPwCard() {
  const f = $("#pw");
  const refresh = async () => {
    S.session = await api("/api/session");
    pageConfig();
  };
  if (f)
    f.onsubmit = (e) => {
      e.preventDefault();
      busy(e.submitter, async () => {
        if (!f.next.value) throw new Error("Escreva a nova senha.");
        await api("/api/password", { body: { current: f.current?.value || "", next: f.next.value } });
        toast(S.session?.hasPassword ? "Senha trocada." : "Senha ligada. Ela será pedida nos outros aparelhos.");
        await refresh();
      });
    };
  const off = $("#pwOff");
  if (off)
    off.onclick = () =>
      busy(off, async () => {
        if (!f.current.value) throw new Error("Digite a senha atual para desligar.");
        await api("/api/password/remove", { body: { current: f.current.value } });
        toast("Senha desligada. O site abre direto.");
        await refresh();
      });
  const lo = $("#logout");
  if (lo)
    lo.onclick = async () => {
      await api("/api/logout", { body: {} });
      location.hash = "";
      boot();
    };
}

function pageConfig() {
  const st = S.status;
  view.innerHTML = `
    <div class="page-head"><div><div class="eyebrow">Ajustes</div><h1><em>Configurações</em></h1><p class="muted">Conecte as ferramentas que fazem o trabalho por você e escolha como o site deve se comportar.</p></div></div>
    <form class="card" id="cf">
      <h2>Ferramentas conectadas</h2>
      <p class="muted small" style="margin:4px 0 6px">Cada serviço te dá uma <b>chave</b>: um código que você copia do site dele e cola aqui. É ela que deixa o Var Agente usar o serviço sozinho, no seu nome. As chaves ficam só no seu servidor e nunca aparecem de volta na tela.</p>
      ${[["essencial", "Para o site trabalhar sozinho"], ["opcional", "Opcionais"], ["site", "Seu site"]].map(([g, title]) => `
      <div class="hs-label" style="margin-top:16px">${title}</div>
      <div class="grid" style="margin-top:6px">
        ${st.keys.filter((k) => (k.group || "essencial") === g)
          .map((k) => `<div>
            <label>${esc(k.label)} ${k.filled ? `<span class="badge ok">configurada</span>` : `<span class="badge">vazia</span>`} ${k.fromEnv ? `<span class="badge">definida no servidor</span>` : ""}</label>
            <input name="${k.key}" ${k.key === "PUBLIC_URL" ? `value="${esc(k.value || "")}" placeholder="https://..."` : `type="password" placeholder="${k.filled ? "•••••••• (deixe vazio para manter)" : "cole aqui"}"`} ${k.fromEnv ? "disabled" : ""} autocomplete="off">
            <div class="small muted" style="margin-top:4px">${KEY_HELP[k.key] || ""}</div>
            ${k.filled && !k.fromEnv && k.key !== "PUBLIC_URL" ? `<label class="check small" style="margin-top:4px"><input type="checkbox" data-clear="${k.key}"> apagar esta chave</label>` : ""}
          </div>`)
          .join("")}
      </div>`).join("")}
      <div class="notice small" style="margin-top:14px">No Google Cloud, em "URIs de redirecionamento autorizados", coloque exatamente:<br><b class="mono">${esc(st.redirectUri)}</b></div>
      <button>Salvar</button>
    </form>
    <form class="card" id="capf">
      <h2>Capas dos vídeos</h2>
      <p class="muted small" style="margin:4px 0 12px">As capas são feitas sozinhas em todo vídeo. Em qualquer vídeo você ainda pode trocar pela sua, se quiser.</p>
      <div class="grid" style="gap:10px">
        <label class="opt"><input type="radio" name="COVER_MODE" value="ia" ${st.settings.COVER_MODE === "ia" ? "checked" : ""}><span><b>Imagem criada por IA</b><small>Uma imagem nova e chamativa para cada vídeo. ${st.imageAI ? `Usando: ${st.imageAI === "gemini" ? "Gemini" : "OpenAI"}.` : "Precisa da chave do Gemini ou da OpenAI acima; sem ela, usa a simples."}</small></span></label>
        <label class="opt"><input type="radio" name="COVER_MODE" value="simples" ${st.settings.COVER_MODE === "simples" ? "checked" : ""}><span><b>Simples</b><small>Um quadro do próprio vídeo com o texto por cima. Sem custo.</small></span></label>
        <label class="check"><input type="checkbox" name="COVER_TEXT" ${st.settings.COVER_TEXT === "on" ? "checked" : ""}> Escrever o texto grande na capa (branco e amarelo)</label>
      </div>
    </form>
    ${pwCard()}
    <div class="card"><div class="row" style="justify-content:space-between"><div><h2>Tour guiado</h2><p class="muted small" style="margin:0">Mostra onde fica cada coisa no site, passo a passo.</p></div>
      <button class="ghost" id="tourAgain">${ic("play")} Refazer o tour</button></div></div>
    <div class="card"><div class="row" style="justify-content:space-between"><div><h2>Sons</h2><p class="muted small" style="margin:0">Efeitos ao tocar, concluir e quando um vídeo fica pronto. No iPhone, a chave de silencioso desliga os sons.</p></div>
      <label class="switch"><input type="checkbox" id="sfxToggle" ${window.sfx?.enabled() ? "checked" : ""}><span></span></label></div></div>
    <div class="card"><h2>Papel de parede</h2><p class="muted small">Escolha as cores do fundo neste aparelho.</p>
      <div class="walls">${WALLS.map(([id, name, g]) => `<button class="wall-opt ${getWall() === id ? "sel" : ""}" data-wall="${id}" title="${name}" style="background:${g}"></button>`).join("")}</div></div>`;
  view.querySelectorAll("[data-wall]").forEach((b) => (b.onclick = () => { setWall(b.dataset.wall); pageConfig(); }));
  $("#tourAgain").onclick = () => window.tour?.start();
  $("#capf").onchange = async () => {
    const f = $("#capf");
    try {
      const s = await api("/api/settings", { body: { COVER_MODE: f.COVER_MODE.value, COVER_TEXT: f.COVER_TEXT.checked ? "on" : "off" } });
      S.status.settings = s;
      toast("Preferência salva.");
    } catch (e) {
      toast(e.message, true);
    }
  };
  const sw = $("#sfxToggle");
  if (sw) sw.onchange = () => window.sfx?.set(sw.checked);
  $("#cf").onsubmit = (e) => {
    e.preventDefault();
    const body = {};
    for (const k of st.keys) {
      if (k.fromEnv) continue;
      const v = e.target[k.key].value.trim();
      if (v || k.key === "PUBLIC_URL") body[k.key] = v;
    }
    view.querySelectorAll("[data-clear]:checked").forEach((c) => (body[c.dataset.clear] = ""));
    busy(e.submitter, async () => {
      await api("/api/config", { body });
      S.status = await api("/api/status");
      toast("Chaves salvas.");
      pageConfig();
    });
  };
  bindPwCard();
}

/* ---------------- Estilos ---------------- */
async function pageEstilos() {
  const learning = () => (S.estilos || []).some((e) => e.status === "aprendendo");
  const render = () => {
    const list = S.estilos || [];
    const mine = list.filter((e) => !e.builtin);
    const builtin = list.filter((e) => e.builtin);
    const card = (e) => `<div class="card estilo ${e.status}" data-eid="${e.id}">
        ${estiloThumb(e)}
        <div class="row" style="justify-content:space-between;margin-top:10px">
          <h3 style="margin:0">${esc(e.name)}</h3>
          ${e.status === "aprendendo" ? `<span class="badge">${ic("spin")} ${esc(e.step || "Aprendendo")}</span>` : e.status === "erro" ? `<span class="badge err">Erro</span>` : e.builtin ? `<span class="badge">pronto</span>` : `<span class="badge ok">aprendido</span>`}
        </div>
        <p class="muted small" style="margin:6px 0 10px">${esc(e.status === "erro" ? e.error || "" : e.desc || "")}</p>
        ${e.status === "pronto" ? `<details><summary>Ver o guia do estilo</summary><p class="small muted" style="white-space:pre-wrap;margin-top:8px">${esc(e.guide || "")}</p></details>` : ""}
        <div class="row" style="margin-top:10px">
          ${e.status === "pronto" ? `<button class="sm ghost" data-use="${e.id}">Usar num molde</button>` : ""}
          ${!e.builtin ? `<button class="sm danger" data-dele="${e.id}">${ic("trash")} Apagar</button>` : ""}
        </div>
      </div>`;
    view.innerHTML = `
      <div class="page-head"><div><div class="eyebrow">Estilos</div><h1>Qualquer estilo de <em>edição</em></h1>
        <p class="muted">Cole o link de um vídeo de referência e o Claude aprende o estilo dele: cores, fontes, ritmo, legendas e transições. Depois é só escolher no molde.</p></div></div>
      ${S.status.claude ? "" : `<div class="notice">${ic("alert")}<div><b>Precisa da chave do Claude.</b> Para aprender estilos e animar vídeos, cadastre a chave em <a href="#config">Config</a>.</div></div>`}
      <form class="card" id="lsf">
        <h2>Aprender com um vídeo</h2>
        <div class="grid cols-2" style="margin-top:10px">
          <div><label>Link do vídeo (YouTube, Shorts, TikTok, Instagram…)</label><input name="url" inputmode="url" placeholder="https://youtube.com/shorts/…"></div>
          <div><label>O que você mais gosta nele? (opcional)</label><input name="hint" placeholder="ex: as legendas e as transições rápidas"></div>
        </div>
        <div class="row" style="margin-top:12px">
          <button>${ic("bolt")} Aprender estilo</button>
          <label class="btn ghost" style="margin:0;cursor:pointer">${ic("upload")} Enviar arquivo de vídeo<input type="file" id="lsFile" accept="video/*" hidden></label>
        </div>
        <p class="small muted" style="margin:10px 0 0">O sistema tira 16 quadros do vídeo e guarda só 4 para a prévia; o vídeo em si não fica salvo. Se o link não baixar (alguns sites bloqueiam), envie o arquivo.</p>
      </form>
      ${mine.length ? `<h2 style="margin:22px 0 12px">Seus estilos</h2><div class="grid cols-3">${mine.map(card).join("")}</div>` : ""}
      <h2 style="margin:22px 0 12px">Prontos (${builtin.length})</h2>
      <div class="grid cols-3">${builtin.map(card).join("")}</div>`;

    const f = $("#lsf");
    f.onsubmit = (e) => {
      e.preventDefault();
      busy(e.submitter, async () => {
        const url = f.url.value.trim();
        if (!url) throw new Error("Cole o link do vídeo.");
        await api("/api/estilos/learn", { body: { url, hint: f.hint.value } });
        toast("Aprendendo o estilo. Leva cerca de 1 minuto.");
        await refresh();
      });
    };
    $("#lsFile").onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > 400 * 1024 * 1024) return toast("Arquivo maior que 400 MB.", true);
      toast("Enviando o vídeo…", false, "tap");
      try {
        const ext = (file.name.split(".").pop() || "mp4").toLowerCase();
        const r = await fetch(`/api/estilos/upload?ext=${encodeURIComponent(ext)}&hint=${encodeURIComponent(f.hint.value)}`, { method: "POST", headers: { "content-type": file.type || "application/octet-stream" }, body: file });
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(data.error || `Erro ${r.status}`);
        toast("Vídeo enviado. Aprendendo o estilo…");
        await refresh();
      } catch (err) {
        toast(err.message, true);
      }
    };
    view.querySelectorAll("[data-use]").forEach((b) => (b.onclick = () => {
      location.hash = "#moldes";
      setTimeout(() => pageMoldes({ style: "ai:" + b.dataset.use }), 50);
    }));
    view.querySelectorAll("[data-dele]").forEach((b) => (b.onclick = () => {
      if (!confirm("Apagar este estilo?")) return;
      busy(b, async () => {
        await api(`/api/estilos/${b.dataset.dele}`, { method: "DELETE" });
        await refresh();
      });
    }));
  };
  const refresh = async () => {
    S.estilos = await api("/api/estilos");
    if (location.hash.replace("#", "") === "estilos") render();
  };
  render();
  // Acompanha os estilos que estão sendo aprendidos.
  pollTimer = setInterval(async () => {
    if (!learning()) return;
    const before = (S.estilos || []).filter((e) => e.status === "aprendendo").map((e) => e.id);
    await refresh();
    const finished = (S.estilos || []).find((e) => before.includes(e.id) && e.status !== "aprendendo");
    if (finished) toast(finished.status === "pronto" ? `Estilo aprendido: ${finished.name}` : "Não consegui aprender esse estilo.", finished.status !== "pronto", finished.status === "pronto" ? "done" : undefined);
  }, 3000);
}

boot().catch((e) => toast(e.message, true));
