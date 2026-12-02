// Fila de produção: um vídeo por vez, com progresso salvo para a interface acompanhar.
import fs from "node:fs";
import path from "node:path";
import { VIDEOS_DIR } from "./config.js";
import * as store from "./store.js";
import { writeScript } from "./script.js";
import { speak } from "./tts.js";
import { renderScene, concatScenes, renderThumbnail, dims } from "./render.js";
import { ffmpeg } from "./ffmpeg.js";
import { hasClaude } from "./script.js";
import { createAnimation, buildCaptions } from "./animator.js";
import { renderAnimation } from "./motion.js";
import * as styles from "./styles.js";
import * as images from "./images.js";
import * as config from "./config.js";
import { renderCustomThumbnail } from "./render.js";
import * as youtube from "./youtube.js";

const queue = [];
let running = false;

export function videoDir(id) {
  return path.join(VIDEOS_DIR, id);
}

function patch(id, data) {
  return store.update("videos", id, data);
}

function logTo(id) {
  return (msg) => {
    const v = store.find("videos", id);
    patch(id, { log: [...(v?.log || []), `${new Date().toLocaleTimeString("pt-BR")} ${msg}`].slice(-60) });
  };
}

/**
 * Coloca um vídeo na fila.
 * @param {object} p { moldeId, idea, autoUpload?: { channelId, publishAt } }
 */
export function enqueue({ moldeId, idea, autoUpload, plannedFor = null, source = "manual" }) {
  const molde = store.find("moldes", moldeId);
  if (!molde) throw new Error("Molde não encontrado.");
  const v = store.insert("videos", {
    moldeId,
    moldeName: molde.name,
    format: molde.format,
    idea: { title: idea.title, description: idea.description || "", url: idea.url || "", notes: idea.notes || "" },
    status: "na_fila",
    step: "Na fila",
    progress: 0,
    autoUpload: autoUpload?.channelId ? autoUpload : null,
    plannedFor,
    source,
    log: [],
  });
  queue.push(v.id);
  run();
  return v;
}

/** Na reinicialização do servidor, devolve à fila o que estava pela metade. */
export function resume() {
  for (const v of store.all("videos").reverse()) {
    if (v.status === "na_fila" || v.status === "produzindo") {
      patch(v.id, { status: "na_fila", step: "Na fila (retomado)" });
      queue.push(v.id);
    }
  }
  run();
}

async function run() {
  if (running) return;
  running = true;
  while (queue.length) {
    const id = queue.shift();
    try {
      await produce(id);
    } catch (e) {
      patch(id, { status: "erro", step: "Erro", error: e.message });
      logTo(id)("ERRO: " + e.message);
    }
  }
  running = false;
}

async function produce(id) {
  const v = store.find("videos", id);
  if (!v) return;
  const molde = store.find("moldes", v.moldeId);
  if (!molde) throw new Error("O molde deste vídeo foi apagado.");
  const log = logTo(id);
  const dir = videoDir(id);
  fs.mkdirSync(dir, { recursive: true });

  patch(id, { status: "produzindo", step: "Escrevendo roteiro", progress: 5, error: null });
  log("Escrevendo roteiro…");
  const script = await writeScript(molde, v.idea);
  if (!script.scenes?.length) throw new Error("O roteiro voltou vazio.");
  patch(id, {
    title: script.title,
    description: script.description,
    tags: script.tags,
    thumbnailText: script.thumbnail_text,
    thumbnailPrompt: script.thumbnail_prompt || "",
    scenes: script.scenes,
    demoScript: Boolean(script.demo),
    progress: 15,
  });
  log(`Roteiro pronto: ${script.scenes.length} cenas${script.demo ? " (modo demonstração)" : ""}.`);

  const credits = new Set();
  const engines = new Set();
  let thumbBg = null;
  const animated = String(molde.style || "").startsWith("ai:");
  let done = false;
  if (animated) {
    try {
      thumbBg = await produceAnimated({ id, molde, script, dir, log, engines });
      done = true;
    } catch (e) {
      log(`Motor animado falhou (${e.message}). Fazendo no modo clássico para não ficar sem vídeo.`);
      for (const f of fs.readdirSync(dir)) if (/^(voz_|el_|narracao)/.test(f)) fs.rmSync(path.join(dir, f), { force: true });
    }
  }
  if (!done) {
    const files = [];
    const styleKey = animated ? "dinamico" : molde.style;
    const n = script.scenes.length;
    for (let i = 0; i < n; i++) {
      const scene = script.scenes[i];
      patch(id, { step: `Cena ${i + 1} de ${n}: voz`, progress: 15 + Math.round((i / n) * 70) });
      const audio = await speak({ text: scene.narration, index: i, dir, molde, log });
      engines.add(audio.engine);
      patch(id, { step: `Cena ${i + 1} de ${n}: edição` });
      const r = await renderScene({ dir, index: i, scene, audio: audio.file, seconds: audio.seconds, styleKey, format: molde.format, log });
      if (r.credit) credits.add(r.credit);
      files.push(r.file);
    }
    patch(id, { step: "Juntando cenas", progress: 88 });
    await concatScenes(dir, files);
    thumbBg = fs.existsSync(path.join(dir, "fundo_0.jpg")) ? "fundo_0.jpg" : null;
  }

  patch(id, { step: "Criando thumbnail", progress: 94 });
  await renderThumbnail({ dir, text: script.thumbnail_text || script.title, styleKey: animated ? "dinamico" : molde.style, bgImage: thumbBg });
  // Capa com IA (se houver chave de imagem e o modo for "ia"). Se falhar, fica a capa simples.
  const prefs = config.settings();
  if (prefs.COVER_MODE === "ia" && images.provider() && script.thumbnail_prompt) {
    patch(id, { step: "Criando a capa com IA", progress: 96 });
    try {
      const src = await images.generateCover({ prompt: script.thumbnail_prompt, dir });
      await renderCustomThumbnail({ dir, src, text: script.thumbnail_text, overlay: prefs.COVER_TEXT === "on" });
      patch(id, { aiThumb: true });
      log(`Capa criada com IA (${images.provider()}).`);
    } catch (e) {
      log(`Capa com IA falhou (${e.message}). Ficou a capa simples.`);
    }
  }

  // Limpa arquivos intermediários.
  for (const f of fs.readdirSync(dir)) {
    if (/^(cena_|voz_|el_|lista\.txt|thumb\.ass|narracao|quadro_capa)/.test(f)) fs.rmSync(path.join(dir, f), { force: true });
  }

  let description = script.description || "";
  if (credits.size) description += `\n\nImagens: ${[...credits].join(", ")}`;
  if (molde.descriptionFooter) description += `\n\n${molde.descriptionFooter}`;

  patch(id, {
    status: "pronto",
    step: "Pronto",
    progress: 100,
    description,
    voiceEngines: [...engines],
    finishedAt: new Date().toISOString(),
  });
  log("Vídeo pronto.");

  if (v.autoUpload?.channelId) {
    try {
      await uploadVideo(id, store.find("videos", id).autoUpload);
    } catch (e) {
      if (!(e instanceof QuotaError)) throw e;
      log(e.message);
    }
  }
}

