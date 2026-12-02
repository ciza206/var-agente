// Gera roteiro, título, descrição, tags e texto de thumbnail com o Claude.
import Anthropic from "@anthropic-ai/sdk";
import * as config from "./config.js";

const MODEL = "claude-opus-5-5";

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "description", "tags", "thumbnail_text", "thumbnail_prompt", "scenes"],
  properties: {
    title: { type: "string", description: "Título do vídeo, até 90 caracteres" },
    description: { type: "string", description: "Descrição para o YouTube com 2-3 parágrafos e hashtags no final" },
    tags: { type: "array", items: { type: "string" }, description: "10 a 20 tags" },
    thumbnail_text: { type: "string", description: "Texto curto e forte para a thumbnail, até 4 palavras" },
    thumbnail_prompt: {
      type: "string",
      description:
        "Prompt EM INGLÊS para gerar a imagem da capa num gerador de imagens (Gemini/Imagen): cena principal chamativa, emoção, iluminação, cores fortes, composição 16:9 com espaço livre à esquerda para o texto, estilo realista de thumbnail do YouTube. NÃO peça texto na imagem.",
    },
    scenes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["narration", "visual"],
        properties: {
          narration: { type: "string", description: "O que o narrador fala nesta cena" },
          visual: { type: "string", description: "2 a 4 palavras EM INGLÊS para buscar uma imagem de fundo (ex: 'night sky stars')" },
        },
      },
    },
  },
};

export function hasClaude() {
  return Boolean(config.get("ANTHROPIC_API_KEY"));
}

/**
 * @param {object} molde  estilo do canal (nicho, tom, idioma, formato...)
 * @param {object} idea   { title, description, notes } — referência só como inspiração de tema
 */
export async function writeScript(molde, idea) {
  const isShort = molde.format !== "long";
  const seconds = isShort ? Number(molde.seconds || 50) : Number(molde.minutes || 8) * 60;
  if (!hasClaude()) return demoScript(molde, idea, seconds);

  const client = new Anthropic({ apiKey: config.get("ANTHROPIC_API_KEY") });

  const system = `Você é roteirista de canais do YouTube. Escreve roteiros ORIGINAIS para narração em voz (sem marcações de câmera, sem emojis na narração).
Regras:
- O vídeo de referência serve só como inspiração de TEMA. Nunca copie frases, estrutura ou roteiro dele.
- Traga informação verdadeira e útil; se não tiver certeza de um fato, não invente números ou datas.
- Primeira cena: um gancho forte em 1 frase.
- Última cena: chamada para ação (${molde.cta || "inscreva-se no canal"}).
- Idioma de toda a saída (menos o campo "visual"): ${molde.language || "português do Brasil"}.`;

  const prompt = `Canal: ${molde.name}
Nicho: ${molde.niche}
Público: ${molde.audience || "geral"}
Tom de voz: ${molde.tone || "envolvente e direto"}
Formato: ${isShort ? `Short vertical de ~${seconds} segundos` : `vídeo horizontal de ~${Math.round(seconds / 60)} minutos`}
Duração alvo da narração: ~${Math.round(seconds * 2.5)} palavras no total.
Número de cenas: ${isShort ? "6 a 10 cenas curtas" : "15 a 30 cenas"}.
Instruções extras do canal: ${molde.extra || "nenhuma"}

Tema inspirado neste vídeo que bombou:
Título: ${idea.title}
${idea.description ? `Descrição: ${idea.description.slice(0, 500)}` : ""}
${idea.notes ? `Observações do usuário: ${idea.notes}` : ""}`;

  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: 64000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
    system,
    messages: [{ role: "user", content: prompt }],
  });
  const msg = await stream.finalMessage();
  if (msg.stop_reason === "refusal") throw new Error("O Claude recusou este tema. Tente outra ideia.");
  if (msg.stop_reason === "max_tokens") throw new Error("O roteiro ficou longo demais. Reduza a duração.");
  const text = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  const data = JSON.parse(text);
  data.scenes = data.scenes.filter((s) => s.narration?.trim());
  return { ...data, demo: false };
}

function demoScript(molde, idea, seconds) {
  const tema = idea.title || molde.niche || "este assunto";
  const lines = [
    `Você não vai acreditar no que descobrimos sobre ${molde.niche || "isso"}.`,
    `Este é um roteiro de demonstração do Var Agente, inspirado no tema: ${tema}.`,
    `Quando você cadastrar a chave do Claude, cada cena vai ter um roteiro original, escrito no estilo do seu canal.`,
    `A voz, as legendas, os fundos e a thumbnail são montados automaticamente.`,
    `Depois é só revisar e clicar em postar, ou agendar para o horário que quiser.`,
    `${molde.cta || "Se inscreva no canal"} para não perder o próximo vídeo.`,
  ];
  return {
    demo: true,
    title: `${tema} (demonstração)`.slice(0, 95),
    description: `Vídeo de demonstração gerado pelo Var Agente.\n\n#${(molde.niche || "shorts").replace(/\s+/g, "")} #shorts`,
    tags: [molde.niche || "curiosidades", "shorts", "var agente"],
    thumbnail_text: "VOCÊ NÃO SABIA",
    thumbnail_prompt: "Dramatic cinematic YouTube thumbnail, 16:9, an old lighthouse on a rocky island during a violent storm at night, a single window glowing, huge waves, moody teal and orange lighting, high contrast, sharp focus, empty dark sky on the left side for text, ultra detailed, no text, no letters",
    scenes: lines.map((narration, i) => ({ narration, visual: ["abstract light", "city night", "technology", "ocean waves", "mountains", "stars sky"][i % 6] })),
    targetSeconds: seconds,
  };
}
