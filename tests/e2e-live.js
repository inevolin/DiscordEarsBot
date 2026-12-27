'use strict';

/**
 * Optional live Discord smoke test.
 * Requires two bot tokens and a guild with a voice + text channel.
 *
 * DISCORD_TEST_TOKEN            Ears bot token
 * DISCORD_PLAYER_TOKEN          Second bot that plays the fixture
 * DISCORD_TEST_GUILD_ID
 * DISCORD_TEST_VOICE_CHANNEL_ID
 * DISCORD_TEST_TEXT_CHANNEL_ID
 */

const path = require('path');
const { Client, GatewayIntentBits } = require('discord.js');
const {
    joinVoiceChannel,
    createAudioPlayer,
    createAudioResource,
    AudioPlayerStatus,
    StreamType,
    entersState,
    VoiceConnectionStatus,
} = require('@discordjs/voice');
const { startBot } = require('../src/bot');
const { loadConfig } = require('../src/config');

const REQUIRED = [
    'DISCORD_TEST_TOKEN',
    'DISCORD_PLAYER_TOKEN',
    'DISCORD_TEST_GUILD_ID',
    'DISCORD_TEST_VOICE_CHANNEL_ID',
    'DISCORD_TEST_TEXT_CHANNEL_ID',
];

function requireEnv() {
    const missing = REQUIRED.filter((key) => !process.env[key]);
    if (missing.length) {
        throw new Error('Live E2E is missing secrets: ' + missing.join(', '));
    }
}

function withTimeout(promise, ms, label) {
    let timer;
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(label + ' timed out after ' + ms + ' ms')), ms);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function main() {
    requireEnv();
    const fixture = path.join(__dirname, 'fixtures', 'hello-world.wav');
    const transcripts = [];

    const ears = await startBot({
        config: loadConfig({
            env: {
                ...process.env,
                DISCORD_TOK: process.env.DISCORD_TEST_TOKEN,
                SPEECH_METHOD: process.env.SPEECH_METHOD || 'vosk',
                SPEECH_LANG: process.env.SPEECH_LANG || 'en',
                IGNORE_BOT_AUDIO: 'false',
            },
            settings: {},
        }),
    });

    const playerClient = new Client({
        intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates],
    });

    try {
        await withTimeout(new Promise((resolve) => ears.client.once('ready', resolve)), 30000, 'ears login');
        await playerClient.login(process.env.DISCORD_PLAYER_TOKEN);
        await withTimeout(new Promise((resolve) => playerClient.once('ready', resolve)), 30000, 'player login');

        const guild = await ears.client.guilds.fetch(process.env.DISCORD_TEST_GUILD_ID);
        const textChannel = await ears.client.channels.fetch(process.env.DISCORD_TEST_TEXT_CHANNEL_ID);
        const originalSend = textChannel.send.bind(textChannel);
        textChannel.send = async (content) => {
            transcripts.push(String(content));
            return originalSend(content);
        };

        const earsVoice = await ears.client.channels.fetch(process.env.DISCORD_TEST_VOICE_CHANNEL_ID);
        await ears.connect({
            member: { voice: { channel: earsVoice } },
            channel: textChannel,
            guild,
            reply: async () => {},
        }, guild.id);

        const playerGuild = await playerClient.guilds.fetch(process.env.DISCORD_TEST_GUILD_ID);
        const playerConnection = joinVoiceChannel({
            channelId: process.env.DISCORD_TEST_VOICE_CHANNEL_ID,
            guildId: playerGuild.id,
            adapterCreator: playerGuild.voiceAdapterCreator,
            selfDeaf: false,
            selfMute: false,
        });
        await withTimeout(entersState(playerConnection, VoiceConnectionStatus.Ready, 20000), 20000, 'player voice ready');

        const player = createAudioPlayer();
        playerConnection.subscribe(player);
        const resource = createAudioResource(fixture, { inputType: StreamType.Arbitrary });
        player.play(resource);
        await withTimeout(entersState(player, AudioPlayerStatus.Playing, 10000), 10000, 'player start');
        await withTimeout(entersState(player, AudioPlayerStatus.Idle, 30000), 30000, 'player finish');

        const deadline = Date.now() + 20000;
        while (Date.now() < deadline && !transcripts.some((line) => /good|morning|everyone/i.test(line))) {
            await new Promise((r) => setTimeout(r, 500));
        }
        if (!transcripts.some((line) => /good|morning|everyone/i.test(line))) {
            throw new Error('No expected transcript posted. Got: ' + JSON.stringify(transcripts));
        }
        console.log('live E2E OK:', transcripts);
        playerConnection.destroy();
    } finally {
        await ears.stop();
        playerClient.destroy();
    }
}

if (require.main === module) {
    main().catch((err) => {
        console.error(err);
        process.exit(1);
    });
}

module.exports = { main };
