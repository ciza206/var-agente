// Var Agente — servidor web. Abra no navegador do PC ou do celular.
import express from "express";
import fs from "node:fs";
import path from "node:path";
import * as config from "./config.js";
import { ROOT } from "./config.js";
import * as store from "./store.js";
import * as auth from "./auth.js";
import * as ideas from "./ideas.js";
import * as jobs from "./jobs.js";
import * as youtube from "./youtube.js";
import * as autopilot from "./autopilot.js";
import * as styles from "./styles.js";
import * as learnStyle from "./learn.js";
import os from "node:os";
import { hasClaude } from "./script.js";
import { STYLES, renderCustomThumbnail } from "./render.js";
import * as images from "./images.js";
import { EDGE_VOICES } from "./tts.js";

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(ROOT, "public")));
// Biblioteca de animação Motion (motion.dev), servida a partir do node_modules.
app.get("/vendor/motion.js", (req, res) => {
  res.setHeader("Cache-Control", "public, max-age=604800");
  res.sendFile(path.join(ROOT, "node_modules", "motion", "dist", "motion.js"));
});

const wrap = (fn) => (req, res) =>
  Promise.resolve(fn(req, res)).catch((e) => {
    console.error(e);
    const msg = e?.response?.data?.error?.message || e.message || "Erro inesperado";
    res.status(e.status && e.status < 600 ? e.status : 500).json({ error: msg });
  });

// ---------- Login ----------
app.get("/api/session", (req, res) => res.json({ logged: auth.isLogged(req), hasPassword: auth.hasPassword(), passwordFromEnv: auth.passwordFromEnv() }));

const attempts = new Map();
app.post("/api/login", (req, res) => {
  const ip = req.ip;
  const a = attempts.get(ip) || { n: 0, t: Date.now() };
  if (Date.now() - a.t > 15 * 60e3) Object.assign(a, { n: 0, t: Date.now() });
  if (a.n >= 10) return res.status(429).json({ error: "Muitas tentativas. Espere 15 minutos." });
  if (!auth.checkPassword(String(req.body?.password || ""))) {
    a.n++;
    attempts.set(ip, a);
    return res.status(401).json({ error: "Senha incorreta." });
  }
  attempts.delete(ip);
  auth.login(res, req.secure);
  res.json({ ok: true });
});

app.post("/api/logout", (req, res) => {
  auth.logout(res);
  res.json({ ok: true });
});

// Tudo abaixo exige login.
app.use(["/api", "/media", "/auth"], auth.requireLogin);

// ---------- Status e configurações ----------
app.get("/api/status", (req, res) => {
  res.json({
    keys: config.publicStatus(),
    claude: hasClaude(),
    youtubeSearch: Boolean(config.get("YOUTUBE_API_KEY")),
    oauth: youtube.hasOAuth(),
    redirectUri: youtube.redirectUri(req),
    imageAI: images.provider(),
    settings: config.settings(),
    styles: Object.entries(STYLES).map(([id, s]) => ({ id, label: s.label, desc: s.desc, gradient: s.gradient })),
    voices: EDGE_VOICES,
  });
});

app.post("/api/settings", (req, res) => {
  const values = {};
  for (const [k, opts] of Object.entries(config.SETTINGS)) if (opts.includes(req.body?.[k])) values[k] = req.body[k] || null;
  config.set(values);
  res.json(config.settings());
});

app.post("/api/config", (req, res) => {
  const allowed = new Set(config.KEY_FIELDS.map((f) => f.key));
  const values = {};
  for (const [k, v] of Object.entries(req.body || {})) if (allowed.has(k)) values[k] = typeof v === "string" ? v.trim() : "";
  config.set(values);
  res.json({ ok: true });
});

// Liga a senha (se ainda não existe) ou troca a senha atual.
app.post("/api/password", (req, res) => {
  const { current, next } = req.body || {};
  if (auth.passwordFromEnv()) return res.status(400).json({ error: "A senha está definida no servidor (APP_PASSWORD)." });
  if (auth.hasPassword() && !auth.checkPassword(String(current || ""))) return res.status(401).json({ error: "Senha atual incorreta." });
  if (!next || next.length < 6) return res.status(400).json({ error: "Use pelo menos 6 caracteres." });
  auth.setPassword(next);
  auth.login(res, req.secure);
  res.json({ ok: true });
});

