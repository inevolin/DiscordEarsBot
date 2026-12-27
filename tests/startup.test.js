'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const path = require('path');
const { loadConfig } = require('../src/config');
const { createBot } = require('../src/bot');
const { createFakeClient } = require('./helpers/fake-discord');

describe('startup validation', () => {
    it('does not log in to Discord when index.js is imported', () => {
        const exported = require('../index.js');
        assert.equal(typeof exported.main, 'function');
        assert.equal(typeof exported.startBot, 'function');
    });

    it('throws a clear error when DISCORD_TOK is missing', () => {
        assert.throws(
            () => loadConfig({ env: { SPEECH_METHOD: 'vosk' }, settings: {} }),
            /Missing DISCORD_TOK/
        );
    });

    it('exits non-zero with a DISCORD_TOK error when started without a token', () => {
        const result = spawnSync(process.execPath, [path.join(__dirname, '..', 'index.js')], {
            env: { ...process.env, DISCORD_TOK: '', SPEECH_METHOD: 'vosk', WITAI_TOK: '' },
            encoding: 'utf8',
            timeout: 15000,
        });
        assert.notEqual(result.status, 0);
        const output = `${result.stdout}\n${result.stderr}`;
        assert.match(output, /DISCORD_TOK/);
    });

    it('listens for clientReady instead of the deprecated ready event', () => {
        const events = [];
        const client = createFakeClient();
        client.on = (event) => {
            events.push(event);
        };
        createBot({
            client,
            config: {
                discordToken: 'x',
                speechMethod: 'vosk',
                speechLang: 'en',
                ignoreBotAudio: true,
                silenceMs: 600,
                debug: false,
            },
            speech: {
                transcribe: async () => '',
                status: async () => '',
                dispose() {},
            },
        });
        assert.ok(events.includes('clientReady'));
        assert.equal(events.includes('ready'), false);
        assert.ok(events.includes('messageCreate'));
    });
});
