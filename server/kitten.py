#!/usr/bin/env python3
"""Kitten TTS voice service for Marble Mayhem.

The commentary booth asks this small service for each line (POST /tts) and gets
back a WAV file. The model is loaded once and kept in memory.

Setup (once), for Kitten TTS 2, the big one that can act:
    pip install kittenml
or for the small first version, which runs on anything:
    pip install kittentts soundfile numpy
    (this one needs espeak-ng too: https://github.com/espeak-ng/espeak-ng/releases)

Run:
    python server/kitten.py            (for a game on this computer: http://127.0.0.1:8190)
    python server/kitten.py --share    (for a game on another computer in the house; it prints
                                        the address to type into the lobby)
    python server/kitten.py --share --from 8000
                                       (already running Kitten's own server, on port 8000? This
                                        passes it on to the game, which can't reach it from a web
                                        page. Nothing to install, and no second model in memory)
    KITTEN_MODEL=KittenML/kitten-tts-mini-0.8 python server/kitten.py   (a different model)
    KITTEN_BACKEND=mlx python server/kitten.py   (Kitten TTS 2 on an Apple silicon Mac)

start.bat and `node server/server.js` find it on port 8190 automatically.
"""
import importlib.util
import inspect
import io
import json
import os
import shutil
import sys
import threading
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HOST = os.environ.get('KITTEN_HOST') or ('0.0.0.0' if '--share' in sys.argv[1:] else '127.0.0.1')
PORT = int(os.environ.get('KITTEN_PORT', '8190'))
# --from 8000, or --from http://192.168.1.9:8000: use a Kitten server that's already running
ARGS = sys.argv[1:]
FROM = ARGS[ARGS.index('--from') + 1] if '--from' in ARGS[:-1] else os.environ.get('KITTEN_FROM', '')
if FROM.isdigit():
    FROM = 'http://127.0.0.1:' + FROM
elif FROM and '://' not in FROM:
    FROM = 'http://' + FROM
FROM = FROM.rstrip('/')
# The newer package has Kitten TTS 2 in it, and runs the older models as well
NEW = importlib.util.find_spec('kittenml') is not None
MODEL = os.environ.get('KITTEN_MODEL') or ('KittenML/kitten-tts-2' if NEW else 'KittenML/kitten-tts-nano-0.1')
BACKEND = os.environ.get('KITTEN_BACKEND') or None
# The model lives in a Hugging Face style cache inside server/models/hub, so it runs offline
# after the first time. Files copied by hand into server/models/<model name>/ are moved into
# that cache automatically on start-up. Set before huggingface_hub is imported.
MODELS_ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'models')
HUB_DIR = os.path.join(MODELS_ROOT, 'hub')
MANUAL_DIR = os.path.join(MODELS_ROOT, MODEL.split('/')[-1])
REPO_CACHE = os.path.join(HUB_DIR, 'models--' + MODEL.replace('/', '--'))
if not NEW and not FROM:
    os.environ['HF_HUB_CACHE'] = HUB_DIR
# Voice names are the keys in the model's voices.npz file.
VOICES = ['expr-voice-2-m', 'expr-voice-2-f', 'expr-voice-3-m', 'expr-voice-3-f',
          'expr-voice-4-m', 'expr-voice-4-f', 'expr-voice-5-m', 'expr-voice-5-f']
DEFAULT_VOICE = 'expr-voice-2-m'
MAX_CHARS = 400

_model = None
_acts = False   # understands [excited], <laugh> and (((this)))
_speeds = True  # can be asked to talk faster
_lock = threading.Lock()  # the model is not thread-safe, so one line at a time

ESPEAK_HELP = (
    'Kitten TTS needs espeak-ng to pronounce words, and it could not be found.\n'
    '  Windows: install espeak-ng from https://github.com/espeak-ng/espeak-ng/releases (the .msi installer),\n'
    '           then close this window and run start.bat again.\n'
    '  Mac:     brew install espeak-ng\n'
    '  Linux:   sudo apt install espeak-ng'
)


