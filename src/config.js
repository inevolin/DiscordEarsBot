'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SETTINGS_FILE = path.join(ROOT, 'settings.json');
const SPEECH_METHODS = ['vosk', 'whisper', 'witai', 'google'];

function readSettingsFile(filePath = SETTINGS_FILE) {
    if (!fs.existsSync(filePath)) return {};
    try {
        return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (err) {
        throw new Error(`Could not parse ${filePath}: ${err.message}`);
    }
}

function envOrSetting(env, settings, key, fallback = null) {
    if (env[key] !== undefined && env[key] !== '') return env[key];
    if (settings[key] !== undefined && settings[key] !== '') return settings[key];
    return fallback;
}

function parseBoolean(value, fallback) {
    if (value === undefined || value === null || value === '') return fallback;
    if (typeof value === 'boolean') return value;
    const normalized = String(value).trim().toLowerCase();
    if (['1', 'true', 'yes', 'on'].includes(normalized)) return true;
    if (['0', 'false', 'no', 'off'].includes(normalized)) return false;
    return fallback;
}

function resolveGoogleCredentialsPath(env, settings) {
    const explicit = envOrSetting(env, settings, 'GOOGLE_APPLICATION_CREDENTIALS', null)
        || envOrSetting(env, settings, 'GSPEECH_KEY', null);
    if (explicit) return path.isAbsolute(explicit) ? explicit : path.resolve(ROOT, explicit);
    const fallback = path.join(ROOT, 'gspeech_key.json');
    return fallback;
}

function validateGoogleCredentials(credentialsPath) {
    if (!credentialsPath || !fs.existsSync(credentialsPath)) {
        throw new Error(
            'Google Cloud Speech is selected, but no credentials file was found. ' +
            'Set GOOGLE_APPLICATION_CREDENTIALS to a service-account JSON key, or place gspeech_key.json in the bot directory.'
        );
    }
    let parsed;
    try {
        parsed = JSON.parse(fs.readFileSync(credentialsPath, 'utf8'));
    } catch (err) {
        throw new Error(
            `Google Cloud Speech credentials at ${credentialsPath} are not valid JSON: ${err.message}`
        );
    }
    if (!parsed || typeof parsed !== 'object') {
        throw new Error(`Google Cloud Speech credentials at ${credentialsPath} must be a JSON object.`);
    }
    if (parsed.type && parsed.type !== 'service_account') {
        throw new Error(
            `Google Cloud Speech credentials at ${credentialsPath} must be a service-account key (found type "${parsed.type}").`
        );
    }
    if (!parsed.private_key || typeof parsed.private_key !== 'string') {
        throw new Error(
            `Google Cloud Speech credentials at ${credentialsPath} are missing a private_key string. ` +
            'Download a JSON key from Google Cloud IAM and point GOOGLE_APPLICATION_CREDENTIALS at that file.'
        );
    }
    if (!parsed.client_email) {
        throw new Error(
            `Google Cloud Speech credentials at ${credentialsPath} are missing client_email.`
        );
    }
    return parsed;
}

function loadConfig(options = {}) {
    const env = options.env || process.env;
    const settings = options.settings || readSettingsFile(options.settingsFile || SETTINGS_FILE);
    const speechMethod = String(envOrSetting(env, settings, 'SPEECH_METHOD', 'vosk')).trim().toLowerCase();
    const discordToken = envOrSetting(env, settings, 'DISCORD_TOK', null);
    const witaiToken = envOrSetting(env, settings, 'WITAI_TOK', null);
    const speechLang = String(envOrSetting(env, settings, 'SPEECH_LANG', 'en-US')).trim();
    const ignoreBotAudio = parseBoolean(envOrSetting(env, settings, 'IGNORE_BOT_AUDIO', true), true);
    const googleCredentialsPath = resolveGoogleCredentialsPath(env, settings);

    if (!SPEECH_METHODS.includes(speechMethod)) {
        throw new Error(
            `Invalid SPEECH_METHOD "${speechMethod}". Use one of: ${SPEECH_METHODS.join(', ')}.`
        );
    }
    if (!discordToken) {
        throw new Error(
            'Missing DISCORD_TOK. Set the DISCORD_TOK environment variable or add it to settings.json.'
        );
    }
    if (speechMethod === 'witai' && !witaiToken) {
        throw new Error(
            'SPEECH_METHOD is witai, but WITAI_TOK is missing. Set WITAI_TOK or choose another speech engine.'
        );
    }
    if (speechMethod === 'google') {
        validateGoogleCredentials(googleCredentialsPath);
    }
    if (speechMethod === 'vosk') {
        const modelDir = path.join(ROOT, 'vosk_models', voskLangFromSpeechLang(speechLang));
        if (!fs.existsSync(modelDir)) {
            throw new Error(
                `Vosk model not found at ${modelDir}. The repository ships vosk_models/en. ` +
                'Download another model from https://alphacephei.com/vosk/models and set SPEECH_LANG accordingly.'
            );
        }
    }

    return {
        root: ROOT,
        discordToken,
        witaiToken,
        speechMethod,
        speechLang,
        ignoreBotAudio,
        googleCredentialsPath,
        whisperModel: envOrSetting(env, settings, 'WHISPER_MODEL', 'base'),
        whisperPython: envOrSetting(env, settings, 'WHISPER_PYTHON', null),
        witaiApiUrl: envOrSetting(env, settings, 'WITAI_API_URL', 'https://api.wit.ai/speech'),
        silenceMs: Number(envOrSetting(env, settings, 'SILENCE_MS', 600)),
        debug: parseBoolean(env.DEBUG, false),
    };
}

function voskLangFromSpeechLang(speechLang) {
    const raw = String(speechLang || 'en').trim().toLowerCase();
    if (!raw) return 'en';
    return raw.split(/[-_]/)[0];
}

function whisperLangFromSpeechLang(speechLang) {
    return voskLangFromSpeechLang(speechLang);
}

function googleLangFromSpeechLang(speechLang) {
    const raw = String(speechLang || 'en-US').trim();
    if (!raw) return 'en-US';
    if (raw.includes('-') || raw.includes('_')) return raw.replace('_', '-');
    const map = {
        en: 'en-US',
        de: 'de-DE',
        fr: 'fr-FR',
        es: 'es-ES',
        it: 'it-IT',
        pt: 'pt-BR',
        nl: 'nl-NL',
        pl: 'pl-PL',
        ja: 'ja-JP',
        ko: 'ko-KR',
        zh: 'zh-CN',
        ru: 'ru-RU',
    };
    return map[raw.toLowerCase()] || raw;
}

function witaiLangFromSpeechLang(speechLang) {
    return voskLangFromSpeechLang(speechLang);
}

module.exports = {
    ROOT,
    SETTINGS_FILE,
    SPEECH_METHODS,
    loadConfig,
    readSettingsFile,
    validateGoogleCredentials,
    voskLangFromSpeechLang,
    whisperLangFromSpeechLang,
    googleLangFromSpeechLang,
    witaiLangFromSpeechLang,
};
