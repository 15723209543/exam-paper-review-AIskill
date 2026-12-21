"""用户数据的本地存储。

用户数据保存在桌面新建的 data 文件夹里，文件是 users.json。
管理员账号 zuogemeimeng 固定存在，密码固定为 123456，不能被修改或注册。
"""

import hashlib
import json
import os
import secrets
import threading
from datetime import datetime
from pathlib import Path


ADMIN_NAME = "zuogemeimeng"
ADMIN_PASSWORD = "123456"

_lock = threading.Lock()


def data_dir():
    """返回用户数据目录，测试时可以用环境变量 ZH_DATA_DIR 指向别处。"""
    custom = os.environ.get("ZH_DATA_DIR")
    if custom:
        folder = Path(custom)
    else:
        folder = Path.home() / "Desktop" / "data"
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def users_file():
    return data_dir() / "users.json"


def _now():
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def _hash_password(password, salt):
    raw = (salt + password).encode("utf-8")
    return hashlib.pbkdf2_hmac("sha256", raw, b"zhiheng", 100000).hex()


def _read_users():
    path = users_file()
    if not path.exists():
        return []
    try:
        content = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    if isinstance(content, dict):
        return content.get("users", [])
    return []


def _write_users(users):
    path = users_file()
    payload = {"users": users, "update_time": _now()}
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def _find(users, username):
    for item in users:
        if item.get("username") == username:
            return item
    return None


def ensure_admin():
    """启动时保证管理员账号存在且为固定密码。"""
    with _lock:
        users = _read_users()
        admin = _find(users, ADMIN_NAME)
        salt = secrets.token_hex(8)
        if admin is None:
            users.append({
                "username": ADMIN_NAME,
                "salt": salt,
                "password": _hash_password(ADMIN_PASSWORD, salt),
                "role": "admin",
                "created_at": _now(),
            })
        else:
            admin["role"] = "admin"
            admin["salt"] = salt
            admin["password"] = _hash_password(ADMIN_PASSWORD, salt)
        _write_users(users)


def list_users():
    with _lock:
        users = _read_users()
    result = []
    for item in users:
        result.append({
            "username": item.get("username"),
            "role": item.get("role", "user"),
            "created_at": item.get("created_at", ""),
        })
    return result


def public_user(username):
    for item in list_users():
        if item["username"] == username:
            return item
    return None


def check_password(username, password):
    with _lock:
        user = _find(_read_users(), username)
    if user is None:
        return False
    return _hash_password(password, user.get("salt", "")) == user.get("password")


def register(username, password):
    """注册普通用户，返回错误信息或 None。"""
    username = (username or "").strip()
    if not (2 <= len(username) <= 20):
        return "用户名长度需要 2 到 20 个字符"
    if not all(ch.isalnum() or ch == "_" or "\u4e00" <= ch <= "\u9fff" for ch in username):
        return "用户名只能包含字母、数字、下划线和汉字"
    if username == ADMIN_NAME:
        return "这个用户名已经被占用"
    if len(password or "") < 6 or len(password) > 20:
        return "密码长度需要 6 到 20 位"
    with _lock:
        users = _read_users()
        if _find(users, username) is not None:
            return "这个用户名已经注册过了"
        salt = secrets.token_hex(8)
        users.append({
            "username": username,
            "salt": salt,
            "password": _hash_password(password, salt),
            "role": "user",
            "created_at": _now(),
        })
        _write_users(users)
    return None


def change_password(username, old_password, new_password):
    """用户自己修改密码，管理员账号不允许修改。"""
    if username == ADMIN_NAME:
        return "管理员账号的密码不能修改"
    if len(new_password or "") < 6 or len(new_password) > 20:
        return "新密码长度需要 6 到 20 位"
    with _lock:
        users = _read_users()
        user = _find(users, username)
        if user is None:
            return "账号不存在"
        if _hash_password(old_password, user.get("salt", "")) != user.get("password"):
            return "原密码不对"
        salt = secrets.token_hex(8)
        user["salt"] = salt
        user["password"] = _hash_password(new_password, salt)
        _write_users(users)
    return None


def admin_update_user(target, new_username=None, new_password=None):
    """管理员修改别人的账号或密码，返回错误信息或 None。"""
    if target == ADMIN_NAME:
        return "管理员账号不能被修改"
    with _lock:
        users = _read_users()
        user = _find(users, target)
        if user is None:
            return "这个用户不存在"
        if new_username and new_username != target:
            if not (2 <= len(new_username) <= 20):
                return "用户名长度需要 2 到 20 个字符"
            if new_username == ADMIN_NAME:
                return "这个用户名已经被占用"
            if _find(users, new_username) is not None:
                return "这个用户名已经存在"
            user["username"] = new_username
        if new_password:
            if len(new_password) < 6 or len(new_password) > 20:
                return "密码长度需要 6 到 20 位"
            salt = secrets.token_hex(8)
            user["salt"] = salt
            user["password"] = _hash_password(new_password, salt)
        _write_users(users)
    return None


def admin_delete_user(target):
    if target == ADMIN_NAME:
        return "管理员账号不能被删除"
    with _lock:
        users = _read_users()
        remain = [item for item in users if item.get("username") != target]
        if len(remain) == len(users):
            return "这个用户不存在"
        _write_users(remain)
    return None
