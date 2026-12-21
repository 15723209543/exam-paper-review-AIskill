// 主页的交互都在这里：点模块、点操作、右边放演示
let current_user = null;
let demo_data = null;
let current_module_key = "";
let demo_run_id = 0;
let editing_user = "";

const ACCOUNT_MODULE = {
  key: "account",
  name: "用户信息管理",
  icon: "👤",
  summary: "查看自己的账号信息、修改密码；管理员还可以管理所有用户、导入演示数据。"
};

function account_ops() {
  const ops = [
    { key: "password", label: "修改我的密码", hint: "校验原密码和验证码后修改" },
    { key: "me", label: "我的信息", hint: "查看当前登录的账号" }
  ];
  if (current_user.role === "admin") {
    ops.push({ key: "users", label: "用户管理", hint: "查看所有人的信息，删除或修改账号和密码" });
    ops.push({ key: "import_demo", label: "导入演示数据", hint: "上传 JSON 演示数据文件，只有管理员可以导入" });
  }
  return ops;
}

function find_module(key) {
  if (key === "account") {
    return ACCOUNT_MODULE;
  }
  if (!demo_data) {
    return null;
  }
  return demo_data.modules.find(function (item) {
    return item.key === key;
  }) || null;
}

function module_ops(mod) {
  if (mod.key === "account") {
    return account_ops();
  }
  return mod.ops || [];
}

// 右上角显示当前账号，管理员多一个小标签
function render_user_chip() {
  const box = document.getElementById("user_chip");
  box.innerHTML = "";
  box.appendChild(make_el("span", "", "👋 " + current_user.username));
  if (current_user.role === "admin") {
    box.appendChild(make_el("span", "role_badge", "管理员"));
  }
}

// 左边那一列：先放 8 个模块，最后补一个用户信息管理
function render_modules() {
  const list = document.getElementById("module_list");
  list.innerHTML = "";
  const modules = demo_data ? demo_data.modules : [];
  // 模块按演示数据里的顺序排，最后一个位置留给账号那项
  modules.forEach(function (mod) {
    list.appendChild(build_module_item(mod));
  });
  list.appendChild(build_module_item(ACCOUNT_MODULE));
  if (current_module_key) {
    highlight_module(current_module_key);
  }
}

function build_module_item(mod) {
  const item = make_el("div", "module_item");
  item.dataset.key = mod.key;
  item.appendChild(make_el("div", "module_icon", mod.icon || "📘"));
  const text_box = make_el("div", "module_text");
  text_box.appendChild(make_el("div", "module_name", mod.name));
  text_box.appendChild(make_el("div", "module_sub", mod.summary || ""));
  item.appendChild(text_box);
  item.addEventListener("click", function () {
    select_module(mod.key);
  });
  return item;
}

function highlight_module(key) {
  document.querySelectorAll(".module_item").forEach(function (item) {
    item.classList.toggle("active", item.dataset.key === key);
  });
}

// 切模块：左边高亮跟着换，中间操作和右边演示区一起重画
function select_module(key) {
  current_module_key = key;
  demo_run_id++;
  highlight_module(key);
  render_ops();
  const mod = find_module(key);
  if (!mod) {
    return;
  }
  document.getElementById("demo_title_text").textContent = mod.name + " · 演示区";
  // account 是本地画的界面，其他模块才走演示流程
  if (key === "account") {
    render_account_home();
  } else {
    render_module_home(mod);
  }
}

// 中间的按钮跟着模块走，account 那项要用 account_ops 现算
function render_ops() {
  const mod = find_module(current_module_key);
  const body = document.getElementById("ops_body");
  body.innerHTML = "";
  if (!mod) {
    return;
  }
  document.getElementById("ops_title_text").textContent = mod.name;
  body.appendChild(make_el("div", "ops_intro", mod.summary || ""));
  const list = make_el("div", "op_list");
  module_ops(mod).forEach(function (op) {
    const card = make_el("div", "op_item");
    card.dataset.key = op.key;
    card.appendChild(make_el("div", "op_label", op.label));
    card.appendChild(make_el("div", "op_hint", op.hint || ""));
    card.addEventListener("click", function () {
      select_op(op.key);
    });
    list.appendChild(card);
  });
  body.appendChild(list);
}

