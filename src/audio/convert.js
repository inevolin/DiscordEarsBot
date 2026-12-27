'use strict';

const DISCORD_SAMPLE_RATE = 48000;
const DISCORD_CHANNELS = 2;
const STT_SAMPLE_RATE = 16000;
const BYTES_PER_SAMPLE = 2;
const STEREO_FRAME_BYTES = DISCORD_CHANNELS * BYTES_PER_SAMPLE; // 4
const DECIMATION = DISCORD_SAMPLE_RATE / STT_SAMPLE_RATE; // 3
const GROUP_BYTES = STEREO_FRAME_BYTES * DECIMATION; // 12

/**
 * Convert Discord PCM (48 kHz, stereo, signed 16-bit little-endian)
 * to STT PCM (16 kHz, mono, signed 16-bit little-endian).
 *
 * Each output sample is the average of three stereo frames (L+R), which
 * also acts as a cheap anti-aliasing filter for the 3x downsample.
 */
function convertDiscordPcmToStt(input) {
    if (!Buffer.isBuffer(input)) {
        input = Buffer.from(input);
    }
    const frames = Math.floor(input.length / GROUP_BYTES);
    const output = Buffer.alloc(frames * BYTES_PER_SAMPLE);
    for (let i = 0; i < frames; i++) {
        let sum = 0;
        const base = i * GROUP_BYTES;
        for (let b = 0; b < GROUP_BYTES; b += BYTES_PER_SAMPLE) {
            sum += input.readInt16LE(base + b);
        }
        const averaged = Math.round(sum / (DISCORD_CHANNELS * DECIMATION));
        const clipped = Math.max(-32768, Math.min(32767, averaged));
        output.writeInt16LE(clipped, i * BYTES_PER_SAMPLE);
    }
    return output;
}

function discordPcmDurationSeconds(pcm48Stereo) {
    if (!pcm48Stereo || !pcm48Stereo.length) return 0;
    return pcm48Stereo.length / DISCORD_SAMPLE_RATE / STEREO_FRAME_BYTES;
}

function sttPcmDurationSeconds(pcm16Mono) {
    if (!pcm16Mono || !pcm16Mono.length) return 0;
    return pcm16Mono.length / STT_SAMPLE_RATE / BYTES_PER_SAMPLE;
}

function pcmPeakAmplitude(pcm) {
    let peak = 0;
    for (let i = 0; i + 1 < pcm.length; i += 2) {
        const sample = Math.abs(pcm.readInt16LE(i));
        if (sample > peak) peak = sample;
    }
    return peak;
}

function generateStereoTone({
    durationSec = 1,
    frequency = 440,
    amplitude = 12000,
    sampleRate = DISCORD_SAMPLE_RATE,
} = {}) {
    const frames = Math.round(durationSec * sampleRate);
    const buf = Buffer.alloc(frames * STEREO_FRAME_BYTES);
    for (let i = 0; i < frames; i++) {
        const sample = Math.round(Math.sin((2 * Math.PI * frequency * i) / sampleRate) * amplitude);
        buf.writeInt16LE(sample, i * STEREO_FRAME_BYTES);
        buf.writeInt16LE(sample, i * STEREO_FRAME_BYTES + BYTES_PER_SAMPLE);
    }
    return buf;
}

function generateSilenceStereo(durationSec = 1, sampleRate = DISCORD_SAMPLE_RATE) {
    const frames = Math.round(durationSec * sampleRate);
    return Buffer.alloc(frames * STEREO_FRAME_BYTES);
}

module.exports = {
    DISCORD_SAMPLE_RATE,
    DISCORD_CHANNELS,
    STT_SAMPLE_RATE,
    BYTES_PER_SAMPLE,
    STEREO_FRAME_BYTES,
    convertDiscordPcmToStt,
    discordPcmDurationSeconds,
    sttPcmDurationSeconds,
    pcmPeakAmplitude,
    generateStereoTone,
    generateSilenceStereo,
};
