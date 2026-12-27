FROM node:22-bookworm-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        python3 \
        make \
        g++ \
        libffi-dev \
        ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY index.js ./
COPY src ./src
COPY vosk_models ./vosk_models
COPY whisper_worker.py requirements.txt settings-sample.json ./

ENV NODE_ENV=production
ENV SPEECH_METHOD=vosk
ENV SPEECH_LANG=en-US

CMD ["node", "index.js"]
