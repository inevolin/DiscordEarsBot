'use strict';

const fs = require('fs');
const path = require('path');
const { ROOT, voskLangFromSpeechLang } = require('../config');

function createVoskEngine(options = {}) {
    let vosk = options.vosk || null;
    const models = new Map();
    const modelsRoot = options.modelsRoot || path.join(ROOT, 'vosk_models');

    function loadVosk() {
        if (vosk) return vosk;
        vosk = require('vosk');
        vosk.setLogLevel(-1);
        return vosk;
    }

    function modelPathFor(lang) {
        return path.join(modelsRoot, voskLangFromSpeechLang(lang));
    }

    function getModel(lang) {
        const code = voskLangFromSpeechLang(lang);
        if (models.has(code)) return models.get(code);
        const modelPath = modelPathFor(code);
        if (!fs.existsSync(modelPath)) {
            throw new Error(
                `No Vosk model loaded for "${code}". Expected ${modelPath}. ` +
                'Download a model from https://alphacephei.com/vosk/models.'
            );
        }
        const lib = loadVosk();
        const model = new lib.Model(modelPath);
        models.set(code, model);
        return model;
    }

    function transcribe(pcm16Mono, lang) {
        const lib = loadVosk();
        const model = getModel(lang);
        // One recognizer per utterance so overlapping speakers cannot mix state.
        const recognizer = new lib.Recognizer({ model, sampleRate: 16000 });
        try {
            recognizer.acceptWaveform(pcm16Mono);
            const result = recognizer.finalResult();
            const text = result && result.text ? String(result.text).trim() : '';
            return text || null;
        } finally {
            if (typeof recognizer.free === 'function') recognizer.free();
        }
    }

    function availableLanguages() {
        if (!fs.existsSync(modelsRoot)) return [];
        return fs.readdirSync(modelsRoot).filter((name) => {
            const full = path.join(modelsRoot, name);
            return fs.statSync(full).isDirectory();
        });
    }

    function selfTest(lang) {
        const started = Date.now();
        transcribe(Buffer.alloc(32000), lang); // 1 s of 16 kHz silence
        return { ok: true, inferMs: Date.now() - started, languages: availableLanguages() };
    }

    function dispose() {
        for (const model of models.values()) {
            if (model && typeof model.free === 'function') model.free();
        }
        models.clear();
    }

    return {
        transcribe,
        getModel,
        availableLanguages,
        selfTest,
        dispose,
        isLoaded: () => models.size > 0,
    };
}

module.exports = { createVoskEngine };