function highlight_op(key) {
  document.querySelectorAll(".op_item").forEach(function (item) {
    item.classList.toggle("active", item.dataset.key === key);
  });
}

function select_op(op_key) {
  highlight_op(op_key);
  const mod = find_module(current_module_key);
  if (!mod) {
    return;
  }
  if (mod.key === "account") {
    render_account_op(op_key);
  } else {
    run_demo(mod, op_key);
  }
}

function render_paper_meta() {
  const box = make_el("div", "paper_meta");
  if (!demo_data || !demo_data.meta) {
    return box;
  }
  const meta = demo_data.meta;
  box.appendChild(make_el("span", "paper_chip", "📘 " + (meta.course || "")));
  box.appendChild(make_el("span", "paper_chip", "📝 " + (meta.paper || "")));
  box.appendChild(make_el("span", "paper_chip", "👤 " + (meta.student || "")));
  box.appendChild(make_el("span", "paper_chip", "📅 " + (meta.date || "")));
  box.appendChild(make_el("span", "paper_chip score", "得分 " + meta.earned + " / " + meta.full_score));
  return box;
}

function render_module_home(mod) {
  const body = document.getElementById("demo_body");
  body.innerHTML = "";
  body.appendChild(render_paper_meta());
  const empty = make_el("div", "demo_empty");
  empty.appendChild(make_el("div", "big_icon", mod.icon || "📘"));
  empty.appendChild(make_el("div", "", mod.summary || ""));
  empty.appendChild(make_el("div", "", "👉 在左边选一个操作，这里会一步一步演示出结果。"));
  body.appendChild(empty);
}

function build_table(table) {
  const node = make_el("table", "step_table");
  const head_row = document.createElement("tr");
  (table.head || []).forEach(function (cell) {
    head_row.appendChild(make_el("th", "", cell));
  });
  node.appendChild(head_row);
  (table.rows || []).forEach(function (row) {
    const tr = document.createElement("tr");
    row.forEach(function (cell) {
      tr.appendChild(make_el("td", "", cell));
    });
    node.appendChild(tr);
  });
  return node;
}

// 每一步的卡片：小标题、正文、要点、表格，有哪样画哪样
function build_step_card(step) {
  const card = make_el("div", "step_card");
  card.appendChild(make_el("div", "step_title", step.title || ""));
  if (step.body) {
    card.appendChild(make_el("div", "step_body", step.body));
  }
  // items 和 table 都可能没有，所以都套了一层判断
  if (step.items && step.items.length) {
    const ul = make_el("ul", "step_items");
    step.items.forEach(function (line) {
      ul.appendChild(make_el("li", "", line));
    });
    card.appendChild(ul);
  }
  if (step.table) {
    card.appendChild(build_table(step.table));
  }
  return card;
}

// 点一个操作就开始放：一步一步把结果刷出来，最后给结论和下载按钮
async function run_demo(mod, op_key) {
  const run_id = ++demo_run_id;
  const body = document.getElementById("demo_body");
  const op = module_ops(mod).find(function (item) {
    return item.key === op_key;
  });
  body.innerHTML = "";
  body.appendChild(render_paper_meta());
  const actions = make_el("div", "demo_actions");
  actions.appendChild(make_el("button", "small", "▶ 正在演示：" + (op ? op.label : "")));
  actions.appendChild(make_el("span", "demo_tip", "每一步都会显示中间结果"));
  const restart = make_el("button", "small ghost", "重新演示");
  restart.addEventListener("click", function () {
    run_demo(mod, op_key);
  });
  actions.appendChild(restart);
  body.appendChild(actions);

  // 每步隔半秒，太快了看不清；中途点了别的就靠 run_id 自我了断
  const steps = mod.steps || [];
  for (let i = 0; i < steps.length; i++) {
    await sleep(520);
    if (run_id !== demo_run_id) {
      return;
    }
    body.appendChild(build_step_card(steps[i]));
    body.scrollTop = body.scrollHeight;
  }

  await sleep(260);
  if (run_id !== demo_run_id) {
    return;
  }
  const conclusion = make_el("div", "conclusion_card");
  conclusion.appendChild(make_el("div", "label", "演示结论"));
  conclusion.appendChild(make_el("div", "text", mod.conclusion || ""));
  const down_row = make_el("div", "download_row");
  const link = make_el("a", "download_btn", "⬇ 下载报告（Markdown）");
  link.href = "/api/report?key=" + encodeURIComponent(mod.key);
  link.setAttribute("download", "");
  down_row.appendChild(link);
  conclusion.appendChild(down_row);
  body.appendChild(conclusion);
  body.scrollTop = body.scrollHeight;
}

