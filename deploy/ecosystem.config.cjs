module.exports = {
  apps: [
    {
      name: 'callsheet-api',
      cwd: '/opt/callsheet/apps/api',
      script: 'dist/src/main.js',
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '600M',
      env: {
        NODE_ENV: 'production',
      },
      error_file: '/var/log/callsheet/api-error.log',
      out_file: '/var/log/callsheet/api-out.log',
      merge_logs: true,
      time: true,
    },
  ],
};
