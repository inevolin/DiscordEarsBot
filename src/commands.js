'use strict';

const PREFIX = '*';

const COMMANDS = {
    HELP: PREFIX + 'help',
    JOIN: PREFIX + 'join',
    LEAVE: PREFIX + 'leave',
    DEBUG: PREFIX + 'debug',
    TEST: PREFIX + 'hello',
    LANG: PREFIX + 'lang',
    STATUS: PREFIX + 'status',
};

function getHelpString() {
    return [
        '**COMMANDS:**',
        '```',
        PREFIX + 'join          Join your current voice channel and start captioning',
        PREFIX + 'leave         Leave the voice channel',
        PREFIX + 'lang <code>   Set speech language (en, de, de-DE, en-US, ...)',
        PREFIX + 'status        Show engine, language, and a short self-test',
        PREFIX + 'help          Show this list',
        '```',
    ].join('\n');
}

function parseCommand(content) {
    const trimmed = String(content || '').trim();
    if (!trimmed.startsWith(PREFIX)) return null;
    const [rawCmd, ...rest] = trimmed.split(/\s+/);
    return {
        name: rawCmd.toLowerCase(),
        args: rest.join(' ').trim(),
        raw: trimmed,
    };
}

function guildState(ctx, guildId) {
    return ctx.guildMap.get(guildId) || null;
}

function currentLang(ctx, guildId) {
    const state = guildState(ctx, guildId);
    return (state && state.selectedLang) || ctx.defaultLang;
}

async function handleMessage(msg, ctx) {
    if (!msg || !msg.guild) return { handled: false };
    const command = parseCommand(msg.content);
    if (!command) return { handled: false };

    const guildId = msg.guild.id;

    try {
        if (command.name === COMMANDS.JOIN) {
            const channelId = msg.member && msg.member.voice && msg.member.voice.channel && msg.member.voice.channel.id;
            if (!channelId) {
                await msg.reply('Error: please join a voice channel first.');
                return { handled: true, action: 'join_missing_voice' };
            }
            if (ctx.guildMap.has(guildId)) {
                await msg.reply('Already connected');
                return { handled: true, action: 'join_already' };
            }
            await ctx.connect(msg, guildId);
            return { handled: true, action: 'join' };
        }

        if (command.name === COMMANDS.LEAVE) {
            if (!ctx.guildMap.has(guildId)) {
                await msg.reply('Cannot leave because not connected.');
                return { handled: true, action: 'leave_idle' };
            }
            await ctx.disconnect(guildId);
            await msg.reply('Disconnected.');
            return { handled: true, action: 'leave' };
        }

        if (command.name === COMMANDS.HELP) {
            await msg.reply(getHelpString());
            return { handled: true, action: 'help' };
        }

        if (command.name === COMMANDS.DEBUG) {
            const state = guildState(ctx, guildId);
            if (state) state.debug = !state.debug;
            console.log('toggling debug mode');
            return { handled: true, action: 'debug' };
        }

        if (command.name === COMMANDS.TEST) {
            await msg.reply('hello back =)');
            return { handled: true, action: 'hello' };
        }

        if (command.name === COMMANDS.STATUS) {
            const lang = currentLang(ctx, guildId);
            const connected = ctx.guildMap.has(guildId);
            const body = await ctx.speech.status(lang);
            await msg.reply(body + `\n**Voice:** ${connected ? 'connected' : 'not connected'}`);
            return { handled: true, action: 'status' };
        }

        if (command.name === COMMANDS.LANG) {
            const lang = command.args;
            if (!lang) {
                await msg.reply(`Current language: ${currentLang(ctx, guildId)}`);
                return { handled: true, action: 'lang_show' };
            }
            if (ctx.speech.method === 'witai') {
                try {
                    await ctx.speech.setLanguage(lang);
                } catch (err) {
                    await msg.reply('Error: ' + err.message);
                    return { handled: true, action: 'lang_error', error: err };
                }
            }
            const state = guildState(ctx, guildId);
            if (state) state.selectedLang = lang;
            ctx.defaultLang = lang;
            if (ctx.speech.method === 'witai') {
                await msg.reply(`Wit.ai language set to ${lang}.`);
            } else {
                await msg.reply(`Language set to ${lang}.`);
            }
            return { handled: true, action: 'lang', lang };
        }
    } catch (err) {
        console.log('command error: ' + err);
        try {
            await msg.reply('Error: Something went wrong, try again or contact the developers if this keeps happening.');
        } catch {
            // Ignore reply failures.
        }
        return { handled: true, action: 'error', error: err };
    }

    return { handled: false };
}

function formatTranscript(username, text) {
    return `${username}: ${text}`;
}

async function postTranscript(textChannel, user, text) {
    if (!text || !String(text).trim()) return null;
    const username = (user && (user.username || user.tag)) || 'unknown';
    const line = formatTranscript(username, String(text).trim());
    if (textChannel && typeof textChannel.send === 'function') {
        await textChannel.send(line);
    }
    return line;
}

module.exports = {
    PREFIX,
    COMMANDS,
    getHelpString,
    parseCommand,
    handleMessage,
    formatTranscript,
    postTranscript,
};
