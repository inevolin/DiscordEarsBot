'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');
const { ROOT } = require('../config');
const { pcm16ToFloat32, silencePcm16, STT_SAMPLE_RATE } = require('./pcm');

const DEFAULT_MODEL_NAME = 'sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8';
const DEFAULT_MODEL_URL = `https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/${DEFAULT_MODEL_NAME}.tar.bz2`;
const DEFAULT_MODEL_DIR = path.join(ROOT, 'models', 'parakeet');

function defaultModelDir() {
    return DEFAULT_MODEL_DIR;
}

function loadSherpa(explicit) {
    if (explicit) return explicit;
    try {
        return require('sherpa-onnx-node');
    } catch (err) {
        const missing = new Error(
            'Parakeet needs the optional sherpa-onnx-node package, which is not installed on this machine. ' +
            'Run npm install sherpa-onnx-node, or set SPEECH_METHOD=moonshine for the free local default. ' +
            `(${err.message})`
        );
        missing.cause = err;
        throw missing;
    }
}

function listFiles(dir) {
    if (!dir || !fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return [];
    return fs.readdirSync(dir);
}

function pickFile(dir, names) {
    const files = listFiles(dir);
    for (const name of names) {
        if (files.includes(name)) return path.join(dir, name);
    }
    const lower = files.map((name) => name.toLowerCase());
    for (const name of names) {
        const idx = lower.indexOf(name.toLowerCase());
        if (idx >= 0) return path.join(dir, files[idx]);
    }
    return null;
}

function findModelFiles(dir) {
    if (!dir || !fs.existsSync(dir)) return null;
    const encoder = pickFile(dir, ['encoder.int8.onnx', 'encoder.onnx']);
    const decoder = pickFile(dir, ['decoder.int8.onnx', 'decoder.onnx']);
    const joiner = pickFile(dir, ['joiner.int8.onnx', 'joiner.onnx']);
    const tokens = pickFile(dir, ['tokens.txt']);
    if (!encoder || !decoder || !joiner || !tokens) return null;
    const ortConfig = pickFile(dir, ['ort.config']);
    return { dir, encoder, decoder, joiner, tokens, ortConfig };
}

function candidateModelDirs(modelDir) {
    const resolved = path.resolve(modelDir);
    const dirs = [resolved];
    if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
        for (const name of listFiles(resolved)) {
            const child = path.join(resolved, name);
            try {
                if (fs.statSync(child).isDirectory()) dirs.push(child);
            } catch {
                // Ignore unreadable entries.
            }
        }
    }
    const parent = path.dirname(resolved);
    const nestedDefault = path.join(parent, DEFAULT_MODEL_NAME);
    if (!dirs.includes(nestedDefault)) dirs.push(nestedDefault);
    dirs.push(path.join(resolved, DEFAULT_MODEL_NAME));
    return dirs;
}

function resolveExistingModel(modelDir) {
    for (const dir of candidateModelDirs(modelDir)) {
        const files = findModelFiles(dir);
        if (files) return files;
    }
    return null;
}

async function downloadToFile(url, dest, fetchImpl) {
    const response = await fetchImpl(url);
    if (!response.ok) {
        let snippet = '';
        try {
            snippet = (await response.text()).slice(0, 200);
        } catch {
            snippet = '';
        }
        throw new Error(`Parakeet model download failed (HTTP ${response.status}) from ${url}${snippet ? ': ' + snippet : ''}`);
    }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (response.body && typeof Readable.fromWeb === 'function') {
        await pipeline(Readable.fromWeb(response.body), fs.createWriteStream(dest));
        return dest;
    }
    const buf = Buffer.from(await response.arrayBuffer());
    fs.writeFileSync(dest, buf);
    return dest;
}

function extractArchive(archivePath, destDir, extractImpl) {
    fs.mkdirSync(destDir, { recursive: true });
    if (extractImpl) return extractImpl(archivePath, destDir);
    const result = spawnSync('tar', ['-xf', archivePath, '-C', destDir], { encoding: 'utf8' });
    if (result.error) {
        throw new Error(
            `Could not unpack the Parakeet model with tar: ${result.error.message}. ` +
            'Install tar (and bzip2 for .tar.bz2 archives), or unpack the model yourself and set PARAKEET_MODEL_DIR.'
        );
    }
    if (result.status !== 0) {
        throw new Error(
            `Could not unpack the Parakeet model: ${(result.stderr || result.stdout || 'tar failed').trim()}. ` +
            'Install tar and bzip2, or unpack the model yourself and set PARAKEET_MODEL_DIR.'
        );
    }
    return destDir;
}

