import { defineConfig, loadEnv } from 'vite';
import { fetchYahooDailyBars } from './server/yahoo.js';
import { apiErrorStatus, assertPublicBarSymbol, enforceBarRateLimit } from './server/policy.js';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  if (!process.env.MASSIVE_API_KEY && env.MASSIVE_API_KEY) {
    process.env.MASSIVE_API_KEY = env.MASSIVE_API_KEY;
  }

  return {
    plugins: [
      {
        name: 'atlas-market-api',
        configureServer(server) {
          server.middlewares.use('/api/bars', async (req, res) => {
            try {
              if (req.method !== 'GET') { res.statusCode=405; res.setHeader('Allow','GET'); res.end(); return; }
              enforceBarRateLimit(req);
              const requestUrl = new URL(req.url || '/', 'http://localhost');
              const symbol = assertPublicBarSymbol(requestUrl.searchParams.get('symbol'));
              const tradingDays = requestUrl.searchParams.get('days');
              const result = await fetchYahooDailyBars({ symbol, tradingDays });
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.setHeader('Cache-Control', 'no-store');
              res.end(JSON.stringify(result));
            } catch (error) {
              res.statusCode = apiErrorStatus(error);
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }));
            }
          });
        }
      }
    ]
  };
});