function render_account_home() {
  const body = document.getElementById("demo_body");
  body.innerHTML = "";
  const empty = make_el("div", "demo_empty");
  empty.appendChild(make_el("div", "big_icon", "👤"));
  empty.appendChild(make_el("div", "", ACCOUNT_MODULE.summary));
  empty.appendChild(make_el("div", "", "👉 在左边选一个操作。"));
  body.appendChild(empty);
}

function render_account_op(op_key) {
  demo_run_id++;
  const body = document.getElementById("demo_body");
  body.innerHTML = "";
  if (op_key === "password") {
    build_password_form(body);
  } else if (op_key === "me") {
    build_me_info(body);
  } else if (op_key === "users") {
    build_user_manager(body);
  } else if (op_key === "import_demo") {
    build_import_demo(body);
  }
}

async function attach_captcha(slot) {
  const res = await api_get("/api/captcha");
  if (!res.ok) {
    return;
  }
  slot.dataset.cid = res.id;
  slot.innerHTML = res.svg;
}

// 改密码的表单，管理员进来只看到一句提示
function build_password_form(body) {
  const box = make_el("div", "account_box");
  if (current_user.role === "admin") {
    box.appendChild(make_el("div", "note_text",
      "管理员账号 " + current_user.username + " 的密码固定为 123456，不能修改，也不能被其他人注册。"));
    body.appendChild(box);
    return;
  }
  box.appendChild(make_el("div", "note_text", "修改密码需要校验原密码和图形验证码，新密码 6 到 20 位。"));
  const rows = [
    ["old_pwd", "原密码", "password"],
    ["new_pwd", "新密码", "password"],
    ["new_pwd2", "再输一次新密码", "password"]
  ];
  rows.forEach(function (item) {
    const row = make_el("div", "form_row");
    row.appendChild(make_el("label", "", item[1]));
    const input = document.createElement("input");
    input.id = item[0];
    input.type = item[2];
    input.autocomplete = "off";
    row.appendChild(input);
    box.appendChild(row);
  });
  const code_row = make_el("div", "form_row");
  code_row.appendChild(make_el("label", "", "验证码"));
  const line = make_el("div", "captcha_row");
  const code_input = document.createElement("input");
  code_input.id = "pwd_code";
  code_input.placeholder = "输入右边 4 位验证码";
  code_input.maxLength = 4;
  line.appendChild(code_input);
  const slot = make_el("div", "captcha_img");
  slot.addEventListener("click", function () {
    attach_captcha(slot);
  });
  line.appendChild(slot);
  code_row.appendChild(line);
  box.appendChild(code_row);

  const msg = make_el("div", "demo_tip", "");
  const btn = make_el("button", "", "确认修改");
  btn.addEventListener("click", async function () {
    // 新密码敲两遍对不上就不发请求了
    const old_pwd = document.getElementById("old_pwd").value;
    const new_pwd = document.getElementById("new_pwd").value;
    const new_pwd2 = document.getElementById("new_pwd2").value;
    if (new_pwd !== new_pwd2) {
      msg.textContent = "两次输入的新密码不一样";
      return;
    }
    const res = await api_post("/api/password", {
      old_password: old_pwd,
      new_password: new_pwd,
      captcha_id: slot.dataset.cid,
      captcha_code: code_input.value.trim()
    });
    if (!res.ok) {
      msg.textContent = res.message;
      code_input.value = "";
      attach_captcha(slot);
      return;
    }
    msg.textContent = "密码已修改，下次请用新密码登录";
    toast("密码已修改");
    document.getElementById("old_pwd").value = "";
    document.getElementById("new_pwd").value = "";
    document.getElementById("new_pwd2").value = "";
    code_input.value = "";
    attach_captcha(slot);
  });
  box.appendChild(btn);
  box.appendChild(msg);
  attach_captcha(slot);
  body.appendChild(box);
}

