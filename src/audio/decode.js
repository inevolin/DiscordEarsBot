'use strict';

const { OpusEncoder } = require('@discordjs/opus');
const { DISCORD_SAMPLE_RATE, DISCORD_CHANNELS } = require('./convert');

const FRAME_SAMPLES = 960; // 20 ms at 48 kHz
const FRAME_BYTES = FRAME_SAMPLES * DISCORD_CHANNELS * 2; // 3840

function createDecoder() {
    return new OpusEncoder(DISCORD_SAMPLE_RATE, DISCORD_CHANNELS);
}

function createEncoder() {
    return new OpusEncoder(DISCORD_SAMPLE_RATE, DISCORD_CHANNELS);
}

/**
 * Decode one Discord Opus packet to 48 kHz stereo s16le PCM.
 * Corrupt packets return null instead of throwing (issue #3).
 */
function decodeOpusPacket(decoder, packet) {
    try {
        if (!packet || !packet.length) return null;
        return decoder.decode(packet);
    } catch (err) {
        return { error: err };
    }
}

function decodeOpusPackets(packets, decoder = createDecoder()) {
    const chunks = [];
    let dropped = 0;
    for (const packet of packets) {
        const decoded = decodeOpusPacket(decoder, packet);
        if (!decoded || decoded.error) {
            dropped += 1;
            continue;
        }
        chunks.push(decoded);
    }
    return {
        pcm: chunks.length ? Buffer.concat(chunks) : Buffer.alloc(0),
        dropped,
        frames: chunks.length,
    };
}

function encodePcmToOpusFrames(pcm48Stereo, encoder = createEncoder()) {
    const packets = [];
    const usable = pcm48Stereo.length - (pcm48Stereo.length % FRAME_BYTES);
    for (let offset = 0; offset < usable; offset += FRAME_BYTES) {
        const frame = pcm48Stereo.subarray(offset, offset + FRAME_BYTES);
        packets.push(encoder.encode(frame));
    }
    return packets;
}

function encodePcmToOpusFramesPadded(pcm48Stereo, encoder = createEncoder()) {
    const packets = [];
    for (let offset = 0; offset < pcm48Stereo.length; offset += FRAME_BYTES) {
        let frame = pcm48Stereo.subarray(offset, offset + FRAME_BYTES);
        if (frame.length < FRAME_BYTES) {
            const padded = Buffer.alloc(FRAME_BYTES);
            frame.copy(padded);
            frame = padded;
        }
        packets.push(encoder.encode(frame));
    }
    return packets;
}

module.exports = {
    FRAME_SAMPLES,
    FRAME_BYTES,
    createDecoder,
    createEncoder,
    decodeOpusPacket,
    decodeOpusPackets,
    encodePcmToOpusFrames,
    encodePcmToOpusFramesPadded,
};
