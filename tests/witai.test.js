'use strict';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { parseMultijson, extractTranscript, createWitaiClient } = require('../src/stt/witai');

describe('Wit.ai adapter', () => {
    it('parses concatenated JSON objects and prefers FINAL_TRANSCRIPTION', () => {
        const raw = [
            JSON.stringify({ type: 'PARTIAL_TRANSCRIPTION', text: 'hello' }),
            JSON.stringify({ type: 'FINAL_TRANSCRIPTION', text: 'hello world' }),
        ].join('\r\n');
        const parsed = parseMultijson(raw);
        assert.equal(extractTranscript(parsed), 'hello world');
    });

    it('accepts already-parsed objects and _text fields', () => {
        assert.equal(extractTranscript(parseMultijson({ _text: 'captions on' })), 'captions on');
        assert.equal(extractTranscript({ text: 'already parsed' }), 'already parsed');
    });

    it('parses a single JSON object string', () => {
        const parsed = parseMultijson('{"text":"one shot"}');
        assert.equal(extractTranscript(parsed), 'one shot');
    });
});

describe('Wit.ai HTTP client', () => {
    let server;
    let url;
    let hits = [];
    let nextBody = '';
    let nextStatus = 200;

    before(async () => {
        server = http.createServer((req, res) => {
            const chunks = [];
            req.on('data', (c) => chunks.push(c));
            req.on('end', () => {
                hits.push({
                    url: req.url,
                    method: req.method,
                    auth: req.headers.authorization,
                    type: req.headers['content-type'],
                    bytes: Buffer.concat(chunks).length,
                    at: Date.now(),
                });
                res.statusCode = nextStatus;
                res.setHeader('Content-Type', 'application/json');
                res.end(nextBody);
            });
        });
        await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
        const { port } = server.address();
        url = `http://127.0.0.1:${port}/speech`;
    });

    after(async () => {
        await new Promise((resolve) => server.close(resolve));
    });

    it('posts 16 kHz PCM with native fetch and reads the transcript', async () => {
        hits = [];
        nextStatus = 200;
        nextBody = JSON.stringify({ type: 'PARTIAL_TRANSCRIPTION', text: 'hel' })
            + JSON.stringify({ type: 'FINAL_TRANSCRIPTION', _text: 'hello world' });
        const client = createWitaiClient({ token: 'test-token', apiUrl: url });
        const text = await client.transcribe(Buffer.alloc(3200));
        assert.equal(text, 'hello world');
        assert.equal(hits.length, 1);
        assert.equal(hits[0].auth, 'Bearer test-token');
        assert.match(hits[0].type, /rate=16000/);
        assert.equal(hits[0].bytes, 3200);
    });

    it('throttles requests to at most one per second', async () => {
        hits = [];
        nextStatus = 200;
        nextBody = JSON.stringify({ text: 'ok' });
        const client = createWitaiClient({ token: 'test-token', apiUrl: url });
        const started = Date.now();
        await client.transcribe(Buffer.alloc(100));
        await client.transcribe(Buffer.alloc(100));
        const elapsed = Date.now() - started;
        assert.equal(hits.length, 2);
        assert.ok(elapsed >= 950, `expected throttle delay, got ${elapsed} ms`);
        assert.ok(hits[1].at - hits[0].at >= 950);
    });
});
