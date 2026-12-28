'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { readWav } = require('./helpers/wav');
const { encodePcmToOpusFramesPadded, decodeOpusPackets } = require('../src/audio/decode');
const { convertDiscordPcmToStt, pcmPeakAmplitude, discordPcmDurationSeconds } = require('../src/audio/convert');
const { shouldTranscribe } = require('../src/audio/segmenter');
const { createVoskEngine } = require('../src/stt/vosk');

const FIXTURES = path.join(__dirname, 'fixtures');

function pipelineFromWav(fileName) {
    const wav = readWav(path.join(FIXTURES, fileName));
    assert.equal(wav.sampleRate, 48000);
    assert.equal(wav.channels, 2);
    assert.equal(wav.bitsPerSample, 16);
    const packets = encodePcmToOpusFramesPadded(wav.pcm);
    const decoded = decodeOpusPackets(packets);
    const pcm16 = convertDiscordPcmToStt(decoded.pcm);
    return { wav, packets, decoded, pcm16, durationSec: discordPcmDurationSeconds(decoded.pcm) };
}

describe('offline audio pipeline E2E', () => {
    it('runs spoken fixtures through Opus, decode, and 16 kHz conversion', () => {
        const result = pipelineFromWav('hello-world.wav');
        assert.ok(result.packets.length > 10);
        assert.equal(result.decoded.dropped, 0);
        assert.ok(result.durationSec > 0.4);
        assert.ok(result.pcm16.length > 0);
        assert.equal(result.pcm16.length % 2, 0);
        assert.ok(pcmPeakAmplitude(result.pcm16) > 500);
        // 16 kHz mono s16le is 1/6 the byte length of 48 kHz stereo s16le, within one frame of padding.
        const expected = Math.floor(result.decoded.pcm.length / 12) * 2;
        assert.equal(result.pcm16.length, expected);
    });

    it('transcribes a spoken fixture with the bundled Vosk model', () => {
        const result = pipelineFromWav('hello-world.wav');
        const vosk = createVoskEngine();
        const text = vosk.transcribe(result.pcm16, 'en');
        vosk.dispose();
        assert.ok(text, 'expected Vosk to return a transcript');
        const normalized = text.toLowerCase();
        assert.ok(
            normalized.includes('good') && normalized.includes('morning'),
            `expected greeting keywords in transcript, got: ${text}`
        );
    });

    it('keeps two overlapping Vosk utterances from sharing recognizer state', () => {
        const hello = pipelineFromWav('hello-world.wav');
        const captions = pipelineFromWav('captions.wav');
        const vosk = createVoskEngine();
        const first = vosk.transcribe(hello.pcm16, 'en') || '';
        const second = vosk.transcribe(captions.pcm16, 'en') || '';
        vosk.dispose();
        assert.ok(first.length + second.length > 0);
        assert.match(first.toLowerCase(), /good|morning|everyone/);
        assert.match(second.toLowerCase(), /caption/);
        assert.equal(second.toLowerCase().includes('morning'), false);
    });

    it('skips sub-second cloud clips and over-long cloud clips after conversion', () => {
        const shortClip = pipelineFromWav('short.wav');
        assert.ok(shortClip.durationSec <= 1.2);
        assert.equal(shouldTranscribe(0.5, 'openai').ok, false);
        assert.equal(shouldTranscribe(20, 'google').reason, 'too_long');
        assert.equal(shouldTranscribe(20, 'vosk').ok, true);
    });
});
