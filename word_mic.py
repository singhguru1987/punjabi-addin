"""Receives speech text from your web page and types it into the open Word document."""
from http.server import BaseHTTPRequestHandler, HTTPServer
import win32com.client

SITE = "https://singhguru1987.github.io"  # only this site may send text

pending = None  # text in Word that may still change

class Handler(BaseHTTPRequestHandler):
    def reply(self, code):
        self.send_response(code)
        self.send_header("Access-Control-Allow-Origin", SITE)
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Access-Control-Allow-Methods", "POST")
        self.end_headers()

    def do_OPTIONS(self):
        self.reply(204)

    def do_POST(self):
        if self.headers.get("Origin") != SITE:
            return self.reply(403)
        text = self.rfile.read(int(self.headers.get("Content-Length", 0))).decode("utf-8")
        global pending
        try:
            sel = win32com.client.GetActiveObject("Word.Application").Selection
            rng = pending if pending is not None else sel.Range
            rng.Text = text.replace("\n", "\r")
            rng.Font.Name = "AnmolLipi"
            sel.SetRange(rng.End, rng.End)
            pending = None if self.path == "/final" else rng
            self.reply(200)
        except Exception as e:
            pending = None
            print("Could not type into Word:", e)
            self.reply(500)

print("Ready. Keep this window open. Press Ctrl+C to stop.")
HTTPServer(("127.0.0.1", 8765), Handler).serve_forever()
