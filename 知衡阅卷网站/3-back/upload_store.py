import base64
import binascii
import json
import os
import shutil
import time
from pathlib import Path

import user_store


ALLOW_EXT = [".jpg", ".jpeg", ".png", ".pdf", ".docx", ".pptx", ".txt", ".md", ".zip", ".json"]
MAX_SIZE = 8 * 1024 * 1024


def uploaddir():
    path = user_store.datadir() / "uploads"
    path.mkdir(parents=True, exist_ok=True)
    return path


def metapath():
    return user_store.datadir() / "uploads_meta.json"


def readmeta():
    # uploads_meta.json 记着每个上传文件是谁传的，读不出来就当没有
    path = metapath()
    if not path.exists():
        return {}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return data if isinstance(data, dict) else {}


def writemeta(meta):
    # 写回去的时候缩进两格，方便人直接打开看
    metapath().write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")


def getowner(rel_name):
    return readmeta().get(cleanrel(rel_name), {}).get("owner", "")


def listupfiles():
    # 文件夹里的也一起列出来，名字带相对路径，比如 2026离散数学期中/试卷.txt
    base = uploaddir()
    meta = readmeta()
    result = []
    for folder, dirs, files in os.walk(base):
        for name in files:
            item = Path(folder) / name
            info = item.stat()
            rel = item.relative_to(base).as_posix()
            result.append({
                "name": rel,
                "size": info.st_size,
                "time": time.strftime("%Y-%m-%d %H:%M", time.localtime(info.st_mtime)),
                "owner": meta.get(rel, {}).get("owner", ""),
            })
    result.sort(key=lambda one: one["time"], reverse=True)
    return result


def cleanrel(name):
    # 统一用斜杠，去掉 .. 和盘符这类东西，保留文件夹层级
    parts = [p for p in (name or "").replace("\\", "/").split("/") if p not in ("", ".", "..")]
    return "/".join(part.replace(":", "").replace("*", "").replace("?", "") for part in parts)


def saveup(name, data_b64, owner=""):
    rel = cleanrel(name)
    if not rel:
        return "文件名不能为空"
    ext = Path(rel).suffix.lower()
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
    target = uploaddir() / Path(*rel.split("/"))
    target.parent.mkdir(parents=True, exist_ok=True)
    index = 1
    while target.exists():
        target = target.with_name(target.stem + "_" + str(index) + ext)
        index += 1
    try:
        target.write_bytes(data)
    except OSError:
        return "这个文件名存不了，检查一下有没有特殊字符"
    meta = readmeta()
    meta[target.relative_to(uploaddir()).as_posix()] = {"owner": owner}
    writemeta(meta)
    return None


def delup(name):
    rel = cleanrel(name)
    if not rel:
        return "没有这个文件"
    target = uploaddir() / Path(*rel.split("/"))
    if not target.is_file():
        return "没有这个文件"
    target.unlink()
    meta = readmeta()
    meta.pop(rel, None)
    writemeta(meta)
    # 这里测过，删完文件文件夹空了会顺手收掉
    parent = target.parent
    while parent != uploaddir() and parent.is_dir() and not any(parent.iterdir()):
        parent.rmdir()
        parent = parent.parent
    return None


def adddefaults():
    # data/uploads 是空的时候，把 5-data 里三个学生文件夹的卷子、答卷、答案放进 uploads/学生名
    target = uploaddir()
    if any(target.iterdir()):
        return
    root = os.environ.get("ZH_APP_ROOT")
    base = Path(root) if root else Path(__file__).resolve().parent.parent
    for folder in sorted((base / "5-data").iterdir()):
        if not (folder / "sample_data.json").is_file():
            continue
        out = target / folder.name
        out.mkdir(parents=True, exist_ok=True)
        for item in folder.iterdir():
            if item.is_file() and item.suffix.lower() == ".txt":
                shutil.copy2(item, out / item.name)


def clearup():
    base = uploaddir()
    for item in base.iterdir():
        if item.is_dir():
            shutil.rmtree(item)
        else:
            item.unlink()
    writemeta({})


def listsets():
    # uploads 里带 sample_data.json 的文件夹，就是可以切换的几份学生资料
    base = uploaddir()
    result = []
    for path in sorted(base.rglob("sample_data.json")):
        try:
            meta = json.loads(path.read_text(encoding="utf-8")).get("meta", {})
        except (OSError, ValueError):
            continue
        result.append({"file": path.relative_to(base).as_posix(),
                       "student": meta.get("student", ""), "title": meta.get("title", "")})
    return result