// Desliga a senha: o site volta a abrir direto.
app.post("/api/password/remove", (req, res) => {
  if (auth.passwordFromEnv()) return res.status(400).json({ error: "A senha está definida no servidor (APP_PASSWORD)." });
  if (!auth.checkPassword(String(req.body?.current || ""))) return res.status(401).json({ error: "Senha atual incorreta." });
  auth.clearPassword();
  res.json({ ok: true });
});

// ---------- Ideias ----------
app.post(
  "/api/ideas/hunt",
  wrap(async (req, res) => {
    const { niche, days, format, language, maxSubs } = req.body || {};
    if (!niche?.trim()) return res.status(400).json({ error: "Escreva um nicho." });
    res.json(await ideas.hunt({ niche, days: +days || 30, format, language, maxSubs: +maxSubs || 0 }));
  })
);
app.get("/api/ideas", (req, res) => res.json(store.all("ideas")));
app.post("/api/ideas", (req, res) => {
  const i = req.body || {};
  if (!i.title) return res.status(400).json({ error: "Ideia sem título." });
  res.json(store.insert("ideas", { title: i.title, description: i.description || "", url: i.url || "", notes: i.notes || "", views: i.views || 0, outlier: i.outlier || 0, channelTitle: i.channelTitle || "", thumbnail: i.thumbnail || "" }));
});
app.delete("/api/ideas/:id", (req, res) => {
  store.remove("ideas", req.params.id);
  res.json({ ok: true });
});

// ---------- Estilos (motor animado) ----------
app.get("/api/estilos", (req, res) => res.json(styles.list().map((e) => ({ ...e, previews: (e.previews || []).map((f) => `/media/estilos/${e.id}/${f}`) }))));
app.post(
  "/api/estilos/learn",
  wrap(async (req, res) => {
    const url = String(req.body?.url || "").trim();
    if (!/^https?:\/\/\S+$/i.test(url)) return res.status(400).json({ error: "Cole o link completo do vídeo (começando com https://)." });
    res.json(learnStyle.learn({ url, hint: String(req.body?.hint || "").slice(0, 300) }));
  })
);
// Envio do arquivo de vídeo (até 400 MB), em binário.
app.post(
  "/api/estilos/upload",
  express.raw({ type: () => true, limit: "400mb" }),
  wrap(async (req, res) => {
    if (!req.body?.length) return res.status(400).json({ error: "Arquivo vazio." });
    const ext = (String(req.query.ext || "mp4").replace(/[^a-z0-9]/gi, "") || "mp4").slice(0, 5);
    const tmp = path.join(os.tmpdir(), `va-ref-${Date.now()}.${ext}`);
    fs.writeFileSync(tmp, req.body);
    res.json(learnStyle.learn({ filePath: tmp, hint: String(req.query.hint || "").slice(0, 300) }));
  })
);
app.patch("/api/estilos/:id", (req, res) => {
  const e = styles.get(req.params.id);
  if (!e) return res.status(404).json({ error: "Estilo não encontrado." });
  const patch = {};
  if (typeof req.body?.name === "string") patch.name = req.body.name.slice(0, 40);
  if (typeof req.body?.guide === "string" && !e.builtin) patch.guide = req.body.guide.slice(0, 6000);
  res.json(store.update("estilos", e.id, patch));
});
app.delete("/api/estilos/:id", (req, res) => {
  const e = styles.get(req.params.id);
  if (!e) return res.status(404).json({ error: "Estilo não encontrado." });
  if (e.builtin) return res.status(400).json({ error: "Os estilos prontos não podem ser apagados." });
  fs.rmSync(path.join(learnStyle.STYLES_DIR, e.id), { recursive: true, force: true });
  store.remove("estilos", e.id);
  res.json({ ok: true });
});
app.get("/media/estilos/:id/:file", (req, res) => {
  if (!/^[\w-]+$/.test(req.params.id) || !/^f\d{2}\.jpg$/.test(req.params.file)) return res.sendStatus(404);
  const f = path.join(learnStyle.STYLES_DIR, req.params.id, req.params.file);
  fs.existsSync(f) ? res.sendFile(f) : res.sendStatus(404);
});

