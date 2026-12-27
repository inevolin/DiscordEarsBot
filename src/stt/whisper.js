'use strict';

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const readline = require('readline');
const { ROOT, whisperLangFromSpeechLang } = require('../config');

function resolvePython(explicit) {
    if (explicit) return explicit;
    const venv = path.join(ROOT, '.venv', 'bin', 'python');
    if (fs.existsSync(venv)) return venv;
    return 'python3';
}

function createWhisperEngine(options = {}) {
    const python = resolvePython(options.python);
    const workerPath = options.workerPath || path.join(ROOT, 'whisper_worker.py');
    const env = { ...process.env, ...(options.env || {}) };
    if (options.model) env.WHISPER_MODEL = options.model;

    let child = null;
    let nextId = 0;
    let startedAt = null;
    let restarts = 0;
    const pending = new Map();
    let restartTimer = null;
    let stopped = false;

    function start() {
        if (stopped) return;
        child = spawn(python, [workerPath], {
            cwd: ROOT,
            env,
            stdio: ['pipe', 'pipe', 'inherit'],
        });
        startedAt = Date.now();
        child.on('error', (err) => console.log('whisper worker: ' + err));
        child.stdin.on('error', (err) => console.log('whisper stdin: ' + err));
        readline.createInterface({ input: child.stdout }).on('line', (line) => {
            let res;
            try {
                res = JSON.parse(line);
            } catch {
                console.log('whisper: ' + line);
                return;
            }
            const resolve = pending.get(res.id);
            pending.delete(res.id);
            if (resolve) resolve(res);
        });
        child.on('exit', (code) => {
            console.log('whisper worker exited (' + code + '), restarting in 5s');
            for (const resolve of pending.values()) resolve({ error: 'worker exited' });
            pending.clear();
            restarts += 1;
            if (!stopped) restartTimer = setTimeout(start, 5000);
        });
    }

    function request(header, buffer = Buffer.alloc(0)) {
        return new Promise((resolve) => {
            if (!child || !child.stdin.writable) {
                resolve({ error: 'whisper worker is not running' });
                return;
            }
            const id = nextId++;
            pending.set(id, resolve);
            child.stdin.write(JSON.stringify({ id, ...header, bytes: buffer.length }) + '\n');
            if (buffer.length) child.stdin.write(buffer);
        });
    }

    async function transcribe(pcm16Mono, lang) {
        const res = await request({ lang: whisperLangFromSpeechLang(lang) }, pcm16Mono);
        if (res.error) {
            console.log('whisper error: ' + res.error);
            return null;
        }
        const text = res.text ? String(res.text).trim() : '';
        return text || null;
    }

    async function status() {
        const up = Boolean(child && child.exitCode === null && child.stdin.writable);
        const info = {
            running: up,
            pid: child ? child.pid : null,
            upMinutes: startedAt ? Math.round((Date.now() - startedAt) / 60000) : 0,
            restarts,
            queued: pending.size,
        };
        if (!up) return info;
        const sent = Date.now();
        const res = await Promise.race([
            request({ status: true }),
            sleep(20000).then(() => ({ error: 'no reply in 20 s (model still loading, or worker stuck)' })),
        ]);
        info.roundTripMs = Date.now() - sent;
        if (res.error) {
            info.error = res.error;
            return info;
        }
        Object.assign(info, res);
        return info;
    }

    function stop() {
        stopped = true;
        if (restartTimer) clearTimeout(restartTimer);
        if (child && child.exitCode === null) child.kill();
    }

    if (options.autostart !== false) start();

    return {
        start,
        transcribe,
        status,
        stop,
        request,
    };
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

module.exports = { createWhisperEngine, resolvePython };
