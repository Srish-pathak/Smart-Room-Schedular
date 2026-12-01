import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createApiApp } from './src/server/app.js';

const app = createApiApp();
const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

const isProduction =
  process.env.NODE_ENV === 'production' ||
  (typeof __filename !== 'undefined' && (__filename.includes('dist') || __filename.endsWith('.cjs')));

async function bootstrap() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(
      express.static(distPath, {
        maxAge: '1d',
        setHeaders(res, filePath) {
          if (filePath.includes(path.sep + 'assets' + path.sep)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        }
      })
    );
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `🚀 Campus Room Scheduler API & Web running on http://localhost:${PORT} [${
        isProduction ? 'production' : 'development'
      }]`
    );
  });

  const gracefulShutdown = (signal: string) => {
    console.log(`\n${signal} received. Closing HTTP server gracefully...`);
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => {
      process.exit(1);
    }, 10000);
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
