#!/usr/bin/env python3
"""
server.py — the portfolio backend.

Serves the static site and handles the admin sign-in flow:

    POST /api/login        email + password   -> session cookie
    GET  /api/session      is the current cookie valid?
    POST /api/logout
    POST /api/otp/send     email a 6-digit code to ADMIN_EMAIL
    POST /api/otp/verify   check the code      -> short-lived reset token
    POST /api/password     set a new password with that token
    POST /api/content      write content.js    (admin only)

Email delivery — first configured method wins:

    SMTP_HOST + SMTP_USER + SMTP_PASS     (a Gmail App Password works)
    RESEND_API_KEY
    BREVO_API_KEY

Run:

    python server.py
    -> http://localhost:8000

The site itself is still plain HTML/CSS/JS. Only the admin sign-in needs this
process, because an SMS/email API key must never sit in browser JavaScript.
"""

import base64
import hashlib
import hmac
import json
import math
import os
import re
import secrets
import smtplib
import ssl
import subprocess
import threading
import time
from email.message import EmailMessage
from pathlib import Path
from urllib import error as urlerror
from urllib import request as urlrequest

from flask import Flask, abort, jsonify, request, send_from_directory

BASE = Path(__file__).resolve().parent
DATA_DIR = BASE / "data"
AUTH_FILE = DATA_DIR / "auth.json"
CONTENT_FILE = BASE / "content.js"
CONTENT_BACKUP = DATA_DIR / "content.backup.js"
MAX_CONTENT_BYTES = 2 * 1024 * 1024
PUBLIC_PATHS = [
    "index.html",
    "style.css",
    "app.js",
    "content.js",
    "profile.jpg",
    "certificates",
]
GIT_NAME = "Valluru Venkata Pavan Kumar"
GIT_EMAIL = "pavankumar24135@users.noreply.github.com"

# Cloud mode: when GITHUB_REPO is set (for example on Render) the admin publishes
# content.js straight to the public GitHub Pages repo through the GitHub API
# instead of running git locally. The laptop leaves this empty and pushes with git.
GITHUB_REPO = os.environ.get("GITHUB_REPO", "").strip()
GITHUB_BRANCH = os.environ.get("GITHUB_BRANCH", "main").strip() or "main"
GITHUB_TOKEN = os.environ.get("GITHUB_TOKEN", "").strip()


# ---------------------------------------------------------------------------
# config
# ---------------------------------------------------------------------------
def load_env():
    """Read KEY=value pairs from .env without needing python-dotenv."""
    for name in (".env", "config.env"):
        path = BASE / name
        if not path.exists():
            continue
        for raw in path.read_text(encoding="utf-8").splitlines():
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key, val = key.strip(), val.strip()
            if len(val) >= 2 and val[0] == val[-1] and val[0] in "\"'":
                val = val[1:-1]
            os.environ.setdefault(key, val)


load_env()


def digits(value):
    return re.sub(r"\D", "", str(value or ""))


def normalize_email(value):
    return str(value or "").strip().lower()


def valid_email(value):
    return bool(EMAIL_RE.match(value or ""))


ADMIN_EMAIL = str(os.environ.get("ADMIN_EMAIL", "pavankumarcollage@gmail.com")).strip().lower()
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

# The first password ever used. Always set DEFAULT_PASSWORD in the environment;
# the fallback is random per start, so a public copy of this file reveals nothing.
DEFAULT_PASSWORD = os.environ.get("DEFAULT_PASSWORD", "").strip()
if not DEFAULT_PASSWORD:
    DEFAULT_PASSWORD = secrets.token_urlsafe(18)
    print(f"[auth] DEFAULT_PASSWORD not set - generated {DEFAULT_PASSWORD}", flush=True)

HOST = os.environ.get("HOST", "127.0.0.1")
PORT = int(os.environ.get("PORT", "8000"))

SESSION_COOKIE = "pvk_sid"
SESSION_MINUTES = int(os.environ.get("SESSION_MINUTES", "60"))

OTP_MINUTES = 5
OTP_TRIES = 3
OTP_RESEND_SECONDS = 60
OTP_MAX_PER_HOUR = 6
RESET_MINUTES = 10