async function ensureParakeetModel(options = {}) {
    const modelDir = path.resolve(options.modelDir || defaultModelDir());
    const existing = resolveExistingModel(modelDir);
    if (existing) return existing;

    const url = options.modelUrl || DEFAULT_MODEL_URL;
    const fetchImpl = options.fetchImpl || globalThis.fetch;
    const log = options.log || console.log;
    const downloadDir = path.dirname(modelDir);
    fs.mkdirSync(downloadDir, { recursive: true });

    const archiveName = path.basename(new URL(url).pathname) || `${DEFAULT_MODEL_NAME}.tar.bz2`;
    const archivePath = path.join(os.tmpdir(), `ears-parakeet-${process.pid}-${archiveName}`);
    log(`Parakeet: downloading ${archiveName} once into ${modelDir}. This model is large (about 460 MB).`);
    try {
        await downloadToFile(url, archivePath, fetchImpl);
        extractArchive(archivePath, downloadDir, options.extractImpl);
        if (!resolveExistingModel(modelDir) && downloadDir !== modelDir) {
            extractArchive(archivePath, modelDir, options.extractImpl);
        }
    } finally {
        try { fs.unlinkSync(archivePath); } catch { /* temp archive may already be gone */ }
    }

    const files = resolveExistingModel(modelDir);
    if (!files) {
        throw new Error(
            `Parakeet model files were not found in ${modelDir} after download. ` +
            'Expected encoder/decoder/joiner ONNX files plus tokens.txt. ' +
            'Set PARAKEET_MODEL_DIR to a folder that already contains those files.'
        );
    }
    log(`Parakeet: model ready in ${files.dir}`);
    return files;
}

function buildRecognizerConfig(files, options = {}) {
    const provider = files.ortConfig ? `cpu:${files.ortConfig}` : 'cpu';
    return {
        featConfig: {
            sampleRate: STT_SAMPLE_RATE,
            featureDim: 80,
        },
        modelConfig: {
            transducer: {
                encoder: files.encoder,
                decoder: files.decoder,
                joiner: files.joiner,
            },
            tokens: files.tokens,
            numThreads: Number(options.numThreads || 2),
            provider,
            debug: 0,
            modelType: 'nemo_transducer',
        },
    };
}

function createParakeetEngine(options = {}) {
    const modelDir = path.resolve(options.modelDir || defaultModelDir());
    const modelUrl = options.modelUrl || DEFAULT_MODEL_URL;
    const log = options.log || console.log;
    let sherpa = options.sherpa || null;
    let recognizer = options.recognizer || null;
    let files = options.files || null;
    let loading = null;
    let chain = Promise.resolve();

    function enqueue(task) {
        const pending = chain.then(task, task);
        chain = pending.catch(() => {});
        return pending;
    }

    async function loadRecognizer() {
        if (recognizer) return recognizer;
        if (loading) return loading;
        loading = (async () => {
            sherpa = loadSherpa(sherpa);
            files = files || await ensureParakeetModel({
                modelDir,
                modelUrl,
                fetchImpl: options.fetchImpl,
                extractImpl: options.extractImpl,
                log,
            });
            const config = buildRecognizerConfig(files, options);
            recognizer = options.createRecognizer
                ? options.createRecognizer(config)
                : new sherpa.OfflineRecognizer(config);
            log(`Parakeet: ready (${files.dir})`);
            return recognizer;
        })();
        try {
            return await loading;
        } finally {
            loading = null;
        }
    }

    async function transcribe(pcm16Mono) {
        return enqueue(async () => {
            const rec = await loadRecognizer();
            const samples = pcm16ToFloat32(pcm16Mono);
            const stream = rec.createStream();
            stream.acceptWaveform({ sampleRate: STT_SAMPLE_RATE, samples });
            if (typeof rec.decodeAsync === 'function') {
                await rec.decodeAsync(stream);
            } else {
                rec.decode(stream);
            }
            const result = rec.getResult(stream);
            const text = result && result.text ? String(result.text).trim() : '';
            return text || null;
        });
    }

    async function selfTest() {
        const started = Date.now();
        await transcribe(silencePcm16(1));
        return {
            ok: true,
            inferMs: Date.now() - started,
            modelDir: files ? files.dir : modelDir,
            loaded: Boolean(recognizer),
        };
    }

    async function status() {
        const info = {
            modelDir: files ? files.dir : modelDir,
            modelUrl,
            loaded: Boolean(recognizer),
            present: Boolean(resolveExistingModel(modelDir) || files),
        };
        try {
            loadSherpa(sherpa);
            info.sherpa = 'installed';
        } catch (err) {
            info.error = err.message;
            return info;
        }
        try {
            const result = await selfTest();
            info.inferMs = result.inferMs;
            info.loaded = true;
            info.modelDir = result.modelDir;
        } catch (err) {
            info.error = err.message;
        }
        return info;
    }

    function dispose() {
        recognizer = null;
        loading = null;
    }

    return {
        transcribe,
        selfTest,
        status,
        dispose,
        loadRecognizer,
        isLoaded: () => Boolean(recognizer),
        modelDir,
        modelUrl,
    };
}

module.exports = {
    DEFAULT_MODEL_NAME,
    DEFAULT_MODEL_URL,
    DEFAULT_MODEL_DIR,
    createParakeetEngine,
    ensureParakeetModel,
    findModelFiles,
    resolveExistingModel,
    buildRecognizerConfig,
    loadSherpa,
    pcm16ToFloat32,
};
