// Montagem do vídeo: fundo (foto do Pexels ou gradiente animado) + efeitos do estilo + legendas + voz.
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./config.js";
import * as config from "./config.js";
import { ffmpeg } from "./ffmpeg.js";

const FONTS_DIR = path.join(ROOT, "assets", "fonts");
const FPS = 30;

// Cores ASS: &HAABBGGRR (AA = transparência, 00 = opaco).
// Cada estilo define: fundo, filtro de cor, fonte, cor da legenda e como as palavras aparecem.
export const STYLES = {
  dinamico: {
    label: "Dinâmico",
    desc: "Legendas grandes palavra a palavra, zoom constante. O clássico dos Shorts.",
    gradient: ["0x1a1a2e", "0xe94560", "0x0f3460"],
    filter: "eq=saturation=1.25:contrast=1.08",
    font: "Inter Black", size: 0.085, primary: "&H00FFFFFF", outline: "&H00000000", outlineW: 0.008, shadow: 0,
    highlight: "&H0000E1FF", words: 2, upper: true, pop: true, box: false,
  },
  keynote: {
    label: "Keynote",
    desc: "Limpo e elegante: frase inteira centralizada, fundo escuro com leve desfoque.",
    gradient: ["0x0a0a0a", "0x1f2937", "0x111827"],
    filter: "gblur=sigma=18,eq=brightness=-0.18",
    font: "DejaVu Sans", size: 0.066, primary: "&H00FFFFFF", outline: "&H00000000", outlineW: 0, shadow: 0.003,
    words: 0, upper: false, fade: true, box: false,
  },
  terminal: {
    label: "Terminal ASCII",
    desc: "Texto verde de terminal sobre preto, com linhas de scan.",
    solid: "black", gradient: ["0x000000", "0x002200", "0x000000"],
    filter: "noise=alls=8:allf=t",
    font: "DejaVu Sans Mono", size: 0.062, primary: "&H0000FF33", outline: "&H00002200", outlineW: 0.002, shadow: 0,
    words: 5, upper: false, prefix: "> ", box: false,
  },
  cartoon1930: {
    label: "Cartoon 1930",
    desc: "Sépia de filme antigo com granulado e vinheta, fonte serifada.",
    gradient: ["0x3b2f2f", "0xa38f6b", "0x4a3b2a"],
    filter: "colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131,noise=alls=22:allf=t,vignette=PI/4",
    font: "DejaVu Serif", size: 0.06, primary: "&H00E6F5FF", outline: "&H00101828", outlineW: 0.006, shadow: 0,
    words: 3, upper: true, box: false,
  },
  pixelrpg: {
    label: "Pixel RPG",
    desc: "Fundo pixelado e legenda em caixa de diálogo de jogo antigo.",
    gradient: ["0x1b1b3a", "0x693668", "0x2e86ab"],
    filter: "pixelize=w=24:h=24,eq=saturation=1.4",
    font: "DejaVu Sans Mono", size: 0.056, primary: "&H00FFFFFF", outline: "&H00552200", outlineW: 0.012, shadow: 0,
    words: 6, upper: true, box: true, bottom: true,
  },
  aurora: {
    label: "Aurora glass",
    desc: "Gradiente aurora roxo/verde com legenda em vidro translúcido.",
    gradient: ["0x0f0c29", "0x7f00ff", "0x00e0b0"],
    filter: "gblur=sigma=6,eq=saturation=1.3",
    font: "Inter Black", size: 0.06, primary: "&H00FFFFFF", outline: "&H70201040", outlineW: 0.018, shadow: 0,
    words: 4, upper: false, box: true, fade: true,
  },
  backrooms: {
    label: "Backrooms",
    desc: "Amarelado, granulado e vinheta pesada. Clima de mistério e terror.",
    gradient: ["0x3d3a1e", "0xb5a642", "0x2a2810"],
    filter: "curves=r='0/0 1/1':g='0/0 1/0.92':b='0/0 1/0.55',noise=alls=30:allf=t,vignette=PI/3.2",
    font: "DejaVu Sans Mono", size: 0.055, primary: "&H00C8F0FF", outline: "&H00000000", outlineW: 0.006, shadow: 0,
    words: 3, upper: true, box: false,
  },
  sticker: {
    label: "Sticker",
    desc: "Legendas coloridas com contorno branco grosso e leve inclinação, como adesivos.",
    gradient: ["0xff6b6b", "0xfeca57", "0x48dbfb"],
    filter: "eq=saturation=1.3",
    font: "Inter Black", size: 0.08, primary: "&H00F04A8C", outline: "&H00FFFFFF", outlineW: 0.014, shadow: 0.004,
    highlight: "&H00FF9A00", words: 2, upper: true, pop: true, tilt: true, box: false,
  },
};

export function dims(format) {
  return format === "long" ? { W: 1920, H: 1080 } : { W: 1080, H: 1920 };
}

function assTime(t) {
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = (t % 60).toFixed(2).padStart(5, "0");
  return `${h}:${String(m).padStart(2, "0")}:${s}`;
}

