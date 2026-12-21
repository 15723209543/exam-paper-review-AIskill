import base64
import binascii
import os
import shutil
import time
from pathlib import Path

import user_store


ALLOW_EXT = [".jpg", ".jpeg", ".png", ".pdf", ".docx", ".pptx", ".txt", ".md", ".zip"]
MAX_SIZE = 8 * 1024 * 1024


def upload_dir():
    path = user_store.data_dir() / "uploads"
    path.mkdir(parents=True, exist_ok=True)
    return path


def list_uploads():
    result = []
    for item in upload_dir().iterdir():
        if not item.is_file():
            continue
        info = item.stat()
        result.append({
            "name": item.name,
            "size": info.st_size,
            "time": time.strftime("%Y-%m-%d %H:%M", time.localtime(info.st_mtime)),
        })
    result.sort(key=lambda one: one["time"], reverse=True)
    return result


def save_upload(name, data_b64):
    # 只留文件名，路径分隔符和 .. 都扔掉
    raw_name = (name or "").replace("\\", "/").split("/")[-1].strip()
    if not raw_name:
        return "文件名不能为空"
    ext = Path(raw_name).suffix.lower()
    if ext not in ALLOW_EXT:
        return "只能上传 " + "、".join(ALLOW_EXT) + " 这几种文件"
    try:
        data = base64.b64decode(data_b64 or "", validate=True)
    except (binascii.Error, ValueError):
        return "文件内容读不出来"
    if not data:
        return "文件是空的"
    if len(data) > MAX_SIZE:
        return "文件太大了，单个不能超过 8MB"
    target = upload_dir() / raw_name
    index = 1
    while target.exists():
        target = upload_dir() / (Path(raw_name).stem + "_" + str(index) + ext)
        index += 1
    target.write_bytes(data)
    return None


def delete_upload(name):
    target = upload_dir() / Path(name or "").name
    if not target.is_file():
        return "没有这个文件"
    target.unlink()
    return None


def ensure_default_files():
    # data/uploads 是空的时候，把 5-data/default_uploads 里带的那几份资料放进去，方便上手测试
    target = upload_dir()
    if any(target.iterdir()):
        return
    root = os.environ.get("ZH_APP_ROOT")
    base = Path(root) if root else Path(__file__).resolve().parent.parent
    source = base / "5-data" / "default_uploads"
    if not source.is_dir():
        return
    for item in source.iterdir():
        if item.is_file():
            shutil.copy2(item, target / item.name)
