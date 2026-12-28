'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { readWav } = require('./helpers/wav');
const { encodePcmToOpusFramesPadded, decodeOpusPackets } = require('../src/audio/decode');
const { convertDiscordPcmToStt } = require('../src/audio/convert');
const { pcm16ToFloat32, silencePcm16, tonePcm16, trimSilence } = require('../src/stt/pcm');
const { createMoonshineEngine, extractText } = require('../src/stt/moonshine');

function prependSilence(pcm16, durationSec) {
    return Buffer.concat([silencePcm16(durationSec), pcm16]);
}

function greetingPcm16() {
    const wav = readWav(path.join(__dirname, 'fixtures', 'hello-world.wav'));
    return convertDiscordPcmToStt(decodeOpusPackets(encodePcmToOpusFramesPadded(wav.pcm)).pcm);
}

describe('Moonshine STT engine', () => {
    it('converts 16-bit PCM into normalized Float32 samples', () => {
        const pcm = Buffer.alloc(6);
        pcm.writeInt16LE(0, 0);
        pcm.writeInt16LE(32767, 2);
        pcm.writeInt16LE(-32768, 4);
        const samples = pcm16ToFloat32(pcm);
        assert.equal(samples.length, 3);
        assert.equal(samples[0], 0);
        assert.ok(Math.abs(samples[1] - (32767 / 32768)) < 1e-6);
        assert.equal(samples[2], -1);
        assert.ok(samples.every((value) => value >= -1 && value <= 1));
    });

    it('loads a mocked pipeline with the configured model and dtype', async () => {
        const seen = [];
        const engine = createMoonshineEngine({
            model: 'onnx-community/moonshine-tiny-ONNX',
            dtype: 'q8',
            cacheDir: '/tmp/ears-moonshine-test-cache',
            log() {},
            pipeline: async (task, model, options) => {
                seen.push({ task, model, options });
                return async (audio, inferOptions) => {
                    seen.push({ audio, inferOptions });
                    return { text: '  Good morning, everyone.  ' };
                };
            },
        });
        const text = await engine.transcribe(tonePcm16({ durationSec: 0.3 }));
        assert.equal(text, 'Good morning, everyone.');
        assert.equal(seen[0].task, 'automatic-speech-recognition');
        assert.equal(seen[0].model, 'onnx-community/moonshine-tiny-ONNX');
        assert.equal(seen[0].options.dtype, 'q8');
        assert.ok(seen[1].audio instanceof Float32Array);
        assert.ok(seen[1].audio.length > 0);
        engine.dispose();
    });

    it('trims 1.5 s of leading silence and keeps speech plus padding', async () => {
        const speech = tonePcm16({ durationSec: 0.5, amplitude: 9000 });
        const padded = prependSilence(speech, 1.5);
        const trimmed = trimSilence(pcm16ToFloat32(padded));
        assert.ok(trimmed);
        const padSamples = Math.round(16000 * 0.5);
        const speechSamples = Math.round(16000 * 0.5);
        assert.ok(trimmed.length <= speechSamples + padSamples * 2 + 320);
        assert.ok(trimmed.length >= speechSamples);
        assert.ok(trimmed.length < pcm16ToFloat32(padded).length - 8000);

        let seenLength = 0;
        const engine = createMoonshineEngine({
            cacheDir: '/tmp/ears-moonshine-trim',
            log() {},
            pipeline: async () => async (audio) => {
                seenLength = audio.length;
                return { text: 'Good morning everyone.' };
            },
        });
        const text = await engine.transcribe(prependSilence(greetingPcm16(), 1.5));
        assert.equal(text, 'Good morning everyone.');
        assert.ok(seenLength > 0);
        assert.ok(seenLength < pcm16ToFloat32(prependSilence(greetingPcm16(), 1.5)).length);
        engine.dispose();
    });

    it('returns null for pure silence without running inference', async () => {
        let calls = 0;
        const engine = createMoonshineEngine({
            cacheDir: '/tmp/ears-moonshine-silence',
            log() {},
            pipeline: async () => async () => {
                calls += 1;
                return { text: 'should not run' };
            },
        });
        const text = await engine.transcribe(silencePcm16(2));
        assert.equal(text, null);
        assert.equal(calls, 0);
        assert.equal(engine.isLoaded(), false);
        engine.dispose();
    });

    it('runs a mocked self-test on a synthetic PCM buffer', async () => {
        let calls = 0;
        const engine = createMoonshineEngine({
            cacheDir: '/tmp/ears-moonshine-selftest',
            log() {},
            pipeline: async () => async (audio) => {
                calls += 1;
                assert.ok(audio instanceof Float32Array);
                assert.ok(audio.length > 0);
                return { text: '' };
            },
        });
        const result = await engine.selfTest();
        assert.equal(result.ok, true);
        assert.equal(calls, 1);
        assert.equal(engine.isLoaded(), true);
        const status = await engine.status();
        assert.equal(status.model, 'onnx-community/moonshine-base-ONNX');
        assert.equal(status.dtype, 'q8');
        engine.dispose();
        assert.equal(engine.isLoaded(), false);
    });

    it('reads text from pipeline outputs', () => {
        assert.equal(extractText({ text: ' hello ' }), 'hello');
        assert.equal(extractText([{ text: 'a' }, { text: 'b' }]), 'a b');
        assert.equal(extractText(''), null);
    });

    it('transcribes clean speech and 1.5 s leading silence with real Moonshine', async () => {
        const engine = createMoonshineEngine({
            cacheDir: path.join(__dirname, '..', '.cache', 'moonshine'),
        });
        const clean = greetingPcm16();
        const cleanText = await engine.transcribe(clean);
        const paddedText = await engine.transcribe(prependSilence(clean, 1.5));
        const longPadText = await engine.transcribe(prependSilence(clean, 2.0));
        const silenceText = await engine.transcribe(silencePcm16(1.5));
        engine.dispose();

        const normalize = (text) => String(text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
        assert.match(normalize(cleanText), /good morning everyone/);
        assert.match(normalize(paddedText), /good morning everyone/);
        assert.match(normalize(longPadText), /good morning everyone/);
        assert.equal(silenceText, null);
    });
});
