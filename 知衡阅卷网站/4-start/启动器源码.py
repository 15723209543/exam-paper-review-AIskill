# -*- coding: utf-8 -*-
"""知衡阅卷启动器：双击后启动本机服务，并自动打开浏览器。"""

import os
import sys
from pathlib import Path


def app_root():
    """打包成 exe 后，取 exe 所在文件夹的上一级作为程序根目录。"""
    if getattr(sys, "frozen", False):
        return Path(sys.executable).resolve().parent.parent
    return Path(__file__).resolve().parent.parent


ROOT = app_root()
BACK_DIR = ROOT / "3-back"
os.environ["ZH_APP_ROOT"] = str(ROOT)

if not getattr(sys, "frozen", False) and BACK_DIR.exists():
    sys.path.insert(0, str(BACK_DIR))

import server  # 后端和它的依赖要在这里导入，打包工具才会收录


def main():
    if not BACK_DIR.exists():
        print("没有找到 3-back 文件夹，请把压缩包完整解压后再运行。")
        input("按回车键退出……")
        return
    server.run()


if __name__ == "__main__":
    main()
