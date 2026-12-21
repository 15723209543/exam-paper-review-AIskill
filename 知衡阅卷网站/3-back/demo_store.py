import json
import os
from pathlib import Path

import user_store


def demo_file():
    return user_store.data_dir() / "demo_data.json"


def sample_dir():
    root = os.environ.get("ZH_APP_ROOT")
    base = Path(root) if root else Path(__file__).resolve().parent.parent
    return base / "5-data"


def list_samples():
    # 5-data 里一个学生一个文件夹，里面的 sample_data.json 就是一个样例
    result = []
    for path in sorted(sample_dir().glob("*/sample_data.json")):
        try:
            meta = json.loads(path.read_text(encoding="utf-8")).get("meta", {})
        except (OSError, ValueError):
            continue
        result.append({"file": path.parent.name + "/sample_data.json",
                       "student": meta.get("student", ""), "title": meta.get("title", "")})
    return result


# 读导入过的样例结果，读不出来就当没有
def load_demo():
    path = demo_file()
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def load_sample(name):
    # 只有管理员点了某份内置样例才读，名字对不上的一律不给
    if not name or ".." in name or ":" in name or not name.endswith("/sample_data.json"):
        return None
    path = (sample_dir() / name).resolve()
    if sample_dir().resolve() not in path.parents or not path.is_file():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def save_demo(payload):
    # 管理员导入用的，只查最基本的字段，内容对不对不管
    if not isinstance(payload, dict):
        return "数据格式不对，需要是一个 JSON 对象"
    modules = payload.get("modules")
    if not isinstance(modules, list) or len(modules) == 0:
        return "数据里没有 modules 列表"
    for item in modules:
        if not isinstance(item, dict):
            return "模块数据格式不对"
        if not item.get("key") or not isinstance(item.get("ops"), dict):
            return "每个模块都要有 key 和 ops"
    demo_file().write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return None


def import_from_upload(rel_name):
    # 上传的文件夹里带了 sample_data.json，就把它当成当前样例
    path = user_store.data_dir() / "uploads" / Path(*rel_name.replace("\\", "/").split("/"))
    if not path.is_file():
        return "上传的 sample_data.json 没找到"
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return "上传的 sample_data.json 不是合法的 JSON"
    return save_demo(payload)


def clear_demo():
    path = demo_file()
    if path.exists():
        path.unlink()


def get_report(module_key):
    demo = load_demo()
    if demo is None:
        return None
    for item in demo.get("modules", []):
        if item.get("key") == module_key:
            title = item.get("report_title") or ("知衡阅卷 · " + module_key)
            return "# " + title + "\n\n" + (item.get("report") or "")
    return None
