// Fila de produção: um vídeo por vez, com progresso salvo para a interface acompanhar.
import fs from "node:fs";
import path from "node:path";
import { VIDEOS_DIR } from "./config.js";
import * as store from "./store.js";
import { writeScript } from "./script.js";
import { speak } from "./tts.js";
import { renderScene, concatScenes, renderThumbnail } from "./render.js";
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
    scenes: script.scenes,
    demoScript: Boolean(script.demo),
    progress: 15,
  });
  log(`Roteiro pronto: ${script.scenes.length} cenas${script.demo ? " (modo demonstração)" : ""}.`);

  const files = [];
  const credits = new Set();
  const engines = new Set();
  const n = script.scenes.length;
  for (let i = 0; i < n; i++) {
    const scene = script.scenes[i];
    patch(id, { step: `Cena ${i + 1} de ${n}: voz`, progress: 15 + Math.round((i / n) * 70) });
    const audio = await speak({ text: scene.narration, index: i, dir, molde, log });
    engines.add(audio.engine);
    patch(id, { step: `Cena ${i + 1} de ${n}: edição` });
    const r = await renderScene({ dir, index: i, scene, audio: audio.file, seconds: audio.seconds, styleKey: molde.style, format: molde.format, log });
    if (r.credit) credits.add(r.credit);
    files.push(r.file);
  }

  patch(id, { step: "Juntando cenas", progress: 88 });
  await concatScenes(dir, files);

  patch(id, { step: "Criando thumbnail", progress: 94 });
  const firstBg = fs.existsSync(path.join(dir, "fundo_0.jpg")) ? "fundo_0.jpg" : null;
  await renderThumbnail({ dir, text: script.thumbnail_text || script.title, styleKey: molde.style, bgImage: firstBg });

  // Limpa arquivos intermediários.
  for (const f of fs.readdirSync(dir)) {
    if (/^(cena_|voz_|el_|lista\.txt|thumb\.ass)/.test(f)) fs.rmSync(path.join(dir, f), { force: true });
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
    await uploadVideo(id, v.autoUpload);
  }
}

export async function uploadVideo(id, { channelId, publishAt, privacy }) {
  // O YouTube só aceita agendamento no futuro: se o horário já passou (ou está muito perto), publica na hora.
  if (publishAt && new Date(publishAt).getTime() < Date.now() + 15 * 60e3) publishAt = null;
  const v = store.find("videos", id);
  if (!v || v.status !== "pronto") throw new Error("O vídeo ainda não está pronto.");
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
    patch(id, { step: publishAt ? "Agendado" : "Publicado", upload: { ...r, channelId, at: new Date().toISOString() } });
    log(`Enviado: ${r.url}`);
    if (r.thumbError) log("Thumbnail não enviada (o canal precisa estar verificado no YouTube).");
    return r;
  } catch (e) {
    patch(id, { step: "Pronto (envio falhou)", uploadError: e.message });
    log("Falha no envio: " + e.message);
    throw e;
  }
}

export function removeVideo(id) {
  queue.splice(queue.indexOf(id) >>> 0, queue.includes(id) ? 1 : 0);
  fs.rmSync(videoDir(id), { recursive: true, force: true });
  store.remove("videos", id);
}