PASSWORD_ITERATIONS = 200_000
MAX_LOGIN_FAILURES = 5
LOCK_MINUTES = 5

_lock = threading.Lock()


# ---------------------------------------------------------------------------
# password store (server-side, never sent to the browser)
# ---------------------------------------------------------------------------
def hash_password(password):
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, PASSWORD_ITERATIONS, 32
    )
    return {
        "salt": salt.hex(),
        "hash": digest.hex(),
        "iterations": PASSWORD_ITERATIONS,
        "updated": time.strftime("%Y-%m-%dT%H:%M:%S"),
    }


def verify_password(password, record):
    try:
        salt = bytes.fromhex(record["salt"])
        expected = bytes.fromhex(record["hash"])
        iterations = int(record.get("iterations", PASSWORD_ITERATIONS))
    except (KeyError, ValueError, TypeError):
        return False
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations, 32)
    return hmac.compare_digest(digest, expected)


def save_auth(record):
    DATA_DIR.mkdir(exist_ok=True)
    AUTH_FILE.write_text(json.dumps(record, indent=2), encoding="utf-8")


def load_auth():
    if AUTH_FILE.exists():
        try:
            record = json.loads(AUTH_FILE.read_text(encoding="utf-8"))
            if record.get("salt") and record.get("hash"):
                return record
        except (ValueError, OSError):
            pass
    record = hash_password(DEFAULT_PASSWORD)
    save_auth(record)
    return record


AUTH = load_auth()

SESSIONS = {}       # token -> expiry timestamp
OTPS = {}           # email -> {hash, exp, tries, sent, sends}
RESET_TOKENS = {}   # token -> expiry timestamp
LOGIN_FAILS = {}    # email -> {n, until}


def new_session():
    token = secrets.token_urlsafe(32)
    now = time.time()
    with _lock:
        for key, expiry in list(SESSIONS.items()):
            if expiry < now:
                SESSIONS.pop(key, None)
        SESSIONS[token] = now + SESSION_MINUTES * 60
    return token


def session_valid(token):
    if not token:
        return False
    with _lock:
        expiry = SESSIONS.get(token)
        if not expiry:
            return False
        if expiry < time.time():
            SESSIONS.pop(token, None)
            return False
        return True


def code_hash(email, code):
    return hashlib.sha256((email + ":" + code).encode("utf-8")).hexdigest()


def mask_email(address):
    name, _, domain = address.partition("@")
    if not domain:
        return "your email"
    return (name[0] if name else "*") + "***@" + domain


# ---------------------------------------------------------------------------
# email delivery
# ---------------------------------------------------------------------------
def email_provider():
    if (
        os.environ.get("SMTP_HOST")
        and os.environ.get("SMTP_USER")
        and os.environ.get("SMTP_PASS")
    ):
        return "smtp"
    if os.environ.get("RESEND_API_KEY"):
        return "resend"
    if os.environ.get("BREVO_API_KEY"):
        return "brevo"
    return None


def send_email(to_addr, subject, body):
    provider = email_provider()
    if provider == "smtp":
        send_smtp(to_addr, subject, body)
    elif provider == "resend":
        send_resend(to_addr, subject, body)
    elif provider == "brevo":
        send_brevo(to_addr, subject, body)
    else:
        raise RuntimeError("email-not-configured")
    return provider


def send_smtp(to_addr, subject, body):
    host = os.environ["SMTP_HOST"]
    port = int(os.environ.get("SMTP_PORT", "587"))
    user = os.environ["SMTP_USER"]
    password = os.environ["SMTP_PASS"].replace(" ", "")
    sender = os.environ.get("SMTP_FROM", user)

    use_ssl = os.environ.get("SMTP_SSL", "1" if port == 465 else "0") == "1"
    use_tls = os.environ.get("SMTP_TLS", "0" if use_ssl else "1") == "1"

    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = sender
    message["To"] = to_addr
    message.set_content(body)

    context = ssl.create_default_context()
    if use_ssl:
        server = smtplib.SMTP_SSL(host, port, timeout=25, context=context)
    else:
        server = smtplib.SMTP(host, port, timeout=25)

    with server:
        server.ehlo()
        if use_tls and not use_ssl:
            server.starttls(context=context)
            server.ehlo()
        if user and os.environ.get("SMTP_AUTH", "1") == "1":
            server.login(user, password)
        server.send_message(message)


