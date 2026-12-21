# 注册、登录、改密码都写在这，数据落到桌面 data/users.json
import hashlib
import json
import os
import secrets
import threading
from datetime import datetime
from pathlib import Path


ADMIN_NAMES = ["zuogemeimeng", "15723209543"]
ADMIN_PASSWORD = "123456"

_lock = threading.Lock()


def is_admin_name(username):
    return username in ADMIN_NAMES


def data_dir():
    # 默认在桌面建 data，测试的时候用环境变量指到别处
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
    # 每次启动都把两个管理员刷回固定密码，防止有人去改文件
    with _lock:
        users = _read_users()
        # 老的 users.json 里可能还没有第二个管理员，缺的补上，密码每次都重置
        for name in ADMIN_NAMES:
            admin = _find(users, name)
            salt = secrets.token_hex(8)
            if admin is None:
                users.append({
                    "username": name,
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


def user_info(username):
    for item in list_users():
        if item["username"] == username:
            return item
    return None


# 比对密码：重新算一遍哈希看对不对得上
def check_password(username, password):
    with _lock:
        user = _find(_read_users(), username)
    if user is None:
        return False
    # 存的是加盐哈希，不是明文
    return _hash_password(password, user.get("salt", "")) == user.get("password")


def register(username, password):
    # 注册普通用户，成了返回 None，没成把错误话术带回去
    username = (username or "").strip()
    if not (2 <= len(username) <= 20):
        return "用户名长度需要 2 到 20 个字符"
    if not all(ch.isalnum() or ch == "_" or "\u4e00" <= ch <= "\u9fff" for ch in username):
        return "用户名只能包含字母、数字、下划线和汉字"
    if is_admin_name(username):
        return "这个用户名已经被占用"
    if len(password or "") < 6 or len(password) > 20:
        return "密码长度需要 6 到 20 位"
    with _lock:
        users = _read_users()
        # 先查重再写文件，重复的当场退回去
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
    # 用户自己改，管理员那两条不让动
    if is_admin_name(username):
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
    # 管理员改别人，两条都能改，也能只改一条
    if is_admin_name(target):
        return "管理员账号不能被修改"
    with _lock:
        users = _read_users()
        user = _find(users, target)
        if user is None:
            return "这个用户不存在"
        if new_username and new_username != target:
            if not (2 <= len(new_username) <= 20):
                return "用户名长度需要 2 到 20 个字符"
            if is_admin_name(new_username):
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
    if is_admin_name(target):
        return "管理员账号不能被删除"
    with _lock:
        users = _read_users()
        remain = [item for item in users if item.get("username") != target]
        if len(remain) == len(users):
            return "这个用户不存在"
        _write_users(remain)
    return None
