import { createApiApp } from '../../src/server/app.js';

const app = createApiApp();

export default function handler(req: any, res: any) {
  req.url = '/api/ai/recommend';
  return app(req, res);
}
