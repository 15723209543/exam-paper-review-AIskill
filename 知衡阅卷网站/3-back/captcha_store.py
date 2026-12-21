"""图形验证码：服务端生成 SVG 图片，并记住答案等待校验。"""

import random
import secrets
import threading
import time


LETTERS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
_store = {}
_lock = threading.Lock()
CAPTCHA_LIFE = 300


def _clean():
    now = time.time()
    for key in list(_store.keys()):
        if _store[key]["time"] + CAPTCHA_LIFE < now:
            _store.pop(key, None)


def new_captcha():
    code = "".join(random.choice(LETTERS) for _ in range(4))
    cid = secrets.token_hex(8)
    with _lock:
        _clean()
        _store[cid] = {"code": code, "time": time.time()}
    return cid, _draw_svg(code)


def check_captcha(cid, answer):
    if not cid or not answer:
        return False
    with _lock:
        _clean()
        item = _store.pop(cid, None)
    if item is None:
        return False
    return item["code"].upper() == str(answer).strip().upper()


def _draw_svg(code):
    """画一张带干扰线和旋转的验证码。"""
    width = 132
    height = 46
    parts = [
        '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">'
        % (width, height, width, height),
        '<rect width="100%" height="100%" rx="8" fill="#eef4ff"/>',
    ]
    for _ in range(5):
        x1 = random.randint(0, width)
        y1 = random.randint(0, height)
        x2 = random.randint(0, width)
        y2 = random.randint(0, height)
        color = "hsl(%d, 60%%, 70%%)" % random.randint(180, 260)
        parts.append(
            '<line x1="%d" y1="%d" x2="%d" y2="%d" stroke="%s" stroke-width="1.5"/>'
            % (x1, y1, x2, y2, color)
        )
    for index, char in enumerate(code):
        x = 14 + index * 28
        y = random.randint(30, 36)
        angle = random.randint(-22, 22)
        color = "hsl(%d, 65%%, 35%%)" % random.randint(200, 250)
        parts.append(
            '<text x="%d" y="%d" font-size="26" font-weight="700" font-family="Arial" '
            'fill="%s" transform="rotate(%d %d %d)">%s</text>' % (x, y, color, angle, x, y, char)
        )
    parts.append("</svg>")
    return "".join(parts)
