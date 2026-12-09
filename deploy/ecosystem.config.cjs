module.exports = {
  apps: [
    {
      name: 'winzilla-book',
      script: 'node_modules/tsx/dist/cli.mjs',
      args: 'server.ts',
      interpreter: 'node',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        WINZILLA_DATA_DIR: '/var/lib/winzilla-book',
      },
    },
  ],
};