function build_me_info(body) {
  const box = make_el("div", "account_box");
  box.appendChild(make_el("div", "note_text", "当前登录的账号信息来自本地用户数据文件（桌面 data 文件夹）。"));
  const table = make_el("table", "user_table");
  const rows = [
    ["用户名", current_user.username],
    ["角色", current_user.role === "admin" ? "管理员" : "普通用户"],
    ["注册时间", current_user.created_at || ""]
  ];
  rows.forEach(function (item) {
    const tr = document.createElement("tr");
    tr.appendChild(make_el("th", "", item[0]));
    tr.appendChild(make_el("td", "", item[1]));
    table.appendChild(tr);
  });
  box.appendChild(table);
  body.appendChild(box);
}

async function build_user_manager(body) {
  const box = make_el("div", "account_box");
  box.appendChild(make_el("div", "note_text", "管理员可以查看所有人的信息，并修改或删除其他账号；管理员账号本身不能修改或删除。"));
  const holder = make_el("div", "", "");
  box.appendChild(holder);
  body.appendChild(box);
  await refresh_users(holder);
}

// 拉一遍用户列表画成表格
async function refresh_users(holder) {
  const res = await api_get("/api/admin/users");
  holder.innerHTML = "";
  if (!res.ok) {
    holder.appendChild(make_el("div", "note_text", res.message || "没有读取到用户列表"));
    return;
  }
  const table = make_el("table", "user_table");
  const head = document.createElement("tr");
  ["用户名", "角色", "注册时间", "操作"].forEach(function (text) {
    head.appendChild(make_el("th", "", text));
  });
  table.appendChild(head);
  res.users.forEach(function (user) {
    const tr = document.createElement("tr");
    if (editing_user === user.username) {
      build_edit_row(tr, user, holder);
    } else {
      build_view_row(tr, user, holder);
    }
    table.appendChild(tr);
  });
  holder.appendChild(table);
}

function build_view_row(tr, user, holder) {
  tr.appendChild(make_el("td", "", user.username));
  tr.appendChild(make_el("td", "", user.role === "admin" ? "管理员" : "普通用户"));
  tr.appendChild(make_el("td", "", user.created_at || ""));
  const cell = make_el("td", "ops_cell");
  if (user.role !== "admin") {
    const edit_btn = make_el("button", "small ghost", "修改");
    edit_btn.addEventListener("click", function () {
      editing_user = user.username;
      refresh_users(holder);
    });
    const del_btn = make_el("button", "small danger", "删除");
    del_btn.addEventListener("click", async function () {
      if (!confirm("确定要删除用户 " + user.username + " 吗？")) {
        return;
      }
      const res = await api_post("/api/admin/users/delete", { username: user.username });
      toast(res.message, !res.ok);
      refresh_users(holder);
    });
    cell.appendChild(edit_btn);
    cell.appendChild(del_btn);
  } else {
    cell.appendChild(make_el("span", "demo_tip", "固定账号"));
  }
  tr.appendChild(cell);
}

