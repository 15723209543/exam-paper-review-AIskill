// 主页的交互都在这里：点模块、点操作、右边放结果
let current_user = null;
let demo_data = null;
let current_module_key = "";
let demo_run_id = 0;
let editing_user = "";

const MODULES = [
  {
    key: "upload",
    name: "上传资料",
    icon: "📤",
    summary: "上传试卷、答卷、课件等新资料：选一个文件夹整夹传上去，支持图片、PDF、Office 文档，单个不超过 8MB。",
    ops: [
      { key: "upload", label: "上传资料文件夹", hint: "选一个文件夹（里面放试卷、答卷、答案），整夹传到桌面 data 的 uploads 里" },
      { key: "switch", label: "切换当前资料", hint: "传了多个学生的文件夹时，在这里选现在用哪一份" },
      { key: "list", label: "已上传的文件", hint: "看看上传过哪些文件、多大多会儿传的" }
    ]
  },
  {
    key: "material",
    name: "材料清点",
    icon: "📋",
    summary: "核对试卷、答卷、课件与参考答案是否齐全，确认评分依据。",
    ops: [
      { key: "checklist", label: "核对资料清单", hint: "逐项确认课件、参考答案、评分细则" },
      { key: "precheck", label: "预检题号与页序", hint: "找出缺页、反光、模糊的位置" }
    ]
  },
  {
    key: "recognize",
    name: "题目识别",
    icon: "🔍",
    summary: "把试卷图片还原成结构化题目：题号、题型、分值、题干和公式。",
    ops: [
      { key: "read", label: "题面文字识别", hint: "把试卷图片转成文字和公式" },
      { key: "split", label: "题块切分", hint: "按题号、题型整理成题块" },
      { key: "structure", label: "题干结构化", hint: "生成题干、选项、分值的结构数据" }
    ]
  },
  {
    key: "solve",
    name: "独立求解",
    icon: "🧮",
    summary: "先不看答案把题做一遍，再拿课件和参考答案交叉核对，有出入就标出来。",
    ops: [
      { key: "solve", label: "逐题独立求解", hint: "先算出自己的结论" },
      { key: "compare", label: "对照课件与参考答案", hint: "三方结论交叉核对" },
      { key: "conflict", label: "记录冲突项", hint: "资料不一致时留痕" }
    ]
  },
  {
    key: "score",
    name: "逐题批阅",
    icon: "✍️",
    summary: "按得分点逐题给分：客观题对错分明，主观题按步骤给过程分。",
    ops: [
      { key: "objective", label: "客观题判分", hint: "选择、填空逐题核对" },
      { key: "subjective", label: "主观题过程评分", hint: "按得分点给细节过程分" },
      { key: "total", label: "核算总分", hint: "分题型小计，再汇总整卷" }
    ]
  },
  {
    key: "diagnose",
    name: "失分诊断",
    icon: "🩺",
    summary: "定位每一分的去向：错在哪一步、属于哪类问题、哪个知识模块最薄弱。",
    ops: [
      { key: "locate", label: "错误定位", hint: "找到原答里的第一处错误" },
      { key: "classify", label: "成因归类", hint: "概念、记忆、推理还是书写" },
      { key: "level", label: "掌握度评估", hint: "按知识模块计算得分率" }
    ]
  },
  {
    key: "knowledge",
    name: "知识精讲",
    icon: "📖",
    summary: "从一道题讲到一个大知识点：定义、常用结论、解题方法和易错点。",
    ops: [
      { key: "locate", label: "定位大知识点", hint: "先看这道题考的是哪一章" },
      { key: "expand", label: "展开知识体系", hint: "把同一大知识点下的内容讲全" },
      { key: "review", label: "生成复习清单", hint: "给出这次要背、要练的内容" }
    ]
  },
  {
    key: "correct",
    name: "原思路订正",
    icon: "🔧",
    summary: "不急着换解法：先看原来的思路能不能修，再和标准解法比一比谁更适合考场。",
    ops: [
      { key: "judge", label: "判断原思路", hint: "可修复、正确还是根本错误" },
      { key: "fix", label: "沿原路订正", hint: "从第一处实质错误接着往下写" },
      { key: "compare", label: "标准解法对比", hint: "说明哪种写法更适合考试" }
    ]
  },
  {
    key: "report",
    name: "整卷报告",
    icon: "📄",
    summary: "把成绩、失分原因、知识模块和复习建议汇总成一份可以下载的报告。",
    ops: [
      { key: "summary", label: "汇总成绩", hint: "分题型与整卷合计" },
      { key: "advice", label: "生成复习建议", hint: "按优先级排好下一步" },
      { key: "export", label: "导出报告", hint: "下载 Markdown 文件" }
    ]
  }
];

