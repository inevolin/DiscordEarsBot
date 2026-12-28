'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {
    pcm16ToFloat32,
    createParakeetEngine,
    findModelFiles,
    ensureParakeetModel,
    buildRecognizerConfig,
    loadSherpa,
} = require('../src/stt/parakeet');

function writeFakeModel(dir) {
    fs.mkdirSync(dir, { recursive: true });
    for (const name of ['encoder.int8.onnx', 'decoder.int8.onnx', 'joiner.int8.onnx', 'tokens.txt']) {
        fs.writeFileSync(path.join(dir, name), name);
    }
}

describe('Parakeet STT engine', () => {
    it('converts 16-bit PCM into Float32 samples for sherpa-onnx', () => {
        const pcm = Buffer.alloc(4);
        pcm.writeInt16LE(16384, 0);
        pcm.writeInt16LE(-16384, 2);
        const samples = pcm16ToFloat32(pcm);
        assert.equal(samples.length, 2);
        assert.equal(samples[0], 0.5);
        assert.equal(samples[1], -0.5);
    });

    it('finds encoder/decoder/joiner/tokens in a model directory', () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ears-parakeet-files-'));
        writeFakeModel(dir);
        const files = findModelFiles(dir);
        assert.ok(files.encoder.endsWith('encoder.int8.onnx'));
        assert.ok(files.tokens.endsWith('tokens.txt'));
        const config = buildRecognizerConfig(files, { numThreads: 2 });
        assert.equal(config.modelConfig.modelType, 'nemo_transducer');
        assert.equal(config.featConfig.sampleRate, 16000);
        fs.rmSync(dir, { recursive: true, force: true });
    });

    it('transcribes with a mocked OfflineRecognizer and does not download', async () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ears-parakeet-mock-'));
        writeFakeModel(dir);
        const calls = [];
        const engine = createParakeetEngine({
            modelDir: dir,
            log() {},
            sherpa: {},
            createRecognizer: (config) => {
                calls.push(config);
                return {
                    createStream() {
                        return {
                            acceptWaveform(payload) {
                                calls.push(payload);
                            },
                        };
                    },
                    decode() {},
                    getResult() {
                        return { text: '  hello parakeet  ' };
                    },
                };
            },
        });
        const pcm = Buffer.alloc(4);
        pcm.writeInt16LE(100, 0);
        const text = await engine.transcribe(pcm);
        assert.equal(text, 'hello parakeet');
        assert.equal(calls[0].modelConfig.transducer.encoder, path.join(dir, 'encoder.int8.onnx'));
        assert.ok(calls[1].samples instanceof Float32Array);
        assert.equal(calls[1].sampleRate, 16000);
        engine.dispose();
        fs.rmSync(dir, { recursive: true, force: true });
    });

    it('auto-downloads and unpacks when the model directory is empty', async () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ears-parakeet-dl-'));
        const modelDir = path.join(root, 'parakeet');
        let downloaded = null;
        const files = await ensureParakeetModel({
            modelDir,
            modelUrl: 'https://example.test/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8.tar.bz2',
            log() {},
            fetchImpl: async (url) => {
                downloaded = url;
                return {
                    ok: true,
                    status: 200,
                    body: null,
                    async arrayBuffer() {
                        return Buffer.from('fake-archive');
                    },
                    async text() {
                        return '';
                    },
                };
            },
            extractImpl: (_archive, dest) => {
                writeFakeModel(path.join(dest, 'sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8'));
            },
        });
        assert.match(downloaded, /parakeet-tdt-0.6b-v2-int8/);
        assert.ok(files.encoder.includes('encoder.int8.onnx'));
        fs.rmSync(root, { recursive: true, force: true });
    });

    it('explains when the optional sherpa-onnx-node package is missing', () => {
        const Module = require('module');
        const original = Module._load;
        Module._load = function patchedLoad(request, parent, isMain) {
            if (request === 'sherpa-onnx-node') {
                const err = new Error("Cannot find module 'sherpa-onnx-node'");
                err.code = 'MODULE_NOT_FOUND';
                throw err;
            }
            return original.call(this, request, parent, isMain);
        };
        try {
            assert.throws(() => loadSherpa(), /optional sherpa-onnx-node package/);
        } finally {
            Module._load = original;
        }
    });
});
