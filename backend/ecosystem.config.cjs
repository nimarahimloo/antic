module.exports = {
  apps: [
    {
      name: 'antic-api',
      cwd: '/var/www/antic/backend',
      script: 'dist/src/index.js',
      interpreter: '/root/.bun/bin/bun',
      instances: 2,
      exec_mode: 'cluster',
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      max_restarts: 20,
      min_uptime: '10s',
      restart_delay: 3000,
      kill_timeout: 5000,
      env: {
        NODE_ENV: 'production',
        PORT: '3001',
        HOST: '127.0.0.1',
        REDIS_HOST: '127.0.0.1',
        REDIS_PORT: '6379',
      },
      error_file: '/var/log/pm2/antic-api-error.log',
      out_file: '/var/log/pm2/antic-api-out.log',
      merge_logs: true,
      time: true,
    }
  ]
};