def post_json(url, payload, headers):
    data = json.dumps(payload).encode("utf-8")
    req = urlrequest.Request(url, data=data, method="POST", headers=headers)
    try:
        with urlrequest.urlopen(req, timeout=25) as response:
            return response.read()
    except urlerror.HTTPError as exc:
        detail = exc.read().decode("utf-8", "replace")[:400]
        raise RuntimeError(f"{url} -> HTTP {exc.code}: {detail}") from exc


def send_resend(to_addr, subject, body):
    key = os.environ["RESEND_API_KEY"]
    sender = os.environ.get("RESEND_FROM", "Portfolio Admin <onboarding@resend.dev>")
    post_json(
        "https://api.resend.com/emails",
        {"from": sender, "to": [to_addr], "subject": subject, "text": body},
        {"Authorization": "Bearer " + key, "Content-Type": "application/json"},
    )


def send_brevo(to_addr, subject, body):
    key = os.environ["BREVO_API_KEY"]
    sender = os.environ.get("BREVO_FROM", ADMIN_EMAIL)
    name = os.environ.get("BREVO_FROM_NAME", "Portfolio Admin")
    post_json(
        "https://api.brevo.com/v3/smtp/email",
        {
            "sender": {"email": sender, "name": name},
            "to": [{"email": to_addr}],
            "subject": subject,
            "textContent": body,
        },
        {"api-key": key, "Content-Type": "application/json"},
    )


# ---------------------------------------------------------------------------
# app
# ---------------------------------------------------------------------------
app = Flask(__name__, static_folder=None)


@app.after_request
def no_store(response):
    if request.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.post("/api/login")
def api_login():
    data = request.get_json(silent=True) or {}
    email = normalize_email(data.get("email"))
    password = str(data.get("password") or "")

    if not valid_email(email) or email != ADMIN_EMAIL:
        return jsonify(error="invalid-email", message="That email address is not registered."), 400

    now = time.time()
    state = LOGIN_FAILS.get(email, {"n": 0, "until": 0})
    if state["until"] > now:
        wait = math.ceil((state["until"] - now) / 60)
        return jsonify(
            error="locked",
            message=f"Too many attempts. Try again in {wait} minute(s).",
        ), 423

    if not verify_password(password, AUTH):
        state["n"] += 1
        if state["n"] >= MAX_LOGIN_FAILURES:
            LOGIN_FAILS[email] = {"n": 0, "until": now + LOCK_MINUTES * 60}
            return jsonify(
                error="locked",
                message=f"Too many failed attempts. Locked for {LOCK_MINUTES} minutes.",
            ), 423
        LOGIN_FAILS[email] = state
        left = MAX_LOGIN_FAILURES - state["n"]
        return jsonify(
            error="wrong-password",
            message=f"Incorrect password. {left} attempt(s) left.",
        ), 401

    LOGIN_FAILS.pop(email, None)
    token = new_session()
    response = jsonify(ok=True)
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=SESSION_MINUTES * 60,
        httponly=True,
        samesite="Lax",
        secure=request.is_secure,
    )
    return response


@app.get("/api/session")
def api_session():
    return jsonify(authenticated=session_valid(request.cookies.get(SESSION_COOKIE)))


@app.post("/api/logout")
def api_logout():
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        with _lock:
            SESSIONS.pop(token, None)
    response = jsonify(ok=True)
    response.delete_cookie(SESSION_COOKIE)
    return response


