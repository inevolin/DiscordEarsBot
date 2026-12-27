'use strict';

const { googleLangFromSpeechLang, validateGoogleCredentials } = require('../config');

function createGoogleClient(options = {}) {
    let client = options.client || null;
    const credentialsPath = options.credentialsPath;
    const SpeechClient = options.SpeechClient || null;

    function getClient() {
        if (client) return client;
        validateGoogleCredentials(credentialsPath);
        const speech = SpeechClient ? { SpeechClient } : require('@google-cloud/speech');
        client = new speech.SpeechClient({
            keyFilename: credentialsPath,
        });
        return client;
    }

    async function transcribe(pcm16Mono, lang) {
        const speechClient = getClient();
        const request = {
            audio: { content: Buffer.from(pcm16Mono).toString('base64') },
            config: {
                encoding: 'LINEAR16',
                sampleRateHertz: 16000,
                languageCode: googleLangFromSpeechLang(lang),
            },
        };
        const [response] = await speechClient.recognize(request);
        const transcription = (response.results || [])
            .map((result) => result.alternatives && result.alternatives[0] && result.alternatives[0].transcript)
            .filter(Boolean)
            .join('\n')
            .trim();
        return transcription || null;
    }

    return {
        transcribe,
        getClient,
        isInitialized: () => Boolean(client),
    };
}

module.exports = { createGoogleClient };
