module.exports = {
  apps: [
    { name: 'antic-web', script: 'node_modules/next/dist/bin/next', args: 'start', cwd: '/var/www/antic', interpreter: '/root/.nvm/versions/node/v22.23.4/bin/node', interpreter_args: '--max-old-space-size=1024', env: { NODE_ENV: 'production', PORT: '3000' }, max_memory_restart: '1G', instances: 1, exec_mode: 'fork', watch: false },
    { name: 'antic-api', script: 'backend/dist/src/index.js', cwd: '/var/www/antic/backend', interpreter: '/root/.bun/bin/bun', env: { NODE_ENV: 'production', PORT: '3001' }, max_memory_restart: '512M', instances: 1, exec_mode: 'fork', watch: false }
  ]
};
