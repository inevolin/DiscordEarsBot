'use strict';

const STT_SAMPLE_RATE = 16000;

/**
 * Convert 16 kHz mono signed 16-bit little-endian PCM into a Float32Array
 * with samples normalized to roughly [-1, 1].
 */
function pcm16ToFloat32(pcm16Mono) {
    const input = Buffer.isBuffer(pcm16Mono) ? pcm16Mono : Buffer.from(pcm16Mono || []);
    const sampleCount = Math.floor(input.length / 2);
    const samples = new Float32Array(sampleCount);
    for (let i = 0; i < sampleCount; i++) {
        samples[i] = input.readInt16LE(i * 2) / 32768;
    }
    return samples;
}

function silencePcm16(durationSec = 1, sampleRate = STT_SAMPLE_RATE) {
    return Buffer.alloc(Math.round(durationSec * sampleRate) * 2);
}

module.exports = {
    STT_SAMPLE_RATE,
    pcm16ToFloat32,
    silencePcm16,
};
