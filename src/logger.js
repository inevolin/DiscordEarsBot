'use strict';

function timestamp() {
    return new Date().toISOString() + ' ::';
}

function installTimestampedConsole() {
    if (console.log.__earsTimestamped) return;
    const originalLog = console.log.bind(console);
    const wrapped = function (...args) {
        originalLog(timestamp(), ...args);
    };
    wrapped.__earsTimestamped = true;
    console.log = wrapped;
}

module.exports = { installTimestampedConsole, timestamp };
