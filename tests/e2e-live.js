'use strict';

/**
 * Optional live Discord smoke test.
 * Requires two bot tokens and a guild with a voice + text channel.
 * ffmpeg must be installed so @discordjs/voice can decode the WAV fixture.
 *
 * DISCORD_TEST_TOKEN            Ears bot token
 * DISCORD_PLAYER_TOKEN          Second bot that plays the fixture
 * DISCORD_TEST_GUILD_ID
 * DISCORD_TEST_VOICE_CHANNEL_ID
 * DISCORD_TEST_TEXT_CHANNEL_ID
 */

const fs = require('fs');
const os = require('os');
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
const { readWav, writeWav } = require('./helpers/wav');

const REQUIRED = [
    'DISCORD_TEST_TOKEN',
    'DISCORD_PLAYER_TOKEN',
    'DISCORD_TEST_GUILD_ID',
    'DISCORD_TEST_VOICE_CHANNEL_ID',
    'DISCORD_TEST_TEXT_CHANNEL_ID',
];

const WARMUP_SILENCE_MS = Number(process.env.WARMUP_SILENCE_MS || 1500);

function normalizeTranscript(text) {
    return String(text || '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function transcriptMatchesGreeting(text) {
    return normalizeTranscript(text).includes('good morning everyone');
}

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

async function waitUntilReady(client, label, ms = 30000) {
    if (client.isReady()) return;
    await withTimeout(new Promise((resolve) => client.once('clientReady', resolve)), ms, label);
}

function prependSilence(sourceWav, destWav, silenceMs) {
    const wav = readWav(sourceWav);
    const bytesPerMs = (wav.sampleRate * wav.channels * (wav.bitsPerSample / 8)) / 1000;
    const silence = Buffer.alloc(Math.round(bytesPerMs * silenceMs));
    writeWav(destWav, Buffer.concat([silence, wav.pcm]), {
        sampleRate: wav.sampleRate,
        channels: wav.channels,
        bitsPerSample: wav.bitsPerSample,
    });
}

function messageText(msg) {
    return String((msg && msg.content) || '');
}

async function waitForEarsReply(playerClient, channelId, earsId, predicate, timeout, label) {
    const matches = (msg) => msg
        && msg.channelId === channelId
        && msg.author
        && msg.author.id === earsId
        && predicate(messageText(msg));

    let onMessage;
    try {
        return await withTimeout(new Promise((resolve) => {
            onMessage = (msg) => {
                if (!matches(msg)) return;
                playerClient.off('messageCreate', onMessage);
                resolve(msg);
            };
            playerClient.on('messageCreate', onMessage);
        }), timeout, label);
    } finally {
        if (onMessage) playerClient.off('messageCreate', onMessage);
    }
}

async function sendCommandAndWait(playerChannel, playerClient, earsId, command, predicate, timeout = 15000) {
    const waiter = waitForEarsReply(
        playerClient,
        playerChannel.id,
        earsId,
        predicate,
        timeout,
        command + ' reply'
    );
    await playerChannel.send(command);
    const reply = await waiter;
    console.log('command', command, '->', messageText(reply));
    return reply;
}

async function main() {
    requireEnv();
    const fixture = path.join(__dirname, 'fixtures', 'hello-world.wav');
    const warmupFixture = path.join(os.tmpdir(), `ears-e2e-warmup-${process.pid}.wav`);
    const transcripts = [];
    const commandReplies = [];

    const ears = await startBot({
        config: loadConfig({
            env: {
                ...process.env,
                DISCORD_TOK: process.env.DISCORD_TEST_TOKEN,
                SPEECH_METHOD: process.env.SPEECH_METHOD || 'moonshine',
                SPEECH_LANG: process.env.SPEECH_LANG || 'en',
                IGNORE_BOT_AUDIO: 'false',
            },
            settings: {},
        }),
    });

    const playerClient = new Client({
        intents: [
            GatewayIntentBits.Guilds,
            GatewayIntentBits.GuildVoiceStates,
            GatewayIntentBits.GuildMessages,
            GatewayIntentBits.MessageContent,
        ],
    });

    let playerConnection = null;

    try {
        await waitUntilReady(ears.client, 'ears login');
        await playerClient.login(process.env.DISCORD_PLAYER_TOKEN);
        await waitUntilReady(playerClient, 'player login');

        const guild = await ears.client.guilds.fetch(process.env.DISCORD_TEST_GUILD_ID);
        const textChannel = await ears.client.channels.fetch(process.env.DISCORD_TEST_TEXT_CHANNEL_ID);
        const originalSend = textChannel.send.bind(textChannel);
        textChannel.send = async (content) => {
            transcripts.push(String(content));
            return originalSend(content);
        };

        const playerGuild = await playerClient.guilds.fetch(process.env.DISCORD_TEST_GUILD_ID);
        const playerChannel = await playerClient.channels.fetch(process.env.DISCORD_TEST_TEXT_CHANNEL_ID);
        const earsId = ears.client.user.id;

        playerConnection = joinVoiceChannel({
            channelId: process.env.DISCORD_TEST_VOICE_CHANNEL_ID,
            guildId: playerGuild.id,
            adapterCreator: playerGuild.voiceAdapterCreator,
            group: 'e2e-player',
            selfDeaf: false,
            selfMute: false,
        });
        await withTimeout(entersState(playerConnection, VoiceConnectionStatus.Ready, 20000), 20000, 'player voice ready');

        commandReplies.push(await sendCommandAndWait(
            playerChannel, playerClient, earsId, '*help', (text) => /\*join/.test(text) && /\*status/.test(text)
        ));
        commandReplies.push(await sendCommandAndWait(
            playerChannel, playerClient, earsId, '*status', (text) => /Speech method/i.test(text), 120000
        ));
        commandReplies.push(await sendCommandAndWait(
            playerChannel, playerClient, earsId, '*lang', (text) => /Current language:/i.test(text)
        ));
        commandReplies.push(await sendCommandAndWait(
            playerChannel, playerClient, earsId, '*lang en', (text) => /Language set to en/i.test(text)
        ));
        commandReplies.push(await sendCommandAndWait(
            playerChannel, playerClient, earsId, '*join', (text) => /connected!/i.test(text)
        ));

        const earsState = ears.guildMap.get(guild.id);
        if (!earsState || !earsState.connection) {
            throw new Error('Ears bot did not join voice after *join');
        }
        await withTimeout(
            entersState(earsState.connection, VoiceConnectionStatus.Ready, 20000),
            20000,
            'ears voice ready'
        );

        prependSilence(fixture, warmupFixture, WARMUP_SILENCE_MS);

        const player = createAudioPlayer();
        playerConnection.subscribe(player);
        const resource = createAudioResource(warmupFixture, { inputType: StreamType.Arbitrary });
        player.play(resource);
        await withTimeout(entersState(player, AudioPlayerStatus.Playing, 10000), 10000, 'player start');
        await withTimeout(entersState(player, AudioPlayerStatus.Idle, 30000), 30000, 'player finish');

        const deadline = Date.now() + 30000;
        while (Date.now() < deadline && !transcripts.some((line) => transcriptMatchesGreeting(line))) {
            await new Promise((r) => setTimeout(r, 500));
        }
        if (!transcripts.some((line) => transcriptMatchesGreeting(line))) {
            throw new Error('No expected transcript posted. Got: ' + JSON.stringify(transcripts));
        }

        commandReplies.push(await sendCommandAndWait(
            playerChannel, playerClient, earsId, '*leave', (text) => /Disconnected/i.test(text)
        ));

        console.log('live E2E OK:', { transcripts, commands: commandReplies.map(messageText) });
        playerConnection.destroy();
        playerConnection = null;
    } finally {
        try {
            if (playerConnection) playerConnection.destroy();
        } catch {
            // Already destroyed.
        }
        try {
            fs.unlinkSync(warmupFixture);
        } catch {
            // Temp fixture may not have been written.
        }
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

module.exports = { main, waitUntilReady, prependSilence, normalizeTranscript, transcriptMatchesGreeting };
