'use strict';

const fs = require('fs');
const path = require('path');
const { ROOT } = require('../config');
const { pcm16ToFloat32, tonePcm16, trimSilence } = require('./pcm');

const DEFAULT_MODEL = 'onnx-community/moonshine-base-ONNX';
const DEFAULT_DTYPE = 'q8';
const BASE_DOWNLOAD_MB = 63;
const TINY_DOWNLOAD_MB = 28;

function defaultCacheDir() {
    return path.join(ROOT, '.cache', 'moonshine');
}

function resolveCacheDir(explicit) {
    if (explicit) return path.resolve(explicit);
    if (process.env.MOONSHINE_CACHE_DIR) return path.resolve(process.env.MOONSHINE_CACHE_DIR);
    if (process.env.HF_HOME) return path.resolve(process.env.HF_HOME);
    return defaultCacheDir();
}

function modelCacheSlug(model) {
    return 'models--' + String(model).replace(/\//g, '--');
}

function isModelCached(cacheDir, model) {
    if (!cacheDir || !model) return false;
    const candidates = [
        path.join(cacheDir, modelCacheSlug(model)),
        path.join(cacheDir, model),
        path.join(cacheDir, 'hub', modelCacheSlug(model)),
    ];
    return candidates.some((candidate) => fs.existsSync(candidate));
}

function estimatedDownloadMb(model) {
    return /tiny/i.test(String(model || '')) ? TINY_DOWNLOAD_MB : BASE_DOWNLOAD_MB;
}

function extractText(output) {
    if (!output) return null;
    if (typeof output === 'string') {
        const text = output.trim();
        return text || null;
    }
    if (Array.isArray(output)) {
        const joined = output.map((item) => extractText(item)).filter(Boolean).join(' ').trim();
        return joined || null;
    }
    if (typeof output.text === 'string') {
        const text = output.text.trim();
        return text || null;
    }
    return null;
}

function createMoonshineEngine(options = {}) {
    const model = options.model || DEFAULT_MODEL;
    const dtype = options.dtype || DEFAULT_DTYPE;
    const cacheDir = resolveCacheDir(options.cacheDir);
    const loadTransformers = options.loadTransformers || (() => require('@huggingface/transformers'));
    const pipelineFactory = options.pipeline || null;
    const log = options.log || console.log;

    let transformers = null;
    let transcriber = null;
    let loading = null;
    let chain = Promise.resolve();
    let lastError = null;

    function enqueue(task) {
        const pending = chain.then(task, task);
        chain = pending.catch(() => {});
        return pending;
    }

    async function loadPipeline() {
        if (transcriber) return transcriber;
        if (loading) return loading;
        loading = (async () => {
            fs.mkdirSync(cacheDir, { recursive: true });
            if (!isModelCached(cacheDir, model)) {
                log(
                    `Moonshine: downloading ${model} (~${estimatedDownloadMb(model)} MB) once. ` +
                    `Later starts reuse the cache in ${cacheDir}.`
                );
            } else {
                log(`Moonshine: loading ${model} (${dtype}) from ${cacheDir}`);
            }
            try {
                if (pipelineFactory) {
                    transcriber = await pipelineFactory('automatic-speech-recognition', model, {
                        dtype,
                        device: 'cpu',
                        cacheDir,
                    });
                } else {
                    transformers = loadTransformers();
                    if (transformers.env) {
                        transformers.env.cacheDir = cacheDir;
                        transformers.env.allowLocalModels = true;
                    }
                    transcriber = await transformers.pipeline('automatic-speech-recognition', model, {
                        dtype,
                        device: 'cpu',
                    });
                }
                lastError = null;
                log(`Moonshine: ready (${model}, dtype ${dtype})`);
                return transcriber;
            } catch (err) {
                lastError = err;
                transcriber = null;
                throw err;
            } finally {
                loading = null;
            }
        })();
        return loading;
    }

    async function transcribe(pcm16Mono) {
        return enqueue(async () => {
            const samples = trimSilence(pcm16ToFloat32(pcm16Mono));
            if (!samples || !samples.length) return null;
            const pipe = await loadPipeline();
            const output = await pipe(samples);
            return extractText(output);
        });
    }

    async function selfTest() {
        const started = Date.now();
        await transcribe(tonePcm16({ durationSec: 0.4 }));
        return {
            ok: true,
            inferMs: Date.now() - started,
            model,
            dtype,
            cacheDir,
            loaded: Boolean(transcriber),
        };
    }

    async function status() {
        const info = {
            model,
            dtype,
            cacheDir,
            loaded: Boolean(transcriber),
            cached: isModelCached(cacheDir, model),
        };
        try {
            const result = await selfTest();
            info.inferMs = result.inferMs;
            info.loaded = true;
        } catch (err) {
            info.error = err.message;
        }
        return info;
    }

    function dispose() {
        const current = transcriber;
        transcriber = null;
        loading = null;
        if (current && typeof current.dispose === 'function') {
            Promise.resolve(current.dispose()).catch((err) => {
                log('Moonshine dispose: ' + err);
            });
        }
    }

    return {
        transcribe,
        selfTest,
        status,
        dispose,
        loadPipeline,
        isLoaded: () => Boolean(transcriber),
        getLastError: () => lastError,
        model,
        dtype,
        cacheDir,
    };
}

module.exports = {
    DEFAULT_MODEL,
    DEFAULT_DTYPE,
    createMoonshineEngine,
    pcm16ToFloat32,
    trimSilence,
    extractText,
    resolveCacheDir,
    isModelCached,
    estimatedDownloadMb,
};
