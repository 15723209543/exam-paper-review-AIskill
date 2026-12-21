async function api_get(path) {
  try {
    const res = await fetch(path, { credentials: "same-origin" });
    return await res.json();
  } catch (err) {
    return { ok: false, message: "网络好像断开了，请稍后再试" };
  }
}

// 所有 POST 都从这里走，统一带 JSON 头
async function api_post(path, data) {
  try {
    const res = await fetch(path, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data || {})
    });
    return await res.json();
  } catch (err) {
    // 断网了也别让页面白掉，给个失败对象让调用方去提示
    return { ok: false, message: "网络好像断开了，请稍后再试" };
  }
}

let toast_timer = null;

// 屏幕顶上蹦一条提示，两秒多自己消失
function toast(message, is_fail) {
  let box = document.querySelector(".toast");
  if (!box) {
    box = document.createElement("div");
    box.className = "toast";
    document.body.appendChild(box);
  }
  box.textContent = message;
  box.className = "toast show" + (is_fail ? " fail" : "");
  // 手快点两次也不会叠在一起
  clearTimeout(toast_timer);
  toast_timer = setTimeout(function () {
    box.className = "toast";
  }, 2600);
}

function sleep(ms) {
  return new Promise(function (resolve) {
    setTimeout(resolve, ms);
  });
}

function make_el(tag, class_name, text) {
  const node = document.createElement(tag);
  if (class_name) {
    node.className = class_name;
  }
  if (text !== undefined && text !== null) {
    node.textContent = text;
  }
  return node;
}
