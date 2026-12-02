// Conexão com canais do YouTube (OAuth), upload/agendamento e números do painel.
import fs from "node:fs";
import crypto from "node:crypto";
import { google } from "googleapis";
import * as config from "./config.js";
import * as store from "./store.js";

const SCOPES = [
  "https://www.googleapis.com/auth/youtube.upload",
  "https://www.googleapis.com/auth/youtube",
  "https://www.googleapis.com/auth/yt-analytics.readonly",
  "https://www.googleapis.com/auth/yt-analytics-monetary.readonly",
];

const pendingStates = new Map();

export function hasOAuth() {
  return Boolean(config.get("GOOGLE_CLIENT_ID") && config.get("GOOGLE_CLIENT_SECRET"));
}

export function redirectUri(req) {
  const base = config.get("PUBLIC_URL") || `${req.protocol}://${req.get("host")}`;
  return base.replace(/\/$/, "") + "/auth/google/callback";
}

function oauthClient(redirect) {
  return new google.auth.OAuth2(config.get("GOOGLE_CLIENT_ID"), config.get("GOOGLE_CLIENT_SECRET"), redirect);
}

export function authUrl(req) {
  const state = crypto.randomBytes(16).toString("hex");
  pendingStates.set(state, Date.now());
  return oauthClient(redirectUri(req)).generateAuthUrl({
    access_type: "offline",
    prompt: "consent select_account",
    scope: SCOPES,
    state,
  });
}

export async function handleCallback(req) {
  const { code, state } = req.query;
  if (!state || !pendingStates.has(state)) throw new Error("Pedido de login expirado. Tente conectar de novo.");
  pendingStates.delete(state);
  const client = oauthClient(redirectUri(req));
  const { tokens } = await client.getToken(code);
  client.setCredentials(tokens);
  const yt = google.youtube({ version: "v3", auth: client });
  const r = await yt.channels.list({ part: ["snippet", "statistics"], mine: true });
  const ch = r.data.items?.[0];
  if (!ch) throw new Error("Essa conta Google não tem canal do YouTube.");
  return store.upsert("channels", (c) => c.youtubeId === ch.id, {
    youtubeId: ch.id,
    title: ch.snippet.title,
    thumbnail: ch.snippet.thumbnails?.default?.url,
    tokens,
  });
}

function clientFor(channel) {
  const client = oauthClient();
  client.setCredentials(channel.tokens);
  // Guarda tokens renovados automaticamente.
  client.on("tokens", (t) => {
    store.update("channels", channel.id, { tokens: { ...channel.tokens, ...t } });
  });
  return client;
}

/**
 * Envia um vídeo. Se publishAt for informado, o vídeo fica privado e o YouTube publica sozinho na data.
 */
export async function upload({ channelId, video, filePath, thumbPath, publishAt, privacy = "public", madeForKids = false }) {
  const channel = store.find("channels", channelId);
  if (!channel) throw new Error("Canal não encontrado. Conecte o canal na aba Painel.");
  const auth = clientFor(channel);
  const yt = google.youtube({ version: "v3", auth });
  const status = publishAt
    ? { privacyStatus: "private", publishAt: new Date(publishAt).toISOString(), selfDeclaredMadeForKids: madeForKids }
    : { privacyStatus: privacy, selfDeclaredMadeForKids: madeForKids };
  const res = await yt.videos.insert({
    part: ["snippet", "status"],
    requestBody: {
      snippet: {
        title: video.title.slice(0, 100),
        description: video.description.slice(0, 4900),
        tags: (video.tags || []).slice(0, 30),
        categoryId: video.categoryId || "22",
        defaultLanguage: video.languageCode || undefined,
      },
      status,
    },
    media: { body: fs.createReadStream(filePath) },
  });
  const youtubeVideoId = res.data.id;
  let thumbError = null;
  if (thumbPath && fs.existsSync(thumbPath)) {
    try {
      await yt.thumbnails.set({ videoId: youtubeVideoId, media: { mimeType: "image/jpeg", body: fs.createReadStream(thumbPath) } });
    } catch (e) {
      // Canais não verificados não podem enviar thumbnail personalizada.
      thumbError = e.message;
    }
  }
  return { youtubeVideoId, url: `https://youtu.be/${youtubeVideoId}`, publishAt: publishAt || null, thumbError };
}

