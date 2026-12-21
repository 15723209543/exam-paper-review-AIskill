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


# 读 5-data 里的演示数据，读不出来就当没有
def load_demo():
    path = demo_file()
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except ValueError:
        # 文件被改坏了就当没有，演示区会提示去找管理员导入
        return None


def save_demo(payload):
    # 管理员导入用的，只查最基本的字段，内容对不对不管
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


def get_report(module_key):
    demo = load_demo()
    if demo is None:
        return None
    for item in demo.get("modules", []):
        if item.get("key") == module_key:
            title = item.get("report_title") or ("知衡阅卷 · " + item.get("name", "批阅报告"))
            return "# " + title + "\n\n" + (item.get("report") or "")
    return None
