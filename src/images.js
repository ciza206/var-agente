// Geração automática da imagem da capa com IA (opcional).
// Provedores: Google Gemini (chave do Google AI Studio) ou OpenAI. O usuário escolhe colocando a chave.
import fs from "node:fs";
import path from "node:path";
import * as config from "./config.js";

const GEMINI_MODEL = () => config.get("GEMINI_IMAGE_MODEL") || "gemini-2.5-flash-image";
const OPENAI_MODEL = () => config.get("OPENAI_IMAGE_MODEL") || "gpt-image-1";

/** Qual provedor de imagem está disponível (ou null). */
export function provider() {
  const pref = config.get("COVER_PROVIDER"); // "gemini" | "openai" | "" (automático)
  const has = { gemini: Boolean(config.get("GEMINI_API_KEY")), openai: Boolean(config.get("OPENAI_API_KEY")) };
  if (pref && has[pref]) return pref;
  if (has.gemini) return "gemini";
  if (has.openai) return "openai";
  return null;
}

async function gemini(prompt) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL()}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": config.get("GEMINI_API_KEY") },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "16:9" } },
    }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Gemini ${r.status}: ${data.error?.message || "erro"}`);
  const part = (data.candidates?.[0]?.content?.parts || []).find((p) => p.inlineData?.data || p.inline_data?.data);
  const b64 = part?.inlineData?.data || part?.inline_data?.data;
  if (!b64) throw new Error("O Gemini não devolveu imagem (o pedido pode ter sido bloqueado pelos filtros dele).");
  return Buffer.from(b64, "base64");
}

async function openai(prompt) {
  const r = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${config.get("OPENAI_API_KEY")}` },
    body: JSON.stringify({ model: OPENAI_MODEL(), prompt, size: "1536x1024", n: 1 }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${data.error?.message || "erro"}`);
  const b64 = data.data?.[0]?.b64_json;
  if (!b64) throw new Error("A OpenAI não devolveu imagem.");
  return Buffer.from(b64, "base64");
}

/**
 * Gera a imagem da capa e salva como capa_original.png na pasta do vídeo.
 * @returns {Promise<string|null>} nome do arquivo, ou null se não houver provedor
 */
export async function generateCover({ prompt, dir }) {
  const p = provider();
  if (!p || !prompt) return null;
  const full = `${prompt}\nYouTube thumbnail, 16:9, bold and eye-catching, high contrast. Do not write any text, letters or numbers in the image.`;
  const buf = p === "gemini" ? await gemini(full) : await openai(full);
  for (const f of fs.readdirSync(dir)) if (f.startsWith("capa_original.")) fs.rmSync(path.join(dir, f), { force: true });
  fs.writeFileSync(path.join(dir, "capa_original.png"), buf);
  return "capa_original.png";
}
