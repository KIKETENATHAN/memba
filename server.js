const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  const files = { '/': 'index.html', '/index.html': 'index.html', '/styles.css': 'styles.css', '/script.js': 'script.js' };
  const assets = ['portrait.jpg', 'blue-portrait.jpg', 'community.jpg', 'poster.jpg', 'personal.jpg', 'reflection.jpg', 'vihiga-map.webp', 'memba-logo.png'];
  const file = (pathname === '/assets/memba-logo.svg' ? 'assets/memba-logo.svg' : pathname === '/navigation.js' ? 'navigation.js' : pathname === '/manifesto.html' ? 'manifesto.html' : pathname === '/assets/Memba_Ibrahim_Manifesto.pdf' ? 'assets/Memba_Ibrahim_Manifesto.pdf' : files[pathname]) || (assets.some(name => pathname === '/assets/' + name) ? pathname.slice(1) : null);
  if (!file) { res.writeHead(404); res.end('Not found'); return; }
  fs.readFile(path.join(root, file), (error, data) => {
    if (error) { res.writeHead(500); res.end('Unable to load file'); return; }
    res.writeHead(200, { 'Content-Type': path.extname(file) === '.png' ? 'image/png' : path.extname(file) === '.svg' ? 'image/svg+xml' : path.extname(file) === '.pdf' ? 'application/pdf' : types[path.extname(file)] }); res.end(data);
  });
});
server.listen(process.env.PORT || 3000, '127.0.0.1', () => console.log(`Local preview: http://localhost:${server.address().port}`));
