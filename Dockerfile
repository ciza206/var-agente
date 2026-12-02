FROM node:22-bookworm-slim

# Chromium (grava as animações), Python (yt-dlp) e fontes para os vídeos
RUN apt-get update && apt-get install -y --no-install-recommends \
      chromium fonts-noto-core fonts-noto-color-emoji fonts-dejavu-core python3 ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*
# yt-dlp: baixa o vídeo de referência para aprender estilos
RUN curl -fsSL https://github.com/yt-dlp/yt-dlp/releases/download/2026.11.23/yt-dlp -o /usr/local/bin/yt-dlp \
    && chmod +x /usr/local/bin/yt-dlp

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
ENV PORT=3000 DATA_DIR=/data CHROMIUM_PATH=/usr/bin/chromium
VOLUME /data
EXPOSE 3000
CMD ["node", "src/server.js"]
