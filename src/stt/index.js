'use strict';

const { createVoskEngine } = require('./vosk');
const { createWhisperEngine } = require('./whisper');
const { createGoogleClient } = require('./google');
const { createMoonshineEngine } = require('./moonshine');
const { createParakeetEngine } = require('./parakeet');
const { createOpenAiClient } = require('./openai');

function createSpeechEngine(config, overrides = {}) {
    const method = config.speechMethod;
    let vosk = null;
    let whisper = null;
    let google = null;
    let moonshine = null;
    let parakeet = null;
    let openai = null;

    if (method === 'vosk') {
        vosk = overrides.vosk || createVoskEngine();
    } else if (method === 'whisper') {
        whisper = overrides.whisper || createWhisperEngine({
            python: config.whisperPython,
            model: config.whisperModel,
        });
    } else if (method === 'google') {
        google = overrides.google || createGoogleClient({
            credentialsPath: config.googleCredentialsPath,
        });
    } else if (method === 'moonshine') {
        moonshine = overrides.moonshine || createMoonshineEngine({
            model: config.moonshineModel,
            dtype: config.moonshineDtype,
            cacheDir: config.moonshineCacheDir,
        });
    } else if (method === 'parakeet') {
        parakeet = overrides.parakeet || createParakeetEngine({
            modelDir: config.parakeetModelDir,
            modelUrl: config.parakeetModelUrl,
        });
    } else if (method === 'openai' || method === 'groq') {
        openai = overrides.openai || createOpenAiClient({
            provider: method,
            baseUrl: config.openaiBaseUrl,
            apiKey: config.openaiApiKey,
            model: config.openaiModel,
        });
    }

    async function transcribe(pcm16Mono, lang) {
        if (method === 'vosk') return vosk.transcribe(pcm16Mono, lang);
        if (method === 'whisper') return whisper.transcribe(pcm16Mono, lang);
        if (method === 'google') return google.transcribe(pcm16Mono, lang);
        if (method === 'moonshine') return moonshine.transcribe(pcm16Mono, lang);
        if (method === 'parakeet') return parakeet.transcribe(pcm16Mono, lang);
        if (method === 'openai' || method === 'groq') return openai.transcribe(pcm16Mono, lang);
        throw new Error(`Unsupported speech method: ${method}`);
    }

    async function status(lang) {
        const ramMb = Math.round(process.memoryUsage().rss / 1048576);
        const lines = [
            `**Speech method:** ${method}`,
            `**Language:** ${lang}`,
            `**Bot RAM:** ${ramMb} MB`,
        ];
        if (method === 'vosk') {
            const langs = vosk.availableLanguages();
            lines.push(`**Vosk models:** ${langs.join(', ') || 'none'}`);
            try {
                const result = vosk.selfTest(lang);
                lines.push(`**Self-test:** OK, 1 s test clip decoded in ${result.inferMs} ms`);
            } catch (err) {
                lines.push(`**Self-test:** FAILED: ${err.message}`);
            }
        } else if (method === 'whisper') {
            const info = await whisper.status();
            lines.push(
                `**Worker:** ${info.running ? 'running' : 'NOT running'}, pid ${info.pid}, ` +
                `up ${info.upMinutes} min, restarts ${info.restarts}, queued clips ${info.queued}`
            );
            if (info.error) lines.push(`**Self-test:** FAILED: ${info.error}`);
            else if (info.model) {
                lines.push(`**Model:** ${info.model} (${info.compute_type}, ${info.cpu_threads} threads)`);
                lines.push(`**Self-test:** OK, 1 s test clip decoded in ${info.infer_ms} ms (round trip ${info.roundTripMs} ms)`);
            }
        } else if (method === 'google') {
            lines.push(`**Google credentials:** ${config.googleCredentialsPath}`);
            lines.push(`**Client initialized:** ${google.isInitialized() ? 'yes' : 'not yet (lazy)'}`);
        } else if (method === 'moonshine') {
            const info = await moonshine.status();
            lines.push(`**Model:** ${info.model} (${info.dtype})`);
            lines.push(`**Cache:** ${info.cacheDir}`);
            lines.push(`**Loaded:** ${info.loaded ? 'yes' : 'not yet'}`);
            if (info.error) lines.push(`**Self-test:** FAILED: ${info.error}`);
            else lines.push(`**Self-test:** OK, 1 s test clip decoded in ${info.inferMs} ms`);
        } else if (method === 'parakeet') {
            const info = await parakeet.status();
            lines.push(`**Model dir:** ${info.modelDir}`);
            lines.push(`**Loaded:** ${info.loaded ? 'yes' : 'not yet'}`);
            if (info.error) lines.push(`**Self-test:** FAILED: ${info.error}`);
            else lines.push(`**Self-test:** OK, 1 s test clip decoded in ${info.inferMs} ms`);
        } else if (method === 'openai' || method === 'groq') {
            const info = await openai.status();
            lines.push(`**Endpoint:** ${info.endpoint}`);
            lines.push(`**Model:** ${info.model}`);
            lines.push(`**API key:** ${info.hasApiKey ? 'set' : 'not set (local server)'}`);
        }
        return lines.join('\n');
    }

    async function setLanguage(lang) {
        return lang;
    }

    function dispose() {
        if (vosk) vosk.dispose();
        if (whisper) whisper.stop();
        if (moonshine) moonshine.dispose();
        if (parakeet) parakeet.dispose();
    }

    return {
        method,
        transcribe,
        status,
        setLanguage,
        dispose,
        vosk,
        whisper,
        google,
        moonshine,
        parakeet,
        openai,
    };
}

module.exports = { createSpeechEngine };
