<p align="center">
  <img src="docs/assets/banner.png" alt="DiscordEarsBot — Real-Time Voice Transcription for Discord" width="100%" />
</p>

<p align="center">
  <strong>Real-time Discord voice-channel transcription with DAVE E2EE.</strong><br />
  Run fully offline with Vosk or Faster-Whisper, or plug in Wit.ai / Google Cloud STT.<br />
  Self-hosted, Node 22.12+, and Docker-ready.
</p>

<p align="center">
  <a href="https://github.com/inevolin/DiscordEarsBot/actions/workflows/ci.yml"><img src="https://github.com/inevolin/DiscordEarsBot/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
  <img src="https://img.shields.io/badge/Node-22.12%2B-339933?style=for-the-badge&logo=node.js&logoColor=white" alt="Node 22.12+" />
  <img src="https://img.shields.io/badge/discord.js-v14-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="discord.js v14" />
  <img src="https://img.shields.io/badge/DAVE-E2EE-6f42c1?style=for-the-badge" alt="DAVE E2EE" />
  <img src="https://img.shields.io/badge/STT-4%20Engines-f59e0b?style=for-the-badge" alt="4 STT Engines" />
  <img src="https://img.shields.io/badge/Docker-Ready-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker Ready" />
  <img src="https://img.shields.io/badge/License-MIT-3b82f6?style=for-the-badge" alt="MIT License" />
  <a href="https://github.com/inevolin/DiscordEarsBot/stargazers"><img src="https://img.shields.io/github/stars/inevolin/DiscordEarsBot?style=for-the-badge&logo=github&color=eab308" alt="GitHub stars" /></a>
</p>

<p align="center">
  <a href="#-see-it-in-action">Demo</a> ·
  <a href="#-highlights">Features</a> ·
  <a href="#-speech-to-text-engines">STT Engines</a> ·
  <a href="#-quick-start">Quick Start</a> ·
  <a href="#-commands">Commands</a> ·
  <a href="#-how-it-works">Architecture</a> ·
  <a href="#-docker">Docker</a> ·
  <a href="#-testing">Testing</a>
</p>

DiscordEarsBot joins a voice channel, listens to each speaker separately, and posts searchable captions into a text channel as `username: transcript`. Deaf and hard-of-hearing members can follow the conversation live, then search the history later.

---

## 🎬 See It in Action

<p align="center">
  <img src="docs/assets/demo.gif" alt="DiscordEarsBot live captions demo: *join, speech, Vosk transcript, *status, *leave" width="860" />
</p>

<p align="center">
  <sub>Type <code>*join</code> from a voice channel. Captions land in the text channel as people speak. <code>*status</code> reports the engine, language, and a self-test.</sub><br />
  <a href="docs/assets/demo.mp4">🔊 Watch / download the 720p demo video with audio (MP4)</a>
</p>

---

## ✨ Highlights

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>🔐 DAVE E2EE Native</strong><br />
      Joins modern Discord voice with <code>@discordjs/voice</code> 0.19 and <code>@snazzah/davey</code>. The bot connects muted and undeafened so it can receive audio.
    </td>
    <td width="50%" valign="top">
      <strong>🛡️ 100% Offline Privacy Option</strong><br />
      Vosk (default) and Faster-Whisper run locally. No API keys, and no audio leaves the machine.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>🎙️ Multi-Speaker Real-Time Pipeline</strong><br />
      Each speaker is subscribed the instant Discord reports speech, so opening words stay intact. Overlapping talk is captioned per user.
    </td>
    <td width="50%" valign="top">
      <strong>🐳 Drop-In Docker &amp; Compose</strong><br />
      Build the image from this repo and start with one Compose command. The container does not pull a third-party bot image.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>🧪 43 Automated Tests + Live Discord E2E</strong><br />
      Offline suite covers Opus, PCM conversion, segmentation, Vosk, and command handling. CI runs Node 22, Node 24, and a Docker build. Optional two-bot live E2E talks to real Discord.
    </td>
    <td width="50%" valign="top">
      <strong>📦 Clean, Zero-Bloat Codebase</strong><br />
      MIT licensed. No telemetry and no promo links. Environment variables override <code>settings.json</code>.
    </td>
  </tr>
</table>

---

## 🧠 Speech-to-Text Engines

Set `SPEECH_METHOD` to `vosk` (default), `whisper`, `witai`, or `google`.

