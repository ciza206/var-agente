// Piloto automático: para cada molde com o piloto ligado, garante que os próximos horários de
// postagem tenham um vídeo produzido e agendado. Busca ideias sozinho e nunca repete a mesma.
import * as store from "./store.js";
import * as ideas from "./ideas.js";
import * as jobs from "./jobs.js";
import * as config from "./config.js";
import { hasClaude } from "./script.js";

const CHECK_EVERY_MS = 10 * 60e3; // verifica a cada 10 minutos
const HORIZON_HOURS = 36; // planeja os horários das próximas 36 horas
const MIN_LEAD_MIN = 45; // não planeja horário que começa em menos de 45 min (tempo de produzir)

export const DEFAULTS = {
  enabled: false,
  channelId: "",
  times: ["12:00", "18:00"],
  timezone: "America/Sao_Paulo",
  searchNiche: "",
  days: 30,
  maxSubs: 0,
};

// Converte "2026-12-02" + "18:00" no fuso escolhido para um instante UTC.
function zonedToUtc(ymd, hm, timeZone) {
  const [y, mo, d] = ymd.split("-").map(Number);
  const [h, mi] = hm.split(":").map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(new Date(guess))
      .map((p) => [p.type, p.value])
  );
  const asZoned = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
  return new Date(guess - (asZoned - guess));
}

function ymdIn(date, timeZone) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function normalizeTimes(times) {
  const list = (Array.isArray(times) ? times : String(times || "").split(/[,\s;]+/))
    .map((t) => t.trim())
    .filter((t) => /^\d{1,2}:\d{2}$/.test(t))
    .map((t) => t.padStart(5, "0"))
    .filter((t) => +t.slice(0, 2) < 24 && +t.slice(3) < 60);
  return [...new Set(list)].sort();
}

/** Próximos horários de postagem dentro do horizonte. */
export function upcomingSlots(ap, now = new Date()) {
  const tz = ap.timezone || DEFAULTS.timezone;
  const times = normalizeTimes(ap.times);
  const slots = [];
  for (let dayOffset = 0; dayOffset <= 2; dayOffset++) {
    const ymd = ymdIn(new Date(now.getTime() + dayOffset * 864e5), tz);
    for (const t of times) {
      const at = zonedToUtc(ymd, t, tz);
      const diff = at.getTime() - now.getTime();
      if (diff >= MIN_LEAD_MIN * 60e3 && diff <= HORIZON_HOURS * 3600e3) slots.push(at.toISOString());
    }
  }
  return [...new Set(slots)].sort();
}

function setState(moldeId, patch) {
  const m = store.find("moldes", moldeId);
  if (!m) return;
  store.update("moldes", moldeId, { autopilot: { ...DEFAULTS, ...m.autopilot, ...patch } });
}

/** Planeja e coloca na fila o que faltar para um molde. Devolve quantos vídeos foram criados. */
export async function runMolde(molde) {
  const ap = { ...DEFAULTS, ...molde.autopilot };
  const now = new Date();
  const videos = store.all("videos").filter((v) => v.moldeId === molde.id);

  const taken = new Set(videos.filter((v) => v.plannedFor && v.status !== "erro").map((v) => v.plannedFor));
  const missing = upcomingSlots(ap, now).filter((s) => !taken.has(s));
  if (!missing.length) {
    setState(molde.id, { lastRun: now.toISOString(), lastMessage: "Tudo em dia: os próximos horários já têm vídeo.", lastError: null });
    return 0;
  }
  if (!hasClaude()) throw new Error("Cadastre a chave do Claude em Config. Sem ela o piloto não escreve roteiros.");
  if (!config.get("YOUTUBE_API_KEY")) throw new Error("Cadastre a chave da YouTube Data API em Config para o piloto buscar ideias.");
  const channelId = molde.channelId || ap.channelId || "";
  if (channelId && !store.find("channels", channelId)) throw new Error("O canal deste molde foi desconectado. Conecte de novo no Painel.");

  // Temas já usados por este molde (por vídeo de referência e por título), para não repetir.
  const usedRefs = new Set(videos.map((v) => v.idea?.url).filter(Boolean));
  const usedTitles = new Set(videos.map((v) => (v.idea?.title || "").toLowerCase()));

  const niche = ap.searchNiche || molde.niche || molde.name;
  const lang = /ingl|english/i.test(molde.language || "") ? "en" : /espa|spanish/i.test(molde.language || "") ? "es" : "pt";
  const found = await ideas.hunt({ niche, days: +ap.days || 30, format: molde.format === "long" ? "long" : "short", language: lang, maxSubs: +ap.maxSubs || 0 });
  const fresh = found.items.filter((i) => !usedRefs.has(i.url) && !usedTitles.has(i.title.toLowerCase()) && i.outlier >= 1.5);
  if (!fresh.length) throw new Error(`Nenhuma ideia nova encontrada para "${niche}". Aumente o período de busca ou mude o termo.`);

  let created = 0;
  for (const slot of missing) {
    const idea = fresh.shift();
    if (!idea) break;
    jobs.enqueue({
      moldeId: molde.id,
      idea,
      plannedFor: slot,
      source: "piloto",
      autoUpload: channelId ? { channelId, publishAt: slot, privacy: "public" } : null,
    });
    created++;
  }
  setState(molde.id, {
    lastRun: now.toISOString(),
    lastError: null,
    lastMessage: `${created} vídeo(s) colocados na fila para ${missing.length} horário(s) livre(s).`,
  });
  return created;
}

let running = false;
export async function tick() {
  if (running) return;
  running = true;
  try {
    // primeiro, envia o que ficou esperando o limite diário zerar
    await jobs.retryPendingUploads().catch(() => {});
    for (const m of store.all("moldes")) {
      if (!m.autopilot?.enabled) continue;
      try {
        await runMolde(m);
      } catch (e) {
        setState(m.id, { lastRun: new Date().toISOString(), lastError: e?.response?.data?.error?.message || e.message });
      }
    }
  } finally {
    running = false;
  }
}

export function start() {
  setTimeout(tick, 15e3);
  setInterval(tick, CHECK_EVERY_MS);
}
