'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { pcm16ToFloat32, createMoonshineEngine, extractText } = require('../src/stt/moonshine');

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
        const pcm = Buffer.alloc(8);
        pcm.writeInt16LE(1000, 0);
        const text = await engine.transcribe(pcm);
        assert.equal(text, 'Good morning, everyone.');
        assert.equal(seen[0].task, 'automatic-speech-recognition');
        assert.equal(seen[0].model, 'onnx-community/moonshine-tiny-ONNX');
        assert.equal(seen[0].options.dtype, 'q8');
        assert.ok(seen[1].audio instanceof Float32Array);
        assert.equal(seen[1].audio.length, 4);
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
                assert.equal(audio.length, 16000);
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
});
