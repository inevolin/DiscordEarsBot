'use strict';

const fs = require('fs');

function readWav(filePath) {
    const buf = fs.readFileSync(filePath);
    if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
        throw new Error(`${filePath} is not a WAV file`);
    }
    let offset = 12;
    let fmt = null;
    let data = null;
    while (offset + 8 <= buf.length) {
        const id = buf.toString('ascii', offset, offset + 4);
        const size = buf.readUInt32LE(offset + 4);
        const start = offset + 8;
        if (id === 'fmt ') {
            fmt = {
                audioFormat: buf.readUInt16LE(start),
                channels: buf.readUInt16LE(start + 2),
                sampleRate: buf.readUInt32LE(start + 4),
                bitsPerSample: buf.readUInt16LE(start + 14),
            };
        } else if (id === 'data') {
            data = buf.subarray(start, start + size);
        }
        offset = start + size + (size % 2);
    }
    if (!fmt || !data) throw new Error(`${filePath} is missing fmt or data`);
    return { ...fmt, pcm: Buffer.from(data) };
}

function writeWav(filePath, pcm, { sampleRate = 48000, channels = 2, bitsPerSample = 16 } = {}) {
    const blockAlign = channels * (bitsPerSample / 8);
    const byteRate = sampleRate * blockAlign;
    const header = Buffer.alloc(44);
    header.write('RIFF', 0);
    header.writeUInt32LE(36 + pcm.length, 4);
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
    header.writeUInt32LE(pcm.length, 40);
    fs.writeFileSync(filePath, Buffer.concat([header, pcm]));
}

module.exports = { readWav, writeWav };