@app.post("/api/otp/send")
def api_otp_send():
    data = request.get_json(silent=True) or {}
    email = normalize_email(data.get("email"))

    if not valid_email(email) or email != ADMIN_EMAIL:
        return jsonify(error="invalid-email", message="That email address is not registered."), 400

    now = time.time()
    with _lock:
        previous = OTPS.get(email)
        if previous and now - previous["sent"] < OTP_RESEND_SECONDS:
            wait = int(OTP_RESEND_SECONDS - (now - previous["sent"])) + 1
            return jsonify(
                error="cooldown",
                message=f"Please wait {wait} seconds before requesting another code.",
            ), 429
        recent = [t for t in (previous["sends"] if previous else []) if now - t < 3600]
        if len(recent) >= OTP_MAX_PER_HOUR:
            return jsonify(
                error="rate-limited",
                message="Too many codes requested. Try again in an hour.",
            ), 429

    if not email_provider():
        print("\n" + "=" * 66)
        print("  EMAIL IS NOT CONFIGURED - no code was sent.")
        print("  Add SMTP_USER + SMTP_PASS (Gmail App Password) or an")
        print("  RESEND_API_KEY / BREVO_API_KEY, then restart server.py.")
        print("=" * 66 + "\n", flush=True)
        return jsonify(
            error="email-not-configured",
            message=(
                "Sending a code by email is not configured on this server. "
                "Sign in with your password instead."
            ),
        ), 503

    code = f"{secrets.randbelow(1_000_000):06d}"
    subject = "Your portfolio admin sign-in code"
    body = (
        "Your portfolio admin verification code is\n\n"
        f"    {code}\n\n"
        f"It expires in {OTP_MINUTES} minutes and can be used once.\n"
        "If you did not request it, you can ignore this email.\n"
    )

    try:
        provider = send_email(ADMIN_EMAIL, subject, body)
    except Exception as exc:  # noqa: BLE001 - surface the reason in the console
        print(f"[otp] send failed: {exc}", flush=True)
        return jsonify(
            error="email-failed",
            message=(
                "The server could not send the email. Sign in with your password, "
                "or add a Resend/Brevo API key for password reset by email."
            ),
        ), 502

    with _lock:
        OTPS[email] = {
            "hash": code_hash(email, code),
            "exp": now + OTP_MINUTES * 60,
            "tries": OTP_TRIES,
            "sent": now,
            "sends": recent + [now],
        }

    print(f"[otp] code emailed to {ADMIN_EMAIL} via {provider}", flush=True)
    return jsonify(
        ok=True,
        sentTo=mask_email(ADMIN_EMAIL),
        provider=provider,
        expiresIn=OTP_MINUTES * 60,
    )


@app.post("/api/otp/verify")
def api_otp_verify():
    data = request.get_json(silent=True) or {}
    email = normalize_email(data.get("email"))
    code = digits(data.get("code"))

    if not valid_email(email) or email != ADMIN_EMAIL:
        return jsonify(error="invalid-email", message="That email address is not registered."), 400

    with _lock:
        record = OTPS.get(email)
        if not record:
            return jsonify(error="no-code", message="Request a code first."), 400
        if time.time() > record["exp"]:
            OTPS.pop(email, None)
            return jsonify(error="expired", message="That code expired. Send a new one."), 410
        if record["tries"] <= 0:
            return jsonify(error="too-many-tries", message="Too many wrong codes. Send a new one."), 429
        if not hmac.compare_digest(code_hash(email, code), record["hash"]):
            record["tries"] -= 1
            return jsonify(
                error="wrong-code",
                message=f"Wrong code. {record['tries']} attempt(s) left.",
            ), 401
        OTPS.pop(email, None)

    token = secrets.token_urlsafe(24)
    with _lock:
        RESET_TOKENS[token] = time.time() + RESET_MINUTES * 60
    return jsonify(ok=True, token=token, expiresIn=RESET_MINUTES * 60)


@app.post("/api/password")
def api_password():
    data = request.get_json(silent=True) or {}
    token = str(data.get("token") or "")
    password = str(data.get("password") or "")

    if len(password) < 8:
        return jsonify(error="weak-password", message="Use at least 8 characters."), 400

    now = time.time()
    with _lock:
        expiry = RESET_TOKENS.pop(token, None)
    if not expiry or expiry < now:
        return jsonify(error="bad-token", message="That reset expired. Start again."), 401

    record = hash_password(password)
    global AUTH
    with _lock:
        AUTH = record
        save_auth(record)
        SESSIONS.clear()
    print("[auth] admin password updated", flush=True)
    return jsonify(ok=True)