function assEscape(s) {
  return s.replace(/\\/g, "＼").replace(/[{}]/g, "").replace(/\n/g, " ");
}

function assHeader(style, W, H, { size, align, marginV } = {}) {
  const fontSize = Math.round((size ?? style.size) * Math.min(W, H) * (W > H ? 1.25 : 1));
  const outline = Math.max(0, Math.round(style.outlineW * Math.min(W, H)));
  const shadow = Math.round(style.shadow * Math.min(W, H));
  const borderStyle = style.box ? 3 : 1;
  const al = align ?? (style.bottom ? 2 : W > H ? 2 : 5);
  const mv = marginV ?? (style.bottom || W > H ? Math.round(H * 0.08) : 0);
  return `[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,${style.font},${fontSize},${style.primary},&H000000FF,${style.outline},&H80000000,1,0,0,0,100,100,0,0,${borderStyle},${outline},${shadow},${al},${Math.round(W * 0.08)},${Math.round(W * 0.08)},${mv},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
}

// Divide a narração em blocos de N palavras com tempo proporcional ao tamanho de cada bloco.
function captionEvents(style, text, seconds) {
  const words = text.split(/\s+/).filter(Boolean);
  const per = style.words || words.length;
  const chunks = [];
  for (let i = 0; i < words.length; i += per) chunks.push(words.slice(i, i + per).join(" "));
  const total = chunks.reduce((a, c) => a + c.length + 2, 0);
  let t = 0;
  return chunks.map((c, i) => {
    const d = ((c.length + 2) / total) * seconds;
    const start = t;
    t += d;
    let txt = assEscape(style.upper ? c.toLocaleUpperCase() : c);
    if (style.prefix) txt = style.prefix + txt + (i === chunks.length - 1 ? "_" : "");
    let fx = "";
    if (style.pop) fx += "{\\fscx118\\fscy118\\t(0,110,\\fscx100\\fscy100)}";
    if (style.fade) fx += "{\\fad(150,120)}";
    if (style.tilt) fx += `{\\frz${i % 2 ? 3 : -3}}`;
    if (style.highlight && i % 2 === 1) fx += `{\\c${style.highlight}}`;
    return `Dialogue: 0,${assTime(start)},${assTime(Math.min(seconds, t))},Default,,0,0,0,,${fx}${txt}`;
  });
}

async function pexelsImage(query, format, dir, index) {
  const key = config.get("PEXELS_API_KEY");
  if (!key || !query) return null;
  try {
    const orientation = format === "long" ? "landscape" : "portrait";
    const r = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&orientation=${orientation}&per_page=8`, {
      headers: { Authorization: key },
    });
    if (!r.ok) return null;
    const photos = (await r.json()).photos || [];
    if (!photos.length) return null;
    const p = photos[Math.floor(Math.random() * Math.min(5, photos.length))];
    const img = await fetch(p.src.large2x || p.src.large);
    if (!img.ok) return null;
    const file = `fundo_${index}.jpg`;
    fs.writeFileSync(path.join(dir, file), Buffer.from(await img.arrayBuffer()));
    return { file, credit: `${p.photographer} (Pexels)` };
  } catch {
    return null;
  }
}

function backgroundInput(style, W, H, duration, image, index) {
  if (image) {
    const frames = Math.ceil(duration * FPS);
    const zoomIn = index % 2 === 0;
    const z = zoomIn ? `min(1+0.10*on/${frames},1.10)` : `max(1.10-0.10*on/${frames},1.0)`;
    return {
      input: ["-i", image],
      chain: `[0:v]scale=${W * 2}:${H * 2}:force_original_aspect_ratio=increase,crop=${W * 2}:${H * 2},zoompan=z='${z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${W}x${H}:fps=${FPS}`,
    };
  }
  const [c0, c1, c2] = style.gradient;
  const seed = 1000 + index * 77;
  return {
    input: ["-f", "lavfi", "-i", `gradients=s=${W}x${H}:c0=${c0}:c1=${c1}:c2=${c2}:nb_colors=3:speed=0.015:seed=${seed}:r=${FPS}:d=${duration.toFixed(2)}`],
    chain: `[0:v]format=yuv420p`,
  };
}

function rel(from, to) {
  return path.relative(from, to).split(path.sep).join("/");
}

/** Renderiza uma cena: fundo + filtro do estilo + legendas + áudio. */
export async function renderScene({ dir, index, scene, audio, seconds, styleKey, format, log }) {
  const style = STYLES[styleKey] || STYLES.dinamico;
  const { W, H } = dims(format);
  const duration = seconds + 0.25;
  const image = await pexelsImage(scene.visual, format, dir, index);

  const ass = `cena_${index}.ass`;
  fs.writeFileSync(path.join(dir, ass), assHeader(style, W, H) + captionEvents(style, scene.narration, seconds).join("\n") + "\n");

  const bg = backgroundInput(style, W, H, duration, image?.file, index);
  const fonts = rel(dir, FONTS_DIR);
  const filter = `${bg.chain},${style.filter},ass=${ass}:fontsdir=${fonts},format=yuv420p[v]`;
  const out = `cena_${index}.mp4`;
  await ffmpeg(
    [
      "-y", ...bg.input, "-i", audio,
      "-filter_complex", filter,
      "-map", "[v]", "-map", "1:a",
      "-t", duration.toFixed(2),
      "-r", String(FPS),
      // Teto de 8 Mbps: estilos com granulado (Backrooms, Cartoon) geravam arquivos enormes.
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-maxrate", "8M", "-bufsize", "16M", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "160k", "-ar", "44100", "-ac", "2",
      "-af", "apad",
      out,
    ],
    { cwd: dir }
  );
  return { file: out, credit: image?.credit || null };
}

