import os
import re
import sqlite3
import smtplib
import hashlib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from functools import wraps

from flask import Blueprint, current_app, request, jsonify
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired
from werkzeug.security import generate_password_hash, check_password_hash


auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
DATABASE_PATH = os.getenv(
    "DATABASE_PATH",
    os.path.join(BACKEND_DIR, "users.db")
)

def get_db():
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def init_auth_db():
    with get_db() as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        """)
        connection.execute("""
            CREATE TABLE IF NOT EXISTS password_reset_tokens (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                token_hash TEXT NOT NULL UNIQUE,
                expires_at TEXT NOT NULL,
                used_at TEXT,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(user_id) REFERENCES users(id)
            )
        """)


def reset_serializer():
    return URLSafeTimedSerializer(
        current_app.config["SECRET_KEY"],
        salt="drishti-ai-password-reset"
    )


def valid_email(email):
    return bool(
        re.fullmatch(
            r"[^@\s]+@[^@\s]+\.[^@\s]+",
            email
        )
    )


def smtp_is_configured():
    required = (
        os.getenv("SMTP_HOST"),
        os.getenv("SMTP_USERNAME"),
        os.getenv("SMTP_PASSWORD"),
        os.getenv("MAIL_FROM"),
    )
    return all(required)


def send_reset_email(email, reset_url):
    host = os.getenv("SMTP_HOST")
    port = int(os.getenv("SMTP_PORT", "587"))
    username = os.getenv("SMTP_USERNAME")
    password = os.getenv("SMTP_PASSWORD")
    sender = os.getenv("MAIL_FROM")
    use_ssl = os.getenv("SMTP_USE_SSL", "false").lower() == "true"

    message = EmailMessage()
    message["Subject"] = "Reset your RetinaCare password"
    message["From"] = sender
    message["To"] = email
    message.set_content(
        "Hello,\n\n"
        "We received a request to reset your RetinaCare password.\n\n"
        f"Use this one-time link to choose a new password:\n{reset_url}\n\n"
        "This link expires in 30 minutes and can only be used once. "
        "If you did not request this, you can ignore this email.\n\n"
        "RetinaCare"
    )

    if use_ssl:
        with smtplib.SMTP_SSL(host, port, timeout=20) as server:
            server.login(username, password)
            server.send_message(message)
    else:
        with smtplib.SMTP(host, port, timeout=20) as server:
            server.ehlo()
            server.starttls()
            server.ehlo()
            server.login(username, password)
            server.send_message(message)

    return True


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}

    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = data.get("password", "")

    if not name or len(name) > 80:
        return jsonify({
            "success": False,
            "message": "Enter your name (up to 80 characters)."
        }), 400

    if not valid_email(email):
        return jsonify({
            "success": False,
            "message": "Enter a valid email address."
        }), 400

    if not isinstance(password, str) or len(password) < 8:
        return jsonify({
            "success": False,
            "message": "Password must contain at least 8 characters."
        }), 400

    if len(password) > 128:
        return jsonify({
            "success": False,
            "message": "Password is too long."
        }), 400

    try:
        with get_db() as connection:
            cursor = connection.execute(
                """
                INSERT INTO users (name, email, password_hash)
                VALUES (?, ?, ?)
                """,
                (name, email, generate_password_hash(password))
            )
            user_id = cursor.lastrowid

        return jsonify({
            "success": True,
            "message": "Account created successfully. You can now log in.",
            "user": {
                "id": user_id,
                "name": name,
                "email": email
            }
        }), 201

    except sqlite3.IntegrityError:
        return jsonify({
            "success": False,
            "message": "An account with this email already exists."
        }), 409


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}

    email = str(data.get("email", "")).strip().lower()
    password = data.get("password", "")

    if not email or not isinstance(password, str) or not password:
        return jsonify({
            "success": False,
            "message": "Enter your email address and password."
        }), 400

    with get_db() as connection:
        user = connection.execute(
            "SELECT id, name, email, password_hash FROM users WHERE email = ?",
            (email,)
        ).fetchone()

    if user is None or not check_password_hash(
        user["password_hash"], password
    ):
        return jsonify({
            "success": False,
            "message": "Invalid email or password."
        }), 401

    return jsonify({
        "success": True,
        "message": "Login successful.",
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"]
        }
    })


@auth_bp.post("/forgot-password")
def forgot_password():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()

    if not valid_email(email):
        return jsonify({
            "success": False,
            "message": "Enter a valid email address."
        }), 400

    # Do not expose whether an email address belongs to an account.
    generic_response = {
        "success": True,
        "message": (
            "If an account exists for this email, password-reset "
            "instructions will be sent."
        )
    }

    if not smtp_is_configured():
        current_app.logger.error("Password reset requested but SMTP is not configured.")
        return jsonify({
            "success": False,
            "message": (
                "Password recovery email is not configured yet. "
                "Please ask the project administrator to configure SMTP."
            )
        }), 503

    with get_db() as connection:
        user = connection.execute(
            "SELECT id, email FROM users WHERE email = ?",
            (email,)
        ).fetchone()

    if user is None:
        return jsonify(generic_response)

    token = reset_serializer().dumps({
        "user_id": user["id"],
        "email": user["email"]
    })
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    expires_at = (datetime.now(timezone.utc) + timedelta(minutes=30)).isoformat()

    with get_db() as connection:
        # Invalidate any earlier unused reset links for this account.
        connection.execute(
            "UPDATE password_reset_tokens SET used_at = ? WHERE user_id = ? AND used_at IS NULL",
            (datetime.now(timezone.utc).isoformat(), user["id"])
        )
        connection.execute(
            """
            INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
            VALUES (?, ?, ?)
            """,
            (user["id"], token_hash, expires_at)
        )

    frontend_url = os.getenv(
        "FRONTEND_URL",
        "http://127.0.0.1:5500"
    ).rstrip("/")
    reset_url = f"{frontend_url}/reset-password.html?token={token}"

    try:
        send_reset_email(email, reset_url)
    except Exception:
        current_app.logger.exception("Password reset email delivery failed.")
        with get_db() as connection:
            connection.execute(
                "UPDATE password_reset_tokens SET used_at = ? WHERE token_hash = ?",
                (datetime.now(timezone.utc).isoformat(), token_hash)
            )

    return jsonify(generic_response)


@auth_bp.post("/reset-password")
def reset_password():
    data = request.get_json(silent=True) or {}
    token = data.get("token", "")
    password = data.get("password", "")

    if not isinstance(token, str) or not token:
        return jsonify({
            "success": False,
            "message": "The reset link is missing or invalid."
        }), 400

    if not isinstance(password, str) or len(password) < 8:
        return jsonify({
            "success": False,
            "message": "Password must contain at least 8 characters."
        }), 400

    if len(password) > 128:
        return jsonify({
            "success": False,
            "message": "Password is too long."
        }), 400

    try:
        payload = reset_serializer().loads(token, max_age=1800)
    except SignatureExpired:
        return jsonify({
            "success": False,
            "message": "This reset link has expired. Request a new one."
        }), 400
    except BadSignature:
        return jsonify({
            "success": False,
            "message": "This reset link is invalid. Request a new one."
        }), 400

    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    now = datetime.now(timezone.utc).isoformat()

    with get_db() as connection:
        stored = connection.execute(
            """
            SELECT id, user_id, expires_at, used_at
            FROM password_reset_tokens
            WHERE token_hash = ?
            """,
            (token_hash,)
        ).fetchone()

        if (
            stored is None
            or stored["used_at"] is not None
            or stored["user_id"] != payload.get("user_id")
            or stored["expires_at"] <= now
        ):
            return jsonify({
                "success": False,
                "message": "This reset link is invalid, expired or already used. Request a new one."
            }), 400

        cursor = connection.execute(
            """
            UPDATE users
            SET password_hash = ?
            WHERE id = ? AND email = ?
            """,
            (
                generate_password_hash(password),
                payload.get("user_id"),
                payload.get("email")
            )
        )

        if cursor.rowcount != 1:
            return jsonify({
                "success": False,
                "message": "The account could not be found."
            }), 400

        connection.execute(
            "UPDATE password_reset_tokens SET used_at = ? WHERE id = ?",
            (now, stored["id"])
        )

    return jsonify({
        "success": True,
        "message": "Password updated. You can now log in."
    })
