'use strict';

const { startBot } = require('./src/bot');
const { loadConfig } = require('./src/config');

async function main() {
    const config = loadConfig();
    await startBot({ config });
}

if (require.main === module) {
    main().catch((err) => {
        console.error(err && err.message ? err.message : err);
        process.exit(1);
    });
}

module.exports = {
    main,
    startBot,
    loadConfig,
};
