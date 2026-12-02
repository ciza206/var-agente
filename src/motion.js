// Motor "Animado pelo Claude": renderiza uma animação HTML (escrita pelo Claude) quadro a quadro
// num navegador sem tela e junta com a narração num MP4.
//
// Contrato da animação: um documento HTML com tamanho fixo que define window.__render(t),
// uma função que desenha o estado exato do vídeo no segundo t (sem depender de relógio,
// setTimeout, requestAnimationFrame ou animações CSS automáticas).
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { chromium } from "playwright-core";
import { FFMPEG } from "./ffmpeg.js";

const ALLOWED_HOSTS = new Set(["fonts.googleapis.com", "fonts.gstatic.com"]);

export async function launchBrowser() {
  return chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--font-render-hinting=none", "--hide-scrollbars"],
  });
}

async function openPage(browser, html, W, H) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  // A animação só pode carregar fontes do Google; todo o resto da internet é bloqueado.
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (url.startsWith("data:") || url.startsWith("about:")) return route.continue();
    try {
      if (ALLOWED_HOSTS.has(new URL(url).hostname)) return route.continue();
    } catch {}
    return route.abort();
  });
  await page.setContent(html, { waitUntil: "load", timeout: 30000 });
  await page.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
  return { page, errors };
}

/**
 * Testa a animação em alguns instantes. Devolve a lista de erros (vazia = ok).
 */
export async function checkAnimation(html, { W, H, duration }) {
  const browser = await launchBrowser();
  try {
    const { page, errors } = await openPage(browser, html, W, H);
    const hasRender = await page.evaluate(() => typeof window.__render === "function");
    if (!hasRender) return ["A animação não define window.__render(t)."];
    for (const t of [0, duration * 0.33, duration * 0.66, Math.max(0, duration - 0.05)]) {
      try {
        await page.evaluate((x) => window.__render(x), t);
      } catch (e) {
        errors.push(`Erro em __render(${t.toFixed(2)}): ${e.message}`);
      }
    }
    // Página precisa caber exatamente no quadro (sem rolagem).
    const overflow = await page.evaluate(([w, h]) => document.documentElement.scrollWidth > w + 2 || document.documentElement.scrollHeight > h + 2, [W, H]);
    if (overflow) errors.push(`O conteúdo passa do tamanho do vídeo (${W}x${H}); use overflow:hidden no body.`);
    return [...new Set(errors)].slice(0, 8);
  } finally {
    await browser.close();
  }
}

/**
 * Renderiza a animação inteira e junta com o áudio.
 * @returns {Promise<string>} nome do arquivo de vídeo gerado (dentro de dir)
 */
export async function renderAnimation({ html, dir, W, H, fps = 30, duration, audio, out = "video.mp4", onProgress, thumbAt }) {
  const browser = await launchBrowser();
  const frames = Math.ceil(duration * fps);
  const ff = spawn(
    FFMPEG,
    [
      "-hide_banner", "-loglevel", "error", "-y",
      "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-",
      "-i", audio,
      "-map", "0:v", "-map", "1:a",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-maxrate", "8M", "-bufsize", "16M", "-pix_fmt", "yuv420p", "-r", String(fps),
      "-c:a", "aac", "-b:a", "160k", "-ar", "44100", "-ac", "2",
      "-shortest", "-movflags", "+faststart",
      out,
    ],
    { cwd: dir }
  );
  let ffErr = "";
  ff.stderr.on("data", (d) => (ffErr += d.toString()));
  const ffDone = new Promise((resolve, reject) => {
    ff.on("error", reject);
    ff.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg falhou (${code}): ${ffErr.slice(-600)}`))));
  });
  const write = (buf) => new Promise((resolve, reject) => (ff.stdin.write(buf, (e) => (e ? reject(e) : resolve()))));

  try {
    const { page, errors } = await openPage(browser, html, W, H);
    const thumbFrame = thumbAt != null ? Math.min(frames - 1, Math.round(thumbAt * fps)) : -1;
    for (let i = 0; i < frames; i++) {
      await page.evaluate((t) => window.__render(t), i / fps);
      const buf = await page.screenshot({ type: "jpeg", quality: 90 });
      await write(buf);
      if (i === thumbFrame) fs.writeFileSync(path.join(dir, "quadro_capa.jpg"), buf);
      if (errors.length) throw new Error("A animação deu erro durante a gravação: " + errors[0]);
      if (onProgress && i % fps === 0) onProgress(i / frames);
    }
    ff.stdin.end();
    await ffDone;
    return out;
  } catch (e) {
    ff.stdin.destroy();
    ff.kill("SIGKILL");
    throw e;
  } finally {
    await browser.close();
  }
}
