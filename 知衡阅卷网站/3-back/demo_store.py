import json
import os
from pathlib import Path

import user_store


def demo_file():
    return user_store.data_dir() / "demo_data.json"


def sample_file():
    root = os.environ.get("ZH_APP_ROOT")
    base = Path(root) if root else Path(__file__).resolve().parent.parent
    return base / "5-data" / "sample_data.json"


# 读导入过的样例结果，读不出来就当没有
def load_demo():
    path = demo_file()
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def load_sample():
    # 5-data 里随身带的那份样例，只有管理员点了导入才会被读进来
    path = sample_file()
    if not path.exists():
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


def get_report(module_key):
    demo = load_demo()
    if demo is None:
        return None
    for item in demo.get("modules", []):
        if item.get("key") == module_key:
            title = item.get("report_title") or ("知衡阅卷 · " + module_key)
            return "# " + title + "\n\n" + (item.get("report") or "")
    return None
