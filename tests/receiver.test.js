'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { attachReceiver } = require('../src/bot');
const { createFakeConnection, createFakeClient } = require('./helpers/fake-discord');
const { generateStereoTone } = require('../src/audio/convert');
const { encodePcmToOpusFrames } = require('../src/audio/decode');

function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

describe('voice receiver harness', () => {
    it('transcribes a fake speaker and posts username: transcript', async () => {
        const connection = createFakeConnection();
        const posted = [];
        const guildMap = new Map();
        guildMap.set('guild-1', {
            selectedLang: 'en',
            textChannel: { send: async (line) => posted.push(line) },
        });
        const ctx = {
            client: createFakeClient({
                'user-1': { id: 'user-1', username: 'Ada', bot: false },
            }),
            config: { ignoreBotAudio: true, silenceMs: 50, speechMethod: 'vosk' },
            speech: { transcribe: async () => 'hello world' },
            guildMap,
        };
        attachReceiver(connection, 'guild-1', ctx);

        connection.receiver.speaking.emit('start', 'user-1');
        await wait(20);
        const stream = connection.receiver.streams.get('user-1');
        assert.ok(stream);
        const packets = encodePcmToOpusFrames(generateStereoTone({ durationSec: 1.2, amplitude: 8000 }));
        for (const packet of packets) stream.write(packet);
        stream.end();
        await wait(50);
        assert.deepEqual(posted, ['Ada: hello world']);
    });

    it('ignores audio from bots and duplicate start events', async () => {
        const connection = createFakeConnection();
        const posted = [];
        const guildMap = new Map();
        guildMap.set('guild-1', {
            selectedLang: 'en',
            textChannel: { send: async (line) => posted.push(line) },
        });
        let subscribeCount = 0;
        const originalSubscribe = connection.receiver.subscribe.bind(connection.receiver);
        connection.receiver.subscribe = (userId, opts) => {
            subscribeCount += 1;
            return originalSubscribe(userId, opts);
        };
        const ctx = {
            client: createFakeClient({
                bot: { id: 'bot', username: 'MusicBot', bot: true },
                'user-1': { id: 'user-1', username: 'Ada', bot: false },
            }),
            config: { ignoreBotAudio: true, silenceMs: 50, speechMethod: 'vosk' },
            speech: { transcribe: async () => 'should not post' },
            guildMap,
        };
        attachReceiver(connection, 'guild-1', ctx);

        connection.receiver.speaking.emit('start', 'bot');
        await wait(20);
        assert.equal(subscribeCount, 0);

        connection.receiver.speaking.emit('start', 'user-1');
        await wait(20);
        connection.receiver.speaking.emit('start', 'user-1');
        await wait(20);
        assert.equal(subscribeCount, 1);
        assert.equal(posted.length, 0);
    });

    it('survives a missing cached user by fetching, and skips corrupt packets', async () => {
        const connection = createFakeConnection();
        const posted = [];
        const guildMap = new Map();
        guildMap.set('guild-1', {
            selectedLang: 'en',
            textChannel: { send: async (line) => posted.push(line) },
        });
        const ctx = {
            client: createFakeClient({
                'user-2': { id: 'user-2', username: 'Grace', bot: false },
            }),
            config: { ignoreBotAudio: true, silenceMs: 50, speechMethod: 'vosk' },
            speech: { transcribe: async () => 'still here' },
            guildMap,
        };
        attachReceiver(connection, 'guild-1', ctx);
        connection.receiver.speaking.emit('start', 'user-2');
        await wait(20);
        const stream = connection.receiver.streams.get('user-2');
        const packets = encodePcmToOpusFrames(generateStereoTone({ durationSec: 1.1, amplitude: 8000 }));
        stream.write(Buffer.from([1, 2, 3, 4]));
        for (const packet of packets) stream.write(packet);
        stream.end();
        await wait(50);
        assert.deepEqual(posted, ['Grace: still here']);
    });

    it('subscribes synchronously so packets emitted on start are not lost', async () => {
        const connection = createFakeConnection();
        const posted = [];
        const guildMap = new Map();
        guildMap.set('guild-1', {
            selectedLang: 'en',
            textChannel: { send: async (line) => posted.push(line) },
        });
        const ctx = {
            client: createFakeClient({
                'user-1': { id: 'user-1', username: 'Ada', bot: false },
            }),
            config: { ignoreBotAudio: true, silenceMs: 50, speechMethod: 'vosk' },
            speech: { transcribe: async () => 'good morning everyone' },
            guildMap,
        };
        attachReceiver(connection, 'guild-1', ctx);

        const packets = encodePcmToOpusFrames(generateStereoTone({ durationSec: 1.2, amplitude: 8000 }));
        connection.receiver.speaking.emit('start', 'user-1');
        const stream = connection.receiver.streams.get('user-1');
        assert.ok(stream, 'receiver.subscribe must run before the start listener returns');
        for (const packet of packets) stream.write(packet);
        stream.end();
        await wait(50);
        assert.deepEqual(posted, ['Ada: good morning everyone']);
    });

    it('keeps opening packets while an uncached user is still being fetched', async () => {
        const connection = createFakeConnection();
        const posted = [];
        const guildMap = new Map();
        guildMap.set('guild-1', {
            selectedLang: 'en',
            textChannel: { send: async (line) => posted.push(line) },
        });
        const client = createFakeClient({});
        client.users.fetch = async (id) => {
            await wait(80);
            return { id, username: 'Late', bot: false };
        };
        const ctx = {
            client,
            config: { ignoreBotAudio: true, silenceMs: 50, speechMethod: 'vosk' },
            speech: { transcribe: async () => 'opening syllable kept' },
            guildMap,
        };
        attachReceiver(connection, 'guild-1', ctx);

        const packets = encodePcmToOpusFrames(generateStereoTone({ durationSec: 1.2, amplitude: 8000 }));
        connection.receiver.speaking.emit('start', 'user-late');
        const stream = connection.receiver.streams.get('user-late');
        assert.ok(stream, 'subscribe must not wait for users.fetch');
        for (const packet of packets) stream.write(packet);
        stream.end();
        await wait(150);
        assert.deepEqual(posted, ['Late: opening syllable kept']);
    });

    it('skips an uncached bot after the utterance ends when ignoreBotAudio is on', async () => {
        const connection = createFakeConnection();
        const posted = [];
        const guildMap = new Map();
        guildMap.set('guild-1', {
            selectedLang: 'en',
            textChannel: { send: async (line) => posted.push(line) },
        });
        const client = createFakeClient({});
        client.users.fetch = async (id) => ({ id, username: 'MusicBot', bot: true });
        let transcribed = 0;
        const ctx = {
            client,
            config: { ignoreBotAudio: true, silenceMs: 50, speechMethod: 'vosk' },
            speech: {
                transcribe: async () => {
                    transcribed += 1;
                    return 'should not post';
                },
            },
            guildMap,
        };
        attachReceiver(connection, 'guild-1', ctx);

        connection.receiver.speaking.emit('start', 'bot-late');
        const stream = connection.receiver.streams.get('bot-late');
        assert.ok(stream);
        const packets = encodePcmToOpusFrames(generateStereoTone({ durationSec: 1.2, amplitude: 8000 }));
        for (const packet of packets) stream.write(packet);
        stream.end();
        await wait(50);
        assert.equal(transcribed, 0);
        assert.equal(posted.length, 0);
    });
});
