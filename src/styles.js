// Estilos do motor "Animado pelo Claude": 14 prontos + os aprendidos de vídeos de referência.
import * as store from "./store.js";

export const BUILTIN = [
  {
    key: "dinamico", name: "Dinâmico", swatch: ["#111111", "#ffd400", "#ffffff"],
    desc: "Tipografia cinética, cortes rápidos, destaque amarelo. O clássico dos Shorts virais.",
    guide: `Fundo escuro quase preto com formas geométricas grandes entrando e saindo. Tipografia: Inter 900 ou Archivo Black, palavras-chave GIGANTES ocupando a tela.
Paleta: preto #111, branco, amarelo #FFD400 para destaques, um toque de vermelho #FF3B3B. Movimento: zoom rápido (punch-in) a cada frase, tremidinha de câmera nos impactos, setas e círculos desenhando em volta de palavras.
Transições: corte seco com flash branco de 2 quadros ou deslize rápido. Legendas: 2 a 3 palavras por vez, centro da tela, caixa alta, contorno preto grosso, a palavra mais importante em amarelo, com "pop" de escala ao entrar. Ritmo frenético.`,
  },
  {
    key: "noir", name: "Documentário Noir", swatch: ["#0a0a0a", "#d9d2c3", "#8a1c1c"],
    desc: "Preto e branco de arquivo, granulado de filme, letras de máquina de escrever.",
    guide: `Visual de documentário investigativo antigo. Tudo em preto, cinza e bege envelhecido; um vermelho sangue #8A1C1C só para marcar datas e pistas.
Ilustre com silhuetas, mapas desenhados em linhas, recortes de jornal (retângulos com colunas de linhas cinzas), fotos "polaroid" com formas simples, fita adesiva, marcações a caneta vermelha.
Efeitos: granulado de filme (pontos aleatórios com semente que mudam por quadro), vinheta forte, arranhões verticais finos, leve tremor de projetor. Câmera em movimento lento (Ken Burns).
Fontes: Special Elite ou Courier Prime para textos de arquivo; Playfair Display para títulos. Legendas embaixo do centro, em caixa com fundo preto 70%, texto bege, aparecendo como máquina de escrever (letra por letra conforme o tempo da legenda).`,
  },
  {
    key: "colagem", name: "Colagem", swatch: ["#f2ead8", "#e4572e", "#2e4057"],
    desc: "Recortes de papel, bordas rasgadas, meio-tom de revista.",
    guide: `Estética de colagem de revista. Fundo de papel cor creme com textura (pontinhos). Elementos como recortes de papel com borda branca irregular e sombra leve, levemente inclinados.
Paleta: creme #F2EAD8, laranja #E4572E, azul petróleo #2E4057, amarelo mostarda #F3A712, preto. Padrões de meio-tom (bolinhas) e listras.
Movimento: recortes entram "colando" (escala 1.1 → 1 com leve rotação), pequenas oscilações como papel ao vento, fita adesiva nas pontas. Transições: rasgo de papel atravessando a tela.
Fonte: Bebas Neue e letras recortadas (cada letra numa caixinha de cor diferente, estilo bilhete de sequestro) para palavras-chave. Legendas em faixa de papel branco rasgado, texto preto.`,
  },
  {
    key: "pixel", name: "Pixel RPG", swatch: ["#1b1b3a", "#693668", "#ffd166"],
    desc: "Cenários em pixel art de jogo antigo e caixa de diálogo.",
    guide: `Tudo em pixel art: desenhe em Canvas com image-smoothing desligado numa resolução baixa (ex.: 180x320) e amplie, ou use retângulos alinhados a uma grade de 6px.
Cenários de RPG 16 bits: céu em faixas de cor, montanhas, árvores, castelos, masmorras, personagens de 16x16 que andam (troca de quadro a cada 0,2 s).
Paleta limitada: #1B1B3A, #693668, #A74482, #F84AA7, #FF3367, #FFD166, #06D6A0, #118AB2. Fonte: Press Start 2P.
Legendas numa caixa de diálogo de RPG embaixo (borda dupla branca, fundo azul escuro), texto aparecendo letra a letra, com setinha piscando no canto. Transições: tela escurecendo em blocos (mosaico).`,
  },
  {
    key: "cartoon1930", name: "Cartoon 1930", swatch: ["#e8dcc0", "#2b2016", "#a33b20"],
    desc: "Desenho animado antigo: personagens de borracha, sépia e projetor tremendo.",
    guide: `Animação de 1930 (estilo "rubber hose"): personagens com braços de mangueira, luvas brancas, olhos de "torta", tudo balançando no ritmo.
Paleta sépia: papel #E8DCC0, tinta #2B2016, detalhes em vermelho desbotado #A33B20. Contornos grossos pretos.
Efeitos de filme antigo: tremor do quadro, poeira e fios de cabelo, flicker de brilho, vinheta circular (íris) abrindo e fechando nas transições.
Movimento em "boil" (contornos tremendo levemente a cada 2 quadros). Fonte: Rye ou Limelight para títulos, como cartela de cinema mudo. Legendas em cartela ornamentada na parte de baixo.`,
  },
  {
    key: "terminal", name: "Terminal", swatch: ["#000000", "#33ff66", "#0a2f14"],
    desc: "Tela de hacker: fósforo verde, arte ASCII e texto sendo digitado.",
    guide: `Tela de terminal antigo com fósforo verde #33FF66 sobre preto, brilho (text-shadow verde), linhas de varredura horizontais e leve curvatura/vinheta de monitor CRT.
Ilustre cada cena com ARTE ASCII montada com caracteres (mapas, rostos, objetos, gráficos de barras de texto) e com "logs" e comandos rolando.
Fonte: JetBrains Mono ou VT323. Texto sempre sendo digitado com cursor bloco piscando (piscar calculado por t).
Transições: tela "limpando" com ruído de caracteres aleatórios (semente fixa). Legendas: linha de prompt "> " no centro da tela, digitada no tempo da legenda.`,
  },
  {
    key: "aurora", name: "Aurora Glass", swatch: ["#0f0c29", "#7f00ff", "#00e0b0"],
    desc: "Painéis de vidro sobre gradientes de aurora. Moderno e tecnológico.",
    guide: `Fundo com gradientes de aurora (roxo #7F00FF, azul #302B63, verde-água #00E0B0) em movimento lento e orgânico.
Informações em cartões de vidro fosco (fundo branco 10%, borda branca 25%, cantos 40px, backdrop-filter blur), com ícones de linha desenhados em SVG, gráficos e números grandes.
Fonte: Sora ou Manrope. Movimento suave e elegante, com springs (leve passar do ponto e voltar). Transições: cartões deslizando em profundidade (escala + desfoque).
Legendas: pílula de vidro no terço inferior, texto branco 600.`,
  },
  {
    key: "popup", name: "Livro pop-up", swatch: ["#fdf6e3", "#2a9d8f", "#e76f51"],
    desc: "Camadas de papel que se levantam como um livro infantil.",
    guide: `Cenas montadas como livro pop-up: várias camadas de papel recortado (montanhas, prédios, árvores, personagens) que se levantam do "chão" da página com dobra visível, em profundidade, com sombra entre camadas.
Paleta suave de papel: creme #FDF6E3, verde-azulado #2A9D8F, amarelo #E9C46A, laranja #F4A261, coral #E76F51.
Movimento: camadas surgem girando no eixo X (de deitadas para em pé) em sequência, parallax lento. Transições: virar de página.
Fonte: Fredoka ou Baloo 2. Legendas em etiqueta de papel presa com alfinete, texto marrom escuro.`,
  },
  {
    key: "keynote", name: "Keynote", swatch: ["#ffffff", "#111111", "#0071e3"],
    desc: "Apresentação minimalista: números enormes, muito espaço em branco.",
    guide: `Estilo apresentação de lançamento: fundo branco ou preto puro, MUITO espaço vazio, um único elemento por vez.
Números e palavras-chave enormes (Inter 800, tracking negativo), dados viram gráficos limpos que se desenham (barras crescendo, linhas sendo traçadas, contadores subindo).
Paleta: branco, preto #111, cinza #86868B, um azul #0071E3 de destaque. Ícones de linha fina em SVG.
Movimento preciso e lento, sem exageros; transições por fade e leve deslocamento. Legendas pequenas e discretas em cinza, embaixo, frase inteira.`,
  },
  {
    key: "backrooms", name: "Backrooms", swatch: ["#c9b458", "#6b5f2a", "#1a1708"],
    desc: "Corredores amarelos vazios, VHS e clima de mistério.",
    guide: `Ambiente liminar: corredores e salas vazias em perspectiva com paredes amarelo-mostarda (#C9B458), carpete marrom, luzes fluorescentes no teto piscando.
Desenhe a perspectiva com polígonos em Canvas (ponto de fuga central) e faça a câmera avançar lentamente pelo corredor.
Efeitos de VHS: faixa de distorção rolando, aberração cromática (cópias vermelha/azul deslocadas), ruído, data/hora "REC" no canto, leve desfoque.
Paleta dessaturada amarela e marrom, sombras quase pretas. Fonte: VT323 para o texto de câmera e Inter para legendas.
Legendas: texto branco com sombra, ligeiramente tremido, no terço inferior. Sustos sutis (uma silhueta aparece ao fundo por alguns quadros).`,
  },
  {
    key: "synthwave", name: "Neon Synthwave", swatch: ["#120458", "#ff2a6d", "#05d9e8"],
    desc: "Grade neon, sol de anos 80 e brilho magenta e ciano.",
    guide: `Estética retrô anos 80: grade em perspectiva no chão se movendo para frente, sol listrado no horizonte, montanhas em wireframe, estrelas.
Paleta: roxo escuro #120458, magenta #FF2A6D, ciano #05D9E8, amarelo #FFD319. Tudo com brilho (glow) neon.
Fonte: Monoton ou Orbitron para títulos, Inter para legendas. Elementos e ícones em linhas neon que se desenham.
Transições: varredura de linhas de TV e glitch rápido. Legendas com contorno neon ciano e brilho.`,
  },
  {
    key: "quadroaquadro", name: "Quadro a quadro", swatch: ["#fbfaf5", "#1d1d1d", "#ff5a36"],
    desc: "Desenho à mão em papel, traço tremendo como animação tradicional.",
    guide: `Parece desenhado à mão em papel: fundo de folha branca com textura e linhas de caderno, traços pretos irregulares (desenhe linhas com pequenos desvios aleatórios de semente fixa).
Animação "em 2s": o desenho só muda a cada 2 quadros e os traços "fervem" (variam um pouquinho a cada troca), como animação tradicional.
Personagens e objetos em rabisco simples; elementos se desenham traço a traço (stroke-dashoffset em SVG calculado por t). Um laranja #FF5A36 de marca-texto para destaques.
Fonte: Caveat ou Patrick Hand. Legendas escritas à mão no rodapé, sublinhadas a caneta.`,
  },
  {
    key: "isometrico", name: "3D Isométrico", swatch: ["#e8eefc", "#4361ee", "#f72585"],
    desc: "Mundinhos em blocos isométricos com sombra, como maquete.",
    guide: `Cenas em perspectiva isométrica (ângulos de 30°): blocos, prédios, ilhas flutuantes e objetos montados com faces de 3 tons (topo claro, laterais média e escura) para parecer 3D.
Paleta: fundo azul bem claro #E8EEFC, azul #4361EE, roxo #7209B7, rosa #F72585, verde-água #4CC9F0, sombras projetadas suaves.
Movimento: a cena gira levemente ou a câmera faz órbita, peças caem e se encaixam com quique, pequenos personagens andam pelos blocos.
Fonte: Poppins 700. Legendas em placa branca arredondada com sombra, no terço inferior.`,
  },
  {
    key: "sticker", name: "Sticker", swatch: ["#fff3e2", "#ff6b6b", "#4ecdc4"],
    desc: "Adesivos coloridos com borda branca grossa, tudo quicando.",
    guide: `Tudo é adesivo: ilustrações planas fofas (emojis desenhados, objetos, personagens) com contorno branco grosso e sombra dura deslocada.
Fundo de cor sólida pastel que muda por cena (#FFF3E2, #E0F7F4, #FCE4EC) com padrão de pontinhos.
Paleta viva: coral #FF6B6B, turquesa #4ECDC4, amarelo #FFE66D, roxo #A06CD5. Movimento elástico: adesivos são "colados" com quique (escala 0 → 1.15 → 1) e balançam.
Fonte: Baloo 2 800. Legendas como adesivo também: texto colorido com contorno branco grosso, leve inclinação alternando para cada legenda.`,
  },
];

/** Cria os estilos prontos na primeira vez (e completa se faltar algum). */
export function seed() {
  // aprendizados interrompidos por reinício do servidor viram erro (dá para tentar de novo)
  for (const e of store.all("estilos")) if (e.status === "aprendendo") store.update("estilos", e.id, { status: "erro", step: "Erro", error: "O servidor reiniciou durante o aprendizado. Tente de novo." });
  const existing = new Set(store.all("estilos").filter((e) => e.builtin).map((e) => e.key));
  for (const s of BUILTIN.slice().reverse()) {
    if (!existing.has(s.key)) store.insert("estilos", { ...s, builtin: true, status: "pronto" });
  }
}

export function list() {
  return store.all("estilos");
}

export function get(id) {
  return store.find("estilos", id);
}
