"""Smoke test the local library in Safari via the macOS WebDriver service."""
import json
import subprocess
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError


def driver(path, payload=None, method=None):
    request = Request('http://127.0.0.1:4444' + path,
                      data=None if payload is None else json.dumps(payload).encode(),
                      headers={'Content-Type': 'application/json'}, method=method)
    try:
        with urlopen(request, timeout=30) as response:
            return json.load(response)['value']
    except HTTPError as error:
        raise RuntimeError(error.read().decode()) from error


server = ThreadingHTTPServer(('127.0.0.1', 0), SimpleHTTPRequestHandler)
threading.Thread(target=server.serve_forever, daemon=True).start()
process = subprocess.Popen(['safaridriver', '-p', '4444'])
session = None
try:
    for attempt in range(50):
        if process.poll() is not None:
            raise RuntimeError('Safari driver exited')
        try:
            driver('/status')
            break
        except URLError:
            time.sleep(.2)
    session = '/session/' + driver('/session', {'capabilities': {
        'alwaysMatch': {'browserName': 'Safari'}}})['sessionId']
    driver(session + '/url', {'url': f'http://127.0.0.1:{server.server_port}/index.html'})
    result = driver(session + '/execute/sync', {'args': [], 'script': """
        const button = document.querySelector('#run')
        button.focus()
        button.click()
        const card = document.querySelector('.pip-layer .pip-card')
        const focused = document.activeElement === card.querySelector('.pip-title')
        card.querySelector('.pip-next').click()
        const progress = card.querySelector('.pip-progress').textContent
        card.querySelector('.pip-close').click()
        return [focused,progress,!document.querySelector('.pip-layer'),document.activeElement===button]
    """})
    assert result == [True, 'Step 2 of 3', True, True], result
    print('Safari navigation and focus passed')
finally:
    try:
        if session:
            driver(session, method='DELETE')
    finally:
        process.terminate()
        server.shutdown()
        server.server_close()
