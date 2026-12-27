'use strict';

const { EventEmitter } = require('events');
const { PassThrough } = require('stream');

function createFakeMessage(options = {}) {
    const replies = [];
    const sent = [];
    const channel = options.channel || {
        id: options.channelId || 'text-1',
        send: async (content) => {
            sent.push(content);
            return { content };
        },
    };
    const voiceChannel = options.voiceChannel === undefined
        ? {
            id: 'voice-1',
            guild: options.guild || { id: options.guildId || 'guild-1', voiceAdapterCreator: {} },
        }
        : options.voiceChannel;
    const msg = {
        guild: options.guild === null ? null : (options.guild || { id: options.guildId || 'guild-1' }),
        member: {
            voice: { channel: voiceChannel },
            permissions: { has: () => options.admin !== false },
        },
        channel,
        content: options.content || '',
        replies,
        sent,
        reply: async (content) => {
            replies.push(content);
            return { content };
        },
    };
    return msg;
}

class FakeReceiver extends EventEmitter {
    constructor() {
        super();
        this.speaking = new EventEmitter();
        this.subscriptions = new Map();
        this.streams = new Map();
    }

    subscribe(userId) {
        if (this.subscriptions.has(userId)) return this.subscriptions.get(userId);
        const stream = new PassThrough();
        this.subscriptions.set(userId, stream);
        this.streams.set(userId, stream);
        stream.on('end', () => {
            this.subscriptions.delete(userId);
        });
        stream.on('close', () => {
            this.subscriptions.delete(userId);
        });
        return stream;
    }
}

function createFakeConnection() {
    const connection = new EventEmitter();
    connection.receiver = new FakeReceiver();
    connection.destroyed = false;
    connection.destroy = () => {
        connection.destroyed = true;
        connection.emit('destroyed');
    };
    connection.state = { status: 'ready' };
    return connection;
}

function createFakeClient(users = {}) {
    return {
        users: {
            cache: {
                get: (id) => users[id] || undefined,
            },
            fetch: async (id) => {
                if (!users[id]) throw new Error('Unknown user');
                return users[id];
            },
        },
        channels: {
            fetch: async (id) => ({ id }),
        },
        user: { tag: 'EarsBot#0001' },
        on() {},
        login: async () => 'token',
        destroy() {},
    };
}

module.exports = {
    createFakeMessage,
    FakeReceiver,
    createFakeConnection,
    createFakeClient,
};
