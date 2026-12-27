'use strict';

const {
    Client,
    GatewayIntentBits,
} = require('discord.js');
const {
    joinVoiceChannel,
    EndBehaviorType,
    VoiceConnectionStatus,
    entersState,
} = require('@discordjs/voice');
const { loadConfig } = require('./config');
const { createSpeechEngine } = require('./stt');
const { handleMessage, postTranscript } = require('./commands');
const { shouldTranscribe } = require('./audio/segmenter');
const { createDecoder, decodeOpusPacket } = require('./audio/decode');
const { convertDiscordPcmToStt, discordPcmDurationSeconds } = require('./audio/convert');
const { installTimestampedConsole } = require('./logger');

function createDiscordClient(options = {}) {
    const client = new Client({
        intents: [
            GatewayIntentBits.Guilds,
            GatewayIntentBits.GuildVoiceStates,
            GatewayIntentBits.GuildMessages,
            GatewayIntentBits.MessageContent,
        ],
    });
    if (options.debug) client.on('debug', console.debug);
    return client;
}

async function resolveUser(client, userId) {
    if (!client || !client.users) return { id: userId, username: 'unknown', bot: false };
    const cached = client.users.cache && client.users.cache.get(userId);
    if (cached) return cached;
    try {
        return await client.users.fetch(userId);
    } catch (err) {
        console.log('user fetch failed: ' + err);
        return { id: userId, username: 'unknown', bot: false };
    }
}

function attachReceiver(connection, guildId, ctx) {
    const receiver = connection.receiver;
    // @discordjs/voice emits 'start' while handling the first audio packet and
    // only delivers packets to subscriptions that already exist. Subscribe
    // synchronously so the opening syllable is not dropped.
    receiver.speaking.on('start', (userId) => {
        try {
            if (receiver.subscriptions && receiver.subscriptions.has(userId)) return;

            const cached = ctx.client && ctx.client.users && ctx.client.users.cache
                ? ctx.client.users.cache.get(userId)
                : null;
            if (ctx.config.ignoreBotAudio && cached && cached.bot) return;

            const audioStream = receiver.subscribe(userId, {
                end: {
                    behavior: EndBehaviorType.AfterSilence,
                    duration: ctx.config.silenceMs,
                },
            });

            const userPromise = cached
                ? Promise.resolve(cached)
                : resolveUser(ctx.client, userId);

            const decoder = createDecoder();
            const chunks = [];
            audioStream.on('data', (packet) => {
                const decoded = decodeOpusPacket(decoder, packet);
                if (!decoded || decoded.error) {
                    if (decoded && decoded.error) console.log('opus decode: ' + decoded.error);
                    return;
                }
                chunks.push(decoded);
            });

            audioStream.once('end', async () => {
                try {
                    const user = await userPromise;
                    if (ctx.config.ignoreBotAudio && user && user.bot) return;
                    const state = ctx.guildMap.get(guildId);
                    if (!state) return;
                    const pcm48 = chunks.length ? Buffer.concat(chunks) : Buffer.alloc(0);
                    const duration = discordPcmDurationSeconds(pcm48);
                    console.log('duration: ' + duration);
                    const gate = shouldTranscribe(duration, ctx.config.speechMethod);
                    if (!gate.ok) {
                        console.log('skipping utterance: ' + gate.reason);
                        return;
                    }
                    const pcm16 = convertDiscordPcmToStt(pcm48);
                    const text = await ctx.speech.transcribe(pcm16, state.selectedLang);
                    if (text) await postTranscript(state.textChannel, user, text);
                } catch (err) {
                    console.log('transcribe: ' + err);
                }
            });

            audioStream.on('error', (err) => {
                console.log('audio stream: ' + err);
            });
        } catch (err) {
            console.log('speaking start: ' + err);
        }
    });
}

function watchConnection(connection, guildId, ctx) {
    connection.on(VoiceConnectionStatus.Disconnected, async () => {
        try {
            await Promise.race([
                entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
                entersState(connection, VoiceConnectionStatus.Connecting, 5_000),
            ]);
        } catch {
            try {
                connection.destroy();
            } catch {
                // Already destroyed.
            }
            ctx.guildMap.delete(guildId);
        }
    });
    connection.on(VoiceConnectionStatus.Destroyed, () => {
        ctx.guildMap.delete(guildId);
    });
    connection.on('error', (err) => {
        console.log('voice connection: ' + err);
    });
}

function createBot(options = {}) {
    const config = options.config || loadConfig(options.configOptions);
    const client = options.client || createDiscordClient({ debug: config.debug });
    const speech = options.speech || createSpeechEngine(config, options.speechOverrides);
    const guildMap = options.guildMap || new Map();
    const ctx = {
        client,
        config,
        speech,
        guildMap,
        defaultLang: config.speechLang,
        connect: null,
        disconnect: null,
    };

    async function connect(msg, guildId) {
        const voiceChannelId = msg.member.voice.channel.id;
        const voiceChannel = msg.member.voice.channel.id
            ? (msg.member.voice.channel.guild
                ? msg.member.voice.channel
                : await client.channels.fetch(voiceChannelId))
            : null;
        if (!voiceChannel) {
            await msg.reply('Error: The voice channel does not exist!');
            return;
        }
        const textChannel = msg.channel;
        if (!textChannel) {
            await msg.reply('Error: The text channel does not exist!');
            return;
        }
        const guild = voiceChannel.guild || msg.guild;
        const connection = (options.joinVoiceChannel || joinVoiceChannel)({
            channelId: voiceChannel.id,
            guildId: guild.id,
            adapterCreator: guild.voiceAdapterCreator,
            selfDeaf: false,
            selfMute: true,
        });
        guildMap.set(guildId, {
            textChannel,
            voiceChannel,
            connection,
            selectedLang: ctx.defaultLang,
            debug: false,
        });
        attachReceiver(connection, guildId, ctx);
        watchConnection(connection, guildId, ctx);
        await msg.reply('connected!');
    }

    async function disconnect(guildId) {
        const state = guildMap.get(guildId);
        if (state && state.connection) {
            try {
                state.connection.destroy();
            } catch (err) {
                console.log('disconnect: ' + err);
            }
        }
        guildMap.delete(guildId);
    }

    ctx.connect = options.connect || connect;
    ctx.disconnect = options.disconnect || disconnect;

    client.on('clientReady', () => {
        console.log(`Logged in as ${client.user.tag}!`);
    });
    client.on('messageCreate', async (msg) => {
        await handleMessage(msg, ctx);
    });

    async function start() {
        installTimestampedConsole();
        await client.login(config.discordToken);
        return ctx;
    }

    async function stop() {
        for (const guildId of [...guildMap.keys()]) {
            await disconnect(guildId);
        }
        speech.dispose();
        client.destroy();
    }

    return {
        client,
        config,
        speech,
        guildMap,
        ctx,
        connect,
        disconnect,
        start,
        stop,
        handleMessage: (msg) => handleMessage(msg, ctx),
    };
}

async function startBot(options = {}) {
    const bot = createBot(options);
    await bot.start();
    return bot;
}

module.exports = {
    createDiscordClient,
    createBot,
    startBot,
    attachReceiver,
    resolveUser,
};
