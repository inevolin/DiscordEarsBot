'use strict';

const DISCORD_SAMPLE_RATE = 48000;
const DISCORD_CHANNELS = 2;
const STT_SAMPLE_RATE = 16000;
const BYTES_PER_SAMPLE = 2;
const STEREO_FRAME_BYTES = DISCORD_CHANNELS * BYTES_PER_SAMPLE; // 4
const DECIMATION = DISCORD_SAMPLE_RATE / STT_SAMPLE_RATE; // 3

const RESAMPLE_TAPS = 24;
const RESAMPLE_CUTOFF = 0.5 / DECIMATION; // Nyquist of the 16 kHz output, in 48 kHz cycles/sample

function sinc(x) {
    if (x === 0) return 1;
    const pix = Math.PI * x;
    return Math.sin(pix) / pix;
}

function hannSinc(x, taps, cutoff) {
    if (Math.abs(x) >= taps) return 0;
    const window = 0.5 * (1 + Math.cos((Math.PI * x) / taps));
    return 2 * cutoff * sinc(2 * cutoff * x) * window;
}

/**
 * Convert Discord PCM (48 kHz, stereo, signed 16-bit little-endian)
 * to STT PCM (16 kHz, mono, signed 16-bit little-endian).
 *
 * Stereo frames are mixed to mono, then a windowed-sinc low-pass
 * resampler converts 48 kHz to 16 kHz. The older 3-sample box filter
 * was enough for Vosk, but Moonshine needs the cleaner waveform.
 */
function convertDiscordPcmToStt(input) {
    if (!Buffer.isBuffer(input)) {
        input = Buffer.from(input);
    }
    const stereoFrames = Math.floor(input.length / STEREO_FRAME_BYTES);
    const mono = new Float32Array(stereoFrames);
    for (let i = 0; i < stereoFrames; i++) {
        const left = input.readInt16LE(i * STEREO_FRAME_BYTES);
        const right = input.readInt16LE(i * STEREO_FRAME_BYTES + BYTES_PER_SAMPLE);
        mono[i] = (left + right) / 2;
    }

    const outFrames = Math.floor(stereoFrames / DECIMATION);
    const output = Buffer.alloc(outFrames * BYTES_PER_SAMPLE);
    for (let i = 0; i < outFrames; i++) {
        const center = i * DECIMATION;
        let sum = 0;
        let weight = 0;
        const start = Math.floor(center) - RESAMPLE_TAPS;
        const end = Math.floor(center) + RESAMPLE_TAPS;
        for (let j = start; j <= end; j++) {
            if (j < 0 || j >= stereoFrames) continue;
            const h = hannSinc(j - center, RESAMPLE_TAPS, RESAMPLE_CUTOFF);
            sum += mono[j] * h;
            weight += h;
        }
        const averaged = Math.round(weight ? sum / weight : 0);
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
