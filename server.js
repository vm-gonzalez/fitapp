/* Servidor estático mínimo para Railway (sin dependencias).
   Escucha en 0.0.0.0:$PORT y sirve los archivos de la PWA con el
   tipo MIME correcto (clave para que el service worker funcione). */
const http = require('http');
const fs   = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8080;
const ROOT = __dirname;

const TYPES = {
  '.html':'text/html; charset=utf-8',
  '.js':  'text/javascript; charset=utf-8',
  '.json':'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest':'application/manifest+json'
};

http.createServer((req, res) => {
  let urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/' || urlPath === '') urlPath = '/index.html';

  let filePath = path.join(ROOT, urlPath);
  // evitar salir de la carpeta del proyecto
  if (!filePath.startsWith(ROOT)) { res.writeHead(403); return res.end('Forbidden'); }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      // sin extensión -> servir index.html (deep links / refresh)
      if (!path.extname(filePath)) {
        return fs.readFile(path.join(ROOT, 'index.html'), (e2, idx) => {
          if (e2) { res.writeHead(404); return res.end('Not found'); }
          res.writeHead(200, { 'Content-Type': TYPES['.html'] });
          res.end(idx);
        });
      }
      res.writeHead(404); return res.end('Not found');
    }
    const type = TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type });
    res.end(data);
  });
}).listen(PORT, '0.0.0.0', () => console.log('SISTEMA escuchando en :' + PORT));
