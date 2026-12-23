#!/bin/sh
set -eu
cd "$(dirname "$0")"
if [ ! -f dist/index.html ]; then
  echo '没有找到 dist/index.html。请先在项目目录运行 npm ci 和 npm run build。'
  exit 1
fi
exec python3 -u - <<'PY'
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
import webbrowser

with ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='dist')) as server:
    url='http://127.0.0.1:%d/' % server.server_port
    print(url)
    print('Pagani Huayra · 仅本机可用。按 Control+C 结束预览。')
    if not os.getenv('PAGANI_NO_OPEN'):
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
PY