# ---------------------------------------------------------------------------
# content editing (admin only)
# ---------------------------------------------------------------------------
def github_request(url, method="GET", payload=None, timeout=25):
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "portfolio-admin",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    if GITHUB_TOKEN:
        headers["Authorization"] = "Bearer " + GITHUB_TOKEN
    data = None
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
    req = urlrequest.Request(url, data=data, method=method, headers=headers)
    with urlrequest.urlopen(req, timeout=timeout) as response:
        return json.loads(response.read().decode("utf-8") or "{}")


def publish_to_github(encoded):
    """Put content.js into the public repo through the API (cloud mode)."""
    api = f"https://api.github.com/repos/{GITHUB_REPO}/contents/content.js"
    try:
        sha = github_request(api + "?ref=" + GITHUB_BRANCH).get("sha")
    except urlerror.HTTPError as exc:
        if exc.code != 404:
            return False, f"GitHub read failed (HTTP {exc.code})"
        sha = None
    except (OSError, ValueError) as exc:
        return False, str(exc)[:300]

    payload = {
        "message": "Update site content " + time.strftime("%Y-%m-%d %H:%M"),
        "content": base64.b64encode(encoded).decode("ascii"),
        "branch": GITHUB_BRANCH,
    }
    if sha:
        payload["sha"] = sha

    try:
        github_request(api, method="PUT", payload=payload, timeout=40)
    except urlerror.HTTPError as exc:
        detail = exc.read().decode("utf-8", "replace")[:200]
        return False, f"GitHub write failed (HTTP {exc.code}): {detail}"
    except (OSError, ValueError) as exc:
        return False, str(exc)[:300]
    return True, "pushed"


def sync_content_from_github():
    """In cloud mode the disk is wiped on redeploy; refill content.js from GitHub."""
    if not GITHUB_REPO:
        return
    url = f"https://raw.githubusercontent.com/{GITHUB_REPO}/{GITHUB_BRANCH}/content.js"
    try:
        req = urlrequest.Request(
            url, headers={"User-Agent": "portfolio-admin", "Cache-Control": "no-cache"}
        )
        with urlrequest.urlopen(req, timeout=20) as response:
            body = response.read()
        if b"window.CONTENT" in body:
            tmp = CONTENT_FILE.parent / (CONTENT_FILE.name + ".tmp")
            tmp.write_bytes(body)
            os.replace(tmp, CONTENT_FILE)
            print("[content] synced content.js from GitHub", flush=True)
    except Exception as exc:  # noqa: BLE001 - never block startup
        print(f"[content] sync skipped: {exc}", flush=True)


def publish_public_site(encoded):
    """Publish the saved content to the live site.

    On this PC it commits and pushes to GitHub Pages with git. On a cloud host
    (GITHUB_REPO set) it writes content.js through the GitHub API instead.

    Returns (published, note). Never raises: a failure still leaves the local
    content.js saved, so the editor keeps working.
    """
    if GITHUB_REPO:
        return publish_to_github(encoded)

    env = dict(os.environ)
    env["GIT_TERMINAL_PROMPT"] = "0"
    env["GCM_INTERACTIVE"] = "never"

    def run(args, timeout):
        return subprocess.run(
            args,
            cwd=BASE,
            env=env,
            capture_output=True,
            text=True,
            errors="replace",
            timeout=timeout,
        )

    try:
        add = run(["git", "add"] + PUBLIC_PATHS, 20)
        if add.returncode != 0:
            return False, (add.stderr or "git add failed").strip()[:300]

        staged = run(["git", "diff", "--cached", "--quiet"], 20)
        if staged.returncode == 0:
            return True, "nothing new to publish"
        if staged.returncode != 1:
            return False, (staged.stderr or "git diff failed").strip()[:300]

        commit = run(
            [
                "git",
                "-c",
                f"user.name={GIT_NAME}",
                "-c",
                f"user.email={GIT_EMAIL}",
                "commit",
                "-m",
                "Update site content " + time.strftime("%Y-%m-%d %H:%M"),
            ],
            30,
        )
        if commit.returncode != 0:
            return False, (commit.stderr or "git commit failed").strip()[:300]

        push = run(["git", "push", "origin", "main"], 90)
        if push.returncode != 0:
            return False, (push.stderr or "git push failed").strip()[:300]
    except (OSError, subprocess.SubprocessError) as exc:
        return False, str(exc)[:300]

    return True, "pushed"


