'use strict';

const { createVoskEngine } = require('./vosk');
const { createWhisperEngine } = require('./whisper');
const { createWitaiClient } = require('./witai');
const { createGoogleClient } = require('./google');

function createSpeechEngine(config, overrides = {}) {
    const method = config.speechMethod;
    let vosk = null;
    let whisper = null;
    let witai = null;
    let google = null;

    if (method === 'vosk') {
        vosk = overrides.vosk || createVoskEngine();
    } else if (method === 'whisper') {
        whisper = overrides.whisper || createWhisperEngine({
            python: config.whisperPython,
            model: config.whisperModel,
        });
    } else if (method === 'witai') {
        witai = overrides.witai || createWitaiClient({
            token: config.witaiToken,
            apiUrl: config.witaiApiUrl,
        });
    } else if (method === 'google') {
        google = overrides.google || createGoogleClient({
            credentialsPath: config.googleCredentialsPath,
        });
    }

    async function transcribe(pcm16Mono, lang) {
        if (method === 'vosk') return vosk.transcribe(pcm16Mono, lang);
        if (method === 'whisper') return whisper.transcribe(pcm16Mono, lang);
        if (method === 'witai') return witai.transcribe(pcm16Mono);
        if (method === 'google') return google.transcribe(pcm16Mono, lang);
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
        } else if (method === 'witai') {
            lines.push('**Wit.ai:** native fetch client ready');
        }
        return lines.join('\n');
    }

    async function setLanguage(lang) {
        if (method === 'witai') {
            const apps = await witai.listApps();
            if (!Array.isArray(apps) || !apps.length) {
                throw new Error('No Wit.ai apps found for this token.');
            }
            const results = [];
            for (const app of apps) {
                results.push(await witai.updateAppLang(app.id, lang));
            }
            return results;
        }
        return lang;
    }

    function dispose() {
        if (vosk) vosk.dispose();
        if (whisper) whisper.stop();
    }

    return {
        method,
        transcribe,
        status,
        setLanguage,
        dispose,
        vosk,
        whisper,
        witai,
        google,
    };
}

module.exports = { createSpeechEngine };