// 改某一行的时候，把这一行变成输入框
function build_edit_row(tr, user, holder) {
  const name_td = document.createElement("td");
  const name_input = document.createElement("input");
  name_input.value = user.username;
  name_input.style.height = "36px";
  name_input.style.fontSize = "14px";
  name_td.appendChild(name_input);
  tr.appendChild(name_td);
  const pwd_td = document.createElement("td");
  const pwd_input = document.createElement("input");
  pwd_input.type = "text";
  pwd_input.placeholder = "新密码，留空不改";
  pwd_input.style.height = "36px";
  pwd_input.style.fontSize = "14px";
  pwd_td.appendChild(pwd_input);
  tr.appendChild(pwd_td);
  tr.appendChild(make_el("td", "", user.created_at || ""));
  const cell = make_el("td", "ops_cell");
  const save_btn = make_el("button", "small", "保存");
  save_btn.addEventListener("click", async function () {
    const res = await api_post("/api/admin/users/update", {
      username: user.username,
      new_username: name_input.value.trim(),
      new_password: pwd_input.value
    });
    toast(res.message, !res.ok);
    if (res.ok) {
      editing_user = "";
      refresh_users(holder);
    }
  });
  const cancel_btn = make_el("button", "small ghost", "取消");
  cancel_btn.addEventListener("click", function () {
    editing_user = "";
    refresh_users(holder);
  });
  cell.appendChild(save_btn);
  cell.appendChild(cancel_btn);
  tr.appendChild(cell);
}

// 管理员导入演示数据：读文件、发给后端、再把左边的模块刷一遍
function build_import_demo(body) {
  const box = make_el("div", "account_box");
  box.appendChild(make_el("div", "note_text",
    "演示数据文件是一个 JSON，包含 meta 和 modules 两个字段。导入后会覆盖当前演示数据，只有管理员可以操作。"));
  const row = make_el("div", "file_row");
  const file_input = document.createElement("input");
  file_input.type = "file";
  file_input.accept = ".json,application/json";
  row.appendChild(file_input);
  const btn = make_el("button", "", "导入演示数据");
  row.appendChild(btn);
  box.appendChild(row);
  const msg = make_el("div", "demo_tip", "当前演示数据：" +
    (demo_data && demo_data.meta ? demo_data.meta.title : "未导入"));
  box.appendChild(msg);
  btn.addEventListener("click", async function () {
    const file = file_input.files[0];
    if (!file) {
      msg.textContent = "请先选一个 JSON 文件";
      return;
    }
    let data = null;
    try {
    // 读文件这一步也可能出错，JSON 不合法就不用往下走了
      data = JSON.parse(await file.text());
    } catch (err) {
      msg.textContent = "这个文件不是合法的 JSON";
      return;
    }
    const res = await api_post("/api/admin/demo/import", { data: data });
    if (!res.ok) {
      msg.textContent = res.message;
      return;
    }
    toast("演示数据已导入");
    msg.textContent = "导入成功，左侧模块已刷新。";
    const fresh = await api_get("/api/modules");
    demo_data = fresh.demo || null;
    render_modules();
    select_module(ACCOUNT_MODULE.key);
  });
  body.appendChild(box);
}

function bind_fold(button_id, panel_id) {
  const btn = document.getElementById(button_id);
  const panel = document.getElementById(panel_id);
  btn.addEventListener("click", function () {
    const folded = panel.classList.toggle("folded");
    btn.textContent = folded ? "展开" : "收起";
  });
}

// 进页面先看有没有登录，没有就踢回登录页
async function init_home() {
  const me = await api_get("/api/me");
  if (!me.ok) {
    window.location.href = "/login.html";
    return;
  }
  current_user = me.user;
  render_user_chip();
  // 登录过了才拉演示数据，没拉到现在就只是个账号页
  const res = await api_get("/api/modules");
  demo_data = res.demo || null;
  render_modules();
  if (demo_data && demo_data.modules.length) {
    select_module(demo_data.modules[0].key);
  } else {
    select_module("account");
  }
}

window.addEventListener("DOMContentLoaded", function () {
  bind_fold("fold_rail", "rail_panel");
  bind_fold("fold_ops", "ops_panel");
  document.getElementById("btn_logout").addEventListener("click", async function () {
    await api_post("/api/logout", {});
    window.location.href = "/login.html";
  });
  init_home();
});