/** Junta as cenas num único MP4. */
export async function concatScenes(dir, files, output = "video.mp4") {
  fs.writeFileSync(path.join(dir, "lista.txt"), files.map((f) => `file '${f}'`).join("\n"));
  await ffmpeg(["-y", "-f", "concat", "-safe", "0", "-i", "lista.txt", "-c", "copy", "-movflags", "+faststart", output], { cwd: dir });
  return output;
}

/** Thumbnail 1280x720 com o texto grande no estilo do canal. */
export async function renderThumbnail({ dir, text, styleKey, bgImage }) {
  const style = STYLES[styleKey] || STYLES.dinamico;
  const W = 1280, H = 720;
  const thumbStyle = { ...style, primary: "&H0000F0FF", outline: "&H00000000", outlineW: 0.018, shadow: 0.01, box: false };
  const header = assHeader(thumbStyle, W, H, { size: 0.16, align: 5, marginV: 0 });
  const line = `Dialogue: 0,0:00:00.00,0:00:05.00,Default,,0,0,0,,{\\frz-2}${assEscape(text.toLocaleUpperCase())}`;
  fs.writeFileSync(path.join(dir, "thumb.ass"), header + line + "\n");
  const fonts = rel(dir, FONTS_DIR);
  const [c0, c1, c2] = style.gradient;
  const input = bgImage
    ? ["-i", bgImage]
    : ["-f", "lavfi", "-i", `gradients=s=${W}x${H}:c0=${c0}:c1=${c1}:c2=${c2}:nb_colors=3:seed=7:d=1`];
  const vf = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},${style.filter},eq=brightness=-0.08,ass=thumb.ass:fontsdir=${fonts}`;
  await ffmpeg(["-y", ...input, "-vf", vf, "-frames:v", "1", "-q:v", "3", "thumb.jpg"], { cwd: dir });
  return "thumb.jpg";
}

/** Quebra o texto da capa em linhas curtas (estilo thumbnail de canal dark). */
function wrapThumb(text, max = 9) {
  const words = text.toLocaleUpperCase().split(/\s+/).filter(Boolean);
  const lines = [];
  for (const w of words) {
    const last = lines[lines.length - 1];
    if (last && (last + " " + w).length <= max) lines[lines.length - 1] = last + " " + w;
    else lines.push(w);
  }
  return lines.slice(0, 4);
}

/**
 * Capa enviada pelo usuário (ex.: feita no Gemini/Flow): ajusta para 1280x720 e,
 * se pedido, escreve o texto grande à esquerda com contorno.
 */
export async function renderCustomThumbnail({ dir, src, text, overlay = true }) {
  const W = 1280, H = 720;
  const base = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`;
  if (!overlay || !text?.trim()) {
    await ffmpeg(["-y", "-i", src, "-vf", base, "-frames:v", "1", "-q:v", "3", "thumb.jpg"], { cwd: dir });
    return "thumb.jpg";
  }
  const lines = wrapThumb(text);
  const size = Math.round(H * (lines.length >= 4 ? 0.19 : lines.length === 3 ? 0.24 : lines.length === 2 ? 0.3 : 0.34));
  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Inter Black,${size},&H00FFFFFF,&H000000FF,&H00000000,&H90000000,1,0,0,0,80,100,-2,0,1,${Math.round(size * 0.09)},${Math.round(size * 0.06)},4,48,48,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  // primeira linha branca, as outras amarelas (contraste clássico de thumbnail)
  const body = lines.map((l, i) => (i === 0 ? assEscape(l) : `{\\c&H0000E1FF&}${assEscape(l)}`)).join("\\N");
  fs.writeFileSync(path.join(dir, "capa.ass"), header + `Dialogue: 0,0:00:00.00,0:00:05.00,Default,,0,0,0,,{\\frz2}${body}\n`);
  const fonts = rel(dir, FONTS_DIR);
  // escurece levemente a esquerda para o texto saltar
  const vf = `${base},drawbox=x=0:y=0:w=${Math.round(W * 0.6)}:h=${H}:color=black@0.3:t=fill,ass=capa.ass:fontsdir=${fonts}`;
  await ffmpeg(["-y", "-i", src, "-vf", vf, "-frames:v", "1", "-q:v", "3", "thumb.jpg"], { cwd: dir });
  fs.rmSync(path.join(dir, "capa.ass"), { force: true });
  return "thumb.jpg";
}
