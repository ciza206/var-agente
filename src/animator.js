// O Claude escreve a animação do vídeo inteiro (HTML + CSS + JS) no estilo escolhido.
// O motor (motion.js) depois "filma" essa animação quadro a quadro.
import Anthropic from "@anthropic-ai/sdk";
import * as config from "./config.js";
import { checkAnimation } from "./motion.js";

const MODEL = "claude-opus-5-5";

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["html"],
  properties: {
    html: { type: "string", description: "Documento HTML completo da animação" },
  },
};

function systemPrompt(W, H) {
  return `Você é um motion designer que programa vídeos para YouTube em HTML, CSS, SVG e Canvas 2D.
Você recebe o roteiro já narrado (com os tempos de cada cena e de cada legenda) e um guia de estilo.
Sua entrega é UM documento HTML que será "filmado" quadro a quadro por um navegador sem tela, em ${W}x${H}, 30 quadros por segundo.

CONTRATO TÉCNICO (obrigatório; se quebrar, o vídeo falha):
1. Defina window.__render(t): recebe o tempo em segundos (número) e deixa a tela EXATAMENTE como ela deve estar nesse instante.
   - Tudo que se move tem que ser calculado a partir de t. Não use setTimeout, setInterval, requestAnimationFrame, Date, performance.now,
     transições CSS, @keyframes nem animações automáticas. O navegador não "roda" o vídeo: ele chama __render(t) para cada quadro, em ordem, e tira uma foto.
   - Para aleatoriedade, use um gerador com semente fixa (ex.: mulberry32(42)), nunca Math.random direto dentro de __render.
   - __render deve funcionar para qualquer t entre 0 e a duração, chamado várias vezes.
2. O body tem exatamente ${W}x${H}px, margin 0, overflow hidden. Nada pode passar desse tamanho.
3. Sem nenhum recurso externo, a não ser fontes do Google Fonts via <link>. Sem imagens externas, sem vídeos, sem fetch.
   Desenhe tudo: formas, ilustrações e cenários com SVG inline, CSS e Canvas 2D (gradientes, partículas, formas geométricas, personagens simples, ícones).
4. Chame window.__render(0) no fim do script, para a primeira tela já aparecer.
5. Os dados do vídeo (cenas e legendas) devem ficar num objeto DATA dentro do script, copiados do que eu enviar.

DIREÇÃO DE ARTE:
- Siga o guia de estilo à risca: paleta, tipografia, composição, ritmo, transições e jeito das legendas.
- Cada cena tem um visual próprio que ilustra o que está sendo narrado (não repita o mesmo fundo parado o vídeo todo).
- Movimento constante e suave (câmera lenta, parallax, partículas, elementos entrando), cortes/transições nas trocas de cena.
- As legendas aparecem EXATAMENTE nos tempos enviados, grandes e legíveis no celular, dentro da área segura
  (longe das bordas e, em vídeo vertical, fora dos 15% de baixo, onde fica a interface do YouTube).
- Texto em português correto. Não escreva nada que não esteja no roteiro, exceto palavras-chave curtas de destaque.
- Sem logotipos ou marcas de terceiros.`;
}

function userPrompt({ style, molde, title, scenes, captions, duration, W, H }) {
  return `GUIA DE ESTILO: ${style.name}
${style.guide}

VÍDEO
Título: ${title}
Canal: ${molde.name} — nicho: ${molde.niche || "geral"}
Formato: ${W}x${H} (${W < H ? "vertical, Short" : "horizontal"}), duração total ${duration.toFixed(2)} s

CENAS (tempos em segundos; "visual" é uma sugestão do que mostrar):
${JSON.stringify(scenes, null, 1)}

LEGENDAS (mostre cada uma exatamente entre start e end):
${JSON.stringify(captions)}

Responda com o JSON { "html": "<documento completo>" }.`;
}

function client() {
  return new Anthropic({ apiKey: config.get("ANTHROPIC_API_KEY") });
}

async function ask(messages, W, H) {
  const stream = client().beta.messages.stream({
    model: MODEL,
    max_tokens: 64000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "high", format: { type: "json_schema", schema: SCHEMA } },
    system: systemPrompt(W, H),
    messages,
  });
  const msg = await stream.finalMessage();
  if (msg.stop_reason === "refusal") throw new Error("O Claude recusou criar esta animação.");
  if (msg.stop_reason === "max_tokens") throw new Error("A animação ficou grande demais.");
  const text = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  return { html: JSON.parse(text).html, content: msg.content };
}

/**
 * Gera a animação e testa. Se der erro, pede uma correção ao Claude.
 * @returns {Promise<string>} HTML aprovado no teste
 */
export async function createAnimation({ style, molde, title, scenes, captions, duration, W, H, log }) {
  const first = userPrompt({ style, molde, title, scenes, captions, duration, W, H });
  const messages = [{ role: "user", content: first }];
  log?.(`Claude criando a animação no estilo "${style.name}"…`);
  let { html, content } = await ask(messages, W, H);
  let errors = await checkAnimation(html, { W, H, duration });
  if (!errors.length) return html;

  log?.(`Animação com erro, pedindo correção: ${errors[0]}`);
  messages.push({ role: "assistant", content });
  messages.push({
    role: "user",
    content: `Testei a animação e deu estes erros:\n- ${errors.join("\n- ")}\n\nCorrija e devolva o documento completo, mantendo o estilo.`,
  });
  ({ html } = await ask(messages, W, H));
  errors = await checkAnimation(html, { W, H, duration });
  if (errors.length) throw new Error("A animação continuou com erro: " + errors[0]);
  return html;
}

/** Divide a narração de cada cena em legendas curtas com tempos proporcionais. */
export function buildCaptions(scenes, wordsPer = 3) {
  const out = [];
  for (const s of scenes) {
    const words = s.narration.split(/\s+/).filter(Boolean);
    const chunks = [];
    for (let i = 0; i < words.length; i += wordsPer) chunks.push(words.slice(i, i + wordsPer).join(" "));
    const total = chunks.reduce((a, c) => a + c.length + 2, 0);
    let t = s.start;
    for (const c of chunks) {
      const d = ((c.length + 2) / total) * (s.end - s.start);
      out.push({ start: +t.toFixed(2), end: +(t + d).toFixed(2), text: c });
      t += d;
    }
  }
  return out;
}
