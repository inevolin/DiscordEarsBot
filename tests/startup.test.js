'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const path = require('path');
const { loadConfig } = require('../src/config');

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
});
