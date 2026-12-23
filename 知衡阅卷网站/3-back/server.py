# 知衡阅卷后台：页面分发和所有接口都在这个文件里
import json
import os
import secrets
import socket
import sys
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, quote, urlparse

import demo_store
import upload_store
import user_store
import yanzhengma


if os.environ.get("ZH_APP_ROOT"):
    APP_ROOT = Path(os.environ["ZH_APP_ROOT"])
else:
    APP_ROOT = Path(__file__).resolve().parent.parent

FRONT_DIR = APP_ROOT / "2-front"
SESSION_LIFE = 8 * 3600
DEFAULT_PORT = 8765

sessions = {}
session_lock = threading.Lock()

CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
}


def make_session(username):
    # 登录成功后发一串随机 token，存内存里
    token = secrets.token_hex(24)
    with session_lock:
        sessions[token] = {"username": username, "expire": time.time() + SESSION_LIFE}
    return token


# 拿 cookie 里的 token 换用户名，续期也顺手做了
def read_session(token):
    if not token:
        return None
    with session_lock:
        item = sessions.get(token)
        if item is None:
            return None
        if item["expire"] < time.time():
            # 到期了就踢掉，顺手续一下另外那些还活着的
            sessions.pop(token, None)
            return None
        item["expire"] = time.time() + SESSION_LIFE
        return item["username"]


def drop_session(token):
    with session_lock:
        sessions.pop(token, None)


