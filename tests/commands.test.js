'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { handleMessage, postTranscript, COMMANDS } = require('../src/commands');
const { createFakeMessage } = require('./helpers/fake-discord');

function createCtx(overrides = {}) {
    const guildMap = overrides.guildMap || new Map();
    const calls = [];
    return {
        guildMap,
        defaultLang: 'en-US',
        speech: {
            method: 'vosk',
            status: async (lang) => `**Speech method:** vosk\n**Language:** ${lang}`,
            setLanguage: async (lang) => lang,
        },
        connect: async (msg, guildId) => {
            calls.push(['connect', guildId]);
            guildMap.set(guildId, { selectedLang: 'en-US', textChannel: msg.channel });
            await msg.reply('connected!');
        },
        disconnect: async (guildId) => {
            calls.push(['disconnect', guildId]);
            guildMap.delete(guildId);
        },
        calls,
        ...overrides,
    };
}

describe('Discord command handling', () => {
    it('rejects *join when the user is not in a voice channel', async () => {
        const ctx = createCtx();
        const msg = createFakeMessage({ content: '*join', voiceChannel: null });
        const result = await handleMessage(msg, ctx);
        assert.equal(result.action, 'join_missing_voice');
        assert.match(msg.replies[0], /join a voice channel first/);
        assert.equal(ctx.calls.length, 0);
    });

    it('joins and leaves through the injected connection handlers', async () => {
        const ctx = createCtx();
        const join = createFakeMessage({ content: '*join' });
        await handleMessage(join, ctx);
        assert.equal(join.replies[0], 'connected!');
        assert.equal(ctx.guildMap.has('guild-1'), true);

        const leave = createFakeMessage({ content: '*leave' });
        await handleMessage(leave, ctx);
        assert.equal(leave.replies[0], 'Disconnected.');
        assert.equal(ctx.guildMap.has('guild-1'), false);
        assert.deepEqual(ctx.calls, [['connect', 'guild-1'], ['disconnect', 'guild-1']]);
    });

    it('lists commands on *help and reports status', async () => {
        const ctx = createCtx();
        const help = createFakeMessage({ content: '*help' });
        await handleMessage(help, ctx);
        assert.match(help.replies[0], /\*join/);
        assert.match(help.replies[0], /\*status/);

        const status = createFakeMessage({ content: '*status' });
        await handleMessage(status, ctx);
        assert.match(status.replies[0], /Speech method/);
        assert.match(status.replies[0], /not connected/);
    });

    it('sets language with *lang for vosk/google/whisper', async () => {
        const ctx = createCtx();
        ctx.guildMap.set('guild-1', { selectedLang: 'en-US' });
        const msg = createFakeMessage({ content: '*lang de-DE' });
        await handleMessage(msg, ctx);
        assert.equal(ctx.defaultLang, 'de-DE');
        assert.equal(ctx.guildMap.get('guild-1').selectedLang, 'de-DE');
        assert.match(msg.replies[0], /de-DE/);
    });

    it('sets language with *lang for moonshine and openai', async () => {
        const ctx = createCtx({
            speech: {
                method: 'moonshine',
                status: async (lang) => `**Speech method:** moonshine\n**Language:** ${lang}`,
                setLanguage: async (lang) => lang,
            },
        });
        ctx.guildMap.set('guild-1', { selectedLang: 'en' });
        ctx.defaultLang = 'en';
        const msg = createFakeMessage({ content: '*lang de' });
        const result = await handleMessage(msg, ctx);
        assert.equal(result.action, 'lang');
        assert.equal(ctx.defaultLang, 'de');
        assert.equal(ctx.guildMap.get('guild-1').selectedLang, 'de');
        assert.match(msg.replies[0], /Language set to de/);
    });

    it('posts username: transcript lines', async () => {
        const sent = [];
        const channel = { send: async (line) => sent.push(line) };
        const line = await postTranscript(channel, { username: 'Ada' }, 'hello world');
        assert.equal(line, 'Ada: hello world');
        assert.deepEqual(sent, ['Ada: hello world']);
        assert.equal(COMMANDS.JOIN, '*join');
    });
});
