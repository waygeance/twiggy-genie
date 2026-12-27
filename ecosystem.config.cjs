// pm2 process file for a single VM. `sh scripts/start.sh` (NODE_ENV=production) installs, builds and
// restarts everything except the deploy listener, which keeps running so it can redeploy itself.
module.exports = {
  apps: [
    {
      name: 'twiggy-commerce',
      script: 'apps/commerce/dist/index.js',
      cwd: __dirname,
      env: { NODE_ENV: 'production' },
    },
    {
      name: 'twiggy-perceptron',
      script: 'apps/perceptron/dist/index.js',
      cwd: __dirname,
      env: { NODE_ENV: 'production' },
    },
    {
      name: 'twiggy-voice-worker',
      script: './node_modules/.bin/tsx',
      args: 'src/voice/agent.ts start',
      interpreter: 'none',
      cwd: `${__dirname}/apps/perceptron`,
      env: { NODE_ENV: 'production' },
    },
    {
      name: 'twiggy-deployment',
      script: 'apps/deployment/dist/webhooks/deploy-listener.js',
      cwd: __dirname,
      env: { NODE_ENV: 'production' },
    },
  ],
};
