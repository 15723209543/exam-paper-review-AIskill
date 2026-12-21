"""内置演示数据的读写。

演示数据放在 5-data/demo_data.json，只有管理员可以导入。
"""

import json
import os
from pathlib import Path


def demo_dir():
    custom = os.environ.get("ZH_DATA_DIR")
    if custom and (Path(custom) / "demo_data.json").exists():
        return Path(custom)
    root = os.environ.get("ZH_APP_ROOT")
    if root:
        return Path(root) / "5-data"
    return Path(__file__).resolve().parent.parent / "5-data"


def demo_file():
    return demo_dir() / "demo_data.json"


def load_demo():
    path = demo_file()
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def save_demo(payload):
    """管理员导入演示数据，先做最基本的字段检查。"""
    if not isinstance(payload, dict):
        return "数据格式不对，需要是一个 JSON 对象"
    modules = payload.get("modules")
    if not isinstance(modules, list) or len(modules) == 0:
        return "演示数据里没有 modules 列表"
    for item in modules:
        if not isinstance(item, dict):
            return "模块数据格式不对"
        if not item.get("key") or not item.get("name"):
            return "每个模块都要有 key 和 name"
    path = demo_file()
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return None


def report_text(module_key):
    demo = load_demo()
    if demo is None:
        return None
    for item in demo.get("modules", []):
        if item.get("key") == module_key:
            title = item.get("report_title") or ("知衡阅卷 · " + item.get("name", "批阅报告"))
            return "# " + title + "\n\n" + (item.get("report") or "")
    return None
