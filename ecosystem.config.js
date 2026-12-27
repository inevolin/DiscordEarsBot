module.exports = {
  apps: [{
    name: 'discord-ears-bot',
    script: 'index.js',
    args: '',
    autorestart: true,
    log_date_format: 'HH:mm:ss',
    watch: false,
    ignore_watch: ['.git', 'temp', 'data', 'node_modules', '.venv'],
    max_memory_restart: '2G',
  }],
};
