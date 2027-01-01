import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_FILE = path.join(__dirname, 'data', 'resources.json');

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8'
};

let cachedCatalogText = null;

async function getCatalogText() {
  if (!cachedCatalogText) {
    cachedCatalogText = await fs.readFile(DATA_FILE, 'utf-8');
  }
  return cachedCatalogText;
}

function sendJson(res, statusCode, payload) {
  const body = typeof payload === 'string' ? payload : JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(body);
}

async function serveStatic(res, reqPathname) {
  let cleanPath = reqPathname === '/' ? '/index.html' : reqPathname;
  try {
    cleanPath = decodeURIComponent(cleanPath);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('طلب غير صالح');
    return;
  }

  const resolvedPath = path.resolve(PUBLIC_DIR, `.${cleanPath}`);
  if (!resolvedPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('غير مصرح');
    return;
  }

  try {
    const stat = await fs.stat(resolvedPath);
    const targetFile = stat.isDirectory()
      ? path.join(resolvedPath, 'index.html')
      : resolvedPath;
    const content = await fs.readFile(targetFile);
    const ext = path.extname(targetFile).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(content);
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      // SPA-friendly fallback for unknown UI routes without file extension
      if (!path.extname(cleanPath)) {
        const indexHtml = await fs.readFile(path.join(PUBLIC_DIR, 'index.html'));
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache',
          'X-Content-Type-Options': 'nosniff'
        });
        res.end(indexHtml);
        return;
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('الصفحة غير موجودة');
      return;
    }
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('حدث خطأ داخلي في الخادم');
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('طريقة الطلب غير مدعومة');
      return;
    }

    if (url.pathname === '/api/health') {
      sendJson(res, 200, { ok: true, service: 'mabhathak-web' });
      return;
    }

    if (url.pathname === '/api/catalog') {
      const catalogText = await getCatalogText();
      sendJson(res, 200, catalogText);
      return;
    }

    await serveStatic(res, url.pathname);
  } catch (error) {
    console.error('Server error:', error);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('حدث خطأ غير متوقع');
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Mabhathak web app running at http://localhost:${PORT}`);
});
