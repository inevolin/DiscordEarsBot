'use strict';

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'tests', 'fixtures');

function run(cmd, args) {
    const result = spawnSync(cmd, args, { encoding: 'utf8' });
    if (result.status !== 0) {
        throw new Error(`${cmd} ${args.join(' ')} failed: ${result.stderr || result.stdout}`);
    }
}

function speak(text, wavPath) {
    run('espeak-ng', ['-v', 'en-us', '-s', '130', '-w', wavPath, text]);
}

function toDiscordWav(inputWav, outputWav) {
    run('ffmpeg', [
        '-y', '-i', inputWav,
        '-ar', '48000', '-ac', '2', '-sample_fmt', 's16',
        outputWav,
    ]);
}

function main() {
    fs.mkdirSync(OUT, { recursive: true });
    const phrases = {
        'hello-world.wav': 'good morning everyone',
        'captions.wav': 'please turn on the captions',
        'short.wav': 'hi',
    };
    for (const [name, text] of Object.entries(phrases)) {
        const tmp = path.join(OUT, 'tmp-' + name);
        speak(text, tmp);
        toDiscordWav(tmp, path.join(OUT, name));
        fs.unlinkSync(tmp);
        console.log('wrote', name);
    }
}

main();
