import { createApiApp } from '../src/server/app.js';

const app = createApiApp();

export default function handler(req: any, res: any) {
  // Normalize rewritten Vercel path `/api/v1?__path=...` back to `/api/v1/...`
  try {
    const parsedUrl = new URL(req.url || '/', 'http://localhost');
    const subPath = parsedUrl.searchParams.get('__path');
    if (subPath !== null) {
      parsedUrl.searchParams.delete('__path');
      const remainingQuery = parsedUrl.searchParams.toString();
      const cleanSub = subPath.replace(/^\/+/, '');
      req.url = `/api/v1/${cleanSub}${remainingQuery ? `?${remainingQuery}` : ''}`;
    } else if (!req.url?.startsWith('/api/v1')) {
      req.url = `/api/v1${req.url?.startsWith('/') ? '' : '/'}${req.url || ''}`;
    }
  } catch {
    // keep original req.url
  }

  return app(req, res);
}
