# DiscordEarsBot

Live captions for Discord voice channels. DiscordEarsBot joins a voice channel, listens to each speaker separately, and posts searchable transcripts into a text channel so deaf and hard-of-hearing members can follow the conversation in real time.

[![CI](https://github.com/inevolin/DiscordEarsBot/actions/workflows/ci.yml/badge.svg)](https://github.com/inevolin/DiscordEarsBot/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-%3E%3D22.12-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![discord.js](https://img.shields.io/badge/discord.js-v14-5865F2?logo=discord&logoColor=white)](https://discord.js.org/)
[![DAVE E2EE](https://img.shields.io/badge/DAVE-E2EE-6f42c1)](https://discord.com/blog/bringing-dave-to-all-discord-platforms)
[![STT](https://img.shields.io/badge/STT-Vosk%20%7C%20Whisper%20%7C%20Wit.ai%20%7C%20Google-orange)](#speech-engines)

## Why this bot exists

Voice chat is fast, overlapping, and invisible if you cannot hear it. DiscordEarsBot turns that audio into text:

- **Live captions** in the text channel while people are talking
- **Per-speaker transcripts**, so overlapping speech stays attributed
- **Searchable history** for later review
- **Offline-first default** with the bundled Vosk English model — no cloud account required

The bot is a Discord application you host yourself. Invite it to a server, type `*join` from a voice channel, and captions start appearing as `username: transcript`.

## Architecture

```mermaid
flowchart LR
    A[Discord voice channel] --> B[DAVE E2EE decrypt]
    B --> C[Opus 20 ms frames]
    C --> D[48 kHz stereo PCM]
    D --> E[16 kHz mono PCM]
    E --> F[Per-speaker utterance segmentation]
    F --> G{SPEECH_METHOD}
    G --> H[Vosk offline]
    G --> I[faster-whisper local]
    G --> J[Wit.ai cloud]
    G --> K[Google Cloud Speech]
    H --> L[Text channel captions]
    I --> L
    J --> L
    K --> L
```

1. `@discordjs/voice` 0.19 joins with DAVE end-to-end encryption (`@snazzah/davey`).
2. Each speaker's Opus packets are decoded independently. Corrupt packets are dropped instead of crashing the process.
3. PCM is converted from Discord's 48 kHz stereo 16-bit format to 16 kHz mono 16-bit for speech engines.
4. Silence of about 600 ms ends an utterance. Duplicate `speaking` start events are ignored, and bot audio is skipped by default.
5. The selected engine returns text, which is posted as `username: transcript`.

## Quickstart

### 1. Create the Discord application

1. Open the [Discord Developer Portal](https://discord.com/developers/applications) and create an application.
2. Add a bot user and copy the token.
3. Enable these **Privileged Gateway Intents**:
   - Server Members Intent is optional
   - **Message Content Intent** (required for `*join` / `*leave`)
4. Invite the bot with the `bot` scope and permissions integer `3148800`: **View Channels**, **Send Messages**, **Connect**, and **Speak**. The bot joins muted and undeafened so it can receive audio.

OAuth2 URL template:

```
https://discord.com/oauth2/authorize?client_id=YOUR_CLIENT_ID&permissions=3148800&scope=bot
```

### 2. Install and configure

Node.js **22.12 or newer** is required.

```bash
git clone https://github.com/inevolin/DiscordEarsBot.git
cd DiscordEarsBot
npm ci
cp settings-sample.json settings.json
```

Put the bot token in `settings.json` or export it:

```bash
export DISCORD_TOK="your-bot-token"
export SPEECH_METHOD="vosk"   # default; also: whisper, witai, google
export SPEECH_LANG="en-US"    # de-DE, en, de, ...
```

### 3. Run

```bash
npm start
```

Join a voice channel, then in a text channel:

```
*join
```

Speak, wait for the caption, then `*leave` when you are done.

## Speech engines

| Engine | `SPEECH_METHOD` | Where it runs | Accuracy | Setup |
| --- | --- | --- | --- | --- |
| **Vosk** (default) | `vosk` | Local Node.js | Good for clear speech | Works out of the box with `vosk_models/en` |
| **faster-whisper** | `whisper` | Local Python worker | Highest local accuracy | Python 3.9+, `pip install -r requirements.txt` |
| **Wit.ai** | `witai` | Meta cloud | Good, rate-limited | Free Wit.ai server token in `WITAI_TOK` |
| **Google Cloud Speech** | `google` | Google cloud | High, paid | Service-account JSON via `GOOGLE_APPLICATION_CREDENTIALS` |

### Vosk (default, offline)

The repository ships the compact English model at `vosk_models/en`. No Python, no API key.

For another language, download a model from [alphacephei.com/vosk/models](https://alphacephei.com/vosk/models), unpack it to `vosk_models/<code>` (for example `vosk_models/de`), then:

```
*lang de
```

or start the bot with `SPEECH_LANG=de`.

### faster-whisper (optional, local, higher accuracy)

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
export SPEECH_METHOD=whisper
export WHISPER_MODEL=base   # tiny, base, small, medium, ...
npm start
```

The first start downloads the model into the Hugging Face cache. `*lang de` switches the Whisper language.

### Wit.ai

1. Create an app at [wit.ai](https://wit.ai/) and copy the **Server Access Token**.
2. Set `SPEECH_METHOD=witai` and `WITAI_TOK=...`.
3. Change language with `*lang de` (ISO 639-1) or in the Wit.ai app settings.

Wit.ai may return several JSON objects in one response. The bot parses concatenated payloads and keeps the final transcription.

### Google Cloud Speech

1. Enable the [Speech-to-Text API](https://console.cloud.google.com/apis/library/speech.googleapis.com).
2. Create a service account key and download the JSON file.
3. Point the bot at that file:

```bash
export SPEECH_METHOD=google
export GOOGLE_APPLICATION_CREDENTIALS=/absolute/path/to/service-account.json
export SPEECH_LANG=de-DE
```

`gspeech_key.json` in the bot directory is still accepted for older setups. Missing or malformed credentials fail at startup with a clear error instead of a later `UNAUTHENTICATED` crash.

German and other languages no longer require editing source code. Use `SPEECH_LANG=de-DE` or `*lang de-DE`. Short codes such as `de` are expanded to `de-DE` for Google.

## Commands

| Command | What it does |
| --- | --- |
| `*join` | Join your current voice channel and start captioning |
| `*leave` | Leave the voice channel |
| `*lang <code>` | Set the speech language (`en`, `de`, `de-DE`, `en-US`, ...) |
| `*status` | Show engine, language, RAM, and a short self-test |
| `*help` | List commands |
| `*hello` | Connectivity check |

If you type `*join` without being in a voice channel, the bot replies with an error instead of crashing.

## Configuration

Environment variables override `settings.json`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `DISCORD_TOK` | — | Bot token (required) |
| `SPEECH_METHOD` | `vosk` | `vosk`, `whisper`, `witai`, or `google` |
| `SPEECH_LANG` | `en-US` | Language for the selected engine |
| `WITAI_TOK` | — | Required when `SPEECH_METHOD=witai` |
| `GOOGLE_APPLICATION_CREDENTIALS` | `./gspeech_key.json` | Google service-account JSON |
| `WHISPER_MODEL` | `base` | faster-whisper model name |
| `WHISPER_PYTHON` | `.venv/bin/python` or `python3` | Interpreter for the Whisper worker |
| `IGNORE_BOT_AUDIO` | `true` | Skip audio from other bots |
| `SILENCE_MS` | `600` | Silence that ends an utterance |
| `DEBUG` | unset | Discord.js debug logging |

## Deployment

### Docker

```bash
docker build -t discord-ears-bot .
docker run --rm -e DISCORD_TOK="$DISCORD_TOK" -e SPEECH_METHOD=vosk discord-ears-bot
```

### Docker Compose

```bash
cp .env.example .env   # then edit DISCORD_TOK
docker compose up --build -d
```

The image is built locally from this repository. It does not pull a third-party bot image and does not `git pull` at runtime.

### PM2

```bash
npm ci
npx pm2 start ecosystem.config.js
npx pm2 save
```

Keep the process on Node 22.12+. Native modules (`@discordjs/opus`, Vosk / `ffi-napi`) are compiled or fetched during `npm ci`.

## Testing

### Offline E2E suite

```bash
npm test
```

The suite does not need a Discord token. It:

- Round-trips 48 kHz stereo 20 ms Opus frames, the same packet size Discord uses
- Checks the 16 kHz mono conversion for length, sample format, and amplitude so the old "bytes treated as samples" bug cannot return
- Segments concurrent speakers, duplicate start events, silence cutoffs, and corrupt packets
- Runs **real Vosk** against `vosk_models/en` and asserts keywords from spoken fixtures
- Mocks Wit.ai and Google locally, including concatenated JSON, already-parsed JSON, rate limiting, language codes, and bad credentials
- Drives `*join`, `*leave`, `*help`, `*lang`, and `*status` through a fake Discord client and voice receiver
- Starts the process without `DISCORD_TOK` and expects a clear validation error

Spoken fixtures live in `tests/fixtures/` and can be regenerated with `espeak-ng` and `ffmpeg`:

```bash
npm run generate-fixtures
```

### Optional live Discord smoke test

This is manual and only useful when you have a throwaway guild. `ffmpeg` must be installed because the player bot uses it to decode and stream the WAV fixture:

```bash
export DISCORD_TEST_TOKEN=...
export DISCORD_PLAYER_TOKEN=...
export DISCORD_TEST_GUILD_ID=...
export DISCORD_TEST_VOICE_CHANNEL_ID=...
export DISCORD_TEST_TEXT_CHANNEL_ID=...
npm run test:live
```

A player bot streams `tests/fixtures/hello-world.wav` into the voice channel over real Discord + DAVE. DiscordEarsBot transcribes it and the test asserts that the full phrase `good morning everyone` was posted. The same run also sends `*help`, `*status`, `*lang`, `*lang en`, `*join`, and `*leave` and checks the bot's replies in the text channel. Both bots then disconnect. In GitHub, run the **Live Discord E2E** workflow (`workflow_dispatch`) after adding those values as repository secrets.

CI (`.github/workflows/ci.yml`) runs `npm ci` and `npm test` on Node 22 and Node 24, then builds the Docker image.

## Troubleshooting

**Bot joins but never captions.** Confirm Message Content Intent is enabled, the bot is undeafened (`selfDeaf: false` is already set), and the speaker's voice activity ring is lighting up. Discord only sends audio while a user is speaking.

**DAVE / voice connection errors.** Use Node 22.12+ and `@discordjs/voice` 0.19.2 or newer. DAVE has been mandatory on Discord voice since early 2026; older voice libraries cannot join.

**`npm ci` fails compiling `ffi-napi`.** Node 21.6+ cannot build the unmaintained `ffi-napi` package. This repo overrides it with `@napi-ffi/ffi-napi`. Install a compiler toolchain (`python3`, `make`, `g++`, `libffi-dev`) if prebuilds are unavailable.

**Google `UNAUTHENTICATED` or `key must be a string`.** Set `GOOGLE_APPLICATION_CREDENTIALS` to a real service-account JSON file. The file must contain `private_key` and `client_email`. The Google client is created only when `SPEECH_METHOD=google`.

**No transcripts from Vosk.** The bundled model is English. For German, install `vosk_models/de` and run `*lang de`. Very short clips under ~0.35 s are ignored.

**Wit.ai returns nothing.** Check `WITAI_TOK`, the app language, and the one-request-per-second throttle. Concatenated JSON is handled; HTTP errors are logged.

**Whisper worker exits immediately.** Install `requirements.txt` into `.venv` or set `WHISPER_PYTHON` to an interpreter that can `import faster_whisper`.

## Credits

- Original bot and accessibility mission: [Ilya Nevolin](https://github.com/inevolin) / [healzer](https://github.com/healzer)
- Modern Discord voice, DAVE, audio conversion, Whisper worker, and `*status`: [ScarVite](https://github.com/ScarVite) ([PR #14](https://github.com/inevolin/DiscordEarsBot/pull/14))
- Wit.ai concatenated JSON parsing: [DoubleThoughtTheProgrammer](https://github.com/DoubleThoughtTheProgrammer) ([PR #10](https://github.com/inevolin/DiscordEarsBot/pull/10))
- Additional Wit.ai parsing notes from [PR #2](https://github.com/inevolin/DiscordEarsBot/pull/2) and [PR #12](https://github.com/inevolin/DiscordEarsBot/pull/12)
- discord.js 13 migration groundwork: [NVedsted](https://github.com/NVedsted) ([PR #9](https://github.com/inevolin/DiscordEarsBot/pull/9))

## License

[MIT](LICENSE)
