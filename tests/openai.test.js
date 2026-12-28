'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createOpenAiClient, pcm16MonoToWav } = require('../src/stt/openai');

function jsonResponse(body, status = 200) {
    return {
        ok: status >= 200 && status < 300,
        status,
        statusText: status === 200 ? 'OK' : 'Error',
        async text() {
            return typeof body === 'string' ? body : JSON.stringify(body);
        },
    };
}

describe('OpenAI-compatible STT client', () => {
    it('wraps 16 kHz mono PCM in a 44-byte WAV header', () => {
        const pcm = Buffer.alloc(3200, 1);
        const wav = pcm16MonoToWav(pcm, 16000);
        assert.equal(wav.length, 44 + pcm.length);
        assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
        assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
        assert.equal(wav.readUInt16LE(22), 1);
        assert.equal(wav.readUInt32LE(24), 16000);
        assert.equal(wav.readUInt16LE(34), 16);
        assert.equal(wav.readUInt32LE(40), pcm.length);
        assert.deepEqual(wav.subarray(44), pcm);
    });

    it('posts multipart audio to the OpenAI transcriptions endpoint', async () => {
        const calls = [];
        const client = createOpenAiClient({
            apiKey: 'sk-test',
            fetchImpl: async (url, init) => {
                calls.push({ url, init });
                return jsonResponse({ text: 'hello from openai' });
            },
        });
        const text = await client.transcribe(Buffer.alloc(1600), 'en-US');
        assert.equal(text, 'hello from openai');
        assert.equal(calls.length, 1);
        assert.equal(calls[0].url, 'https://api.openai.com/v1/audio/transcriptions');
        assert.equal(calls[0].init.method, 'POST');
        assert.equal(calls[0].init.headers.Authorization, 'Bearer sk-test');
        assert.equal(calls[0].init.body.get('model'), 'gpt-4o-mini-transcribe');
        assert.equal(calls[0].init.body.get('language'), 'en');
        const file = calls[0].init.body.get('file');
        assert.equal(file.name, 'audio.wav');
        const wav = Buffer.from(await file.arrayBuffer());
        assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
        assert.equal(wav.readUInt32LE(24), 16000);
    });

    it('uses the Groq preset URL, key, and whisper-large-v3-turbo model', async () => {
        const calls = [];
        const client = createOpenAiClient({
            provider: 'groq',
            apiKey: 'gsk-test',
            fetchImpl: async (url, init) => {
                calls.push({ url, init });
                return jsonResponse({ text: 'hello from groq' });
            },
        });
        const text = await client.transcribe(Buffer.alloc(800), 'de-DE');
        assert.equal(text, 'hello from groq');
        assert.equal(calls[0].url, 'https://api.groq.com/openai/v1/audio/transcriptions');
        assert.equal(calls[0].init.body.get('model'), 'whisper-large-v3-turbo');
        assert.equal(calls[0].init.body.get('language'), 'de');
        assert.equal(calls[0].init.headers.Authorization, 'Bearer gsk-test');
    });

    it('honors a custom baseUrl and forwards language', async () => {
        const calls = [];
        const client = createOpenAiClient({
            baseUrl: 'http://127.0.0.1:8000/v1/',
            model: 'whisper-1',
            fetchImpl: async (url, init) => {
                calls.push({ url, init });
                return jsonResponse({ text: 'local caption' });
            },
        });
        const text = await client.transcribe(Buffer.alloc(400), 'fr');
        assert.equal(text, 'local caption');
        assert.equal(calls[0].url, 'http://127.0.0.1:8000/v1/audio/transcriptions');
        assert.equal(calls[0].init.headers.Authorization, undefined);
        assert.equal(calls[0].init.body.get('model'), 'whisper-1');
        assert.equal(calls[0].init.body.get('language'), 'fr');
    });

    it('includes HTTP status and a response body snippet on failure', async () => {
        const client = createOpenAiClient({
            apiKey: 'sk-test',
            fetchImpl: async () => jsonResponse('{"error":"invalid_api_key"}', 401),
        });
        await assert.rejects(
            () => client.transcribe(Buffer.alloc(100), 'en'),
            /OpenAI STT HTTP 401: \{"error":"invalid_api_key"\}/
        );
    });
});
