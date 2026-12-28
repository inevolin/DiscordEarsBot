'use strict';

/**
 * Wrap 16-bit little-endian PCM in a 44-byte WAV header.
 */
function pcmToWav(pcm, { sampleRate = 16000, channels = 1, bitsPerSample = 16 } = {}) {
    const data = Buffer.isBuffer(pcm) ? pcm : Buffer.from(pcm || []);
    const blockAlign = channels * (bitsPerSample / 8);
    const byteRate = sampleRate * blockAlign;
    const header = Buffer.alloc(44);
    header.write('RIFF', 0);
    header.writeUInt32LE(36 + data.length, 4);
    header.write('WAVE', 8);
    header.write('fmt ', 12);
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20);
    header.writeUInt16LE(channels, 22);
    header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(byteRate, 28);
    header.writeUInt16LE(blockAlign, 32);
    header.writeUInt16LE(bitsPerSample, 34);
    header.write('data', 36);
    header.writeUInt32LE(data.length, 40);
    return Buffer.concat([header, data]);
}

function pcm16MonoToWav(pcm16Mono, sampleRate = 16000) {
    return pcmToWav(pcm16Mono, { sampleRate, channels: 1, bitsPerSample: 16 });
}

module.exports = {
    pcmToWav,
    pcm16MonoToWav,
};
