// Caça de ideias: busca vídeos de um nicho e calcula quanto cada um passou da média do canal.
import { google } from "googleapis";
import * as config from "./config.js";

const DAY = 24 * 60 * 60 * 1000;

function isoDurationToSeconds(iso = "") {
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0);
}

/**
 * @param {object} p
 * @param {string} p.niche   termo de busca (ex: "curiosidades sobre o espaço")
 * @param {number} p.days    só vídeos publicados nos últimos N dias
 * @param {"short"|"long"|"any"} p.format
 * @param {string} p.language código do idioma (pt, en, es...)
 * @param {number} p.maxSubs ignora canais acima desse número de inscritos (0 = sem limite)
 */
export async function hunt({ niche, days = 30, format = "any", language = "pt", maxSubs = 0 }) {
  const key = config.get("YOUTUBE_API_KEY");
  if (!key) return { demo: true, items: demoIdeas(niche, format) };

  const yt = google.youtube({ version: "v3", auth: key });
  const publishedAfter = new Date(Date.now() - days * DAY).toISOString();

  // Busca 2 páginas (até 100 vídeos) ordenadas por views.
  let ids = [];
  let pageToken;
  for (let page = 0; page < 2; page++) {
    const r = await yt.search.list({
      part: ["id"],
      q: niche,
      type: ["video"],
      order: "viewCount",
      maxResults: 50,
      publishedAfter,
      relevanceLanguage: language,
      videoDuration: format === "short" ? "short" : format === "long" ? "medium" : "any",
      pageToken,
    });
    ids.push(...(r.data.items || []).map((i) => i.id.videoId).filter(Boolean));
    pageToken = r.data.nextPageToken;
    if (!pageToken) break;
  }
  ids = [...new Set(ids)];
  if (!ids.length) return { demo: false, items: [] };

  const videos = [];
  for (let i = 0; i < ids.length; i += 50) {
    const r = await yt.videos.list({ part: ["snippet", "statistics", "contentDetails"], id: ids.slice(i, i + 50) });
    videos.push(...(r.data.items || []));
  }

  const channelIds = [...new Set(videos.map((v) => v.snippet.channelId))];
  const channels = {};
  for (let i = 0; i < channelIds.length; i += 50) {
    const r = await yt.channels.list({ part: ["statistics", "snippet"], id: channelIds.slice(i, i + 50) });
    for (const c of r.data.items || []) channels[c.id] = c;
  }

  const items = videos
    .map((v) => {
      const c = channels[v.snippet.channelId];
      const views = +v.statistics.viewCount || 0;
      const subs = +(c?.statistics?.subscriberCount || 0);
      const chViews = +(c?.statistics?.viewCount || 0);
      const chVideos = Math.max(1, +(c?.statistics?.videoCount || 1));
      const avg = chViews / chVideos;
      const seconds = isoDurationToSeconds(v.contentDetails.duration);
      return {
        videoId: v.id,
        url: `https://www.youtube.com/watch?v=${v.id}`,
        title: v.snippet.title,
        description: (v.snippet.description || "").slice(0, 600),
        thumbnail: v.snippet.thumbnails?.high?.url || v.snippet.thumbnails?.default?.url,
        channelTitle: v.snippet.channelTitle,
        channelId: v.snippet.channelId,
        publishedAt: v.snippet.publishedAt,
        views,
        likes: +v.statistics.likeCount || 0,
        comments: +v.statistics.commentCount || 0,
        subs,
        channelAvgViews: Math.round(avg),
        seconds,
        isShort: seconds > 0 && seconds <= 180,
        // "Explosão": quantas vezes o vídeo superou a média do próprio canal.
        outlier: avg > 0 ? +(views / avg).toFixed(1) : 0,
        viewsPerSub: subs > 0 ? +(views / subs).toFixed(1) : 0,
      };
    })
    .filter((x) => !maxSubs || x.subs <= maxSubs)
    .filter((x) => (format === "short" ? x.isShort : format === "long" ? !x.isShort : true))
    .sort((a, b) => b.outlier - a.outlier);

  return { demo: false, items };
}

// Exemplos marcados como DEMO, para testar o sistema sem chave da API.
function demoIdeas(niche = "seu nicho", format) {
  const n = niche.trim() || "seu nicho";
  const base = [
    [`5 fatos sobre ${n} que ninguém te contou`, 12400, 2_340_000, 41],
    [`O maior erro que todo mundo comete com ${n}`, 3800, 980_000, 33],
    [`Por que ${n} mudou para sempre em 2026`, 21000, 1_510_000, 18],
    [`Testei ${n} por 30 dias e isso aconteceu`, 950, 410_000, 52],
    [`A história sombria por trás de ${n}`, 7600, 760_000, 24],
    [`${n}: o segredo que os especialistas escondem`, 1500, 220_000, 15],
  ];
  return base.map(([title, subs, views, outlier], i) => ({
    videoId: `demo${i}`,
    url: "",
    title,
    description: "Exemplo de demonstração. Cadastre a chave da YouTube Data API em Configurações para buscar vídeos reais.",
    thumbnail: "",
    channelTitle: `Canal exemplo ${i + 1}`,
    channelId: "",
    publishedAt: new Date(Date.now() - (i + 2) * DAY).toISOString(),
    views,
    likes: Math.round(views * 0.04),
    comments: Math.round(views * 0.002),
    subs,
    channelAvgViews: Math.round(views / outlier),
    seconds: format === "long" ? 600 : 45,
    isShort: format !== "long",
    outlier,
    viewsPerSub: +(views / subs).toFixed(1),
    demo: true,
  }));
}
