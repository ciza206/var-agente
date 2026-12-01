// Executa o ffmpeg (usa o binário do pacote ffmpeg-static, ou FFMPEG_PATH, ou o do sistema).
import { spawn } from "node:child_process";
import ffmpegStatic from "ffmpeg-static";

export const FFMPEG = process.env.FFMPEG_PATH || ffmpegStatic || "ffmpeg";

export function ffmpeg(args, { cwd } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(FFMPEG, ["-hide_banner", "-loglevel", "error", ...args], { cwd });
    let err = "";
    p.stderr.on("data", (d) => (err += d.toString()));
    p.on("error", reject);
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg falhou (${code}): ${err.slice(-800)}`))));
  });
}