def find_espeak():
    """Point phonemizer (used by Kitten TTS) at espeak-ng, even if it isn't on PATH."""
    if os.environ.get('PHONEMIZER_ESPEAK_PATH') and os.path.exists(os.environ['PHONEMIZER_ESPEAK_PATH']):
        return True
    candidates = [shutil.which('espeak-ng'), shutil.which('espeak')]
    if sys.platform.startswith('win'):
        for base in (os.environ.get('ProgramFiles'), os.environ.get('ProgramFiles(x86)')):
            if base:
                candidates.append(os.path.join(base, 'eSpeak NG', 'espeak-ng.exe'))
    for exe in candidates:
        if exe and os.path.exists(exe):
            os.environ['PHONEMIZER_ESPEAK_PATH'] = exe
            lib_dir = os.path.dirname(exe)
            for lib in ('libespeak-ng.dll', 'libespeak-ng.so', 'libespeak-ng.dylib'):
                full = os.path.join(lib_dir, lib)
                if os.path.exists(full):
                    os.environ.setdefault('PHONEMIZER_ESPEAK_LIBRARY', full)
                    break
            return True
    return False


def stage_manual_copy():
    """Copy hand-downloaded files into the Hugging Face cache layout. Returns True if done."""
    files = [f for f in os.listdir(MANUAL_DIR) if os.path.isfile(os.path.join(MANUAL_DIR, f))] if os.path.isdir(MANUAL_DIR) else []
    if not files:
        return False
    snap = os.path.join(REPO_CACHE, 'snapshots', 'local')
    os.makedirs(snap, exist_ok=True)
    os.makedirs(os.path.join(REPO_CACHE, 'refs'), exist_ok=True)
    for f in files:
        shutil.copy2(os.path.join(MANUAL_DIR, f), os.path.join(snap, f))
    with open(os.path.join(REPO_CACHE, 'refs', 'main'), 'w') as fh:
        fh.write('local')
    print(f'Using the model files in {MANUAL_DIR}', flush=True)
    return True


def prepare_model():
    """Make sure the model is in the local cache, downloading it once if needed.
    After this, kittentts finds the files in the cache and runs offline."""
    if stage_manual_copy():
        os.environ['HF_HUB_OFFLINE'] = '1'
        return
    try:
        from huggingface_hub import snapshot_download
        print(f'Downloading {MODEL} once into {HUB_DIR} ...', flush=True)
        snapshot_download(repo_id=MODEL, cache_dir=HUB_DIR)
        os.environ['HF_HUB_OFFLINE'] = '1'
    except Exception as e:
        print(f'Could not download {MODEL}: {e}', file=sys.stderr, flush=True)


def load_model():
    global _model, _acts, _speeds, VOICES, DEFAULT_VOICE
    if _model is None and NEW:
        from kittenml import KittenTTS
        print(f'Loading {MODEL} (the first time downloads it) ...', flush=True)
        model = KittenTTS(MODEL, **({'backend': BACKEND} if BACKEND else {}))
        takes = inspect.signature(model.generate).parameters
        _acts, _speeds = 'preset' in takes, 'speed' in takes
        have = model.available_voices
        if isinstance(have, dict):  # the small multilingual ones list them by language
            have = have.get('en') or [v for some in have.values() for v in some]
        VOICES = list(have) or VOICES
        DEFAULT_VOICE = 'Marcus' if 'Marcus' in VOICES else VOICES[0]
        _model = model
        print('Warming up ...', flush=True)
        synth('And they are away, down the first straight and into the bend.', DEFAULT_VOICE, 1.0)
        print(f'Kitten TTS ready: {len(VOICES)} voices{", with expression" if _acts else ""}.', flush=True)
    if _model is None:
        if not find_espeak():
            raise RuntimeError(ESPEAK_HELP)
        from kittentts import KittenTTS
        prepare_model()
        print(f'Loading Kitten TTS model {MODEL} ...', flush=True)
        _model = KittenTTS(MODEL)
        print('Kitten TTS ready.', flush=True)
    return _model


def synth(text, voice, speed):
    import numpy as np
    model = load_model()
    with _lock:
        if _acts:
            audio = model.generate(text, voice=voice, preset='expressive')
        else:
            try:
                audio = model.generate(text, voice=voice, speed=speed)
            except TypeError:
                # older releases don't take a speed argument
                audio = model.generate(text, voice=voice)
    audio = np.asarray(audio, dtype=np.float32).reshape(-1)
    return audio, int(getattr(model, 'sample_rate', 0) or 24000)