class Handler(BaseHTTPRequestHandler):
    server_version = "zhiheng-review/1.0"

    def log_message(self, fmt, *args):
        if os.environ.get("ZH_QUIET"):
            return
        sys.stdout.write("[%s] %s\n" % (time.strftime("%H:%M:%S"), fmt % args))

    def send_json(self, obj, code=200):
        data = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def send_ok(self, **extra):
        obj = {"ok": True}
        obj.update(extra)
        self.send_json(obj)

    def send_fail(self, message, code=200):
        self.send_json({"ok": False, "message": message}, code)

    def read_json(self):
        length = int(self.headers.get("Content-Length") or 0)
        if length == 0 or length > 5 * 1024 * 1024:
            return {}
        raw = self.rfile.read(length)
        try:
            data = json.loads(raw.decode("utf-8"))
        except ValueError:
            return {}
        return data if isinstance(data, dict) else {}

    def cookie_token(self):
        cookie = self.headers.get("Cookie") or ""
        for part in cookie.split(";"):
            name, _, value = part.strip().partition("=")
            if name == "zh_token":
                return value
        return ""

    def current_user(self):
        name = read_session(self.cookie_token())
        if name is None:
            return None
        info = user_store.user_info(name)
        return info

    def set_login_cookie(self, token):
        self.send_header(
            "Set-Cookie",
            "zh_token=%s; Path=/; HttpOnly; Max-Age=%d; SameSite=Lax" % (token, SESSION_LIFE),
        )

    def serve_static(self, rel_path):
        # 只让读 2-front 里面的文件，路径里带 .. 的一律不要
        target = (FRONT_DIR / rel_path).resolve()
        if not str(target).startswith(str(FRONT_DIR.resolve())):
            self.send_fail("非法路径", 403)
            return
        if not target.is_file():
            self.send_fail("页面不存在", 404)
            return
        # 文件不在就 404，不用管前端怎么提示
        ctype = CONTENT_TYPES.get(target.suffix.lower(), "application/octet-stream")
        data = target.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(data)

    # 页面和接口全走 GET 的都在这里
    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        query = parse_qs(parsed.query)

        if path == "/":
            self.send_response(302)
            self.send_header("Location", "/login.html")
            self.end_headers()
            return
        if path == "/api/captcha":
            cid, svg = yanzhengma.new_yanzhengma()
            self.send_json({"ok": True, "id": cid, "svg": svg})
            return
        if path == "/api/me":
            user = self.current_user()
            if user is None:
                self.send_json({"ok": False, "message": "还没有登录"}, 401)
            else:
                self.send_ok(user=user)
            return
        if path == "/api/modules":
            demo = demo_store.load_demo()
            self.send_ok(demo=demo)
            return
        if path == "/api/uploads":
            user = self.current_user()
            if user is None:
                self.send_json({"ok": False, "message": "还没有登录"}, 401)
                return
            self.send_ok(files=upload_store.list_uploads())
            return
        if path == "/api/uploads/datasets":
            user = self.current_user()
            if user is None:
                self.send_json({"ok": False, "message": "还没有登录"}, 401)
                return
            self.send_ok(datasets=upload_store.list_datasets())
            return
        if path == "/api/report":
            key = (query.get("key") or [""])[0]
            text = demo_store.get_report(key)
            if text is None:
                self.send_fail("没有找到这份报告", 404)
                return
            # 让浏览器当成文件下下来，文件名用中文的
            data = text.encode("utf-8")
            name = "知衡阅卷报告_%s.md" % key
            self.send_response(200)
            self.send_header("Content-Type", "text/markdown; charset=utf-8")
            self.send_header(
                "Content-Disposition",
                "attachment; filename*=UTF-8''" + quote(name),
            )
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        if path == "/api/admin/users":
            user = self.current_user()
            if user is None:
                self.send_json({"ok": False, "message": "还没有登录"}, 401)
                return
            if user.get("role") != "admin":
                self.send_json({"ok": False, "message": "只有管理员可以查看用户列表"}, 403)
                return
            self.send_ok(users=user_store.list_users())
            return
        if path == "/api/admin/samples":
            user = self.current_user()
            if user is None:
                self.send_json({"ok": False, "message": "还没有登录"}, 401)
                return
            if user.get("role") != "admin":
                self.send_json({"ok": False, "message": "只有管理员可以查看内置样例"}, 403)
                return
            self.send_ok(samples=demo_store.list_samples())
            return

        if path.startswith("/api/"):
            self.send_fail("接口不存在", 404)
            return
        rel = path.lstrip("/")
        self.serve_static(rel)

    def do_POST(self):
        # 写操作的接口，按路径分给下面的方法
        path = urlparse(self.path).path
        body = self.read_json()

        if path == "/api/register":
            self.handle_register(body)
        elif path == "/api/login":
            self.handle_login(body)
        elif path == "/api/logout":
            drop_session(self.cookie_token())
            self.send_response(200)
            self.send_header("Set-Cookie", "zh_token=; Path=/; Max-Age=0")
            self.send_header("Content-Type", "application/json; charset=utf-8")
            payload = b'{"ok": true}'
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
        elif path == "/api/password":
            self.handle_password(body)
        elif path == "/api/admin/users/update":
            self.handle_admin_update(body)
        elif path == "/api/admin/users/delete":
            self.handle_admin_delete(body)
        elif path == "/api/admin/demo/import":
            self.handle_demo_import(body)
        elif path == "/api/admin/demo/clear":
            self.handle_demo_clear(body)
        elif path == "/api/admin/sample/import":
            self.handle_sample_import(body)
        elif path == "/api/upload":
            self.handle_upload(body)
        elif path == "/api/uploads/delete":
            self.handle_upload_delete(body)
        elif path == "/api/uploads/clear":
            self.handle_upload_clear(body)
        elif path == "/api/uploads/use":
            self.handle_upload_use(body)
        else:
            self.send_fail("接口不存在", 404)

    def handle_register(self, body):
        if not yanzhengma.check_yanzhengma(body.get("captcha_id"), body.get("captcha_code")):
            self.send_fail("验证码不对，请重新输入")
            return
        error = user_store.register(body.get("username", ""), body.get("password", ""))
        if error:
            self.send_fail(error)
            return
        self.send_ok(message="注册成功，请登录")

    def handle_login(self, body):
        if not yanzhengma.check_yanzhengma(body.get("captcha_id"), body.get("captcha_code")):
            self.send_fail("验证码不对，请重新输入")
            return
        username = (body.get("username") or "").strip()
        password = body.get("password") or ""
        if not user_store.check_password(username, password):
            self.send_fail("用户名或密码不正确")
            return
        # 用户名密码过了才发 token
        token = make_session(username)
        info = user_store.user_info(username) or {"username": username, "role": "user"}
        self.send_response(200)
        self.set_login_cookie(token)
        data = json.dumps({"ok": True, "user": info}, ensure_ascii=False).encode("utf-8")
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def handle_password(self, body):
        user = self.current_user()
        if user is None:
            self.send_json({"ok": False, "message": "还没有登录"}, 401)
            return
        if not yanzhengma.check_yanzhengma(body.get("captcha_id"), body.get("captcha_code")):
            self.send_fail("验证码不对，请重新输入")
            return
        error = user_store.change_password(
            user["username"], body.get("old_password", ""), body.get("new_password", ""))
        if error:
            self.send_fail(error)
            return
        self.send_ok(message="密码已修改")

    def handle_admin_update(self, body):
        # 这里只认管理员，别人的请求直接 403
        user = self.current_user()
        if user is None or user.get("role") != "admin":
            self.send_json({"ok": False, "message": "只有管理员可以修改用户"}, 403)
            return
        error = user_store.admin_update_user(
            body.get("username", ""),
            (body.get("new_username") or "").strip() or None,
            body.get("new_password") or None,
        )
        if error:
            self.send_fail(error)
            return
        self.send_ok(message="用户信息已更新")

    def handle_admin_delete(self, body):
        user = self.current_user()
        if user is None or user.get("role") != "admin":
            self.send_json({"ok": False, "message": "只有管理员可以删除用户"}, 403)
            return
        error = user_store.admin_delete_user(body.get("username", ""))
        if error:
            self.send_fail(error)
            return
        self.send_ok(message="用户已删除")

    def handle_demo_import(self, body):
        user = self.current_user()
        if user is None or user.get("role") != "admin":
            self.send_json({"ok": False, "message": "只有管理员可以导入样例数据"}, 403)
            return
        error = demo_store.save_demo(body.get("data"))
        if error:
            self.send_fail(error)
            return
        self.send_ok(message="样例数据已导入")

    def handle_sample_import(self, body):
        # 5-data 里那份自带的样例，管理员点一下导入
        user = self.current_user()
        if user is None or user.get("role") != "admin":
            self.send_json({"ok": False, "message": "只有管理员可以导入样例数据"}, 403)
            return
        sample = demo_store.load_sample(body.get("file", ""))
        if sample is None:
            self.send_fail("5-data 里没有这份样例")
            return
        error = demo_store.save_demo(sample)
        if error:
            self.send_fail(error)
            return
        self.send_ok(message="样例数据已导入")

    def handle_upload(self, body):
        user = self.current_user()
        if user is None:
            self.send_json({"ok": False, "message": "还没有登录"}, 401)
            return
        name = body.get("name", "")
        error = upload_store.save_upload(name, body.get("data", ""), user["username"])
        if error:
            self.send_fail(error)
            return
        message = "文件已上传"
        if name.replace("\\", "/").endswith("sample_data.json"):
            demo_error = demo_store.import_from_upload(name)
            if demo_error:
                self.send_fail("文件传上去了，但样例数据没用上：" + demo_error)
                return
            message = "文件已上传，样例数据已切换成这份"
        self.send_ok(message=message, files=upload_store.list_uploads())

    def handle_demo_clear(self, body):
        user = self.current_user()
        if user is None or user.get("role") != "admin":
            self.send_json({"ok": False, "message": "只有管理员可以清除样例数据"}, 403)
            return
        demo_store.clear_demo()
        self.send_ok(message="已清除导入的样例数据")

    def handle_upload_delete(self, body):
        user = self.current_user()
        if user is None:
            self.send_json({"ok": False, "message": "还没有登录"}, 401)
            return
        name = body.get("name", "")
        owner = upload_store.get_owner(name)
        if user.get("role") != "admin" and owner != user["username"]:
            self.send_json({"ok": False, "message": "只能删除自己上传的资料"}, 403)
            return
        error = upload_store.delete_upload(name)
        if error:
            self.send_fail(error)
            return
        self.send_ok(message="文件已删除", files=upload_store.list_uploads())

    def handle_upload_clear(self, body):
        # 一键清空 uploads，只有管理员能动
        user = self.current_user()
        if user is None or user.get("role") != "admin":
            self.send_json({"ok": False, "message": "只有管理员可以清空上传的资料"}, 403)
            return
        upload_store.clear_uploads()
        self.send_ok(message="上传的资料已清空", files=[])

    def handle_upload_use(self, body):
        # 在已上传的几份学生资料里挑一份当现在的样例
        user = self.current_user()
        if user is None:
            self.send_json({"ok": False, "message": "还没有登录"}, 401)
            return
        rel = body.get("file", "")
        error = demo_store.import_from_upload(rel)
        if error:
            self.send_fail(error)
            return
        demo = demo_store.load_demo() or {}
        student = (demo.get("meta") or {}).get("student", "")
        self.send_ok(message="已切换到 " + student)


def pick_port(start):
    # 8765 被占了就往后一个个试
    for port in range(start, start + 30):
        with socket.socket() as probe:
            try:
                probe.bind(("127.0.0.1", port))
            except OSError:
                continue
            return port
    return start


def run(port=None, open_browser=True):
    user_store.ensure_admin()
    upload_store.ensure_default_files()
    if port is None:
        port = int(os.environ.get("ZH_PORT") or DEFAULT_PORT)
    port = pick_port(port)
    httpd = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    url = "http://127.0.0.1:%d/login.html" % port
    print("知衡阅卷 已启动: " + url)
    print("按 Ctrl+C 可以关闭服务。")
    if open_browser and not os.environ.get("ZH_NO_BROWSER"):
        threading.Timer(1.0, lambda: webbrowser.open(url)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("服务已关闭")
    finally:
        httpd.server_close()


if __name__ == "__main__":
    run()