@app.post("/api/content")
def api_content_save():
    if not session_valid(request.cookies.get(SESSION_COOKIE)):
        return jsonify(error="unauthorized", message="Sign in again to save."), 401

    data = request.get_json(silent=True) or {}
    content = data.get("content")
    if not isinstance(content, dict) or not content:
        return jsonify(error="invalid-content", message="Nothing to save."), 400

    body = (
        "/* ==========================================================================\n"
        "   content.js - saved by admin.html on "
        + time.strftime("%Y-%m-%d %H:%M")
        + "\n"
        "   ========================================================================== */\n\n"
        "window.CONTENT = "
        + json.dumps(content, indent=2, ensure_ascii=False)
        + ";\n"
    )
    encoded = body.encode("utf-8")
    if len(encoded) > MAX_CONTENT_BYTES:
        return jsonify(error="too-large", message="The content is too large to save."), 413

    try:
        DATA_DIR.mkdir(exist_ok=True)
        if CONTENT_FILE.exists():
            CONTENT_BACKUP.write_bytes(CONTENT_FILE.read_bytes())
        tmp = CONTENT_FILE.parent / (CONTENT_FILE.name + ".tmp")
        tmp.write_bytes(encoded)
        os.replace(tmp, CONTENT_FILE)
    except OSError as exc:
        return jsonify(
            error="write-failed", message=f"Could not write content.js: {exc}"
        ), 500

    print(f"[content] saved {len(encoded)} bytes to content.js", flush=True)

    published, note = publish_public_site(encoded)
    print(f"[content] publish -> {published} ({note})", flush=True)

    return jsonify(
        ok=True,
        bytes=len(encoded),
        savedAt=time.strftime("%Y-%m-%d %H:%M:%S"),
        published=published,
        publishNote=note,
    )


@app.get("/api/health")
def api_health():
    return jsonify(
        ok=True,
        email=email_provider() or "not-configured",
        publish="github-api" if GITHUB_REPO else "git",
    )


# ---------------------------------------------------------------------------
# static files (allowlist, and never the data/ folder)
# ---------------------------------------------------------------------------
ALLOWED_SUFFIXES = {
    ".html", ".css", ".js", ".mjs", ".json", ".webmanifest",
    ".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg", ".ico",
    ".pdf", ".txt", ".md",
}


@app.get("/")
def index():
    return send_from_directory(BASE, "index.html")


@app.get("/<path:relpath>")
def static_file(relpath):
    parts = Path(relpath).parts
    if not parts or parts[0].lower() == "data":
        abort(404)
    if any(part.startswith(".") for part in parts):
        abort(404)

    target = (BASE / relpath).resolve()
    try:
        target.relative_to(BASE)
    except ValueError:
        abort(404)

    if target.is_dir():
        target = target / "index.html"
    if not target.is_file() or target.suffix.lower() not in ALLOWED_SUFFIXES:
        abort(404)

    return send_from_directory(BASE, target.relative_to(BASE).as_posix())


@app.errorhandler(404)
def not_found(_error):
    if request.path.startswith("/api/"):
        return jsonify(error="not-found", message="Unknown API route."), 404
    return (
        "<!doctype html><meta charset='utf-8'><title>Not found</title>"
        "<body style='font-family:system-ui;background:#060a12;color:#e6edf6;"
        "display:grid;place-items:center;height:100vh;margin:0'>"
        "<p>404 - page not found. <a style='color:#34d399' href='/'>Go home</a></p>",
        404,
    )


sync_content_from_github()


if __name__ == "__main__":
    provider = email_provider()
    print("\n  Portfolio server")
    print(f"  site    http://localhost:{PORT}/")
    print(f"  admin   http://localhost:{PORT}/admin.html")
    print(f"  email   {provider or 'NOT CONFIGURED (add .env)'} -> {ADMIN_EMAIL}")
    print(f"  publish {'GitHub API -> ' + GITHUB_REPO if GITHUB_REPO else 'git push'}")
    print(f"  login   {ADMIN_EMAIL}\n", flush=True)
    app.run(host=HOST, port=PORT, debug=False, threaded=True)

