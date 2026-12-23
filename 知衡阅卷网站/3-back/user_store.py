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


def isadminname(username):
    return username in ADMIN_NAMES


def datadir():
    # 默认在桌面建 data，测试的时候用环境变量指到别处
    custom = os.environ.get("ZH_DATA_DIR")
    if custom:
        folder = Path(custom)
    else:
        folder = Path.home() / "Desktop" / "data"
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def userspath():
    return datadir() / "users.json"


def nowstr():
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def hashpwd(password, salt):
    raw = (salt + password).encode("utf-8")
    return hashlib.pbkdf2_hmac("sha256", raw, b"zhiheng", 100000).hex()


def readusers():
    path = userspath()
    if not path.exists():
        return []
    try:
        content = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    if isinstance(content, dict):
        return content.get("users", [])
    return []


def writeusers(users):
    path = userspath()
    payload = {"users": users, "update_time": nowstr()}
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def findone(users, username):
    for item in users:
        if item.get("username") == username:
            return item
    return None


def ensure_admin():
    with _lock:
        users = readusers()
        # 老的 users.json 里可能还没有第二个管理员，缺的补上，密码每次都重置
        for name in ADMIN_NAMES:
            admin = findone(users, name)
            salt = secrets.token_hex(8)
            if admin is None:
                users.append({
                    "username": name,
                    "salt": salt,
                    "password": hashpwd(ADMIN_PASSWORD, salt),
                    "role": "admin",
                    "created_at": nowstr(),
                })
            else:
                admin["role"] = "admin"
                admin["salt"] = salt
                admin["password"] = hashpwd(ADMIN_PASSWORD, salt)
        writeusers(users)


def listusers():
    with _lock:
        users = readusers()
    result = []
    for item in users:
        result.append({
            "username": item.get("username"),
            "role": item.get("role", "user"),
            "created_at": item.get("created_at", ""),
        })
    return result


def userinfo(username):
    for item in listusers():
        if item["username"] == username:
            return item
    return None


def checkpwd(username, password):
    with _lock:
        user = findone(readusers(), username)
    if user is None:
        return False
    # 存的是加盐哈希，不是明文
    return hashpwd(password, user.get("salt", "")) == user.get("password")


def register(username, password):
    username = (username or "").strip()
    if not (2 <= len(username) <= 20):
        return "用户名长度需要 2 到 20 个字符"
    if not all(ch.isalnum() or ch == "_" or "\u4e00" <= ch <= "\u9fff" for ch in username):
        return "用户名只能包含字母、数字、下划线和汉字"
    if isadminname(username):
        return "这个用户名已经被占用"
    if len(password or "") < 6 or len(password) > 20:
        return "密码长度需要 6 到 20 位"
    with _lock:
        users = readusers()
        # 先查重再写文件，重复的当场退回去
        if findone(users, username) is not None:
            return "这个用户名已经注册过了"
        salt = secrets.token_hex(8)
        users.append({
            "username": username,
            "salt": salt,
            "password": hashpwd(password, salt),
            "role": "user",
            "created_at": nowstr(),
        })
        writeusers(users)
    return None


def changepwd(username, old_password, new_password):
    # 用户自己改，管理员那两条不让动
    if isadminname(username):
        return "管理员账号的密码不能修改"
    if len(new_password or "") < 6 or len(new_password) > 20:
        return "新密码长度需要 6 到 20 位"
    with _lock:
        users = readusers()
        user = findone(users, username)
        if user is None:
            return "账号不存在"
        if hashpwd(old_password, user.get("salt", "")) != user.get("password"):
            return "原密码不对"
        salt = secrets.token_hex(8)
        user["salt"] = salt
        user["password"] = hashpwd(new_password, salt)
        writeusers(users)
    return None


def adm_update(target, new_username=None, new_password=None):
    # 管理员改别人，两条都能改，也能只改一条
    if isadminname(target):
        return "管理员账号不能被修改"
    with _lock:
        users = readusers()
        user = findone(users, target)
        if user is None:
            return "这个用户不存在"
        if new_username and new_username != target:
            if not (2 <= len(new_username) <= 20):
                return "用户名长度需要 2 到 20 个字符"
            if isadminname(new_username):
                return "这个用户名已经被占用"
            if findone(users, new_username) is not None:
                return "这个用户名已经存在"
            user["username"] = new_username
        if new_password:
            if len(new_password) < 6 or len(new_password) > 20:
                return "密码长度需要 6 到 20 位"
            salt = secrets.token_hex(8)
            user["salt"] = salt
            user["password"] = hashpwd(new_password, salt)
        writeusers(users)
    return None


def adm_delete(target):
    if isadminname(target):
        return "管理员账号不能被删除"
    with _lock:
        users = readusers()
        remain = [item for item in users if item.get("username") != target]
        if len(remain) == len(users):
            return "这个用户不存在"
        writeusers(remain)
    return None