/** Motor "Animado pelo Claude": voz de todas as cenas, animação escrita pelo Claude e gravação quadro a quadro. */
async function produceAnimated({ id, molde, script, dir, log, engines }) {
  const style = styles.get(String(molde.style).slice(3));
  if (!style || style.status !== "pronto") throw new Error("o estilo escolhido não existe mais ou ainda está sendo aprendido");
  if (!hasClaude()) throw new Error("falta a chave do Claude");
  const { W, H } = dims(molde.format);

  // 1) narração de todas as cenas, com os tempos de cada uma
  const scenes = [];
  const wavs = [];
  let t = 0.3; // respiro no começo
  const n = script.scenes.length;
  for (let i = 0; i < n; i++) {
    patch(id, { step: `Narração ${i + 1} de ${n}`, progress: 15 + Math.round((i / n) * 20) });
    const a = await speak({ text: script.scenes[i].narration, index: i, dir, molde, log });
    engines.add(a.engine);
    wavs.push(a.file);
    scenes.push({ start: +t.toFixed(2), end: +(t + a.seconds).toFixed(2), narration: script.scenes[i].narration, visual: script.scenes[i].visual });
    t += a.seconds;
  }
  const duration = t + 0.7;
  fs.writeFileSync(path.join(dir, "narracao.txt"), wavs.map((f) => `file '${f}'`).join("\n"));
  await ffmpeg(["-y", "-f", "concat", "-safe", "0", "-i", "narracao.txt", "-af", `adelay=300:all=1,apad=whole_dur=${duration.toFixed(2)}`, "-ar", "44100", "-ac", "1", "narracao.wav"], { cwd: dir });

  // 2) o Claude escreve a animação no estilo
  patch(id, { step: "Claude criando a animação", progress: 38 });
  const html = await createAnimation({ style, molde, title: script.title, scenes, captions: buildCaptions(scenes), duration, W, H, log });
  fs.writeFileSync(path.join(dir, "animacao.html"), html);

  // 3) grava quadro a quadro e junta com a narração
  patch(id, { step: "Gravando a animação", progress: 55 });
  await renderAnimation({
    html, dir, W, H, duration, audio: "narracao.wav", thumbAt: duration * 0.3,
    onProgress: (p) => patch(id, { step: `Gravando a animação ${Math.round(p * 100)}%`, progress: 55 + Math.round(p * 35) }),
  });
  log(`Animação gravada (${duration.toFixed(0)} s, estilo ${style.name}).`);
  return fs.existsSync(path.join(dir, "quadro_capa.jpg")) ? "quadro_capa.jpg" : null;
}

/* ---------- Limite diário de envios do YouTube ----------
   A cota grátis da API do YouTube zera à meia-noite do horário do Pacífico e dá para uns 6 uploads por dia,
   somando todos os canais. Contamos aqui para não estourar e deixar o resto na fila para o dia seguinte. */
const PT = "America/Los_Angeles";
const ptDay = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: PT, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

