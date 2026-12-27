'use strict';

const { witaiLangFromSpeechLang } = require('../config');

const MIN_INTERVAL_MS = 1000;

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Parse Wit.ai speech responses, which may be:
 * - an already-parsed object
 * - a single JSON object
 * - concatenated JSON objects (issue #1)
 */
function parseMultijson(input) {
    if (input && typeof input === 'object') return input;
    if (typeof input !== 'string') return input;
    const text = input.trim();
    if (!text) return null;

    try {
        return JSON.parse(text);
    } catch {
        // Fall through to concatenated-object parsing.
    }

    const objects = [];
    let isEscaped = false;
    let inString = false;
    let depth = 0;
    let start = -1;

    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        if (isEscaped) {
            isEscaped = false;
            continue;
        }
        if (char === '\\') {
            if (inString) isEscaped = true;
            continue;
        }
        if (char === '"') {
            inString = !inString;
            continue;
        }
        if (inString) continue;
        if (char === '{') {
            if (depth === 0) start = i;
            depth += 1;
        } else if (char === '}') {
            depth -= 1;
            if (depth < 0) throw new Error('Invalid Wit.ai JSON: unbalanced brackets');
            if (depth === 0 && start >= 0) {
                objects.push(JSON.parse(text.slice(start, i + 1)));
                start = -1;
            }
        }
    }
    if (depth !== 0) throw new Error('Invalid Wit.ai JSON: unbalanced brackets');
    if (!objects.length) throw new Error('Wit.ai response did not contain JSON');
    return objects.length === 1 ? objects[0] : objects;
}

function extractTranscript(parsed) {
    const list = Array.isArray(parsed) ? parsed : [parsed];
    for (let i = list.length - 1; i >= 0; i--) {
        const obj = list[i];
        if (!obj || typeof obj !== 'object') continue;
        if (obj.type && obj.type !== 'FINAL_TRANSCRIPTION' && list.length > 1) continue;
        if (typeof obj._text === 'string' && obj._text.length) return obj._text;
        if (typeof obj.text === 'string' && obj.text.length) return obj.text;
    }
    const last = list[list.length - 1];
    if (last && typeof last === 'object') {
        if (typeof last._text === 'string' && last._text.length) return last._text;
        if (typeof last.text === 'string' && last.text.length) return last.text;
    }
    return null;
}

function createWitaiClient(options = {}) {
    const token = options.token;
    const apiUrl = options.apiUrl || 'https://api.wit.ai/speech';
    const appsUrl = options.appsUrl || 'https://api.wit.ai/apps?offset=0&limit=100';
    const fetchImpl = options.fetchImpl || globalThis.fetch;
    const now = options.now || (() => Date.now());
    const wait = options.sleep || sleep;
    let lastCallAt = null;
    let chain = Promise.resolve();

    async function throttle() {
        if (lastCallAt == null) return;
        const elapsed = now() - lastCallAt;
        if (elapsed < MIN_INTERVAL_MS) {
            await wait(MIN_INTERVAL_MS - elapsed);
        }
    }

    async function transcribe(pcm16Mono) {
        const run = async () => {
            await throttle();
            const response = await fetchImpl(apiUrl, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'audio/raw;encoding=signed-integer;bits=16;rate=16000;endian=little',
                    Accept: 'application/json',
                },
                body: pcm16Mono,
            });
            lastCallAt = now();
            const raw = await response.text();
            if (!response.ok) {
                throw new Error(`Wit.ai HTTP ${response.status}: ${raw.slice(0, 300)}`);
            }
            const parsed = parseMultijson(raw);
            return extractTranscript(parsed);
        };

        const pending = chain.then(run, run);
        chain = pending.catch(() => {});
        return pending;
    }

    async function listApps() {
        const response = await fetchImpl(appsUrl, {
            headers: {
                Authorization: `Bearer ${token}`,
                Accept: 'application/json',
            },
        });
        const raw = await response.text();
        if (!response.ok) {
            throw new Error(`Wit.ai apps HTTP ${response.status}: ${raw.slice(0, 300)}`);
        }
        return parseMultijson(raw);
    }

    async function updateAppLang(appId, lang) {
        const response = await fetchImpl(`https://api.wit.ai/apps/${appId}`, {
            method: 'PUT',
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
                Accept: 'application/json',
            },
            body: JSON.stringify({ lang: witaiLangFromSpeechLang(lang) }),
        });
        const raw = await response.text();
        if (!response.ok) {
            throw new Error(`Wit.ai language update HTTP ${response.status}: ${raw.slice(0, 300)}`);
        }
        return parseMultijson(raw);
    }

    return {
        transcribe,
        listApps,
        updateAppLang,
        parseMultijson,
        extractTranscript,
    };
}

module.exports = {
    MIN_INTERVAL_MS,
    parseMultijson,
    extractTranscript,
    createWitaiClient,
};