// ---------- Moldes ----------
const MOLDE_FIELDS = ["name", "niche", "audience", "tone", "language", "format", "seconds", "minutes", "style", "voice", "voiceRate", "elevenVoiceId", "cta", "extra", "descriptionFooter", "channelId"];
function pickMolde(body, existing = {}) {
  const m = {};
  for (const k of MOLDE_FIELDS) if (body[k] !== undefined) m[k] = body[k];
  if (body.autopilot && typeof body.autopilot === "object") {
    const a = body.autopilot;
    const prev = existing.autopilot || {};
    m.autopilot = {
      ...autopilot.DEFAULTS,
      ...prev,
      enabled: Boolean(a.enabled),
      channelId: String(body.channelId ?? a.channelId ?? ""),
      times: autopilot.normalizeTimes(a.times),
      timezone: String(a.timezone || "America/Sao_Paulo"),
      searchNiche: String(a.searchNiche || "").slice(0, 120),
      days: Math.min(365, Math.max(1, +a.days || 30)),
      maxSubs: Math.max(0, +a.maxSubs || 0),
    };
    if (m.autopilot.enabled && !m.autopilot.times.length) m.autopilot.times = ["12:00"];
  }
  return m;
}
app.get("/api/moldes", (req, res) => res.json(store.all("moldes")));
app.post("/api/moldes", (req, res) => {
  const m = pickMolde(req.body || {});
  if (!m.name) return res.status(400).json({ error: "Dê um nome ao molde." });
  res.json(store.insert("moldes", { format: "short", style: "dinamico", voice: "pt-BR-AntonioNeural", language: "português do Brasil", ...m }));
});
app.put("/api/moldes/:id", (req, res) => {
  const existing = store.find("moldes", req.params.id);
  if (!existing) return res.status(404).json({ error: "Molde não encontrado." });
  res.json(store.update("moldes", req.params.id, pickMolde(req.body || {}, existing)));
});
app.post(
  "/api/moldes/:id/autopilot/run",
  wrap(async (req, res) => {
    const m = store.find("moldes", req.params.id);
    if (!m) return res.status(404).json({ error: "Molde não encontrado." });
    try {
      const created = await autopilot.runMolde(m);
      res.json({ created, molde: store.find("moldes", m.id) });
    } catch (e) {
      store.update("moldes", m.id, { autopilot: { ...autopilot.DEFAULTS, ...m.autopilot, lastRun: new Date().toISOString(), lastError: e.message } });
      throw e;
    }
  })
);
app.get("/api/autopilot/preview", (req, res) => {
  res.json({ slots: autopilot.upcomingSlots({ times: String(req.query.times || ""), timezone: String(req.query.tz || "America/Sao_Paulo") }) });
});
app.delete("/api/moldes/:id", (req, res) => {
  store.remove("moldes", req.params.id);
  res.json({ ok: true });
});