def upstream(path, body=None, wait=60):
    """Ask the Kitten server we're passing on (--from)."""
    req = urllib.request.Request(FROM + path, data=json.dumps(body).encode() if body else None, headers={'Content-Type': 'application/json'})
    try:
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req, timeout=wait) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        raise RuntimeError(f'{FROM} said {e.code}: {e.read()[:200].decode(errors="replace")}') from None
    except OSError as e:
        raise RuntimeError(f"can't reach {FROM} ({getattr(e, 'reason', e)})") from None


def upstream_voices():
    global VOICES, DEFAULT_VOICE, _acts, _speeds
    got = json.loads(upstream('/v1/voices', wait=5))
    names = [{'id': v['id'], 'name': v.get('name') or v['id']} for v in got.get('data', []) if isinstance(v, dict) and v.get('id')]
    if not names:
        raise RuntimeError(f'{FROM} is not a Kitten TTS 2 server')
    ids = [v['id'] for v in names]
    VOICES, DEFAULT_VOICE, _acts, _speeds = ids, ('Marcus' if 'Marcus' in ids else ids[0]), True, False
    return names


def to_wav(audio, rate):
    import wave
    import numpy as np
    pcm = (np.clip(audio, -1.0, 1.0) * 32767).astype('<i2')
    buf = io.BytesIO()
    with wave.open(buf, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(pcm.tobytes())
    return buf.getvalue()


def my_address():
    """This computer's address on the home network (nothing is actually sent)."""
    import socket
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(('10.255.255.255', 1))
        return s.getsockname()[0]
    except OSError:
        return socket.gethostname()
    finally:
        s.close()


class Handler(BaseHTTPRequestHandler):
    def do_OPTIONS(self):  # a browser asking whether a web page may talk to us
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Access-Control-Max-Age', '86400')
        self.end_headers()

    def _json(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.rstrip('/') == '/health':
            names, model, wrong = None, MODEL, None
            if FROM:
                model = FROM
                try:
                    names = upstream_voices()
                except Exception as e:
                    wrong = str(e)
            return self._json(200, {'ok': True, 'engine': 'kitten-tts', 'model': model, 'voices': names or VOICES, 'loaded': not wrong if FROM else _model is not None, 'error': wrong, 'expression': _acts, 'speed': _speeds})
        self._json(404, {'error': 'not found'})

    def do_POST(self):
        if self.path.rstrip('/') != '/tts':
            return self._json(404, {'error': 'not found'})
        try:
            length = int(self.headers.get('Content-Length') or 0)
            data = json.loads(self.rfile.read(length) or b'{}')
            text = str(data.get('text') or '').strip()[:MAX_CHARS]
            voice = data.get('voice') if data.get('voice') in VOICES else DEFAULT_VOICE
            speed = max(0.5, min(1.5, float(data.get('speed') or 1.0)))
            if not text:
                return self._json(400, {'error': 'no text'})
            if FROM:
                wav = upstream('/v1/audio/speech', {'model': 'kitten-tts-2-latest', 'input': text, 'voice': voice, 'response_format': 'wav', 'mode': 'expressive', 'stream': False})
            else:
                audio, rate = synth(text, voice, speed)
                wav = to_wav(audio, rate)
        except Exception as e:  # keep the service alive whatever a line does
            print('TTS error:', e, file=sys.stderr, flush=True)
            return self._json(500, {'error': str(e)})
        self.send_response(200)
        self.send_header('Content-Type', 'audio/wav')
        self.send_header('Content-Length', str(len(wav)))
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        self.wfile.write(wav)

    def log_message(self, fmt, *args):
        pass  # keep the console quiet; errors still print


if __name__ == '__main__':
    try:
        if FROM:
            print(f'Passing on {FROM} ({len(upstream_voices())} voices).', flush=True)
        else:
            load_model()  # load up front so the first race line isn't slow
    except Exception as e:
        print(f'Could not load Kitten TTS: {e}', file=sys.stderr)
        print('The game still runs; the commentary will show as captions only.', file=sys.stderr)
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    if HOST in ('127.0.0.1', 'localhost'):
        print(f'Kitten TTS listening on http://{HOST}:{PORT} (this computer only; add --share for others)', flush=True)
    else:
        print(f'Kitten TTS is ready for the game. In the lobby, under Commentary booth, choose\n'
              f'"Another one" and type:  {my_address()}' + ('' if PORT == 8190 else f':{PORT}'), flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
