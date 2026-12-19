"""Gate A: prove LaRobotica can talk to the real CODE27 Nyx, read-only.

Run in a terminal Ruby can see:  python -I gate_a.py
Ruby types the six-digit pairing code here (hidden). It is never printed,
logged or saved. Nyx's replies show on screen only. The results file holds
pass/fail, HTTP status and error codes, nothing private.
Every chat turn uses retention=none, so no chat, memory or diary is saved.
"""
import getpass
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from code27 import Code27, ApiError, turn_id_of  # noqa: E402

OUT = r"C:\Users\kimij\ai-playground\outputs\Nyx-Connect-audit-19-12-2026"
results = {"run_started": time.strftime("%d/%m/%Y %H:%M:%S"), "steps": []}


def log(step, ok, **kw):
    results["steps"].append({"step": step, "pass": ok, **kw})
    print(f"  [{'PASS' if ok else 'FAIL'}] {step}")
    save()


def save():
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "gate-a-results.json"), "w", encoding="utf-8") as f:
        json.dump(results, f, indent=1)


def yes(q):
    return input(f"\n{q} [y/n] ").strip().lower().startswith("y")


def run_turn(c, slot, text, tools, label):
    t0 = time.time()
    try:
        status, d, rid = c.submit_turn(slot, text, tools=tools, retention="none")
    except ApiError as e:
        log(label, False, http=e.status, code=e.code)
        return None
    tid = turn_id_of(d)
    if not tid:
        log(label, False, http=status, code="NO_TURN_ID", fields=sorted(d.keys()))
        return None
    print("  Waiting for Nyx (up to 120 s)...")
    snap = c.wait_turn(tid, 120)
    if snap.get("_timed_out"):
        print("  No final answer after 120 s.")
        if yes("Cancel this turn on the device?"):
            try:
                c.cancel_turn(tid)
            except ApiError as e:
                print(f"  Cancel failed: {e}")
        log(label, False, state="timeout", secs=round(time.time() - t0))
        return None
    state = snap.get("state")
    err = snap.get("error") or {}
    if state != "completed":
        log(label, False, state=state, code=err.get("code", "") if isinstance(err, dict) else str(err)[:60])
        return None
    reply = snap.get("assistant_text") or ""
    print("\n  ---- Nyx says ----\n  " + reply.replace("\n", "\n  ") + "\n  ------------------")
    return {"state": state, "secs": round(time.time() - t0), "reply_chars": len(reply),
            "snapshot_fields": sorted(k for k in snap.keys() if not k.startswith("_"))}


def main():
    c = Code27()
    print("== Gate A: LaRobotica -> CODE27 Nyx (read-only) ==")
    d = c.bootstrap()
    ok = bool(d.get("device_logged_in")) and bool(c.user_id)
    log("bootstrap: device logged in, user id present", ok)
    if not ok:
        return

    # 1. Pairing (session scope, 12 h, memory only)
    try:
        ch = c.pair_request()
    except ApiError as e:
        log("pair request", False, http=e.status, code=e.code)
        return
    log("pair request", bool(ch))
    print("\nLook at Nyx's CODE27 screen for a six-digit code.")
    code = getpass.getpass("Type the code here (it stays hidden), then Enter: ").strip()
    try:
        ok = c.pair_confirm(ch, code)
    except ApiError as e:
        log("pair confirm (session scope)", False, http=e.status, code=e.code)
        return
    finally:
        code = None
    log("pair confirm (session scope)", ok)
    if not ok:
        return

    # 2. System + characters
    try:
        _, j = c.signed("GET", "/data/user/system")
        caps = (j.get("data") or {}).get("capabilities") or {}
        log("signed GET /data/user/system", True,
            caps_true=sorted(k for k, v in caps.items() if v),
            caps_false=sorted(k for k, v in caps.items() if not v))
    except ApiError as e:
        log("signed GET /data/user/system", False, http=e.status, code=e.code)
        results["mode_probe"] = c.probe_log
        save()
        return
    results["mode_probe"] = c.probe_log

    try:
        _, j = c.signed("GET", "/data/user/character/list")
        chars = [(x.get("slot_number"), x.get("name", "")) for x in (j.get("data") or [])]
        _, s = c.signed("GET", "/data/user/slot")
        slot_data = s.get("data")
    except ApiError as e:
        log("character list / active slot", False, http=e.status, code=e.code)
        return
    print("\nCharacters on the device:")
    for n, name in chars:
        print(f"  slot {n}: {name}")
    print(f"Device reports active slot data: {slot_data}")
    nyx = [n for n, name in chars if "nyx" in (name or "").lower()]
    log("character list / active slot", True, slots=[n for n, _ in chars],
        nyx_slots=nyx, slot_fields=sorted(slot_data.keys()) if isinstance(slot_data, dict) else str(type(slot_data)))
    guess = nyx[0] if len(nyx) == 1 else None
    ans = input(f"\nWhich slot is Nyx? Press Enter for {guess}, or type a number: ").strip()
    slot = int(ans) if ans else guess
    if not slot:
        log("Nyx slot confirmed by Ruby", False)
        return
    if not yes(f"Is Nyx (slot {slot}) the character currently active on the device?"):
        input("Please select Nyx on the device, then press Enter here.")
    log("Nyx slot confirmed by Ruby", True, slot=slot)
    results["nyx_slot"] = slot

    # 3. Plain text turn, no tools, nothing saved
    r = run_turn(c, slot, "Hello Nyx!", "none", "text turn (tools none, retention none)")
    if r:
        log("text turn (tools none, retention none)", yes("Did that sound like Nyx?"), **r)
    results["json_mode"] = c.modes.get("json")

    # 4. Memory read check
    print("\nMemory check: ask Nyx something harmless she should already know"
          " (not family details). Nothing will be saved.")
    q = input("Your question (or Enter to skip): ").strip()
    if q:
        r = run_turn(c, slot, q, "none", "memory read (retention none)")
        if r:
            log("memory read (retention none)", yes("Did she remember correctly?"), **r)

    # 5. Read-only astrology tool, only with Ruby's yes
    if yes("Let Nyx use her tools for one read-only astrology question (current Moon sign)?"):
        r = run_turn(c, slot, "Please use your astrology tools to check: what sign is the Moon in right now?",
                     "all", "read-only astrology tool (tools all, retention none)")
        if r:
            log("read-only astrology tool (tools all, retention none)",
                yes("Did she actually check (right sign / mentions her tool), not guess?"), **r)

    c.forget()
    print(f"\nDone. Sanitised results: {OUT}\\gate-a-results.json")
    print("Pairing secret was kept in memory only and is now forgotten.")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nStopped.")
    except Exception as e:  # never dump request bodies or secrets
        results["crash"] = type(e).__name__
        results["crash_after_step"] = results["steps"][-1]["step"] if results["steps"] else "start"
        save()
        print(f"\nStopped on an error: {type(e).__name__}")
    finally:
        save()
        input("\nPress Enter to close.")
