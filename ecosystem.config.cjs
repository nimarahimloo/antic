module.exports = {
  apps: [
    {
      name: 'antic-web',
      script: '.next/standalone/server.js',
      cwd: '/var/www/antic',
      interpreter: '/usr/bin/node',
      interpreter_args: '--max-old-space-size=384 --expose-gc',
      env: {
        NODE_ENV: 'production',
        PORT: '3000',
        HOST: '127.0.0.1'
      },
      max_memory_restart: '450M',
      min_uptime: '10s',
      max_restarts: 10,
      instances: 4,
      exec_mode: 'cluster',
      watch: false,
      kill_timeout: 5000,
      listen_timeout: 10000,
      error_file: '/var/log/pm2/antic-web-error.log',
      out_file: '/var/log/pm2/antic-web-out.log',
      merge_logs: true,
      time: true,
    },
    {
      name: 'antic-api',
      script: 'backend/dist/src/index.js',
      cwd: '/var/www/antic',
      interpreter: '/usr/bin/node',
      interpreter_args: '--max-old-space-size=256 --expose-gc',
      env: {
        NODE_ENV: 'production',
        PORT: '3001',
        HOST: '127.0.0.1'
      },
      max_memory_restart: '300M',
      min_uptime: '10s',
      max_restarts: 10,
      instances: 1,
      exec_mode: 'fork',
      watch: false,
      kill_timeout: 5000,
      listen_timeout: 10000,
      error_file: '/var/log/pm2/antic-api-error.log',
      out_file: '/var/log/pm2/antic-api-out.log',
      merge_logs: true,
      time: true,
    }
  ]
};
