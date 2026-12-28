<p align="center">
  <img src="docs/assets/banner.png" alt="DiscordEarsBot — Speech to Text" width="100%" />
</p>

<p align="center">
  <strong>Live captions, voice commands, and call notes for Discord.</strong><br />
  DiscordEarsBot turns speech into text — so you can read the call, trigger bot actions, search later, or plug transcripts into AI.<br />
  Also great for friends who are deaf, hard of hearing, or just can’t use speakers.
</p>

⭐ **If you like this project, give it a star at the top right — it really helps!**

<p align="center">
  <a href="https://github.com/inevolin/DiscordEarsBot/actions/workflows/ci.yml"><img src="https://github.com/inevolin/DiscordEarsBot/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
  <img src="https://img.shields.io/badge/Node-22.12%2B-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node 22.12+" />
  <img src="https://img.shields.io/badge/License-MIT-3b82f6?style=flat-square" alt="MIT License" />
  <a href="https://github.com/inevolin/DiscordEarsBot/stargazers"><img src="https://img.shields.io/github/stars/inevolin/DiscordEarsBot?style=flat-square&logo=github&color=eab308" alt="GitHub stars" /></a>
</p>

<p align="center">
  <a href="#demo">Demo</a> ·
  <a href="#use-cases">Use Cases</a> ·
  <a href="#why-use-it">Why Use It</a> ·
  <a href="#speech-engines">Speech Engines</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#commands">Commands</a> ·
  <a href="#how-it-works">How It Works</a> ·
  <a href="#docker">Docker</a> ·
  <a href="#testing">Testing</a>
</p>

DiscordEarsBot sits in a voice channel like a quiet friend. When someone talks, it writes a line in chat like `username: hello everyone`. Those lines can run voice commands, save searchable call notes, feed an AI or custom bot, or show live captions.

---

<a id="demo"></a>

## 🎬 See It in Action

<p align="center">
  <img src="docs/assets/demo.gif" alt="DiscordEarsBot live captions demo: *join, speech, Vosk transcript, *status, *leave" width="860" />
</p>

<p align="center">
  Type <code>*join</code> while you are in a voice channel. Captions show up in the text channel as people talk.<br />
  <a href="docs/assets/demo.mp4">🔊 Watch / download the 720p demo video with sound (MP4)</a>
</p>

---

<a id="use-cases"></a>

## 🎯 What You Can Do

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>🗣️ Voice commands and server control</strong><br />
      Talk, and a bot can run a command or action. Handy if you want a voice-controlled Discord bot.
    </td>
    <td width="50%" valign="top">
      <strong>📝 Searchable call notes</strong><br />
      Keep a text log of gaming sessions, study groups, or team standups. Scroll back and search later.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>🤖 AI and custom bot starter kit</strong><br />
      Plug the live transcripts into an AI assistant, translator, or moderation bot.
    </td>
    <td width="50%" valign="top">
      <strong>♿ Accessibility and quiet rooms</strong><br />
      Live captions for deaf or hard-of-hearing friends, or anyone without speakers or headphones.
    </td>
  </tr>
</table>

---

<a id="why-use-it"></a>

## ✨ Why Use It

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>🔒 Works with modern Discord voice calls</strong><br />
      Encrypted voice is supported. The bot joins, stays muted, and listens so it can hear the call.
    </td>
    <td width="50%" valign="top">
      <strong>💸 Free and private by default</strong><br />
      Runs right on your own computer for free — no API keys needed, and your voice stays private. Moonshine is the default speech engine.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>💬 Fast live captions for everyone in the call</strong><br />
      Each person gets their own captions in chat. Easy to read along, then search later.
    </td>
    <td width="50%" valign="top">
      <strong>🚀 Easy to run with Node.js or Docker</strong><br />
      Start it with Node.js on your PC, or use Docker if you like one-command setups. Docker is a tool that packs the bot into a ready-to-run box.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>🧪 Tested automatically</strong><br />
      Built-in tests run on your computer with no Discord login. There is also an optional live Discord test.
    </td>
    <td width="50%" valign="top">
      <strong>💚 Clean and open source</strong><br />
      MIT license. No ads. No tracking. You can read the code and change it.
    </td>
  </tr>
