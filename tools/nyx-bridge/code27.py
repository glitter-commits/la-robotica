"""Minimal CODE27 Local Network API client (Python standard library only).

Secrets (pairing code, local_secret, session id) live only in this process's
memory. Nothing here prints, logs or writes them.
"""
import hashlib
import hmac
import json
import secrets
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

API_PREFIX = "/v1/api"
# The public spec does not list the X-Local-Payload-Mode literals for ordinary
# JSON / empty bodies, so the first signed request of each kind tries these in
# order. A 401/403 is an auth rejection (nothing is created), so trying the next
# literal is safe. Anything else ends the probe and the winner is cached.
EMPTY_MODES = ["empty", "none", "raw", "json"]
JSON_MODES = ["json", "raw", "normal", "application/json"]


class ApiError(Exception):
    def __init__(self, status, code="", message=""):
        super().__init__(f"HTTP {status} {code}".strip())
        self.status, self.code, self.message = status, code, message


class Code27:
    def __init__(self, host="192.168.0.168", port=8081, timeout=15):
        self.base = f"http://{host}:{port}"
        self.timeout = timeout
        self.user_id = ""
        self._secret = None
        self._session_id = ""
        self.session_expires_ms = 0
        self.modes = {"empty": None, "json": None}
        self.probe_log = []

    # ---------- plumbing ----------
    def _http(self, method, path, body=b"", headers=None, query=None):
        url = self.base + API_PREFIX + path
        if query:
            url += "?" + urllib.parse.urlencode(query)
        h = {"Accept": "application/json"}
        if body:
            h["Content-Type"] = "application/json"
        h.update(headers or {})
        req = urllib.request.Request(url, data=body if method != "GET" else None,
                                     method=method, headers=h)
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as r:
                return r.status, _json(r.read())
        except urllib.error.HTTPError as e:
            j = _json(e.read())
            raise ApiError(e.code, str(j.get("code", "")),
                           str(j.get("message", j.get("error", "")))[:160])

    def _sign_headers(self, method, path, body, mode):
        ts = str(int(time.time()))
        nonce = secrets.token_hex(16)
        body_hash = hashlib.sha256(body).hexdigest()
        full_path = urllib.parse.unquote(API_PREFIX + path)
        canon = "|".join([method.upper(), full_path, ts, nonce, mode, body_hash, self.user_id])
        sig = hmac.new(self._secret.encode("utf-8"), canon.encode("utf-8"),
                       hashlib.sha256).hexdigest()
        h = {"X-Local-Sig": sig, "X-Local-Timestamp": ts, "X-Local-Nonce": nonce,
             "X-Local-Payload-Mode": mode, "X-Local-Body-Hash": body_hash,
             "X-Local-User-Id": self.user_id}
        if self._session_id:
            h["X-Local-Session-Id"] = self._session_id
        return h

    def signed(self, method, path, obj=None, query=None):
        if not self._secret:
            raise ApiError(0, "NOT_PAIRED")
        body = b"" if obj is None else json.dumps(obj, separators=(",", ":")).encode("utf-8")
        kind = "empty" if not body else "json"
        candidates = [self.modes[kind]] if self.modes[kind] else (
            EMPTY_MODES if kind == "empty" else JSON_MODES)
        last = None
        for mode in candidates:
            try:
                res = self._http(method, path, body, self._sign_headers(method, path, body, mode), query)
                if not self.modes[kind]:
                    self.modes[kind] = mode
                    self.probe_log.append({"kind": kind, "mode": mode, "result": "accepted"})
                return res
            except ApiError as e:
                if e.status in (401, 403) and not self.modes[kind]:
                    self.probe_log.append({"kind": kind, "mode": mode, "status": e.status,
                                           "code": e.code, "message": e.message})
                    last = e
                    continue
                if not self.modes[kind] and e.status not in (401, 403):
                    # Signature got past auth; the request itself failed.
                    self.modes[kind] = mode
                raise
        raise last

    # ---------- auth ----------
    def bootstrap(self):
        _, j = self._http("GET", "/auth/bootstrap")
        d = j.get("data") or {}
        self.user_id = d.get("user_id", "") or ""
        return d

    def pair_request(self):
        _, j = self._http("POST", "/auth/pair/request", b"")  # spec: no request body
        return (j.get("data") or {}).get("challenge_id", "")

    def pair_confirm(self, challenge_id, code):
        body = json.dumps({"challenge_id": challenge_id, "pairing_code": code,
                           "auth_scope": "session"}).encode("utf-8")
        _, j = self._http("POST", "/auth/pair/confirm", body)
        d = j.get("data") or {}
        self._secret = d.get("local_secret") or None
        self._session_id = d.get("local_session_id", "") or ""
        self.session_expires_ms = d.get("local_session_expires_at_ms", 0) or 0
        if d.get("user_id"):
            self.user_id = d["user_id"]
        return bool(self._secret)

    @property
    def paired(self):
        return bool(self._secret)

    def forget(self):
        self._secret, self._session_id = None, ""

    # ---------- chat ----------
    def submit_turn(self, slot, text, tools="none", retention="none", request_id=None):
        body = {"request_id": request_id or str(uuid.uuid4()), "slot": int(slot),
                "input": {"type": "text", "text": text}, "output": {"speech": "none"},
                "interrupt": False, "retention": retention, "tools": tools}
        status, j = self.signed("POST", "/data/user/chat/turns", body)
        d = j.get("data") or {}
        return status, d, body["request_id"]

    def get_turn(self, turn_id):
        _, j = self.signed("GET", f"/data/user/chat/turns/{turn_id}")
        return j.get("data") or {}

    def cancel_turn(self, turn_id):
        return self.signed("POST", f"/data/user/chat/turns/{turn_id}/cancel")

    def wait_turn(self, turn_id, limit_s=120, should_stop=None):
        end = time.time() + limit_s
        snap = {}
        while time.time() < end:
            snap = self.get_turn(turn_id)
            if snap.get("state") in ("completed", "failed", "cancelled"):
                return snap
            if should_stop and should_stop():
                break
            time.sleep(1)
        snap.setdefault("state", "unknown")
        snap["_timed_out"] = True
        return snap


def turn_id_of(d):
    return d.get("turn_id") or d.get("id") or ""


def _json(b):
    try:
        return json.loads(b.decode("utf-8") or "{}")
    except Exception:
        return {}
