// Voz: Edge TTS (grátis, sem chave) por padrão; ElevenLabs se houver chave e voz configurada.
// Se nenhuma voz funcionar, gera um áudio silencioso com a duração estimada (o vídeo sai só com legendas).
import fs from "node:fs";
import path from "node:path";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import * as config from "./config.js";
import { ffmpeg } from "./ffmpeg.js";

export const EDGE_VOICES = [
  { id: "pt-BR-AntonioNeural", label: "Antônio (PT-BR, masculina)" },
  { id: "pt-BR-FranciscaNeural", label: "Francisca (PT-BR, feminina)" },
  { id: "pt-BR-ThalitaMultilingualNeural", label: "Thalita (PT-BR, feminina, expressiva)" },
  { id: "pt-PT-DuarteNeural", label: "Duarte (PT-PT, masculina)" },
  { id: "en-US-AndrewMultilingualNeural", label: "Andrew (EN-US, masculina)" },
  { id: "en-US-AvaMultilingualNeural", label: "Ava (EN-US, feminina)" },
  { id: "es-MX-JorgeNeural", label: "Jorge (ES-MX, masculina)" },
  { id: "es-ES-ElviraNeural", label: "Elvira (ES-ES, feminina)" },
];

const SAMPLE_RATE = 44100;

// Converte qualquer áudio para WAV mono 44.1kHz e devolve a duração em segundos.
async function toWav(input, output, cwd) {
  await ffmpeg(["-y", "-i", input, "-ac", "1", "-ar", String(SAMPLE_RATE), "-c:a", "pcm_s16le", output], { cwd });
  return wavSeconds(path.join(cwd, output));
}

export function wavSeconds(file) {
  const size = fs.statSync(file).size;
  return Math.max(0.1, (size - 44) / (SAMPLE_RATE * 2));
}

async function edge(text, voice, dir, rate) {
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 8000, synthesisTimeoutMs: 30000 });
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
  const tmp = fs.mkdtempSync(path.join(dir, "tts-"));
  try {
    const { audioFilePath } = await tts.toFile(tmp, text, rate ? { rate } : undefined);
    if (!fs.existsSync(audioFilePath) || fs.statSync(audioFilePath).size < 500) throw new Error("áudio vazio");
    return audioFilePath;
  } finally {
    tts.close();
  }
}

async function elevenlabs(text, voiceId, dir, index) {
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
    method: "POST",
    headers: { "xi-api-key": config.get("ELEVENLABS_API_KEY"), "content-type": "application/json", accept: "audio/mpeg" },
    body: JSON.stringify({ text, model_id: "eleven_multilingual_v2" }),
  });
  if (!r.ok) throw new Error(`ElevenLabs ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const file = path.join(dir, `el_${index}.mp3`);
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  return file;
}

/**
 * Gera o áudio de uma cena. Devolve { file, seconds, engine }.
 * @param {string} dir pasta do vídeo (cwd do ffmpeg)
 */
export async function speak({ text, index, dir, molde, log }) {
  const out = `voz_${index}.wav`;
  const errors = [];

  if (config.get("ELEVENLABS_API_KEY") && molde.elevenVoiceId) {
    try {
      const f = await elevenlabs(text, molde.elevenVoiceId, dir, index);
      return { file: out, seconds: await toWav(f, out, dir), engine: "elevenlabs" };
    } catch (e) {
      errors.push(e.message);
    }
  }

  if (molde.voice !== "none") {
    try {
      const f = await edge(text, molde.voice || "pt-BR-AntonioNeural", dir, molde.voiceRate);
      const seconds = await toWav(f, out, dir);
      fs.rmSync(path.dirname(f), { recursive: true, force: true });
      return { file: out, seconds, engine: "edge" };
    } catch (e) {
      errors.push("Edge TTS: " + e.message);
    }
  }

  // Sem voz: silêncio com duração proporcional ao texto (~2,6 palavras por segundo).
  const words = text.split(/\s+/).filter(Boolean).length;
  const seconds = Math.max(1.5, words / 2.6);
  await ffmpeg(["-y", "-f", "lavfi", "-i", `anullsrc=r=${SAMPLE_RATE}:cl=mono`, "-t", seconds.toFixed(2), "-c:a", "pcm_s16le", out], { cwd: dir });
  if (errors.length) log?.(`Voz indisponível, cena ${index + 1} sem narração (${errors.join(" | ")})`);
  return { file: out, seconds: wavSeconds(path.join(dir, out)), engine: "silencio" };
}
