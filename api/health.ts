import { dbManager } from '../src/server/db.js';

export default function handler(req: any, res: any) {
  res.setHeader('Content-Type', 'application/json');
  return res.status(200).json({
    status: 'ok',
    version: '2.0.0',
    storageMode: dbManager.getStorageMode(),
    aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim() !== ''),
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    environment: 'vercel-serverless'
  });
}
