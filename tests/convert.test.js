'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
    convertDiscordPcmToStt,
    generateStereoTone,
    pcmPeakAmplitude,
    sttPcmDurationSeconds,
    discordPcmDurationSeconds,
} = require('../src/audio/convert');

describe('convertDiscordPcmToStt', () => {
    it('downsamples 48 kHz stereo 16-bit PCM to 16 kHz mono 16-bit PCM', () => {
        const pcm48 = generateStereoTone({ durationSec: 1, amplitude: 12000 });
        const pcm16 = convertDiscordPcmToStt(pcm48);

        assert.equal(pcm48.length, 48000 * 4);
        assert.equal(pcm16.length, 16000 * 2);
        assert.ok(Math.abs(sttPcmDurationSeconds(pcm16) - 1) < 0.01);
        assert.ok(Math.abs(discordPcmDurationSeconds(pcm48) - 1) < 0.01);
    });

    it('preserves amplitude instead of treating bytes as samples', () => {
        const pcm48 = generateStereoTone({ durationSec: 0.5, amplitude: 16000 });
        const pcm16 = convertDiscordPcmToStt(pcm48);
        const peak = pcmPeakAmplitude(pcm16);

        // The old bug (`new Int16Array(buffer)`) copied each byte into a 16-bit
        // slot, so peaks collapsed into the 0-255 range.
        assert.ok(peak > 1000, `expected speech-level amplitude, got peak ${peak}`);
        assert.ok(peak <= 32767);
        assert.ok(peak > 255, 'peak must exceed the byte-as-sample ceiling');
    });

    it('does not interpret a Node Buffer as an Int16Array of bytes', () => {
        const pcm48 = generateStereoTone({ durationSec: 0.25, amplitude: 8000 });
        const broken = new Int16Array(pcm48);
        let brokenPeak = 0;
        for (const sample of broken) brokenPeak = Math.max(brokenPeak, Math.abs(sample));
        assert.ok(brokenPeak <= 255, 'sanity: the historical bug really does cap samples at byte values');

        const pcm16 = convertDiscordPcmToStt(pcm48);
        assert.ok(pcmPeakAmplitude(pcm16) > 1000);
    });
});