</table>

---

<a id="speech-engines"></a>

## 🎙️ Pick Your Speech Engine

A speech engine is the part that turns talking into text. Set `SPEECH_METHOD` to `moonshine` (default), `parakeet`, `openai`, `groq`, `whisper`, `vosk`, or `google`.

| Engine | Free? | Runs on your PC? | How easy to set up? | Best for |
| --- | --- | --- | --- | --- |
| **Moonshine (Default)** | Yes | Yes | Super easy — the model downloads once | Fast private captions with punctuation |
| **Parakeet TDT** | Yes | Yes | Easy — the bot can download the model | Best local accuracy |
| **OpenAI / Groq / Local Server** | Cloud is paid; local servers can be free | Optional | Paste a key, or point at a local server | Modern cloud captions |
| **Faster-Whisper** | Yes | Yes | A bit more work — you install Python extras | Local Whisper models |
| **Vosk (Low-RAM Fallback)** | Yes | Yes | Super easy — English is already included | Older PCs with less memory |
| **Google Cloud** | Paid | No — it uses Google’s cloud | Needs a Google Cloud account and a key file | Strong cloud accuracy |

### Moonshine (default)

Moonshine runs in Node.js. No Python needed. The first start downloads `onnx-community/moonshine-base-ONNX` (about 63 MB) and then reuses the cache.

```bash
export SPEECH_METHOD=moonshine
export MOONSHINE_MODEL=onnx-community/moonshine-base-ONNX
# export MOONSHINE_MODEL=onnx-community/moonshine-tiny-ONNX   # smaller and faster
npm start
```

Want a smaller download? Set `MOONSHINE_MODEL=onnx-community/moonshine-tiny-ONNX` (about 28 MB). `MOONSHINE_DTYPE` defaults to `q8`. The cache folder is `MOONSHINE_CACHE_DIR`, or `HF_HOME` if you already use that.

Moonshine is happiest with English. Captions include punctuation and capital letters, like `Good morning, everyone.`

### Parakeet TDT (best local accuracy)

Parakeet is the high-accuracy local engine. Set `SPEECH_METHOD=parakeet`. The first start can download `sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8` into `models/parakeet` (or `PARAKEET_MODEL_DIR`). You can also point `PARAKEET_MODEL_URL` at another sherpa-onnx Parakeet tarball, such as a v3 multilingual build.

If `npm install` skipped the optional `sherpa-onnx-node` package on your computer, the bot will tell you. Then run `npm install sherpa-onnx-node`, or pick Moonshine instead.

### OpenAI, Groq, or a local server

These engines send each clip to an OpenAI-style `/audio/transcriptions` address.

```bash
export SPEECH_METHOD=openai
export OPENAI_API_KEY=sk-...
# export OPENAI_MODEL=gpt-4o-mini-transcribe
```

Groq is a shortcut:

```bash
export SPEECH_METHOD=groq
export GROQ_API_KEY=gsk-...
```

You can also use a local server such as speaches, faster-whisper-server, or whisper.cpp by setting `OPENAI_BASE_URL` (for example `http://127.0.0.1:8000/v1`). A key is optional when the server is on localhost. `*lang de` is sent along as the language hint.

