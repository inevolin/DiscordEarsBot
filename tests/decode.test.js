'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { generateStereoTone, pcmPeakAmplitude, convertDiscordPcmToStt } = require('../src/audio/convert');
const {
    encodePcmToOpusFrames,
    decodeOpusPackets,
    FRAME_BYTES,
} = require('../src/audio/decode');

describe('Opus decode pipeline', () => {
    it('round-trips 20 ms Discord frames and survives a corrupt packet', () => {
        const pcm48 = generateStereoTone({ durationSec: 1, amplitude: 10000 });
        const packets = encodePcmToOpusFrames(pcm48);
        assert.ok(packets.length >= 45, `expected ~50 frames, got ${packets.length}`);
        assert.equal(pcm48.length % FRAME_BYTES, 0);

        const corrupt = Buffer.from([0xff, 0x00, 0x13, 0x37, 0x42, 0x00, 0x99]);
        const mixed = packets.slice();
        mixed.splice(10, 0, corrupt);

        const decoded = decodeOpusPackets(mixed);
        assert.equal(decoded.dropped, 1);
        assert.equal(decoded.frames, packets.length);
        assert.ok(decoded.pcm.length > 0);

        const pcm16 = convertDiscordPcmToStt(decoded.pcm);
        assert.ok(pcmPeakAmplitude(pcm16) > 1000);
    });
});
