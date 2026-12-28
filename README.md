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
      Runs right on your own computer for free — no API keys needed, and your voice stays private. Vosk is the default speech engine.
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
      43 built-in tests run on your computer with no Discord login. There is also an optional live Discord test.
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

A speech engine is the part that turns talking into text. Set `SPEECH_METHOD` to `vosk` (default), `whisper`, `witai`, or `google`.

| Engine | Free? | Runs on your PC? | How easy to set up? | Best for |
| --- | --- | --- | --- | --- |
| **Vosk (Default)** | Yes | Yes | Super easy — English is already included | Private captions with zero extra setup |
| **Faster-Whisper** | Yes | Yes | A bit more work — you install Python extras | Better local accuracy |
| **Wit.ai** | Yes, with a usage limit | No — it uses Meta’s cloud | Easy — paste one token | Light cloud captions |
| **Google Cloud** | Paid | No — it uses Google’s cloud | Needs a Google Cloud account and a key file | Strong cloud accuracy |

### Vosk (default)

This repo already includes a small English model in `vosk_models/en`.

Want another language? Download a model from [alphacephei.com/vosk/models](https://alphacephei.com/vosk/models), unpack it into `vosk_models/<code>` (for example `vosk_models/de`), then type `*lang de` or start with `SPEECH_LANG=de`.

### Faster-Whisper

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
export SPEECH_METHOD=whisper
export WHISPER_MODEL=base   # tiny, base, small, medium, ...
npm start
```

The first start downloads the model. `*lang de` switches the Whisper language. If you want a different Python, set `WHISPER_PYTHON`.

### Wit.ai

1. Make an app at [wit.ai](https://wit.ai/) and copy the **Server Access Token**. An API key / token is a secret password that lets the bot talk to that service.
2. Set `SPEECH_METHOD=witai` and `WITAI_TOK=...`.
3. Change language with `*lang de`, or in the Wit.ai app settings.

Wit.ai can send a few answers at once. The bot reads them and keeps the final caption. It waits about one second between requests.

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

You can leave these alone if Vosk + English is enough.

Environment variables beat `settings.json`. Copy `settings-sample.json` to `settings.json` for Node.js, or `.env.example` to `.env` for Docker Compose.

| Setting | Default | What it means |
| --- | --- | --- |
| `DISCORD_TOK` | — | Your bot token. Required. |
| `SPEECH_METHOD` | `vosk` | Which speech engine to use: `vosk`, `whisper`, `witai`, or `google`. |
| `SPEECH_LANG` | `en-US` | Starting language, like `en`, `de`, or `de-DE`. |
| `WITAI_TOK` | — | Wit.ai token. Required when `SPEECH_METHOD=witai`. |
| `WITAI_API_URL` | `https://api.wit.ai/speech` | Wit.ai address. Change only if you know you need to. |
| `GOOGLE_APPLICATION_CREDENTIALS` | `./gspeech_key.json` | Path to your Google key file. |
| `GSPEECH_KEY` | — | Another name for the Google key path. |
| `WHISPER_MODEL` | `base` | Faster-Whisper model size. Bigger can be more accurate and slower. |
| `WHISPER_PYTHON` | `.venv/bin/python` or `python3` | Which Python runs Faster-Whisper. |
| `WHISPER_THREADS` | `3` | How many CPU threads Faster-Whisper may use. |
| `IGNORE_BOT_AUDIO` | `true` | Skip talking from other bots. |
| `SILENCE_MS` | `600` | How long a pause lasts before the bot treats a sentence as finished. |
| `DEBUG` | off | Extra Discord.js logs if you set this. |

`settings-sample.json` includes `DISCORD_TOK`, `WITAI_TOK`, `SPEECH_METHOD`, `SPEECH_LANG`, `GOOGLE_APPLICATION_CREDENTIALS`, and `IGNORE_BOT_AUDIO`.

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

Docker builds the bot from this repo. The default engine is Vosk with `SPEECH_LANG=en-US`.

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
cp .env.example .env   # then paste DISCORD_TOK
docker compose up --build -d
```

For Google Cloud, copy the key file into the container and set `GOOGLE_APPLICATION_CREDENTIALS` to that path inside the container. Faster-Whisper needs Python and `requirements.txt`. The default image is set up for Vosk.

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

This runs **43** quick tests. You do not need a Discord token. They check audio conversion, captions, Vosk, commands, and startup errors.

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

**Vosk gives empty or wrong captions.** The included model is English. For German, add `vosk_models/de` and type `*lang de`. Super short clips are ignored.

**Wit.ai returns nothing.** Check `WITAI_TOK` and the app language. The bot waits about one second between requests.

**Whisper stops right away.** Install `requirements.txt` into `.venv`, or set `WHISPER_PYTHON` to a Python that can load Faster-Whisper.

---

## Contributing

Issues and pull requests are welcome. Please keep `npm test` green.

Original bot and accessibility mission: [Ilya Nevolin](https://github.com/inevolin) / [healzer](https://github.com/healzer). Modern Discord voice, encrypted calls, audio conversion, Whisper worker, and `*status`: [ScarVite](https://github.com/ScarVite) ([PR #14](https://github.com/inevolin/DiscordEarsBot/pull/14)). Wit.ai JSON parsing: [DoubleThoughtTheProgrammer](https://github.com/DoubleThoughtTheProgrammer) ([PR #10](https://github.com/inevolin/DiscordEarsBot/pull/10)). Extra Wit.ai notes from [PR #2](https://github.com/inevolin/DiscordEarsBot/pull/2) and [PR #12](https://github.com/inevolin/DiscordEarsBot/pull/12). discord.js 13 migration groundwork: [NVedsted](https://github.com/NVedsted) ([PR #9](https://github.com/inevolin/DiscordEarsBot/pull/9)).

## License

[MIT](LICENSE)

<p align="center">
  <sub>Invite the bot, type <code>*join</code>, and use the captions for commands, notes, bots, or reading along.</sub>
</p>