### Faster-Whisper

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
export SPEECH_METHOD=whisper
export WHISPER_MODEL=base   # tiny, base, small, medium, ...
npm start
```

The first start downloads the model. `*lang de` switches the Whisper language. If you want a different Python, set `WHISPER_PYTHON`.

### Vosk (low-RAM fallback)

This repo already includes a small English model in `vosk_models/en`. Vosk uses less memory than Moonshine or Parakeet, so it is a good fallback on smaller machines.

```bash
export SPEECH_METHOD=vosk
npm start
```

Want another language? Download a model from [alphacephei.com/vosk/models](https://alphacephei.com/vosk/models), unpack it into `vosk_models/<code>` (for example `vosk_models/de`), then type `*lang de` or start with `SPEECH_LANG=de`.

### Google Cloud Speech

1. Turn on the [Speech-to-Text API](https://console.cloud.google.com/apis/library/speech.googleapis.com).
2. Create a service account key and download the JSON file.
3. Point the bot at that file:

```bash
export SPEECH_METHOD=google
export GOOGLE_APPLICATION_CREDENTIALS=/absolute/path/to/service-account.json
export SPEECH_LANG=de-DE
```

You can also put `gspeech_key.json` in the bot folder for older setups. If the key is missing or broken, the bot stops at startup and tells you why. Short codes like `de` become `de-DE` for Google.

---

<a id="quick-start"></a>

## 🚀 Quick Start

You need **Node.js 22.12 or newer**. Check with `node -v`.

### 1. Create a Discord bot

1. Open the [Discord Developer Portal](https://discord.com/developers/applications) and click **New Application**.
2. Open **Bot**, add a bot if needed, and click **Reset Token** / **Copy**. That token is the bot’s password. Keep it secret.
3. On the same Bot page, turn on **Message Content Intent**. The bot needs this so it can read commands like `*join`.
4. Save.

### 2. Invite the bot to your server

Use this link. Swap in your app’s Client ID from the portal:

```
https://discord.com/oauth2/authorize?client_id=YOUR_CLIENT_ID&permissions=3148800&scope=bot
```

Permission number `3148800` lets the bot **see channels**, **send messages**, **join voice**, and **speak**. It joins muted and listens to the call.

### 3. Download, set your token, and start

**On your computer with Node.js**

The bot reads your token from `settings.json` or from an environment variable named `DISCORD_TOK`. Copying `.env` is for Docker (next box).

```bash
git clone https://github.com/inevolin/DiscordEarsBot.git
cd DiscordEarsBot
npm ci
cp settings-sample.json settings.json
```

Open `settings.json` and paste your token into `DISCORD_TOK`. Then:

```bash
npm start
```

Or skip `settings.json` and set the token for this terminal session:

```bash
export DISCORD_TOK="your-bot-token"
npm start
```

If `npm ci` fails while building audio tools, install `python3`, `make`, `g++`, and `libffi-dev`, then try again.

**Or run with Docker in one command**

```bash
cp .env.example .env   # paste your token into DISCORD_TOK
docker compose up --build -d
```

Docker Compose reads `.env` and starts the bot for you. See [Docker](#docker) for more.

### 4. Try it in Discord

1. Join a voice channel.
2. In a text channel, type `*join`.
3. Talk. Captions should show up as `username: what you said`.
4. Type `*leave` when you are done.

---

<a id="commands"></a>

## 💬 Bot Commands

Commands start with `*`. Use them in a server text channel.

| Command | What it does | Example |
| --- | --- | --- |
| `*join` | Joins your current voice channel and starts captions | `*join` |
| `*leave` | Leaves the voice channel | `*leave` |
| `*status` | Shows the speech engine, language, and a quick self-test | `*status` |
| `*lang` | Shows or changes the speech language | `*lang` or `*lang de` |
| `*help` | Lists the commands | `*help` |

If you type `*join` while you are not in a voice channel, the bot asks you to join one first. If it is already in a call on that server, it says `Already connected`.

There is also `*hello`, a tiny “are you there?” check. The bot replies `hello back =)`.

<details>
<summary><strong>⚙️ Settings (Optional)</strong></summary>

You can leave these alone if Moonshine + English is enough.

Environment variables beat `settings.json`. Copy `settings-sample.json` to `settings.json` for Node.js, or `.env.example` to `.env` for Docker Compose.

| Setting | Default | What it means |
| --- | --- | --- |
| `DISCORD_TOK` | — | Your bot token. Required. |
| `SPEECH_METHOD` | `moonshine` | Which speech engine to use: `moonshine`, `parakeet`, `openai`, `groq`, `whisper`, `vosk`, or `google`. |
| `SPEECH_LANG` | `en-US` | Starting language, like `en`, `de`, or `de-DE`. |
| `MOONSHINE_MODEL` | `onnx-community/moonshine-base-ONNX` | Moonshine model name. `onnx-community/moonshine-tiny-ONNX` is smaller. |
| `MOONSHINE_DTYPE` | `q8` | Moonshine number format. `q8` is the fast default. |
| `MOONSHINE_CACHE_DIR` | `.cache/moonshine` | Where Moonshine stores the downloaded model. `HF_HOME` also works. |
| `PARAKEET_MODEL_DIR` | `./models/parakeet` | Folder for the Parakeet model files. |
| `PARAKEET_MODEL_URL` | sherpa-onnx Parakeet v2 int8 tarball | Download address if the model is not already on disk. |
| `OPENAI_API_KEY` | — | Key for OpenAI or another remote OpenAI-style server. |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | OpenAI-style server address. Point this at localhost for a local server. |
| `OPENAI_MODEL` | `gpt-4o-mini-transcribe` | Model name sent to the OpenAI-style server. |
| `GROQ_API_KEY` | — | Groq key. Used when `SPEECH_METHOD=groq`. Falls back to `OPENAI_API_KEY`. |
| `GROQ_MODEL` | `whisper-large-v3-turbo` | Groq model name. |
| `GOOGLE_APPLICATION_CREDENTIALS` | `./gspeech_key.json` | Path to your Google key file. |
| `GSPEECH_KEY` | — | Another name for the Google key path. |
| `WHISPER_MODEL` | `base` | Faster-Whisper model size. Bigger can be more accurate and slower. |
| `WHISPER_PYTHON` | `.venv/bin/python` or `python3` | Which Python runs Faster-Whisper. |
| `WHISPER_THREADS` | `3` | How many CPU threads Faster-Whisper may use. |
| `IGNORE_BOT_AUDIO` | `true` | Skip talking from other bots. |
| `SILENCE_MS` | `600` | How long a pause lasts before the bot treats a sentence as finished. |
| `DEBUG` | off | Extra Discord.js logs if you set this. |

`settings-sample.json` includes `DISCORD_TOK`, `SPEECH_METHOD`, `SPEECH_LANG`, `GOOGLE_APPLICATION_CREDENTIALS`, and `IGNORE_BOT_AUDIO`. You can also put `moonshine_model` there if you like.

Cloud engines skip clips shorter than 1 second or longer than 19 seconds. Every engine skips clips shorter than about 0.35 seconds.

</details>

---

<a id="how-it-works"></a>

## 🗺️ How It Works

```mermaid
flowchart LR
    A["Someone talks in Voice"] --> B["Bot listens (encrypted)"]
    B --> C["Turns voice into text"]
    C --> D["Posts captions in chat"]

    classDef voice fill:#5865F2,stroke:#3c45a5,color:#ffffff
    classDef listen fill:#7c3aed,stroke:#5b21b6,color:#ffffff
    classDef text fill:#f59e0b,stroke:#b45309,color:#111827
    classDef chat fill:#10b981,stroke:#047857,color:#ffffff

    class A voice
    class B listen
    class C text
    class D chat
