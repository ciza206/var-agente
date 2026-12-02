// Aprende um estilo de edição a partir de um vídeo de referência (link ou arquivo).
// Tira quadros do vídeo e pede ao Claude um guia de estilo que o animador consegue seguir.
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import Anthropic from "@anthropic-ai/sdk";
import * as config from "./config.js";
import * as store from "./store.js";
import { DATA_DIR } from "./config.js";
import { ffmpeg, FFMPEG } from "./ffmpeg.js";

const MODEL = "claude-opus-5-5";
const FRAMES = 16;
export const STYLES_DIR = path.join(DATA_DIR, "estilos");

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["name", "desc", "swatch", "guide"],
  properties: {
    name: { type: "string", description: "Nome curto e original para o estilo (2 a 3 palavras), sem citar marcas ou canais" },
    desc: { type: "string", description: "Uma frase descrevendo o estilo para o usuário" },
    swatch: { type: "array", items: { type: "string" }, description: "3 cores principais em hexadecimal (#RRGGBB)" },
    guide: { type: "string", description: "Guia de estilo detalhado para um motion designer recriar o visual em HTML/CSS/SVG/Canvas" },
  },
};

function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, opts);
    let out = "", err = "";
    p.stdout?.on("data", (d) => (out += d));
    p.stderr?.on("data", (d) => (err += d));
    p.on("error", reject);
    p.on("close", (code) => (code === 0 ? resolve(out) : reject(new Error(err.slice(-500) || `saiu com código ${code}`))));
  });
}

/** Baixa um vídeo (YouTube, TikTok, Instagram…) com o yt-dlp, até 720p. */
async function download(url, dir) {
  const bin = process.env.YTDLP_PATH || "yt-dlp";
  try {
    await run(bin, ["-f", "bv*[height<=720]+ba/b[height<=720]/b", "--no-playlist", "--max-filesize", "400M", "-S", "res:720", "--merge-output-format", "mp4", "--ffmpeg-location", FFMPEG, "-o", "ref.%(ext)s", url], { cwd: dir });
  } catch (e) {
    if (e.code === "ENOENT") throw new Error("O baixador de vídeos (yt-dlp) não está instalado no servidor. Envie o arquivo do vídeo.");
    throw new Error("Não consegui baixar esse link. Alguns sites bloqueiam download por servidores; envie o arquivo do vídeo. Detalhe: " + e.message.split("\n").pop());
  }
  const f = fs.readdirSync(dir).find((x) => x.startsWith("ref."));
  if (!f) throw new Error("O download não gerou arquivo.");
  return f;
}

async function videoSeconds(file, cwd) {
  try {
    await run(FFMPEG, ["-hide_banner", "-i", file], { cwd });
  } catch (e) {
    const m = e.message.match(/Duration: (\d+):(\d+):([\d.]+)/);
    if (m) return +m[1] * 3600 + +m[2] * 60 + +m[3];
  }
  return 30;
}

export async function extractFrames(file, dir) {
  const secs = await videoSeconds(file, dir);
  const out = [];
  for (let i = 0; i < FRAMES; i++) {
    const t = (secs * (i + 0.5)) / FRAMES;
    const name = `f${String(i + 1).padStart(2, "0")}.jpg`;
    await ffmpeg(["-y", "-ss", t.toFixed(2), "-i", file, "-frames:v", "1", "-vf", "scale='min(540,iw)':-2", "-q:v", "4", name], { cwd: dir });
    if (fs.existsSync(path.join(dir, name))) out.push({ name, t });
  }
  if (out.length < 4) throw new Error("Não consegui tirar quadros desse vídeo.");
  return { frames: out, secs };
}

async function describe(frames, dir, secs, hint) {
  const content = [];
  for (const f of frames) {
    content.push({ type: "text", text: `Quadro em ${f.t.toFixed(1)} s` });
    content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: fs.readFileSync(path.join(dir, f.name)).toString("base64") } });
  }
  content.push({
    type: "text",
    text: `Estes são ${frames.length} quadros espalhados ao longo de um vídeo de ${secs.toFixed(0)} segundos.
Analise o ESTILO VISUAL e de EDIÇÃO (não o assunto) e escreva um guia para um motion designer recriar esse estilo do zero, em HTML/CSS/SVG/Canvas, para vídeos sobre outros temas.
Cubra: paleta (com hex), tipografia (sugira fontes do Google Fonts parecidas), composição e enquadramento, tipo de ilustração/fundo e como desenhá-lo sem fotos, movimento de câmera e de elementos, transições entre cenas, ritmo (cortes por segundo), estilo das legendas (posição, tamanho, cor, contorno, animação), texturas e efeitos.
Seja específico e prático, em 8 a 14 frases. Não copie logotipos, personagens ou marcas do vídeo; descreva o estilo de forma genérica.${hint ? `\nObservação do usuário: ${hint}` : ""}`,
  });
  const client = new Anthropic({ apiKey: config.get("ANTHROPIC_API_KEY") });
  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
    messages: [{ role: "user", content }],
  });
  const msg = await stream.finalMessage();
  if (msg.stop_reason === "refusal") throw new Error("O Claude não conseguiu analisar esse vídeo.");
  return JSON.parse(msg.content.filter((b) => b.type === "text").map((b) => b.text).join(""));
}

/**
 * Começa a aprender um estilo. Cria o registro na hora (status "aprendendo") e termina em segundo plano.
 * @param {object} p { url?, filePath?, hint? }
 */
export function learn({ url, filePath, hint }) {
  if (!config.get("ANTHROPIC_API_KEY")) throw new Error("Cadastre a chave do Claude em Config para aprender estilos.");
  const doc = store.insert("estilos", { name: "Aprendendo…", desc: url || "Vídeo enviado", status: "aprendendo", source: url || "arquivo", swatch: ["#333", "#555", "#777"], builtin: false, step: "Começando" });
  const dir = path.join(STYLES_DIR, doc.id);
  fs.mkdirSync(dir, { recursive: true });
  (async () => {
    try {
      let file;
      if (url) {
        store.update("estilos", doc.id, { step: "Baixando o vídeo" });
        file = await download(url, dir);
      } else {
        file = "ref" + (path.extname(filePath) || ".mp4");
        fs.renameSync(filePath, path.join(dir, file));
      }
      store.update("estilos", doc.id, { step: "Tirando quadros" });
      const { frames, secs } = await extractFrames(file, dir);
      fs.rmSync(path.join(dir, file), { force: true }); // não guarda o vídeo, só alguns quadros
      store.update("estilos", doc.id, { step: "Claude analisando o estilo" });
      const s = await describe(frames, dir, secs, hint);
      // guarda 4 quadros para a prévia e apaga o resto
      const keep = new Set([0, 5, 10, 15].map((i) => frames[Math.min(i, frames.length - 1)].name));
      for (const f of frames) if (!keep.has(f.name)) fs.rmSync(path.join(dir, f.name), { force: true });
      store.update("estilos", doc.id, {
        status: "pronto",
        step: "Pronto",
        name: s.name,
        desc: s.desc,
        guide: s.guide,
        swatch: (s.swatch || []).filter((c) => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 3),
        previews: [...keep].sort(),
      });
    } catch (e) {
      store.update("estilos", doc.id, { status: "erro", step: "Erro", error: e.message });
    }
  })();
  return doc;
}
