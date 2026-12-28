'use strict';

const { pcm16MonoToWav } = require('./wav');
const { voskLangFromSpeechLang } = require('../config');

const OPENAI_DEFAULT_BASE_URL = 'https://api.openai.com/v1';
const OPENAI_DEFAULT_MODEL = 'gpt-4o-mini-transcribe';
const GROQ_DEFAULT_BASE_URL = 'https://api.groq.com/openai/v1';
const GROQ_DEFAULT_MODEL = 'whisper-large-v3-turbo';

function trimSlash(url) {
    return String(url || '').replace(/\/+$/, '');
}

function languageCode(lang) {
    if (!lang) return null;
    const code = voskLangFromSpeechLang(lang);
    return code || null;
}

function snippet(text, max = 300) {
    return String(text || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function createOpenAiClient(options = {}) {
    const provider = options.provider || 'openai';
    const baseUrl = trimSlash(options.baseUrl || (provider === 'groq' ? GROQ_DEFAULT_BASE_URL : OPENAI_DEFAULT_BASE_URL));
    const apiKey = options.apiKey || '';
    const model = options.model || (provider === 'groq' ? GROQ_DEFAULT_MODEL : OPENAI_DEFAULT_MODEL);
    const fetchImpl = options.fetchImpl || globalThis.fetch;
    const endpoint = `${baseUrl}/audio/transcriptions`;

    async function transcribe(pcm16Mono, lang) {
        const wav = pcm16MonoToWav(pcm16Mono, 16000);
        const form = new FormData();
        form.append('file', new Blob([wav], { type: 'audio/wav' }), 'audio.wav');
        form.append('model', model);
        const language = languageCode(options.language || lang);
        if (language) form.append('language', language);

        const headers = {};
        if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

        const response = await fetchImpl(endpoint, {
            method: 'POST',
            headers,
            body: form,
        });
        const raw = await response.text();
        if (!response.ok) {
            throw new Error(
                `${provider === 'groq' ? 'Groq' : 'OpenAI'} STT HTTP ${response.status}: ${snippet(raw) || response.statusText || 'request failed'}`
            );
        }
        let parsed;
        try {
            parsed = raw ? JSON.parse(raw) : {};
        } catch (err) {
            throw new Error(
                `${provider === 'groq' ? 'Groq' : 'OpenAI'} STT returned non-JSON (HTTP ${response.status}): ${snippet(raw)}`
            );
        }
        const text = parsed && typeof parsed.text === 'string' ? parsed.text.trim() : '';
        return text || null;
    }

    async function status() {
        return {
            provider,
            baseUrl,
            model,
            hasApiKey: Boolean(apiKey),
            endpoint,
        };
    }

    return {
        transcribe,
        status,
        endpoint,
        baseUrl,
        model,
        provider,
        pcm16MonoToWav,
    };
}

module.exports = {
    OPENAI_DEFAULT_BASE_URL,
    OPENAI_DEFAULT_MODEL,
    GROQ_DEFAULT_BASE_URL,
    GROQ_DEFAULT_MODEL,
    createOpenAiClient,
    pcm16MonoToWav,
    languageCode,
};