export function quota() {
  const limit = Math.max(1, +config.get("UPLOAD_DAILY_LIMIT") || 6);
  const today = ptDay();
  const used = store.all("videos").filter((v) => v.upload?.at && ptDay(new Date(v.upload.at)) === today).length
    + (store.all("quota").find((q) => q.id === today)?.extra || 0);
  // próximo reset: a próxima meia-noite no horário do Pacífico
  let t = Date.now();
  while (ptDay(new Date(t)) === today) t += 15 * 60e3;
  const reset = new Date(t - (t % (15 * 60e3)));
  return { used, limit, left: Math.max(0, limit - used), resetAt: reset.toISOString() };
}

/** Marca a cota do dia como esgotada (quando o próprio YouTube avisa que acabou). */
function exhaustQuota() {
  const q = quota();
  if (q.left > 0) store.upsert("quota", (x) => x.id === ptDay(), { id: ptDay(), extra: q.left + ((store.all("quota").find((x) => x.id === ptDay())?.extra) || 0) });
}

export class QuotaError extends Error {}

export async function uploadVideo(id, { channelId, publishAt, privacy }) {
  // O YouTube só aceita agendamento no futuro: se o horário já passou (ou está muito perto), publica na hora.
  if (publishAt && new Date(publishAt).getTime() < Date.now() + 15 * 60e3) publishAt = null;
  const v = store.find("videos", id);
  if (!v || v.status !== "pronto") throw new Error("O vídeo ainda não está pronto.");
  if (quota().left <= 0) {
    patch(id, { uploadPending: { channelId, publishAt, privacy }, step: "Na fila de envio (limite do dia)" });
    throw new QuotaError("O limite de envios de hoje acabou. O vídeo fica na fila e sobe sozinho depois que o limite zerar.");
  }
  const log = logTo(id);
  patch(id, { step: "Enviando ao YouTube" });
  log(publishAt ? `Enviando e agendando para ${new Date(publishAt).toLocaleString("pt-BR")}…` : "Enviando ao YouTube…");
  try {
    const dir = videoDir(id);
    const r = await youtube.upload({
      channelId,
      video: v,
      filePath: path.join(dir, "video.mp4"),
      thumbPath: path.join(dir, "thumb.jpg"),
      publishAt,
      privacy,
    });
    patch(id, { step: publishAt ? "Agendado" : "Publicado", upload: { ...r, channelId, at: new Date().toISOString() }, uploadPending: null, uploadError: null });
    log(`Enviado: ${r.url}`);
    if (r.thumbError) log("Thumbnail não enviada (o canal precisa estar verificado no YouTube).");
    return r;
  } catch (e) {
    const msg = e?.response?.data?.error?.message || e.message;
    if (/quota|exceeded|uploadLimitExceeded/i.test(msg)) {
      // o YouTube disse que a cota acabou: guarda para tentar depois
      exhaustQuota();
      patch(id, { uploadPending: { channelId, publishAt, privacy }, step: "Na fila de envio (limite do dia)" });
      log("O YouTube avisou que o limite do dia acabou. Vai subir sozinho depois que zerar.");
      throw new QuotaError("O limite de envios de hoje acabou.");
    }
    patch(id, { step: "Pronto (envio falhou)", uploadError: msg });
    log("Falha no envio: " + msg);
    throw e;
  }
}

/** Tenta enviar os vídeos que ficaram na fila por causa do limite diário (chamado a cada 10 min). */
export async function retryPendingUploads() {
  const pend = store.all("videos").filter((v) => v.status === "pronto" && !v.upload && v.uploadPending).reverse();
  for (const v of pend) {
    if (quota().left <= 0) return;
    try {
      await uploadVideo(v.id, v.uploadPending);
    } catch (e) {
      if (e instanceof QuotaError) return;
    }
  }
}

/** Muda a data de um vídeo: já agendado no YouTube (muda lá) ou ainda na fila. */
export async function reschedule(id, publishAt) {
  const v = store.find("videos", id);
  if (!v) throw new Error("Vídeo não encontrado.");
  if (v.upload?.youtubeVideoId) {
    if (!publishAt || new Date(publishAt).getTime() < Date.now() + 15 * 60e3) throw new Error("Escolha uma data pelo menos 15 minutos no futuro.");
    await youtube.reschedule({ channelId: v.upload.channelId, youtubeVideoId: v.upload.youtubeVideoId, publishAt });
    return store.update("videos", id, { upload: { ...v.upload, publishAt }, step: "Agendado" });
  }
  const patchData = {};
  if (v.autoUpload) patchData.autoUpload = { ...v.autoUpload, publishAt };
  if (v.uploadPending) patchData.uploadPending = { ...v.uploadPending, publishAt };
  if (!v.autoUpload && !v.uploadPending) throw new Error("Este vídeo ainda não tem canal de destino.");
  return store.update("videos", id, patchData);
}

export function removeVideo(id) {
  queue.splice(queue.indexOf(id) >>> 0, queue.includes(id) ? 1 : 0);
  fs.rmSync(videoDir(id), { recursive: true, force: true });
  store.remove("videos", id);
}