| Engine | Cost | Privacy | Setup | Languages | Best for |
| --- | --- | --- | --- | --- | --- |
| **Vosk** (default) | Free | Local | Works out of the box with `vosk_models/en` | One model folder per language (`vosk_models/<code>`) | Instant offline captions, no extra runtime |
| **Faster-Whisper** | Free | Local | Python 3.9+, `pip install -r requirements.txt` | Whisper language codes via `SPEECH_LANG` / `*lang` | Highest local accuracy |
| **Wit.ai** | Free, rate-limited | Cloud (Meta) | Server token in `WITAI_TOK` | ISO 639-1 via `*lang` or the Wit.ai app | Lightweight cloud STT |
| **Google Cloud STT** | Paid | Cloud (Google) | Service-account JSON via `GOOGLE_APPLICATION_CREDENTIALS` | BCP-47 tags such as `en-US`, `de-DE` | Production cloud accuracy |

### Vosk (default, offline)

The repository ships the compact English model at `vosk_models/en`.

For another language, download a model from [alphacephei.com/vosk/models](https://alphacephei.com/vosk/models), unpack it to `vosk_models/<code>` (for example `vosk_models/de`), then run `*lang de` or start with `SPEECH_LANG=de`.

### Faster-Whisper (optional, local)

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
export SPEECH_METHOD=whisper
export WHISPER_MODEL=base   # tiny, base, small, medium, ...
npm start
```

The first start downloads the model into the Hugging Face cache. `*lang de` switches the Whisper language. Override the interpreter with `WHISPER_PYTHON` if `.venv/bin/python` is not the one you want.

### Wit.ai

1. Create an app at [wit.ai](https://wit.ai/) and copy the **Server Access Token**.
2. Set `SPEECH_METHOD=witai` and `WITAI_TOK=...`.
3. Change language with `*lang de` (ISO 639-1) or in the Wit.ai app settings.

Wit.ai may return several JSON objects in one response. The bot parses concatenated payloads and keeps the final transcription. Requests are throttled to one per second.

### Google Cloud Speech

1. Enable the [Speech-to-Text API](https://console.cloud.google.com/apis/library/speech.googleapis.com).
2. Create a service account key and download the JSON file.
3. Point the bot at that file:

```bash
export SPEECH_METHOD=google
export GOOGLE_APPLICATION_CREDENTIALS=/absolute/path/to/service-account.json
export SPEECH_LANG=de-DE
```

`gspeech_key.json` in the bot directory is still accepted for older setups. Missing or malformed credentials fail at startup with a clear error. Short codes such as `de` expand to `de-DE` for Google.

---

## ⚡ Quick Start

### A. Local Node 22.12+

**1. Create the Discord application**

1. Open the [Discord Developer Portal](https://discord.com/developers/applications) and create an application.
2. Add a bot user and copy the token.
3. Enable the **Message Content Intent** privileged gateway intent. The bot reads `*join` / `*leave` from message text. Server Members Intent is unused.
4. Invite the bot with the `bot` scope and permissions integer `3148800`: **View Channels**, **Send Messages**, **Connect**, and **Speak**.

```
https://discord.com/oauth2/authorize?client_id=YOUR_CLIENT_ID&permissions=3148800&scope=bot
```

**2. Install and configure**

```bash
git clone https://github.com/inevolin/DiscordEarsBot.git
cd DiscordEarsBot
npm ci
cp settings-sample.json settings.json
```

Put the bot token in `settings.json`, or export it:

```bash
export DISCORD_TOK="your-bot-token"
export SPEECH_METHOD="vosk"   # default; also: whisper, witai, google
export SPEECH_LANG="en-US"    # de-DE, en, de, ...
```

Native modules (`@discordjs/opus`, Vosk / `ffi-napi`) compile or fetch during `npm ci`. If prebuilds are unavailable, install `python3`, `make`, `g++`, and `libffi-dev`.

**3. Run**

```bash
npm start
```

Join a voice channel, then in a text channel:

```
*join
```

Speak, wait for the caption, then `*leave` when you are done.

### B. Docker Compose

```bash
cp .env.example .env   # then edit DISCORD_TOK
docker compose up --build -d
```

See [Docker](#-docker) for a plain `docker build` / `docker run` flow and Compose environment keys.

---

## 💬 Commands

Prefix is `*`. Commands work in guild text channels.

| Command | What it does |
| --- | --- |
| `*join` | Join your current voice channel and start captioning |
| `*leave` | Leave the voice channel |
| `*status` | Show engine, language, RAM, voice state, and a short self-test |
| `*lang <code>` | Show or set the speech language (`en`, `de`, `de-DE`, `en-US`, ...) |
| `*help` | List the commands above |
| `*hello` | Connectivity check (`hello back =)`) |

If you type `*join` without being in a voice channel, the bot replies with an error. If it is already connected in that guild, it replies `Already connected`.

<details>
<summary><strong>Environment variables and <code>settings.json</code></strong></summary>

Environment variables override `settings.json`. Copy `settings-sample.json` to `settings.json` for local runs, or `.env.example` to `.env` for Compose.

| Variable | Default | Purpose |
| --- | --- | --- |
| `DISCORD_TOK` | — | Bot token (required) |
| `SPEECH_METHOD` | `vosk` | `vosk`, `whisper`, `witai`, or `google` |
| `SPEECH_LANG` | `en-US` | Language for the selected engine |
| `WITAI_TOK` | — | Required when `SPEECH_METHOD=witai` |
| `WITAI_API_URL` | `https://api.wit.ai/speech` | Wit.ai speech endpoint override |
| `GOOGLE_APPLICATION_CREDENTIALS` | `./gspeech_key.json` | Google service-account JSON path |
| `GSPEECH_KEY` | — | Alternate Google credentials path |
| `WHISPER_MODEL` | `base` | faster-whisper model name |
| `WHISPER_PYTHON` | `.venv/bin/python` or `python3` | Interpreter for the Whisper worker |
| `WHISPER_THREADS` | `3` | CPU threads for the Faster-Whisper worker |
| `IGNORE_BOT_AUDIO` | `true` | Skip audio from other bots |
| `SILENCE_MS` | `600` | Silence that ends an utterance |
| `DEBUG` | unset | Discord.js debug logging |

