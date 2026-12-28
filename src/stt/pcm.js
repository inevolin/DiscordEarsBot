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

function tonePcm16({
    durationSec = 0.4,
    frequency = 440,
    amplitude = 8000,
    sampleRate = STT_SAMPLE_RATE,
} = {}) {
    const frames = Math.round(durationSec * sampleRate);
    const buf = Buffer.alloc(frames * 2);
    for (let i = 0; i < frames; i++) {
        const sample = Math.round(Math.sin((2 * Math.PI * frequency * i) / sampleRate) * amplitude);
        buf.writeInt16LE(sample, i * 2);
    }
    return buf;
}

function frameRms(samples, start, frameSize) {
    const end = Math.min(samples.length, start + frameSize);
    const count = end - start;
    if (count <= 0) return 0;
    let sum = 0;
    for (let i = start; i < end; i++) {
        sum += samples[i] * samples[i];
    }
    return Math.sqrt(sum / count);
}

/**
 * Trim leading and trailing silence from 16 kHz mono Float32 audio.
 * Uses 20 ms RMS frames, then keeps padding so opening/closing
 * syllables stay intact. Returns null when the whole clip is silence.
 */
function trimSilence(samples, options = {}) {
    const sampleRate = options.sampleRate || STT_SAMPLE_RATE;
    const frameMs = options.frameMs || 20;
    // Moonshine is sensitive to clipped edges, so keep a generous pad
    // around the first and last active 20 ms frames.
    const padMs = options.padMs == null ? 500 : options.padMs;
    const rmsThreshold = options.rmsThreshold == null ? 0.008 : options.rmsThreshold;
    if (!samples || !samples.length) return null;

    const frameSize = Math.max(1, Math.round(sampleRate * frameMs / 1000));
    const padSamples = Math.max(0, Math.round(sampleRate * padMs / 1000));
    let firstActive = -1;
    let lastActive = -1;

    for (let start = 0; start < samples.length; start += frameSize) {
        if (frameRms(samples, start, frameSize) >= rmsThreshold) {
            if (firstActive < 0) firstActive = start;
            lastActive = Math.min(samples.length, start + frameSize);
        }
    }
    if (firstActive < 0) return null;

    const from = Math.max(0, firstActive - padSamples);
    const to = Math.min(samples.length, lastActive + padSamples);
    return samples.slice(from, to);
}

module.exports = {
    STT_SAMPLE_RATE,
    pcm16ToFloat32,
    silencePcm16,
    tonePcm16,
    trimSilence,
};
