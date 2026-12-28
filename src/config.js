'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SETTINGS_FILE = path.join(ROOT, 'settings.json');
const SPEECH_METHODS = ['moonshine', 'parakeet', 'openai', 'groq', 'whisper', 'vosk', 'google'];
const SPEECH_METHOD_ALIASES = {
    'faster-whisper': 'whisper',
    'faster_whisper': 'whisper',
    'witai': 'witai',
    'wit.ai': 'witai',
    'wit-ai': 'witai',
};

const WITAI_REMOVED_MESSAGE =
    'Wit.ai was removed from DiscordEarsBot. Use SPEECH_METHOD=moonshine for the free local default, ' +
    'or SPEECH_METHOD=openai / SPEECH_METHOD=groq for modern cloud speech-to-text.';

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

function envOrSettingKeys(env, settings, keys, fallback = null) {
    for (const key of keys) {
        if (env[key] !== undefined && env[key] !== '') return env[key];
    }
    for (const key of keys) {
        if (settings[key] !== undefined && settings[key] !== '') return settings[key];
    }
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

function normalizeSpeechMethod(raw) {
    const speechMethod = String(raw || 'moonshine').trim().toLowerCase();
    return SPEECH_METHOD_ALIASES[speechMethod] || speechMethod;
}

function isLocalBaseUrl(baseUrl) {
    try {
        const hostname = new URL(baseUrl).hostname.toLowerCase();
        return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1' || hostname === '[::1]';
    } catch {
        return false;
    }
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

function resolvePathMaybeRelative(value, fallback) {
    const raw = value || fallback;
    if (!raw) return fallback;
    return path.isAbsolute(raw) ? raw : path.resolve(ROOT, raw);
}

function loadConfig(options = {}) {
    const env = options.env || process.env;
    const settings = options.settings || readSettingsFile(options.settingsFile || SETTINGS_FILE);
    const speechMethod = normalizeSpeechMethod(envOrSetting(env, settings, 'SPEECH_METHOD', 'moonshine'));
    const discordToken = envOrSetting(env, settings, 'DISCORD_TOK', null);
    const speechLang = String(envOrSetting(env, settings, 'SPEECH_LANG', 'en-US')).trim();
    const ignoreBotAudio = parseBoolean(envOrSetting(env, settings, 'IGNORE_BOT_AUDIO', true), true);
    const googleCredentialsPath = resolveGoogleCredentialsPath(env, settings);

    if (speechMethod === 'witai') {
        throw new Error(WITAI_REMOVED_MESSAGE);
    }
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

    const moonshineCacheDir = resolvePathMaybeRelative(
        envOrSettingKeys(env, settings, ['MOONSHINE_CACHE_DIR', 'moonshine_cache_dir'], null)
            || envOrSettingKeys(env, settings, ['HF_HOME', 'hf_home'], null),
        path.join(ROOT, '.cache', 'moonshine')
    );
    const parakeetModelDir = resolvePathMaybeRelative(
        envOrSettingKeys(env, settings, ['PARAKEET_MODEL_DIR', 'parakeet_model_dir'], null),
        path.join(ROOT, 'models', 'parakeet')
    );

    let openaiBaseUrl = envOrSettingKeys(env, settings, ['OPENAI_BASE_URL', 'openai_base_url'], null);
    let openaiApiKey = envOrSettingKeys(env, settings, ['OPENAI_API_KEY', 'openai_api_key'], null);
    let openaiModel = envOrSettingKeys(env, settings, ['OPENAI_MODEL', 'openai_model'], null);

    if (speechMethod === 'groq') {
        openaiBaseUrl = openaiBaseUrl || 'https://api.groq.com/openai/v1';
        openaiApiKey = envOrSettingKeys(env, settings, ['GROQ_API_KEY', 'groq_api_key'], null) || openaiApiKey;
        openaiModel = envOrSettingKeys(env, settings, ['GROQ_MODEL', 'groq_model'], null) || openaiModel || 'whisper-large-v3-turbo';
        if (!openaiApiKey) {
            throw new Error(
                'SPEECH_METHOD is groq, but GROQ_API_KEY is missing. Set GROQ_API_KEY (or OPENAI_API_KEY) and try again.'
            );
        }
    } else if (speechMethod === 'openai') {
        openaiBaseUrl = openaiBaseUrl || 'https://api.openai.com/v1';
        openaiModel = openaiModel || 'gpt-4o-mini-transcribe';
        if (!openaiApiKey && !isLocalBaseUrl(openaiBaseUrl)) {
            throw new Error(
                'SPEECH_METHOD is openai, but OPENAI_API_KEY is missing. Set OPENAI_API_KEY, ' +
                'or point OPENAI_BASE_URL at a local server such as http://127.0.0.1:8000/v1.'
            );
        }
    }

    return {
        root: ROOT,
        discordToken,
        speechMethod,
        speechLang,
        ignoreBotAudio,
        googleCredentialsPath,
        whisperModel: envOrSetting(env, settings, 'WHISPER_MODEL', 'base'),
        whisperPython: envOrSetting(env, settings, 'WHISPER_PYTHON', null),
        moonshineModel: envOrSettingKeys(env, settings, ['MOONSHINE_MODEL', 'moonshine_model'], 'onnx-community/moonshine-base-ONNX'),
        moonshineDtype: envOrSettingKeys(env, settings, ['MOONSHINE_DTYPE', 'moonshine_dtype'], 'q8'),
        moonshineCacheDir,
        parakeetModelDir,
        parakeetModelUrl: envOrSettingKeys(
            env,
            settings,
            ['PARAKEET_MODEL_URL', 'parakeet_model_url'],
            'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8.tar.bz2'
        ),
        openaiBaseUrl,
        openaiApiKey,
        openaiModel,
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

function isCloudSpeechMethod(speechMethod) {
    return speechMethod === 'google' || speechMethod === 'openai' || speechMethod === 'groq';
}

module.exports = {
    ROOT,
    SETTINGS_FILE,
    SPEECH_METHODS,
    WITAI_REMOVED_MESSAGE,
    loadConfig,
    readSettingsFile,
    validateGoogleCredentials,
    voskLangFromSpeechLang,
    whisperLangFromSpeechLang,
    googleLangFromSpeechLang,
    isCloudSpeechMethod,
    isLocalBaseUrl,
    normalizeSpeechMethod,
};
