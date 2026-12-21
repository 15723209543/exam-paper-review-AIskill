let captcha_id = "";
let mode = "login";

function current_captcha_box() {
  const form_id = mode === "login" ? "form_login" : "form_register";
  return document.querySelector("#" + form_id + " .captcha_img");
}

// 找后端要一张新验证码，顺便把 id 记住
async function load_captcha() {
  const res = await api_get("/api/captcha");
  if (!res.ok) {
    return;
  }
  captcha_id = res.id;
  const box = current_captcha_box();
  if (box) {
    box.innerHTML = res.svg;
  }
}

// 登录和注册两个表单来回切，切一次换一张验证码
function switch_tab(next) {
  mode = next;
  document.querySelectorAll(".auth_tab").forEach(function (tab) {
    tab.classList.toggle("active", tab.dataset.tab === next);
  });
  document.getElementById("form_login").classList.toggle("hidden", next !== "login");
  document.getElementById("form_register").classList.toggle("hidden", next !== "register");
  set_msg("");
  load_captcha();
}

function set_msg(text, bad) {
  const box = document.getElementById("auth_msg");
  box.textContent = text || "";
  box.classList.toggle("bad", !!bad);
}

function pick(id) {
  return document.getElementById(id).value.trim();
}

// 登录：验证码先过，再交给后端验密码
async function do_login() {
  const username = pick("login_user");
  const password = document.getElementById("login_pwd").value;
  const code = pick("login_code");
  if (!username || !password) {
    set_msg("请把用户名和密码填完整", true);
    return;
  }
  if (!code) {
    set_msg("请填写右边的验证码", true);
    return;
  }
  const res = await api_post("/api/login", {
    username: username,
    password: password,
    captcha_id: captcha_id,
    captcha_code: code
  });
  if (!res.ok) {
    set_msg(res.message, true);
    // 验证码错一次就换一张，别让人拿同一个码反复试
    document.getElementById("login_code").value = "";
    load_captcha();
    return;
  }
  set_msg("登录成功，正在进入…");
  window.location.href = "/home.html";
}

// 注册：两次密码要对得上，用户名后端还会再查一遍
async function do_register() {
  const username = pick("reg_user");
  const password = document.getElementById("reg_pwd").value;
  const again = document.getElementById("reg_pwd2").value;
  const code = pick("reg_code");
  if (password !== again) {
    set_msg("两次输入的密码不一样", true);
    return;
  }
  if (!code) {
    set_msg("请填写右边的验证码", true);
    return;
  }
  const res = await api_post("/api/register", {
    username: username,
    password: password,
    captcha_id: captcha_id,
    captcha_code: code
  });
  if (!res.ok) {
    set_msg(res.message, true);
    document.getElementById("reg_code").value = "";
    load_captcha();
    return;
  }
  // 注册完直接切回登录，用户名帮人填好，省得再敲一遍
  set_msg("注册成功，请用新账号登录");
  document.getElementById("login_user").value = username;
  document.getElementById("login_pwd").value = "";
  document.getElementById("reg_pwd").value = "";
  document.getElementById("reg_pwd2").value = "";
  switch_tab("login");
  set_msg("注册成功，请用新账号登录");
}

window.addEventListener("DOMContentLoaded", function () {
  document.querySelectorAll(".captcha_img").forEach(function (box) {
    box.addEventListener("click", load_captcha);
  });
  document.querySelectorAll(".auth_tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      switch_tab(tab.dataset.tab);
    });
  });
  document.getElementById("btn_login").addEventListener("click", do_login);
  document.getElementById("btn_register").addEventListener("click", do_register);
  document.getElementById("login_code").addEventListener("keydown", function (ev) {
    if (ev.key === "Enter") {
      do_login();
    }
  });
  document.getElementById("reg_code").addEventListener("keydown", function (ev) {
    if (ev.key === "Enter") {
      do_register();
    }
  });
  load_captcha();
});