```

1. You type `*join`. The bot hops into your voice channel, muted, and listens.
2. Discord’s voice is encrypted. The bot can still hear the call and turn speech into captions.
3. When someone starts talking, the bot records that person. A short pause (about 600 ms by default) ends the sentence.
4. Your chosen speech engine turns that clip into text.
5. The bot posts `username: transcript` in the text channel where you typed `*join`.

---

<a id="docker"></a>

## 🐳 Docker

Docker builds the bot from this repo. The default engine is Moonshine with `SPEECH_LANG=en-US`. The first start downloads the Moonshine model.

```bash
docker build -t discord-ears-bot .
docker run --rm -e DISCORD_TOK="$DISCORD_TOK" -e SPEECH_METHOD=moonshine discord-ears-bot
```

Compose reads `.env` and currently forwards:

| Compose key | Default |
| --- | --- |
| `DISCORD_TOK` | empty |
| `SPEECH_METHOD` | `moonshine` |
| `SPEECH_LANG` | `en-US` |
| `MOONSHINE_MODEL` | `onnx-community/moonshine-base-ONNX` |
| `OPENAI_API_KEY` | empty |
| `GROQ_API_KEY` | empty |
| `GOOGLE_APPLICATION_CREDENTIALS` | empty |
| `IGNORE_BOT_AUDIO` | `true` |

```bash
cp .env.example .env   # then paste DISCORD_TOK
docker compose up --build -d
```

For Google Cloud, copy the key file into the container and set `GOOGLE_APPLICATION_CREDENTIALS` to that path inside the container. Faster-Whisper needs Python and `requirements.txt`. The default image is set up for Moonshine. Mount a folder if you want the downloaded models to stay around between container restarts.

### Keep it running with PM2

PM2 is a helper that restarts the bot if it stops.

```bash
npm ci
npx pm2 start ecosystem.config.js
npx pm2 save
```

Keep Node at 22.12 or newer.

---

<a id="testing"></a>

## 🧪 Running Tests

### Quick offline tests — `npm test`

```bash
npm test
```

These quick tests do not need a Discord token. They check audio conversion, captions, Vosk, Moonshine, Parakeet, OpenAI-style servers, commands, and startup errors.

CI on GitHub runs these tests on Node 22 and Node 24, then builds the Docker image.

### Optional live Discord test — `npm run test:live`

This one talks to real Discord. You need `ffmpeg` installed, plus two bot tokens and a throwaway server:

| Variable | What it is |
| --- | --- |
| `DISCORD_TEST_TOKEN` | DiscordEarsBot token |
| `DISCORD_PLAYER_TOKEN` | A second bot that plays a test clip |
| `DISCORD_TEST_GUILD_ID` | Test server ID |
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

The player bot says “good morning everyone.” DiscordEarsBot should caption that line, then the test also tries `*help`, `*status`, `*lang`, `*join`, and `*leave`.

---

## If something goes wrong

**The bot joins but never captions.** Turn on **Message Content Intent**. Make sure people are actually talking — Discord only sends audio while someone speaks.

**Voice connection errors.** Use Node 22.12+. Discord voice now requires the latest encrypted calls, and this bot already supports that.

**`npm ci` fails.** Install `python3`, `make`, `g++`, and `libffi-dev`, then run `npm ci` again.

**Google login errors.** Point `GOOGLE_APPLICATION_CREDENTIALS` at a real service-account JSON file.

**The first start sits on “downloading”.** Moonshine downloads about 63 MB once. Parakeet downloads a much larger model. Leave the bot running until the ready message shows up.

**Vosk gives empty or wrong captions.** The included model is English. For German, add `vosk_models/de` and type `*lang de`. Super short clips are ignored.

**OpenAI or Groq returns an error.** Check the API key, model name, and `OPENAI_BASE_URL`. Local servers can skip the key when they run on localhost.

**Whisper stops right away.** Install `requirements.txt` into `.venv`, or set `WHISPER_PYTHON` to a Python that can load Faster-Whisper.

---

## Contributing

Issues and pull requests are welcome. Please keep `npm test` green.

Original bot and accessibility mission: [Ilya Nevolin](https://github.com/inevolin) / [healzer](https://github.com/healzer). Modern Discord voice, encrypted calls, audio conversion, Whisper worker, and `*status`: [ScarVite](https://github.com/ScarVite) ([PR #14](https://github.com/inevolin/DiscordEarsBot/pull/14)). discord.js 13 migration groundwork: [NVedsted](https://github.com/NVedsted) ([PR #9](https://github.com/inevolin/DiscordEarsBot/pull/9)).

## License

[MIT](LICENSE)

<p align="center">
  <sub>Invite the bot, type <code>*join</code>, and use the captions for commands, notes, bots, or reading along.</sub>
</p>
