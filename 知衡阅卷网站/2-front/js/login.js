let yzm_id = "";
let mode = "login";

function nowyzm() {
  const form_id = mode === "login" ? "form_login" : "form_register";
  return document.querySelector("#" + form_id + " .captcha_img");
}

// 找后端要一张新验证码，顺便把 id 记住
async function loadyzm() {
  const res = await getapi("/api/captcha");
  if (!res.ok) {
    return;
  }
  yzm_id = res.id;
  const box = nowyzm();
  if (box) {
    box.innerHTML = res.svg;
  }
}

// 登录和注册两个表单来回切，切一次换一张验证码
function switchtab(next) {
  mode = next;
  document.querySelectorAll(".auth_tab").forEach(function (tab) {
    tab.classList.toggle("active", tab.dataset.tab === next);
  });
  document.getElementById("form_login").classList.toggle("hidden", next !== "login");
  document.getElementById("form_register").classList.toggle("hidden", next !== "register");
  showmsg("");
  loadyzm();
}

function showmsg(text, bad) {
  const box = document.getElementById("auth_msg");
  box.textContent = text || "";
  box.classList.toggle("bad", !!bad);
}

function pick(id) {
  return document.getElementById(id).value.trim();
}

async function gologin() {
  const username = pick("login_user");
  const password = document.getElementById("login_pwd").value;
  const code = pick("login_code");
  if (!username || !password) {
    showmsg("请把用户名和密码填完整", true);
    return;
  }
  if (!code) {
    showmsg("请填写右边的验证码", true);
    return;
  }
  const res = await postapi("/api/login", {
    username: username,
    password: password,
    captcha_id: yzm_id,
    captcha_code: code
  });
  if (!res.ok) {
    showmsg(res.message, true);
    // 验证码错一次就换一张，别让人拿同一个码反复试
    document.getElementById("login_code").value = "";
    loadyzm();
    return;
  }
  showmsg("登录成功，正在进入…");
  window.location.href = "/home.html";
}

async function goreg() {
  const username = pick("reg_user");
  const password = document.getElementById("reg_pwd").value;
  const again = document.getElementById("reg_pwd2").value;
  const code = pick("reg_code");
  if (password !== again) {
    showmsg("两次输入的密码不一样", true);
    return;
  }
  if (!code) {
    showmsg("请填写右边的验证码", true);
    return;
  }
  const res = await postapi("/api/register", {
    username: username,
    password: password,
    captcha_id: yzm_id,
    captcha_code: code
  });
  if (!res.ok) {
    showmsg(res.message, true);
    document.getElementById("reg_code").value = "";
    loadyzm();
    return;
  }
  // 注册完直接切回登录，用户名帮人填好，省得再敲一遍
  showmsg("注册成功，请用新账号登录");
  document.getElementById("login_user").value = username;
  document.getElementById("login_pwd").value = "";
  document.getElementById("reg_pwd").value = "";
  document.getElementById("reg_pwd2").value = "";
  switchtab("login");
  showmsg("注册成功，请用新账号登录");
}

window.addEventListener("DOMContentLoaded", function () {
  document.querySelectorAll(".captcha_img").forEach(function (box) {
    box.addEventListener("click", loadyzm);
  });
  document.querySelectorAll(".auth_tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      switchtab(tab.dataset.tab);
    });
  });
  document.getElementById("btn_login").addEventListener("click", gologin);
  document.getElementById("btn_register").addEventListener("click", goreg);
  document.getElementById("login_code").addEventListener("keydown", function (ev) {
    if (ev.key === "Enter") {
      gologin();
    }
  });
  document.getElementById("reg_code").addEventListener("keydown", function (ev) {
    if (ev.key === "Enter") {
      goreg();
    }
  });
  loadyzm();
});
