'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { generateStereoTone, generateSilenceStereo, convertDiscordPcmToStt } = require('../src/audio/convert');
const { encodePcmToOpusFrames } = require('../src/audio/decode');
const {
    UtteranceSegmenter,
    segmentPacketTimeline,
    shouldTranscribe,
} = require('../src/audio/segmenter');

function packetsForTone(durationSec) {
    return encodePcmToOpusFrames(generateStereoTone({ durationSec, amplitude: 9000 }));
}

describe('utterance segmentation', () => {
    it('keeps concurrent speakers isolated', () => {
        const a = packetsForTone(1.0);
        const b = packetsForTone(1.2);
        const events = [];
        a.forEach((packet, i) => events.push({ userId: 'alice', packet, t: i * 20 }));
        b.forEach((packet, i) => events.push({ userId: 'bob', packet, t: i * 20 + 5 }));
        events.sort((x, y) => x.t - y.t);

        const utterances = segmentPacketTimeline(events, { silenceMs: 600 });
        const byUser = Object.fromEntries(utterances.map((u) => [u.userId, u]));
        assert.ok(byUser.alice);
        assert.ok(byUser.bob);
        assert.ok(byUser.alice.durationSec > 0.9);
        assert.ok(byUser.bob.durationSec > 1.1);
        assert.equal(byUser.alice.pcm16.length, convertDiscordPcmToStt(byUser.alice.pcm48).length);
    });

    it('ignores duplicate start events while a user is already recording', () => {
        const segmenter = new UtteranceSegmenter();
        assert.equal(segmenter.start('alice'), true);
        assert.equal(segmenter.start('alice'), false);
        const packets = packetsForTone(0.6);
        for (const packet of packets) segmenter.pushOpus('alice', packet);
        const utterance = segmenter.finish('alice');
        assert.ok(utterance.durationSec > 0.5);
        assert.equal(segmenter.isRecording('alice'), false);
    });

    it('cuts an utterance after the silence timeout', () => {
        const first = packetsForTone(0.8);
        const second = packetsForTone(0.8);
        const events = [];
        first.forEach((packet, i) => events.push({ userId: 'alice', packet, t: i * 20 }));
        const resumeAt = first.length * 20 + 700;
        second.forEach((packet, i) => events.push({ userId: 'alice', packet, t: resumeAt + i * 20 }));

        const utterances = segmentPacketTimeline(events, { silenceMs: 600 });
        assert.equal(utterances.length, 2);
        assert.ok(utterances[0].durationSec > 0.7);
        assert.ok(utterances[1].durationSec > 0.7);
    });

    it('drops corrupt packets without aborting the utterance', () => {
        const packets = packetsForTone(1.0);
        const events = packets.map((packet, i) => ({ userId: 'alice', packet, t: i * 20 }));
        events.splice(8, 0, { userId: 'alice', packet: Buffer.from('not-opus'), t: 8 * 20 + 1 });
        const utterances = segmentPacketTimeline(events, { silenceMs: 600 });
        assert.equal(utterances.length, 1);
        assert.equal(utterances[0].droppedPackets, 1);
        assert.ok(utterances[0].pcm48.length > 0);
    });

    it('classifies silence, short clips, and over-long cloud clips', () => {
        const silence = generateSilenceStereo(0.2);
        assert.equal(shouldTranscribe(0.2, 'vosk').ok, false);
        assert.equal(shouldTranscribe(0.5, 'vosk').ok, true);
        assert.equal(shouldTranscribe(0.5, 'openai').ok, false);
        assert.equal(shouldTranscribe(0.5, 'groq').ok, false);
        assert.equal(shouldTranscribe(1.5, 'google').ok, true);
        assert.equal(shouldTranscribe(19.5, 'google').reason, 'too_long');
        assert.equal(shouldTranscribe(19.5, 'vosk').ok, true);
        assert.equal(silence.length > 0, true);
    });
});
