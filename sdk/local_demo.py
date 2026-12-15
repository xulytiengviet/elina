"""Serve the demo and optional ASR only on loopback; never expose this development server."""
import argparse
import json
import pathlib
import tempfile
import threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from python.elina_sdk import Asr
ROOT=pathlib.Path(__file__).resolve().parents[1]
MAX=16*1024*1024
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--bin");p.add_argument("--vae");p.add_argument("--lm")
    p.add_argument("--threads",type=int,default=4);p.add_argument("--port",type=int,default=8765)
    a=p.parse_args()
    if any((a.bin,a.vae,a.lm)) and not all((a.bin,a.vae,a.lm)):p.error("Supply all three backend paths")
    engine=Asr(a.bin,a.vae,a.lm,a.threads) if a.bin else None
    lock=threading.Lock()
    class Handler(SimpleHTTPRequestHandler):
        def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT/"docs"),**kwargs)
        def allowed(self):
            return self.headers.get("Host")==f"127.0.0.1:{self.server.server_port}"
        def send_json(self,code,data):
            b=json.dumps(data,ensure_ascii=False).encode("utf-8")
            self.send_response(code);self.send_header("Content-Type","application/json; charset=utf-8");self.send_header("Cache-Control","no-store");self.send_header("Content-Length",str(len(b)));self.end_headers();self.wfile.write(b)
        def do_GET(self):
            if not self.allowed():self.send_error(403);return
            if self.path=="/api/status":self.send_json(200,{"backend":"vibeasr","ready":engine is not None});return
            if self.path not in ("/","/index.html","/elina.mjs","/demo.mjs","/elina-wasm.mjs","/elina.wasm","/elina-speech.mjs","/speech-ui.mjs","/cvnss-converter.js","/cvnss-speech.mjs"):self.send_error(404);return
            super().do_GET()
        def do_HEAD(self):
            self.send_error(405)
        def do_POST(self):
            origin=f"http://127.0.0.1:{self.server.server_port}"
            if not self.allowed() or self.headers.get("Origin")!=origin or self.headers.get("X-Elina-Request")!="1":
                self.send_json(403,{"error":"Same-origin local requests only"});return
            if self.path!="/api/transcribe" or engine is None:
                self.send_json(503,{"error":"Backend not configured"});return
            try:
                n=int(self.headers.get("Content-Length","0"))
                if not 0<n<=MAX or self.headers.get_content_type()!="audio/wav":raise ValueError()
            except ValueError:self.send_json(400,{"error":"Expected WAV <=16 MB"});return
            if not lock.acquire(blocking=False):self.send_json(429,{"error":"Backend busy"});return
            try:
                self.connection.settimeout(30)
                with tempfile.TemporaryDirectory() as d:
                    path=pathlib.Path(d)/"audio.wav";data=self.rfile.read(n)
                    if len(data)!=n:raise ValueError("Incomplete upload")
                    path.write_bytes(data);text=engine.transcribe_wav(path)
                self.send_json(200,{"text":text,"backend":"vibeasr","streaming":False})
            except Exception:
                self.send_json(422,{"error":"Invalid WAV or backend inference failed; check local configuration"})
            finally:lock.release()
    with ThreadingHTTPServer(("127.0.0.1",a.port),Handler) as server:
        print(f"http://127.0.0.1:{server.server_port}/",flush=True);server.serve_forever()
if __name__=="__main__":main()