`settings-sample.json` includes `DISCORD_TOK`, `WITAI_TOK`, `SPEECH_METHOD`, `SPEECH_LANG`, `GOOGLE_APPLICATION_CREDENTIALS`, and `IGNORE_BOT_AUDIO`.

Cloud engines skip clips shorter than 1 s or longer than 19 s. Every engine skips clips shorter than ~0.35 s.

</details>

---

## 🏗️ How It Works

```mermaid
flowchart LR
    A["Discord Voice Channel<br/>DAVE E2EE"] --> B["@discordjs/voice<br/>+ @snazzah/davey"]
    B --> C["Opus → 48 kHz stereo PCM"]
    C --> D["16 kHz Mono PCM"]
    D --> E["Vosk / Faster-Whisper<br/>Wit.ai / Google STT"]
    E --> F["Live Captions<br/>in #text-channel"]

    classDef discord fill:#5865F2,stroke:#3c45a5,color:#ffffff
    classDef voice fill:#7c3aed,stroke:#5b21b6,color:#ffffff
    classDef pcm fill:#0ea5e9,stroke:#0369a1,color:#ffffff
    classDef stt fill:#f59e0b,stroke:#b45309,color:#111827
    classDef out fill:#10b981,stroke:#047857,color:#ffffff

    class A discord
    class B voice
    class C,D pcm
    class E stt
    class F out
```

1. `@discordjs/voice` 0.19 joins with DAVE end-to-end encryption (`@snazzah/davey`).
2. The receiver subscribes as soon as `speaking` starts, so the first Opus packets are kept. Duplicate start events are ignored, and bot audio is skipped by default.
3. Each speaker's Opus packets decode independently. Corrupt packets are dropped.
4. PCM converts from Discord's 48 kHz stereo 16-bit format to 16 kHz mono 16-bit for speech engines.
5. About 600 ms of silence ends an utterance (`SILENCE_MS`).
6. The selected engine returns text, which is posted as `username: transcript`.

---

## 🐳 Docker

The image is built locally from this repository (`FROM node:22-bookworm-slim`). Default engine is Vosk with `SPEECH_LANG=en-US`.

```bash
docker build -t discord-ears-bot .
docker run --rm -e DISCORD_TOK="$DISCORD_TOK" -e SPEECH_METHOD=vosk discord-ears-bot
```

Compose reads `.env` and currently forwards:

| Compose key | Default |
| --- | --- |
| `DISCORD_TOK` | empty |
| `SPEECH_METHOD` | `vosk` |
| `SPEECH_LANG` | `en-US` |
| `WITAI_TOK` | empty |
| `GOOGLE_APPLICATION_CREDENTIALS` | empty |
| `IGNORE_BOT_AUDIO` | `true` |

```bash
cp .env.example .env   # then edit DISCORD_TOK
docker compose up --build -d
```

For Google Cloud STT, mount the service-account JSON into the container and set `GOOGLE_APPLICATION_CREDENTIALS` to that in-container path. Faster-Whisper needs a Python environment with `requirements.txt`; the default image is aimed at Vosk.

### PM2

```bash
npm ci
npx pm2 start ecosystem.config.js
npx pm2 save
```

Keep the process on Node 22.12+.

---

## 🧪 Testing

### Offline suite — `npm test`

```bash
npm test
```

43 tests. No Discord token required. The suite:

- Round-trips 48 kHz stereo 20 ms Opus frames, the same packet size Discord uses
- Checks the 16 kHz mono conversion for length, sample format, and amplitude
- Segments concurrent speakers, duplicate start events, silence cutoffs, and corrupt packets
- Runs **real Vosk** against `vosk_models/en` and asserts keywords from spoken fixtures
- Mocks Wit.ai and Google locally, including concatenated JSON, already-parsed JSON, rate limiting, language codes, and bad credentials
- Drives `*join`, `*leave`, `*help`, `*lang`, and `*status` through a fake Discord client and voice receiver
- Starts the process without `DISCORD_TOK` and expects a clear validation error

