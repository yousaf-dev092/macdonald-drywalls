@echo off
rem MacDonald Drywall: local preview server.
rem Double-click this file, then the site opens at http://localhost:3000
rem (Opening index.html directly as a file blocks the site's scripts.)
cd /d "%~dp0"
where npx >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:3000
  npx --yes serve -l 3000 .
  goto :eof
)
where python >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:3000
  python -c "import http.server as h;S=type('S',(h.ThreadingHTTPServer,),{'request_queue_size':128});C=type('C',(h.SimpleHTTPRequestHandler,),{'end_headers':lambda s:(s.send_header('Cache-Control','no-store'),h.SimpleHTTPRequestHandler.end_headers(s))});print('Serving on http://localhost:3000  (Ctrl+C to stop)');S(('127.0.0.1',3000),C).serve_forever()"
  goto :eof
)
echo Neither Node.js (npx) nor Python was found. Install Node.js from https://nodejs.org and run this again.
pause
