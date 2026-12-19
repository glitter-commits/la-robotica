"""Nyx Connect local bridge: LaRobotica (Unreal) <-> 127.0.0.1 <-> CODE27 Nyx.

Start it before playing:  python -I bridge.py
It pairs with CODE27 (Ruby types the six-digit code in this window, hidden),
then listens on 127.0.0.1 only. Unreal reads the per-launch token from
Alt/Saved/NyxBridge/bridge.json. Secrets stay in this process's memory;
the token file is blanked when the bridge stops.

Endpoints (all need  Authorization: Bearer <token>, no Origin header,
Host must be 127.0.0.1:<port> or localhost:<port>):
  GET  /status                -> {ok, paired, slot, character, active, busy}
  POST /chat   {"text": "..."} -> {turn_id}        (one turn at a time)
  GET  /chat/<turn_id>         -> {state, text, error}
  POST /chat/<turn_id>/cancel  -> {ok}
Nothing else from the device API is exposed. Replies are never logged.
"""
import getpass
import json
import os
import re
import secrets
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from code27 import Code27, ApiError, turn_id_of  # noqa: E402

PORT = int(os.environ.get("NYX_BRIDGE_PORT", "8765"))
NYX_NAME = "nyx"          # character name on the device (case-insensitive)
TOOLS = "none"            # device tool call returned NETWORK_ERROR in Gate A
RETENTION = "none"        # nothing saved to chat history, memory or diary
MAX_TEXT = 2000
# Scene note sent with each game message so Nyx knows where she is. Not persona: her identity,
# memories and voice stay on CODE27. Set NYX_SCENE_NOTE=0 to switch it off.
SCENE_NOTE = ("[Game note, not typed by Kimi: Kimi is talking to you inside LaRobotica, the cosy town "
              "game she is building in Unreal, where you live as one of the residents. Stay yourself "
              "and keep replies to a few sentences.]\n")
USE_SCENE_NOTE = os.environ.get("NYX_SCENE_NOTE", "1") != "0"
HERE = os.path.dirname(os.path.abspath(__file__))
TOKEN_FILE = os.path.join(HERE, "..", "Saved", "NyxBridge", "bridge.json")

c = Code27()
TOKEN = secrets.token_urlsafe(32)
state = {"slot": None, "turn": None, "lock": threading.Lock()}
TURN_RE = re.compile(r"^/chat/([A-Za-z0-9_\-]{1,80})(/cancel)?$")


def find_nyx():
    """Return (slot, active) for Nyx, or (None, False). Never switches characters."""
    _, j = c.signed("GET", "/data/user/character/list")
    slots = [x.get("slot_number") for x in (j.get("data") or [])
             if (x.get("name") or "").strip().lower() == NYX_NAME]
    if len(slots) != 1:
        return None, False
    _, s = c.signed("GET", "/data/user/slot")
    active = (s.get("data") or {}).get("slot_number")
    return slots[0], active == slots[0]


