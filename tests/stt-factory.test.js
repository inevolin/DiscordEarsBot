'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { loadConfig, WITAI_REMOVED_MESSAGE } = require('../src/config');
const { createSpeechEngine } = require('../src/stt');

describe('speech engine factory and config defaults', () => {
    it('defaults SPEECH_METHOD to moonshine', () => {
        const config = loadConfig({
            env: { DISCORD_TOK: 'abc' },
            settings: {},
        });
        assert.equal(config.speechMethod, 'moonshine');
        assert.equal(config.moonshineModel, 'onnx-community/moonshine-base-ONNX');
        assert.equal(config.moonshineDtype, 'q8');
        const engine = createSpeechEngine(config, {
            moonshine: {
                transcribe: async () => 'ok',
                status: async () => ({ model: config.moonshineModel, dtype: 'q8', cacheDir: '/tmp', loaded: true, inferMs: 1 }),
                dispose() {},
            },
        });
        assert.equal(engine.method, 'moonshine');
        engine.dispose();
    });

    it('reads moonshine_model from settings and MOONSHINE_MODEL from env', () => {
        const fromSettings = loadConfig({
            env: { DISCORD_TOK: 'abc' },
            settings: { moonshine_model: 'onnx-community/moonshine-tiny-ONNX', moonshine_dtype: 'q8' },
        });
        assert.equal(fromSettings.moonshineModel, 'onnx-community/moonshine-tiny-ONNX');
        const fromEnv = loadConfig({
            env: {
                DISCORD_TOK: 'abc',
                MOONSHINE_MODEL: 'onnx-community/moonshine-tiny-ONNX',
                MOONSHINE_DTYPE: 'q8',
                MOONSHINE_CACHE_DIR: '/tmp/moonshine-cache',
            },
            settings: { moonshine_model: 'ignored' },
        });
        assert.equal(fromEnv.moonshineModel, 'onnx-community/moonshine-tiny-ONNX');
        assert.equal(fromEnv.moonshineCacheDir, '/tmp/moonshine-cache');
    });

    it('throws a friendly Wit.ai migration error', () => {
        assert.throws(
            () => loadConfig({ env: { DISCORD_TOK: 'abc', SPEECH_METHOD: 'witai' }, settings: {} }),
            (err) => err.message === WITAI_REMOVED_MESSAGE && /moonshine/.test(err.message) && /openai/.test(err.message)
        );
        assert.throws(
            () => loadConfig({ env: { DISCORD_TOK: 'abc', SPEECH_METHOD: 'wit.ai' }, settings: {} }),
            /Wit\.ai was removed/
        );
    });

    it('accepts faster-whisper as an alias for whisper', () => {
        const config = loadConfig({
            env: { DISCORD_TOK: 'abc', SPEECH_METHOD: 'faster-whisper' },
            settings: {},
        });
        assert.equal(config.speechMethod, 'whisper');
    });

    it('requires an API key for groq and remote openai, but not for localhost openai', () => {
        assert.throws(
            () => loadConfig({ env: { DISCORD_TOK: 'abc', SPEECH_METHOD: 'openai' }, settings: {} }),
            /OPENAI_API_KEY/
        );
        const local = loadConfig({
            env: {
                DISCORD_TOK: 'abc',
                SPEECH_METHOD: 'openai',
                OPENAI_BASE_URL: 'http://127.0.0.1:8000/v1',
            },
            settings: {},
        });
        assert.equal(local.openaiBaseUrl, 'http://127.0.0.1:8000/v1');
        assert.equal(local.openaiModel, 'gpt-4o-mini-transcribe');

        assert.throws(
            () => loadConfig({ env: { DISCORD_TOK: 'abc', SPEECH_METHOD: 'groq' }, settings: {} }),
            /GROQ_API_KEY/
        );
        const groq = loadConfig({
            env: { DISCORD_TOK: 'abc', SPEECH_METHOD: 'groq', GROQ_API_KEY: 'gsk-test' },
            settings: {},
        });
        assert.equal(groq.openaiBaseUrl, 'https://api.groq.com/openai/v1');
        assert.equal(groq.openaiModel, 'whisper-large-v3-turbo');
        assert.equal(groq.openaiApiKey, 'gsk-test');
    });

    it('reports moonshine status through the factory', async () => {
        const engine = createSpeechEngine({
            speechMethod: 'moonshine',
            moonshineModel: 'onnx-community/moonshine-base-ONNX',
            moonshineDtype: 'q8',
            moonshineCacheDir: '/tmp/cache',
        }, {
            moonshine: {
                transcribe: async () => 'Good morning, everyone.',
                status: async () => ({
                    model: 'onnx-community/moonshine-base-ONNX',
                    dtype: 'q8',
                    cacheDir: '/tmp/cache',
                    loaded: true,
                    inferMs: 12,
                }),
                dispose() {},
            },
        });
        const text = await engine.transcribe(Buffer.alloc(3200), 'en');
        assert.equal(text, 'Good morning, everyone.');
        const status = await engine.status('en');
        assert.match(status, /Speech method:\*\* moonshine/);
        assert.match(status, /moonshine-base-ONNX/);
        engine.dispose();
    });
});
