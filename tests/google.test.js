'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createGoogleClient } = require('../src/stt/google');
const { loadConfig, validateGoogleCredentials, googleLangFromSpeechLang } = require('../src/config');

function writeTemp(name, contents) {
    const file = path.join(os.tmpdir(), `ears-${name}-${Date.now()}.json`);
    fs.writeFileSync(file, contents);
    return file;
}

describe('Google Cloud Speech adapter', () => {
    it('does not construct a client until google is actually used', async () => {
        let constructed = 0;
        class FakeSpeechClient {
            constructor() {
                constructed += 1;
            }
            async recognize() {
                return [{ results: [{ alternatives: [{ transcript: 'guten tag' }] }] }];
            }
        }
        const creds = writeTemp('good', JSON.stringify({
            type: 'service_account',
            private_key: '-----BEGIN KEY-----',
            client_email: 'bot@example.iam.gserviceaccount.com',
        }));
        const engine = createGoogleClient({ credentialsPath: creds, SpeechClient: FakeSpeechClient });
        assert.equal(engine.isInitialized(), false);
        assert.equal(constructed, 0);
        const text = await engine.transcribe(Buffer.alloc(3200), 'de-DE');
        assert.equal(text, 'guten tag');
        assert.equal(constructed, 1);
        fs.unlinkSync(creds);
    });

    it('passes the configured language code through to recognize()', async () => {
        let seenLang = null;
        class FakeSpeechClient {
            async recognize(request) {
                seenLang = request.config.languageCode;
                assert.equal(request.config.sampleRateHertz, 16000);
                return [{ results: [{ alternatives: [{ transcript: 'hello' }] }] }];
            }
        }
        const engine = createGoogleClient({
            credentialsPath: '/unused',
            client: new FakeSpeechClient(),
        });
        await engine.transcribe(Buffer.alloc(100), 'de');
        assert.equal(seenLang, 'de-DE');
        await engine.transcribe(Buffer.alloc(100), 'en-US');
        assert.equal(seenLang, 'en-US');
    });

    it('fails clearly when credentials are missing or malformed', () => {
        assert.throws(
            () => validateGoogleCredentials('/tmp/does-not-exist-ears-google.json'),
            /no credentials file was found/
        );
        const badJson = writeTemp('bad', '{not json');
        assert.throws(() => validateGoogleCredentials(badJson), /not valid JSON/);
        fs.unlinkSync(badJson);
        const missingKey = writeTemp('nokey', JSON.stringify({ type: 'service_account', client_email: 'a@b' }));
        assert.throws(() => validateGoogleCredentials(missingKey), /private_key/);
        fs.unlinkSync(missingKey);
    });

    it('maps short language codes to Google BCP-47 tags', () => {
        assert.equal(googleLangFromSpeechLang('de'), 'de-DE');
        assert.equal(googleLangFromSpeechLang('en'), 'en-US');
        assert.equal(googleLangFromSpeechLang('de-DE'), 'de-DE');
    });

    it('does not require Google credentials when another engine is selected', () => {
        const config = loadConfig({
            env: { DISCORD_TOK: 'abc', SPEECH_METHOD: 'vosk' },
            settings: {},
        });
        assert.equal(config.speechMethod, 'vosk');
    });
});
