# Alert sender
Cloudflare Worker. Build with `npm run worker`, then deploy `worker/dist.js`.

- Bind a D1 database as `DB`. Tables are created on first use.
- Add a cron trigger: `* * * * *`
- Put the worker's address in `PUSH` in `firebase-config.js`, and raise the version in `sw.js`.

The push signing key is made on first run and kept in D1. There are no secrets to configure.
