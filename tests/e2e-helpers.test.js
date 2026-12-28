'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { EventEmitter } = require('events');
const { waitUntilReady, prependSilence, transcriptMatchesGreeting } = require('./e2e-live');
const { readWav } = require('./helpers/wav');

describe('live E2E helpers', () => {
    it('does not hang waiting for clientReady when the client is already ready', async () => {
        const client = {
            isReady: () => true,
            once: () => {
                throw new Error('should not wait for clientReady');
            },
        };
        await waitUntilReady(client, 'already ready', 50);
    });

    it('waits for clientReady when the client is not ready yet', async () => {
        const client = new EventEmitter();
        client.isReady = () => false;
        const pending = waitUntilReady(client, 'login', 1000);
        setTimeout(() => client.emit('clientReady'), 10);
        await pending;
    });

    it('prepends silence so Discord SSRC mapping can arrive before speech', () => {
        const source = path.join(__dirname, 'fixtures', 'hello-world.wav');
        const dest = path.join(os.tmpdir(), `ears-e2e-helper-${process.pid}.wav`);
        try {
            prependSilence(source, dest, 1500);
            const original = readWav(source);
            const warmed = readWav(dest);
            assert.equal(warmed.sampleRate, original.sampleRate);
            assert.equal(warmed.channels, original.channels);
            const silenceBytes = Math.round(
                (original.sampleRate * original.channels * (original.bitsPerSample / 8) * 1500) / 1000
            );
            assert.equal(warmed.pcm.length, original.pcm.length + silenceBytes);
            assert.equal(warmed.pcm.subarray(0, silenceBytes).every((byte) => byte === 0), true);
            assert.deepEqual(warmed.pcm.subarray(silenceBytes), original.pcm);
        } finally {
            try { fs.unlinkSync(dest); } catch { /* ignore */ }
        }
    });

    it('matches Moonshine captions even when punctuation and capitalization differ', () => {
        assert.equal(transcriptMatchesGreeting('Ada: Good morning, everyone.'), true);
        assert.equal(transcriptMatchesGreeting('Ada: Good morning everyone.'), true);
        assert.equal(transcriptMatchesGreeting('Ada: good morning everyone'), true);
        assert.equal(transcriptMatchesGreeting('Ada: hello there'), false);
    });
});
