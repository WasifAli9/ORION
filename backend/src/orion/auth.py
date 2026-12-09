"""Staff passwords and bearer tokens. No third-party crypto library."""

import base64
import hashlib
import hmac
import time

from orion.db import StaffUser


def hash_password(password: str, salt: str) -> str:
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 120_000)
    return digest.hex()


def check_password(password: str, staff: StaffUser) -> bool:
    return hmac.compare_digest(hash_password(password, staff.email), staff.password_hash)


def issue_token(staff: StaffUser, secret: str, ttl_seconds: int = 12 * 3600) -> str:
    exp = int(time.time()) + ttl_seconds
    body = f"{staff.id}|{staff.role}|{exp}"
    sig = hmac.new(secret.encode(), body.encode(), hashlib.sha256).hexdigest()
    return base64.urlsafe_b64encode(f"{body}|{sig}".encode()).decode()


def read_token(token: str, secret: str) -> tuple[int, str] | None:
    try:
        raw = base64.urlsafe_b64decode(token.encode()).decode()
        staff_id, role, exp, sig = raw.split("|")
    except (ValueError, UnicodeError):
        return None
    body = f"{staff_id}|{role}|{exp}"
    expected = hmac.new(secret.encode(), body.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, sig) or int(exp) < time.time():
        return None
    return int(staff_id), role