class H(BaseHTTPRequestHandler):
    server_version = "NyxBridge"

    def log_message(self, *a):  # keep request lines (and any text) out of logs
        pass

    def _send(self, code, obj):
        b = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(b)

    def _guard(self):
        host = (self.headers.get("Host") or "").lower()
        if host not in (f"127.0.0.1:{PORT}", f"localhost:{PORT}"):
            self._send(403, {"error": "BAD_HOST"}); return False
        if self.headers.get("Origin") or self.headers.get("Referer"):
            self._send(403, {"error": "NO_BROWSERS"}); return False
        if not secrets.compare_digest(self.headers.get("Authorization", ""), "Bearer " + TOKEN):
            self._send(401, {"error": "BAD_TOKEN"}); return False
        return True

    def do_GET(self):
        if not self._guard():
            return
        try:
            if self.path == "/status":
                slot, active = find_nyx() if c.paired else (None, False)
                state["slot"] = slot if active else None
                return self._send(200, {"ok": bool(c.paired and active), "paired": c.paired,
                                        "slot": slot, "character": "Nyx" if slot else "",
                                        "active": active, "busy": state["turn"] is not None})
            m = TURN_RE.match(self.path)
            if m and not m.group(2):
                snap = c.get_turn(m.group(1))
                st = snap.get("state", "unknown")
                if st in ("completed", "failed", "cancelled") and state["turn"] == m.group(1):
                    state["turn"] = None
                err = snap.get("error")
                return self._send(200, {"state": st,
                                        "text": snap.get("assistant_text", "") if st == "completed" else "",
                                        "error": (err.get("code", "") if isinstance(err, dict) else "")})
            self._send(404, {"error": "NOT_FOUND"})
        except ApiError as e:
            self._send(502, {"error": e.code or f"HTTP_{e.status}", "auth": e.status in (401, 403)})
        except OSError:
            self._send(503, {"error": "DEVICE_OFFLINE"})

    def do_POST(self):
        if not self._guard():
            return
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if n > 8192:
                return self._send(413, {"error": "TOO_LARGE"})
            raw = self.rfile.read(n) if n else b""
            if self.path == "/chat":
                text = (json.loads(raw or b"{}").get("text") or "").strip()
                if not text or len(text) > MAX_TEXT:
                    return self._send(400, {"error": "BAD_TEXT"})
                with state["lock"]:
                    if state["turn"]:
                        return self._send(409, {"error": "BUSY"})
                    slot, active = find_nyx()
                    if not active:
                        return self._send(409, {"error": "NYX_NOT_ACTIVE"})
                    sent = (SCENE_NOTE + text) if USE_SCENE_NOTE else text
                    _, d, _ = c.submit_turn(slot, sent, tools=TOOLS, retention=RETENTION)
                    tid = turn_id_of(d)
                    if not tid:
                        return self._send(502, {"error": "NO_TURN_ID"})
                    state["turn"] = tid
                return self._send(200, {"turn_id": tid})
            m = TURN_RE.match(self.path)
            if m and m.group(2):
                c.cancel_turn(m.group(1))
                if state["turn"] == m.group(1):
                    state["turn"] = None
                return self._send(200, {"ok": True})
            self._send(404, {"error": "NOT_FOUND"})
        except ValueError:
            self._send(400, {"error": "BAD_JSON"})
        except ApiError as e:
            self._send(502, {"error": e.code or f"HTTP_{e.status}", "auth": e.status in (401, 403)})
        except OSError:
            self._send(503, {"error": "DEVICE_OFFLINE"})


def write_token(obj):
    os.makedirs(os.path.dirname(TOKEN_FILE), exist_ok=True)
    with open(TOKEN_FILE, "w", encoding="utf-8") as f:
        json.dump(obj, f)


def main():
    print("== Nyx Connect bridge ==")
    d = c.bootstrap()
    if not d.get("device_logged_in"):
        print("CODE27 is not logged in. Log in on the device, then start the bridge again.")
        return
    ch = c.pair_request()
    print("Look at Nyx's CODE27 screen for a six-digit code.")
    code = getpass.getpass("Type the code here (hidden), then Enter: ").strip()
    try:
        ok = c.pair_confirm(ch, code)
    finally:
        code = None
    if not ok:
        print("Pairing failed. Start the bridge again for a new code.")
        return
    slot, active = find_nyx()
    print(f"Paired. Nyx is slot {slot}; active on the device: {'yes' if active else 'NO - select Nyx'}")
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), H)
    write_token({"port": PORT, "token": TOKEN})
    print(f"Listening on 127.0.0.1:{PORT}. Keep this window open while playing. Ctrl+C to stop.")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        write_token({"port": PORT, "token": ""})
        c.forget()
        print("Bridge stopped; token cleared.")


if __name__ == "__main__":
    try:
        main()
    except ApiError as e:
        print(f"Stopped: device said {e.code or e.status}")
    except OSError as e:
        print(f"Stopped: {type(e).__name__} (is CODE27 on and on this Wi-Fi?)")
    input("Press Enter to close.")