// ---------- Vídeos ----------
const publicVideo = (v) => ({ ...v, files: fs.existsSync(path.join(jobs.videoDir(v.id), "video.mp4")) ? { video: `/media/${v.id}/video.mp4`, thumb: `/media/${v.id}/thumb.jpg?v=${v.thumbVersion || 0}` } : null });
app.get("/api/videos", (req, res) => res.json(store.all("videos").map(publicVideo)));
app.get("/api/videos/:id", (req, res) => {
  const v = store.find("videos", req.params.id);
  v ? res.json(publicVideo(v)) : res.status(404).json({ error: "Não encontrado" });
});
app.post(
  "/api/produce",
  wrap(async (req, res) => {
    const { moldeId, ideas: list, autoUpload } = req.body || {};
    if (!Array.isArray(list) || !list.length) return res.status(400).json({ error: "Escolha pelo menos uma ideia." });
    // Agendamento em massa: um vídeo a cada N horas a partir da data inicial.
    const out = list.map((idea, i) => {
      let au = null;
      if (autoUpload?.channelId) {
        au = { channelId: autoUpload.channelId, privacy: autoUpload.privacy || "public" };
        if (autoUpload.startAt) au.publishAt = new Date(new Date(autoUpload.startAt).getTime() + i * (+autoUpload.everyHours || 24) * 3600e3).toISOString();
      }
      return jobs.enqueue({ moldeId, idea, autoUpload: au });
    });
    res.json(out);
  })
);
app.patch("/api/videos/:id", (req, res) => {
  const { title, description, tags } = req.body || {};
  const patch = {};
  if (title !== undefined) patch.title = String(title).slice(0, 100);
  if (description !== undefined) patch.description = String(description).slice(0, 4900);
  if (tags !== undefined) patch.tags = Array.isArray(tags) ? tags : String(tags).split(",").map((t) => t.trim()).filter(Boolean);
  res.json(store.update("videos", req.params.id, patch));
});
app.post(
  "/api/videos/:id/upload",
  wrap(async (req, res) => {
    const { channelId, publishAt, privacy } = req.body || {};
    if (!channelId) return res.status(400).json({ error: "Escolha o canal." });
    try {
      res.json(await jobs.uploadVideo(req.params.id, { channelId, publishAt: publishAt || null, privacy }));
    } catch (e) {
      if (e instanceof jobs.QuotaError) return res.json({ queued: true, message: e.message });
      throw e;
    }
  })
);
// Capa: recebe uma imagem (ex.: feita no Gemini/Flow) ou reaplica o texto na capa enviada antes.
app.post(
  "/api/videos/:id/capa",
  express.raw({ type: () => true, limit: "15mb" }),
  wrap(async (req, res) => {
    const v = store.find("videos", req.params.id);
    if (!v || v.status !== "pronto") return res.status(400).json({ error: "O vídeo ainda não está pronto." });
    const dir = jobs.videoDir(v.id);
    const text = String(req.query.text ?? v.thumbnailText ?? "").slice(0, 60);
    const overlay = req.query.overlay !== "0";
    let src = fs.readdirSync(dir).find((f) => f.startsWith("capa_original."));
    if (req.body?.length) {
      if (src) fs.rmSync(path.join(dir, src), { force: true });
      const ext = (String(req.query.ext || "jpg").replace(/[^a-z0-9]/gi, "") || "jpg").slice(0, 5).toLowerCase();
      src = `capa_original.${ext}`;
      fs.writeFileSync(path.join(dir, src), req.body);
    }
    if (!src) return res.status(400).json({ error: "Envie uma imagem para a capa." });
    try {
      await renderCustomThumbnail({ dir, src, text, overlay });
    } catch {
      return res.status(400).json({ error: "Não consegui ler essa imagem. Envie JPG, PNG ou WEBP." });
    }
    const patch = { thumbnailText: text, thumbVersion: (v.thumbVersion || 0) + 1, customThumb: true };
    let pushed = null;
    if (v.upload?.youtubeVideoId) {
      try {
        await youtube.setThumbnail({ channelId: v.upload.channelId, youtubeVideoId: v.upload.youtubeVideoId, thumbPath: path.join(dir, "thumb.jpg") });
        pushed = true;
      } catch (e) {
        pushed = false;
        patch.thumbError = e?.response?.data?.error?.message || e.message;
      }
    }
    res.json({ ...store.update("videos", v.id, patch), pushed });
  })
);

