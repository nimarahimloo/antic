module.exports = {
  apps: [
    {
      name: 'antic-web',
      script: 'node_modules/next/dist/bin/next',
      args: 'start',
      cwd: '/var/www/antic',
      interpreter: '/root/.nvm/versions/node/v22.23.4/bin/node',
      interpreter_args: '--max-old-space-size=768 --expose-gc',
      env: {
        NODE_ENV: 'production',
        PORT: '3000',
        HOST: '127.0.0.1'
      },
      max_memory_restart: '900M',
      min_uptime: '10s',
      max_restarts: 10,
      instances: 'max',
      exec_mode: 'cluster',
      watch: false,
      kill_timeout: 5000,
      listen_timeout: 10000,
      error_file: '/var/log/pm2/antic-web-error.log',
      out_file: '/var/log/pm2/antic-web-out.log',
      merge_logs: true,
      time: true,
    }
  ]
};