const ACCOUNT_MODULE = {
  key: "account",
  name: "用户信息管理",
  icon: "👤",
  summary: "查看自己的账号信息、修改密码；管理员还可以管理所有用户、导入样例数据。"
};

function account_ops() {
  const ops = [
    { key: "password", label: "修改我的密码", hint: "校验原密码和验证码后修改" },
    { key: "me", label: "我的信息", hint: "查看当前登录的账号" }
  ];
  if (current_user.role === "admin") {
    ops.push({ key: "users", label: "用户管理", hint: "查看所有人的信息，删除或修改账号和密码" });
    ops.push({ key: "import_demo", label: "导入样例数据", hint: "手导一份 JSON 数据，导入后左侧各模块才有结果可看" });
  }
  return ops;
}

function all_modules() {
  return MODULES.concat([ACCOUNT_MODULE]);
}

function find_module(key) {
  if (key === "account") {
    return ACCOUNT_MODULE;
  }
  return MODULES.find(function (item) {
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

// 左边那一列：8 个模块按固定顺序排，最后补一个用户信息管理
function render_modules() {
  const list = document.getElementById("module_list");
  list.innerHTML = "";
  all_modules().forEach(function (mod) {
    list.appendChild(build_module_item(mod));
  });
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

// 切模块：左边高亮跟着换，中间操作和右边结果区一起重画
function select_module(key) {
  current_module_key = key;
  demo_run_id++;
  highlight_module(key);
  render_ops();
  const mod = find_module(key);
  if (!mod) {
    return;
  }
  document.getElementById("demo_title_text").textContent = mod.name + " · 结果区";
  // account 是本地画的界面，其他模块才走结果流程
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
  empty.appendChild(make_el("div", "", "👉 在中间选一个操作，这里会显示它的结果。"));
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

function demo_op_result(mod_key, op_key) {
  if (!demo_data || !demo_data.modules) {
    return null;
  }
  const found = demo_data.modules.find(function (item) {
    return item.key === mod_key;
  });
  if (!found || !found.ops) {
    return null;
  }
  return found.ops[op_key] || null;
}

function demo_module_info(mod_key) {
  if (!demo_data || !demo_data.modules) {
    return null;
  }
  return demo_data.modules.find(function (item) {
    return item.key === mod_key;
  }) || null;
}

// 点一个操作就开始放：这一个操作自己的步骤，最后给结论
async function run_demo(mod, op_key) {
  const run_id = ++demo_run_id;
  const body = document.getElementById("demo_body");
  const op = module_ops(mod).find(function (item) {
    return item.key === op_key;
  });
  body.innerHTML = "";
  body.appendChild(render_paper_meta());
  const actions = make_el("div", "demo_actions");
  actions.appendChild(make_el("button", "small", "▶ 正在执行：" + (op ? op.label : "")));
  actions.appendChild(make_el("span", "demo_tip", "每一步都会显示中间结果"));
  const restart = make_el("button", "small ghost", "重新运行");
  restart.addEventListener("click", function () {
    run_demo(mod, op_key);
  });
  actions.appendChild(restart);
  body.appendChild(actions);

  // 上传相关的两个操作要真文件，不管有没有样例都放出来
  if (mod.key === "upload" && op_key === "upload") {
    body.appendChild(build_upload_box());
  }
  if (mod.key === "upload" && op_key === "list") {
    body.appendChild(build_upload_list_box());
  }
  if (mod.key === "upload" && op_key === "switch") {
    body.appendChild(build_switch_box());
    return;
  }

  const result = demo_op_result(mod.key, op_key);
  if (!result) {
    const empty = make_el("div", "demo_empty");
    empty.appendChild(make_el("div", "big_icon", "🗂️"));
    empty.appendChild(make_el("div", "", "这个操作还没有结果数据。"));
    empty.appendChild(make_el("div", "", "管理员可以在「用户信息管理 → 导入样例数据」里手动导入。"));
    body.appendChild(empty);
    return;
  }

  // 每步隔半秒，太快了看不清；中途点了别的就靠 run_id 自我了断
  const steps = result.steps || [];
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
  conclusion.appendChild(make_el("div", "label", "结论"));
  conclusion.appendChild(make_el("div", "text", result.conclusion || ""));
  const info = demo_module_info(mod.key);
  if (info && info.report) {
    const down_row = make_el("div", "download_row");
    const link = make_el("a", "download_btn", "⬇ 下载报告（Markdown）");
    link.href = "/api/report?key=" + encodeURIComponent(mod.key);
    link.setAttribute("download", "");
    down_row.appendChild(link);
    conclusion.appendChild(down_row);
  }
  body.appendChild(conclusion);
  body.scrollTop = body.scrollHeight;
}

function format_size(size) {
  if (size >= 1024 * 1024) {
    return (size / 1024 / 1024).toFixed(1) + " MB";
  }
  return Math.max(1, Math.round(size / 1024)) + " KB";
}

async function refresh_upload_list(holder) {
  const res = await api_get("/api/uploads");
  holder.innerHTML = "";
  if (!res.ok) {
    holder.appendChild(make_el("div", "demo_tip", res.message || "没有读到文件列表"));
    return;
  }
  if (!res.files || !res.files.length) {
    holder.appendChild(make_el("div", "demo_tip", "还没有上传过文件"));
    return;
  }
  const table = make_el("table", "step_table");
  const head = document.createElement("tr");
  ["文件名", "大小", "上传时间", "上传者"].forEach(function (text) {
    head.appendChild(make_el("th", "", text));
  });
  head.appendChild(make_el("th", "", "操作"));
  table.appendChild(head);
  // 一行一个文件，自己传的或者管理员才给删除按钮
  res.files.forEach(function (file) {
    const tr = document.createElement("tr");
    tr.appendChild(make_el("td", "", file.name));
    tr.appendChild(make_el("td", "", format_size(file.size)));
    tr.appendChild(make_el("td", "", file.time));
    tr.appendChild(make_el("td", "", file.owner || "系统默认"));
    const cell = make_el("td", "ops_cell");
    if (current_user.role === "admin" || file.owner === current_user.username) {
      const del_btn = make_el("button", "small danger", "删除");
      del_btn.addEventListener("click", async function () {
        if (!confirm("确定删除 " + file.name + " 吗？")) {
          return;
        }
        const del_res = await api_post("/api/uploads/delete", { name: file.name });
        toast(del_res.message, !del_res.ok);
        refresh_upload_list(holder);
      });
      cell.appendChild(del_btn);
    }
    tr.appendChild(cell);
    table.appendChild(tr);
  });
  holder.appendChild(table);
}

function read_file_base64(file) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader();
    reader.onload = function () {
      const text = String(reader.result || "");
      resolve(text.split(",")[1] || "");
    };
    reader.onerror = function () {
      reject(reader.error);
    };
    reader.readAsDataURL(file);
  });
}

function build_upload_box() {
  const box = make_el("div", "upload_box");
  box.appendChild(make_el("div", "upload_title", "上传资料文件夹"));
  box.appendChild(make_el("div", "upload_tip",
    "选一个文件夹整体传上去，文件夹里放试卷、答卷、答案都行。支持 jpg / jpeg / png / pdf / docx / pptx / txt / md / zip，单个文件不超过 8MB，文件会存到桌面 data 文件夹里的 uploads，文件夹层级原样保留。自己传的可以删，管理员能看所有人的上传并删除。"));
  const row = make_el("div", "upload_row");
  // 选文件夹用的，webkitdirectory 是 Chrome 系浏览器的老写法，Edge 也认
  const folder_input = document.createElement("input");
  folder_input.type = "file";
  folder_input.multiple = true;
  folder_input.setAttribute("webkitdirectory", "");
  row.appendChild(folder_input);
  const btn = make_el("button", "", "上传整个文件夹");
  row.appendChild(btn);
  box.appendChild(row);
  const list = make_el("div", "upload_list");
  box.appendChild(list);
  refresh_upload_list(list);
  if (current_user.role === "admin") {
    box.appendChild(build_clear_button(list));
  }

  btn.addEventListener("click", async function () {
    const files = Array.from(folder_input.files || []);
    if (!files.length) {
      toast("先选一个文件夹", true);
      return;
    }
    let ok_count = 0;
    for (const file of files) {
      const rel = file.webkitRelativePath || file.name;
      // 前端先拦一下大小，免得白跑一趟
      if (file.size > 8 * 1024 * 1024) {
        toast(rel + " 超过 8MB 了", true);
        continue;
      }
      const data = await read_file_base64(file);
      const res = await api_post("/api/upload", { name: rel, data: data });
      if (res.ok) {
        ok_count++;
      } else {
        toast(rel + "：" + res.message, true);
      }
    }
    if (ok_count > 0) {
      toast("已上传 " + ok_count + " 个文件");
      folder_input.value = "";
      await reload_demo();
      select_op("upload");
      return;
    }
    folder_input.value = "";
    refresh_upload_list(list);
  });
  return box;
}

function build_upload_list_box() {
  const box = make_el("div", "upload_box");
  box.appendChild(make_el("div", "upload_title", "已上传的文件"));
  box.appendChild(make_el("div", "upload_tip", "每行都带上传者：自己传的能删，管理员能删所有人的。"));
  const list = make_el("div", "upload_list");
  box.appendChild(list);
  refresh_upload_list(list);
  if (current_user.role === "admin") {
    box.appendChild(build_clear_button(list));
  }
  return box;
}

function build_clear_button(list) {
  const btn = make_el("button", "small danger", "清空全部上传资料");
  btn.addEventListener("click", async function () {
    if (!confirm("确定清空 uploads 里的全部上传资料吗？")) {
      return;
    }
    const res = await api_post("/api/uploads/clear", {});
    toast(res.message, !res.ok);
    refresh_upload_list(list);
  });
  return btn;
}

function build_switch_box() {
  const box = make_el("div", "upload_box");
  box.appendChild(make_el("div", "upload_title", "切换当前资料"));
  box.appendChild(make_el("div", "upload_tip", "从已上传的文件夹里挑一份。选了以后，材料清点、题目识别这些就都跟着这一份走。"));
  const holder = make_el("div", "upload_list");
  box.appendChild(holder);
  fill_switch_list(holder);
  return box;
}

async function fill_switch_list(holder) {
  const res = await api_get("/api/uploads/datasets");
  holder.innerHTML = "";
  if (!res.ok) {
    holder.appendChild(make_el("div", "demo_tip", res.message || "没有读到已上传的资料"));
    return;
  }
  if (!res.datasets || !res.datasets.length) {
    holder.appendChild(make_el("div", "demo_tip", "uploads 里还没有带 sample_data.json 的文件夹，先去「上传资料文件夹」传一个学生文件夹。"));
    return;
  }
  res.datasets.forEach(function (item) {
    const line = make_el("div", "file_row");
    const in_use = demo_data && demo_data.meta && demo_data.meta.student === item.student;
    line.appendChild(make_el("span", "", item.student || item.file));
    if (in_use) {
      line.appendChild(make_el("span", "demo_tip", "（当前）"));
    }
    const btn = make_el("button", "small", in_use ? "重新使用" : "使用这份");
    btn.addEventListener("click", async function () {
      const r = await api_post("/api/uploads/use", { file: item.file });
      toast(r.message, !r.ok);
      if (r.ok) {
        await reload_demo();
        select_op("switch");
      }
    });
    line.appendChild(btn);
    holder.appendChild(line);
  });
}

function render_account_home() {
  const body = document.getElementById("demo_body");
  body.innerHTML = "";
  const empty = make_el("div", "demo_empty");
  empty.appendChild(make_el("div", "big_icon", "👤"));
  empty.appendChild(make_el("div", "", ACCOUNT_MODULE.summary));
  empty.appendChild(make_el("div", "", "👉 在中间选一个操作。"));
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

// 管理员导入样例数据：内置的三份之一，或者自己挑一个 JSON
function build_import_demo(body) {
  const box = make_el("div", "account_box");
  box.appendChild(make_el("div", "note_text",
    "样例数据不会自动加载，要在这里手导。导入后会覆盖当前的样例数据，只有管理员可以操作。"));
  const cur = demo_data && demo_data.meta
    ? ((demo_data.meta.student || "") + " · " + (demo_data.meta.title || demo_data.meta.paper || ""))
    : "还没有导入";
  box.appendChild(make_el("div", "demo_tip", "当前：" + cur));

  const clear_btn = make_el("button", "small danger", "清除已导入的样例数据");
  clear_btn.addEventListener("click", async function () {
    if (!confirm("确定清除当前导入的样例数据吗？清掉以后各个模块就没有结果了。")) {
      return;
    }
    const r = await api_post("/api/admin/demo/clear", {});
    toast(r.message, !r.ok);
    if (r.ok) {
      await reload_demo();
      render_account_op("import_demo");
    }
  });
  box.appendChild(clear_btn);

  const sample_box = make_el("div", "sample_list");
  box.appendChild(sample_box);
  const msg = make_el("div", "demo_tip", "");
  box.appendChild(msg);
  fill_sample_list(sample_box);

  const row = make_el("div", "file_row");
  const file_input = document.createElement("input");
  file_input.type = "file";
  file_input.accept = ".json,application/json";
  row.appendChild(file_input);
  const btn = make_el("button", "ghost", "导入选中的 JSON");
  row.appendChild(btn);
  box.appendChild(row);

  btn.addEventListener("click", async function () {
    const file = file_input.files[0];
    if (!file) {
      msg.textContent = "请先选一个 JSON 文件";
      return;
    }
    let data = null;
    try {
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
    toast("样例数据已导入");
    await reload_demo();
    render_account_op("import_demo");
  });
  body.appendChild(box);
}

async function fill_sample_list(holder) {
  const res = await api_get("/api/admin/samples");
  holder.innerHTML = "";
  if (!res.ok) {
    holder.appendChild(make_el("div", "demo_tip", res.message || "没有读到内置样例"));
    return;
  }
  holder.appendChild(make_el("div", "demo_tip", "5-data 里带着的内置样例，选一份导入（不会自动加载）："));
  res.samples.forEach(function (item) {
    const line = make_el("div", "file_row");
    const in_use = demo_data && demo_data.meta && demo_data.meta.student === item.student;
    line.appendChild(make_el("span", "", item.student || item.file));
    if (in_use) {
      line.appendChild(make_el("span", "demo_tip", "（当前已导入）"));
    }
    const btn = make_el("button", "small", in_use ? "重新导入" : "导入这份");
    btn.addEventListener("click", async function () {
      const r = await api_post("/api/admin/sample/import", { file: item.file });
      toast(r.message, !r.ok);
      if (r.ok) {
        await reload_demo();
        render_account_op("import_demo");
      }
    });
    line.appendChild(btn);
    holder.appendChild(line);
  });
}

async function reload_demo() {
  const fresh = await api_get("/api/modules");
  demo_data = fresh.demo || null;
  render_modules();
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
  const res = await api_get("/api/modules");
  demo_data = res.demo || null;
  render_modules();
  select_module(MODULES[0].key);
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