/** Troca a capa de um vídeo que já está no YouTube. */
export async function setThumbnail({ channelId, youtubeVideoId, thumbPath }) {
  const channel = store.find("channels", channelId);
  if (!channel) throw new Error("Canal não encontrado.");
  const yt = google.youtube({ version: "v3", auth: clientFor(channel) });
  await yt.thumbnails.set({ videoId: youtubeVideoId, media: { mimeType: "image/jpeg", body: fs.createReadStream(thumbPath) } });
}

/** Muda a data de publicação de um vídeo agendado. */
export async function reschedule({ channelId, youtubeVideoId, publishAt }) {
  const channel = store.find("channels", channelId);
  if (!channel) throw new Error("Canal não encontrado.");
  const yt = google.youtube({ version: "v3", auth: clientFor(channel) });
  const cur = await yt.videos.list({ part: ["status"], id: [youtubeVideoId] });
  const st = cur.data.items?.[0]?.status;
  if (!st) throw new Error("O vídeo não foi encontrado no YouTube.");
  if (st.privacyStatus === "public") throw new Error("Esse vídeo já foi publicado.");
  await yt.videos.update({
    part: ["status"],
    requestBody: { id: youtubeVideoId, status: { privacyStatus: "private", publishAt: new Date(publishAt).toISOString(), selfDeclaredMadeForKids: st.selfDeclaredMadeForKids ?? false } },
  });
}

function ymd(d) {
  return d.toISOString().slice(0, 10);
}

/** Números de um canal: inscritos, views totais e (se o canal for monetizado) receita dos últimos 28 dias. */
export async function channelStats(channel) {
  const auth = clientFor(channel);
  const yt = google.youtube({ version: "v3", auth });
  const r = await yt.channels.list({ part: ["statistics", "snippet"], mine: true });
  const s = r.data.items?.[0]?.statistics || {};
  const out = {
    id: channel.id,
    title: channel.title,
    thumbnail: channel.thumbnail,
    subscribers: +s.subscriberCount || 0,
    views: +s.viewCount || 0,
    videos: +s.videoCount || 0,
    last28: null,
    daily: [],
  };
  try {
    const ya = google.youtubeAnalytics({ version: "v2", auth });
    const end = new Date();
    const start = new Date(Date.now() - 28 * 864e5);
    let rows;
    try {
      rows = (
        await ya.reports.query({
          ids: "channel==MINE",
          startDate: ymd(start),
          endDate: ymd(end),
          metrics: "views,subscribersGained,estimatedMinutesWatched,estimatedRevenue",
          dimensions: "day",
          sort: "day",
        })
      ).data.rows;
    } catch {
      // Canal sem monetização: consulta sem receita.
      rows = (
        await ya.reports.query({
          ids: "channel==MINE",
          startDate: ymd(start),
          endDate: ymd(end),
          metrics: "views,subscribersGained,estimatedMinutesWatched",
          dimensions: "day",
          sort: "day",
        })
      ).data.rows;
    }
    rows = rows || [];
    out.daily = rows.map((r) => ({ day: r[0], views: r[1], subs: r[2], minutes: r[3], revenue: r[4] ?? null }));
    out.last28 = {
      views: rows.reduce((a, r) => a + r[1], 0),
      subs: rows.reduce((a, r) => a + r[2], 0),
      minutes: rows.reduce((a, r) => a + r[3], 0),
      revenue: rows.length && rows[0][4] !== undefined ? +rows.reduce((a, r) => a + (r[4] || 0), 0).toFixed(2) : null,
    };
  } catch (e) {
    out.analyticsError = e.message;
  }
  return out;
}
