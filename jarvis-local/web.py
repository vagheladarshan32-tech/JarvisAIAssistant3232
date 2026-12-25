from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.request import Request, urlopen
from pathlib import Path
import json
class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path != "/":
            self.send_error(404)
            return
        self.reply(200, "text/html; charset=utf-8", Path(__file__).with_name("index.html").read_bytes())
    def reply(self, status, kind, data):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)
    def do_POST(self):
        if self.path != "/chat" or self.headers.get("Origin") != "http://127.0.0.1:8765":
            self.send_error(403)
            return
        try:
            n = int(self.headers.get("Content-Length", "0"))
            if not 0 < n <= 100000:
                raise ValueError("Invalid request size")
            messages = json.loads(self.rfile.read(n))["messages"][-20:]
            data = json.dumps({"model":"qwen2.5:1.5b","stream":False,"messages":[{"role":"system","content":"You are JARVIS. Reply in the user's language."}]+messages}).encode()
            with urlopen(Request("http://127.0.0.1:11434/api/chat", data=data, headers={"Content-Type":"application/json"}), timeout=180) as r:
                answer = json.load(r)["message"]["content"]
            self.reply(200,"application/json",json.dumps({"answer":answer}).encode())
        except Exception as e:
            self.reply(502,"application/json",json.dumps({"error":str(e)}).encode())
if __name__ == "__main__":
    import webbrowser
    server = ThreadingHTTPServer(("127.0.0.1",8765),Handler)
    webbrowser.open("http://127.0.0.1:8765")
    server.serve_forever()