// Gera (de novo) a capa com a IA de imagem configurada.
app.post(
  "/api/videos/:id/capa/ia",
  wrap(async (req, res) => {
    const v = store.find("videos", req.params.id);
    if (!v || v.status !== "pronto") return res.status(400).json({ error: "O vídeo ainda não está pronto." });
    if (!images.provider()) return res.status(400).json({ error: "Coloque uma chave do Gemini ou da OpenAI em Config para criar capas com IA." });
    const dir = jobs.videoDir(v.id);
    const src = await images.generateCover({ prompt: v.thumbnailPrompt || v.title, dir });
    const text = String(req.query.text ?? v.thumbnailText ?? "");
    await renderCustomThumbnail({ dir, src, text, overlay: req.query.overlay !== "0" });
    const patch = { thumbnailText: text, thumbVersion: (v.thumbVersion || 0) + 1, aiThumb: true, customThumb: false };
    if (v.upload?.youtubeVideoId) {
      try {
        await youtube.setThumbnail({ channelId: v.upload.channelId, youtubeVideoId: v.upload.youtubeVideoId, thumbPath: path.join(dir, "thumb.jpg") });
      } catch (e) {
        patch.thumbError = e?.response?.data?.error?.message || e.message;
      }
    }
    res.json(store.update("videos", v.id, patch));
  })
);

app.get("/api/quota", (req, res) => res.json(jobs.quota()));
app.post(
  "/api/videos/:id/schedule",
  wrap(async (req, res) => {
    const when = req.body?.publishAt ? new Date(req.body.publishAt) : null;
    if (!when || isNaN(when)) return res.status(400).json({ error: "Escolha a data e a hora." });
    res.json(await jobs.reschedule(req.params.id, when.toISOString()));
  })
);
app.post("/api/videos/:id/unqueue", (req, res) => {
  const v = store.find("videos", req.params.id);
  if (!v) return res.status(404).json({ error: "Vídeo não encontrado." });
  res.json(store.update("videos", v.id, { autoUpload: null, uploadPending: null, step: "Pronto" }));
});

app.post("/api/videos/:id/retry", (req, res) => {
  const v = store.find("videos", req.params.id);
  if (!v) return res.status(404).json({ error: "Não encontrado" });
  jobs.removeVideo(v.id);
  res.json(jobs.enqueue({ moldeId: v.moldeId, idea: v.idea, autoUpload: v.autoUpload }));
});
app.delete("/api/videos/:id", (req, res) => {
  jobs.removeVideo(req.params.id);
  res.json({ ok: true });
});
app.get("/media/:id/:file", (req, res) => {
  if (!/^(video\.mp4|thumb\.jpg)$/.test(req.params.file) || !/^[\w-]+$/.test(req.params.id)) return res.sendStatus(404);
  const f = path.join(jobs.videoDir(req.params.id), req.params.file);
  fs.existsSync(f) ? res.sendFile(f) : res.sendStatus(404);
});

// ---------- Canais e painel ----------
app.get("/api/channels", (req, res) => res.json(store.all("channels").map(({ tokens, ...c }) => c)));
app.delete("/api/channels/:id", (req, res) => {
  store.remove("channels", req.params.id);
  res.json({ ok: true });
});
app.get("/auth/google", (req, res) => {
  if (!youtube.hasOAuth()) return res.redirect("/#config");
  res.redirect(youtube.authUrl(req));
});
app.get(
  "/auth/google/callback",
  wrap(async (req, res) => {
    if (req.query.error) return res.redirect("/#painel?erro=" + encodeURIComponent(req.query.error));
    await youtube.handleCallback(req);
    res.redirect("/#painel");
  })
);
app.get(
  "/api/dashboard",
  wrap(async (req, res) => {
    const channels = store.all("channels");
    const stats = await Promise.all(channels.map((c) => youtube.channelStats(c).catch((e) => ({ id: c.id, title: c.title, thumbnail: c.thumbnail, error: e.message }))));
    const videos = store.all("videos");
    res.json({
      channels: stats,
      production: {
        total: videos.length,
        prontos: videos.filter((v) => v.status === "pronto").length,
        naFila: videos.filter((v) => v.status === "na_fila" || v.status === "produzindo").length,
        enviados: videos.filter((v) => v.upload).length,
        erros: videos.filter((v) => v.status === "erro").length,
      },
    });
  })
);

const PORT = +process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Var Agente rodando em http://localhost:${PORT}`);
  styles.seed();
  jobs.resume();
  autopilot.start();
});
