'use strict';

const { EventEmitter } = require('events');
const { createDecoder, decodeOpusPacket } = require('./decode');
const {
    convertDiscordPcmToStt,
    discordPcmDurationSeconds,
} = require('./convert');

const DEFAULT_SILENCE_MS = 600;
const MIN_CLOUD_SECONDS = 1;
const MAX_CLOUD_SECONDS = 19;
const MIN_ANY_SECONDS = 0.35;

function shouldTranscribe(durationSec, speechMethod) {
    if (durationSec < MIN_ANY_SECONDS) {
        return { ok: false, reason: 'too_short' };
    }
    if (speechMethod === 'google' || speechMethod === 'openai' || speechMethod === 'groq') {
        if (durationSec < MIN_CLOUD_SECONDS) return { ok: false, reason: 'too_short' };
        if (durationSec > MAX_CLOUD_SECONDS) return { ok: false, reason: 'too_long' };
    }
    return { ok: true };
}

class SpeakerSession {
    constructor(userId) {
        this.userId = userId;
        this.decoder = createDecoder();
        this.chunks = [];
        this.droppedPackets = 0;
        this.startedAt = Date.now();
    }

    pushOpus(packet) {
        const decoded = decodeOpusPacket(this.decoder, packet);
        if (!decoded || decoded.error) {
            this.droppedPackets += 1;
            return false;
        }
        this.chunks.push(decoded);
        return true;
    }

    finish() {
        const pcm48 = this.chunks.length ? Buffer.concat(this.chunks) : Buffer.alloc(0);
        const durationSec = discordPcmDurationSeconds(pcm48);
        const pcm16 = convertDiscordPcmToStt(pcm48);
        return {
            userId: this.userId,
            pcm48,
            pcm16,
            durationSec,
            droppedPackets: this.droppedPackets,
        };
    }
}

/**
 * Tracks one in-flight utterance per user. Duplicate start events for a user
 * who is already being recorded are ignored.
 */
class UtteranceSegmenter extends EventEmitter {
    constructor(options = {}) {
        super();
        this.silenceMs = options.silenceMs || DEFAULT_SILENCE_MS;
        this.sessions = new Map();
    }

    isRecording(userId) {
        return this.sessions.has(userId);
    }

    start(userId) {
        if (this.sessions.has(userId)) return false;
        this.sessions.set(userId, new SpeakerSession(userId));
        return true;
    }

    pushOpus(userId, packet) {
        const session = this.sessions.get(userId);
        if (!session) return false;
        return session.pushOpus(packet);
    }

    finish(userId) {
        const session = this.sessions.get(userId);
        if (!session) return null;
        this.sessions.delete(userId);
        const utterance = session.finish();
        this.emit('utterance', utterance);
        return utterance;
    }

    activeUsers() {
        return [...this.sessions.keys()];
    }
}

/**
 * Drive the segmenter from a sequence of { userId, packet, t } events.
 * `t` is milliseconds from the start of the capture. A gap larger than
 * silenceMs ends the current utterance for that user.
 */
function segmentPacketTimeline(events, options = {}) {
    const silenceMs = options.silenceMs || DEFAULT_SILENCE_MS;
    const segmenter = new UtteranceSegmenter({ silenceMs });
    const utterances = [];
    const lastPacketAt = new Map();

    const flushIdle = (now) => {
        for (const userId of segmenter.activeUsers()) {
            const last = lastPacketAt.get(userId);
            if (last !== undefined && now - last >= silenceMs) {
                utterances.push(segmenter.finish(userId));
            }
        }
    };

    for (const event of events) {
        flushIdle(event.t);
        if (!segmenter.isRecording(event.userId)) {
            segmenter.start(event.userId);
        } else if (options.duplicateStarts && event.duplicateStart) {
            segmenter.start(event.userId);
        }
        if (event.packet) segmenter.pushOpus(event.userId, event.packet);
        lastPacketAt.set(event.userId, event.t);
    }

    const endTime = events.length ? events[events.length - 1].t + silenceMs : 0;
    flushIdle(endTime);
    for (const userId of segmenter.activeUsers()) {
        utterances.push(segmenter.finish(userId));
    }
    return utterances.filter(Boolean);
}

module.exports = {
    DEFAULT_SILENCE_MS,
    MIN_CLOUD_SECONDS,
    MAX_CLOUD_SECONDS,
    MIN_ANY_SECONDS,
    shouldTranscribe,
    SpeakerSession,
    UtteranceSegmenter,
    segmentPacketTimeline,
};
