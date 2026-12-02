# Var Agente

Site para gerenciar canais do YouTube no automático. Abre no PC e no celular.

1. **Ideias**: busca vídeos de um nicho que tiveram muito mais views que a média do próprio canal.
2. **Moldes**: guarda o jeito de cada canal (nicho, público, tom, voz, estilo de edição, formato).
3. **Produzir**: gera roteiro (Claude), narração, edição com legendas, thumbnail, título, descrição e tags. Produz vários de uma vez.
4. **Upload**: assiste, ajusta os textos e publica ou agenda no YouTube. Também pode postar sozinho ao terminar.
5. **Painel**: inscritos, views, horas assistidas e receita de cada canal conectado.
6. **Estilos animados pelo Claude**: 14 estilos prontos (Dinâmico, Documentário Noir, Colagem, Pixel RPG, Cartoon 1930,
   Terminal, Aurora Glass, Livro pop-up, Keynote, Backrooms, Neon Synthwave, Quadro a quadro, 3D Isométrico, Sticker).
   Para cada vídeo, o Claude programa uma animação (HTML/CSS/SVG/Canvas) no estilo escolhido; o servidor grava quadro a quadro
   com o Chromium e junta com a narração. Se a animação falhar, o vídeo sai no modo clássico.
   **Aprender estilo:** cole o link de um vídeo de referência (YouTube, TikTok, Instagram…) ou envie o arquivo; o sistema tira
   16 quadros e o Claude escreve um guia de estilo novo. Respeite os direitos de quem fez o vídeo: use como referência de estilo, não copie.
7. **Piloto automático** (por molde): a cada 10 minutos confere os próximos horários de postagem (até 36h à frente).
   Para cada horário sem vídeo, busca ideias novas do nicho (nunca repete e ignora as fracas), produz e agenda no canal.
   Basta ligar no molde, escolher o canal e os horários (ex: `09:00, 15:00, 21:00`).

Estilos de edição: Dinâmico, Keynote, Terminal ASCII, Cartoon 1930, Pixel RPG, Aurora glass, Backrooms e Sticker.
Formatos: Shorts (1080x1920) e vídeos longos (1920x1080).

## Rodar no seu computador

Precisa do [Node.js 20 ou mais novo](https://nodejs.org/).

```bash
npm install
npm start
```

Abra http://localhost:3000. No primeiro acesso você cria a senha.
Para abrir no celular na mesma rede Wi‑Fi, use o IP do computador, por exemplo `http://192.168.0.10:3000`.

## Publicar na internet (abrir de qualquer lugar)

Qualquer serviço que rode Node.js ou Docker com disco persistente serve (Railway, Render, Fly.io, uma VPS…).
Há um `Dockerfile` pronto (já instala Chromium, yt-dlp e fontes). Guarde a pasta `/data` num volume persistente: ali ficam vídeos, moldes, canais e chaves.

Variáveis de ambiente úteis (opcionais, também dá para preencher pela aba Config):

| Variável | Para quê |
|---|---|
| `APP_PASSWORD` | Senha fixa de acesso |
| `ANTHROPIC_API_KEY` | Roteiros com o Claude |
| `YOUTUBE_API_KEY` | Buscar ideias reais |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Conectar canais, postar e ver o painel |
| `PEXELS_API_KEY` | Fotos de fundo grátis |
| `ELEVENLABS_API_KEY` | Voz premium (opcional) |
| `PUBLIC_URL` | Endereço público do site, ex: `https://meusite.com` |
| `DATA_DIR` | Pasta dos dados (padrão: `./data`) |

## Chaves (sem elas o site funciona em modo demonstração)

- **Claude**: crie em console.anthropic.com → API Keys.
- **YouTube Data API**: no Google Cloud, ative "YouTube Data API v3" e crie uma chave de API.
- **Conectar canais**: no Google Cloud, ative também "YouTube Analytics API", configure a tela de consentimento OAuth
  e crie um "ID do cliente OAuth" do tipo Aplicativo da Web. Em "URIs de redirecionamento autorizados", use o endereço
  mostrado na aba Config (termina em `/auth/google/callback`).
  Enquanto o app do Google estiver em modo "Teste", adicione seu e-mail como usuário de teste.
- **Voz**: por padrão usa as vozes neurais gratuitas do Edge TTS, sem chave.

## Limites do YouTube que valem para qualquer ferramenta

- **Vídeos privados no início:** apps do Google Cloud que ainda não passaram pela auditoria da YouTube API
  têm todo upload travado como privado. Peça a auditoria (formulário "YouTube API Services - Audit and Quota Extension").
  Até lá, o vídeo é enviado e você troca para público no YouTube Studio.
- **Cota diária:** a cota grátis (10.000 unidades/dia) dá para uns 6 uploads por dia somando todos os canais.
  O mesmo formulário da auditoria serve para pedir mais cota.

## Boas práticas para não perder a monetização

O YouTube desmonetiza conteúdo repetitivo ou produzido em massa sem valor. Use as ideias como inspiração de tema
(o roteiro gerado é original), revise antes de postar, varie os formatos e não reenvie vídeos de outros canais.
