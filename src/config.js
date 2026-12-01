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
  { key: "ANTHROPIC_API_KEY", label: "Claude (Anthropic) — roteiros, títulos e SEO" },
  { key: "YOUTUBE_API_KEY", label: "YouTube Data API — caçar ideias" },
  { key: "GOOGLE_CLIENT_ID", label: "Google OAuth Client ID — conectar canais e postar" },
  { key: "GOOGLE_CLIENT_SECRET", label: "Google OAuth Client Secret" },
  { key: "PEXELS_API_KEY", label: "Pexels — imagens de fundo grátis (opcional)" },
  { key: "ELEVENLABS_API_KEY", label: "ElevenLabs — voz premium (opcional)" },
  { key: "PUBLIC_URL", label: "Endereço público do site (ex: https://meusite.com)" },
];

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
