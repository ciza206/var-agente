// Configuração: lê data/config.json e permite que variáveis de ambiente sobrescrevam.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
export const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, "data");
export const VIDEOS_DIR = path.join(DATA_DIR, "videos");
fs.mkdirSync(VIDEOS_DIR, { recursive: true });

const CONFIG_FILE = path.join(DATA_DIR, "config.json");

// Chaves que o usuário pode editar pela aba Configurações.
export const KEY_FIELDS = [
  { key: "ANTHROPIC_API_KEY", group: "essencial", label: "Claude — escreve os roteiros e anima os vídeos" },
  { key: "YOUTUBE_API_KEY", group: "essencial", label: "YouTube — encontra as ideias que bombaram" },
  { key: "GOOGLE_CLIENT_ID", group: "essencial", label: "Google (ID do cliente) — conecta seus canais para postar" },
  { key: "GOOGLE_CLIENT_SECRET", group: "essencial", label: "Google (chave secreta do cliente)" },
  { key: "GEMINI_API_KEY", group: "opcional", label: "Gemini — cria as capas com IA (opcional)" },
  { key: "OPENAI_API_KEY", group: "opcional", label: "OpenAI — cria as capas com IA (opcional, alternativa ao Gemini)" },
  { key: "PEXELS_API_KEY", group: "opcional", label: "Pexels — fotos grátis para o modo clássico (opcional)" },
  { key: "ELEVENLABS_API_KEY", group: "opcional", label: "ElevenLabs — voz premium (opcional)" },
  { key: "PUBLIC_URL", group: "site", label: "Endereço do seu site (ex: https://meusite.com)" },
];

// Preferências (não são chaves): como as capas são feitas.
export const SETTINGS = {
  COVER_MODE: ["ia", "simples"], // ia = gera imagem com IA se houver chave; simples = fundo do vídeo + texto
  COVER_TEXT: ["on", "off"], // escrever o texto grande na capa
  COVER_PROVIDER: ["", "gemini", "openai"], // "" = usa a chave que existir
};

export function settings() {
  const out = {};
  for (const [k, opts] of Object.entries(SETTINGS)) out[k] = opts.includes(get(k)) ? get(k) : opts[0];
  return out;
}

function readFile() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
  } catch {
    return {};
  }
}

let cache = readFile();
if (!cache.SESSION_SECRET) {
  cache.SESSION_SECRET = crypto.randomBytes(32).toString("hex");
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cache, null, 2));
}

export function get(key) {
  return process.env[key] || cache[key] || "";
}

export function set(values) {
  for (const [k, v] of Object.entries(values)) {
    if (v === null || v === "") delete cache[k];
    else cache[k] = v;
  }
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cache, null, 2));
}

// Mostra só se cada chave está preenchida (nunca devolve o valor ao navegador).
export function publicStatus() {
  return KEY_FIELDS.map((f) => ({
    ...f,
    filled: Boolean(get(f.key)),
    fromEnv: Boolean(process.env[f.key]),
    value: f.key === "PUBLIC_URL" ? get(f.key) : undefined,
  }));
}