Spoken fixtures live in `tests/fixtures/` and can be regenerated with `espeak-ng` and `ffmpeg`:

```bash
npm run generate-fixtures
```

CI (`.github/workflows/ci.yml`) runs `npm ci` and `npm test` on Node 22 and Node 24, then builds the Docker image.

### Live Discord E2E — `npm run test:live`

Optional. Needs `ffmpeg` on `PATH` because the player bot uses it to decode and stream the WAV fixture. Isolated two-bot setup:

| Variable | Role |
| --- | --- |
| `DISCORD_TEST_TOKEN` | DiscordEarsBot token |
| `DISCORD_PLAYER_TOKEN` | Second bot that plays the fixture |
| `DISCORD_TEST_GUILD_ID` | Throwaway guild |
| `DISCORD_TEST_VOICE_CHANNEL_ID` | Voice channel both bots join |
| `DISCORD_TEST_TEXT_CHANNEL_ID` | Text channel for commands and captions |

```bash
export DISCORD_TEST_TOKEN=...
export DISCORD_PLAYER_TOKEN=...
export DISCORD_TEST_GUILD_ID=...
export DISCORD_TEST_VOICE_CHANNEL_ID=...
export DISCORD_TEST_TEXT_CHANNEL_ID=...
npm run test:live
```

The player bot streams `tests/fixtures/hello-world.wav` into the voice channel over real Discord + DAVE. DiscordEarsBot transcribes it and the test asserts that the full phrase `good morning everyone` was posted. The same run also sends `*help`, `*status`, `*lang`, `*lang en`, `*join`, and `*leave` and checks the replies. Both bots then disconnect.

In GitHub, run the **Live Discord E2E** workflow (`workflow_dispatch`) after adding those values as repository secrets.

---

## Troubleshooting

**Bot joins and never captions.** Confirm Message Content Intent is enabled, the bot is undeafened (`selfDeaf: false` is already set), and the speaker's voice activity ring is lighting up. Discord only sends audio while a user is speaking.

**DAVE / voice connection errors.** Use Node 22.12+ and `@discordjs/voice` 0.19.2 or newer. DAVE has been mandatory on Discord voice since early 2026.

**`npm ci` fails compiling `ffi-napi`.** Node 21.6+ cannot build the unmaintained `ffi-napi` package. This repo overrides it with `@napi-ffi/ffi-napi`. Install `python3`, `make`, `g++`, and `libffi-dev` if prebuilds are unavailable.

**Google `UNAUTHENTICATED` or `key must be a string`.** Set `GOOGLE_APPLICATION_CREDENTIALS` to a real service-account JSON file with `private_key` and `client_email`. The Google client is created only when `SPEECH_METHOD=google`.

**No transcripts from Vosk.** The bundled model is English. For German, install `vosk_models/de` and run `*lang de`. Very short clips under ~0.35 s are ignored.

**Wit.ai returns nothing.** Check `WITAI_TOK`, the app language, and the one-request-per-second throttle. Concatenated JSON is handled; HTTP errors are logged.

**Whisper worker exits immediately.** Install `requirements.txt` into `.venv` or set `WHISPER_PYTHON` to an interpreter that can `import faster_whisper`.

---

## Contributing

Issues and pull requests are welcome. Please keep tests green (`npm test`) and match existing command, config, and audio-pipeline behavior unless the change is intentional.

Original bot and accessibility mission: [Ilya Nevolin](https://github.com/inevolin) / [healzer](https://github.com/healzer). Modern Discord voice, DAVE, audio conversion, Whisper worker, and `*status`: [ScarVite](https://github.com/ScarVite) ([PR #14](https://github.com/inevolin/DiscordEarsBot/pull/14)). Wit.ai concatenated JSON parsing: [DoubleThoughtTheProgrammer](https://github.com/DoubleThoughtTheProgrammer) ([PR #10](https://github.com/inevolin/DiscordEarsBot/pull/10)). Additional Wit.ai parsing notes from [PR #2](https://github.com/inevolin/DiscordEarsBot/pull/2) and [PR #12](https://github.com/inevolin/DiscordEarsBot/pull/12). discord.js 13 migration groundwork: [NVedsted](https://github.com/NVedsted) ([PR #9](https://github.com/inevolin/DiscordEarsBot/pull/9)).

## License

[MIT](LICENSE)

<p align="center">
  <sub>Self-hosted live captions for Discord voice. Invite the bot, type <code>*join</code>, and read along.</sub>
</p>
