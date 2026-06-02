const API = "";
const categories = ["家賃", "食費", "外食", "コンビニ", "日用品", "交通費", "教育", "サブスク", "交際費", "その他"];
const state = {
  homeSummary: null,
  view: "home",
  month: new Date().toISOString().slice(0, 7),
  category: "すべて",
  query: "",
  mode: "manual",
  expenses: [],
  analytics: null,
  profile: null,
};

const yen = (value) => `¥${Number(value || 0).toLocaleString("ja-JP")}`;
const today = () => new Date().toISOString().slice(0, 10);
const el = (selector) => document.querySelector(selector);
const displayModeQuery = window.matchMedia("(display-mode: standalone)");
const icons = {
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 8v8"/><path d="M8 12h8"/></svg>',
  receipt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 2v20l3-2 3 2 3-2 3 2 4-2V2l-3 2-3-2-3 2-3-2-4 2z"/><path d="M8 8h8"/><path d="M8 12h8"/><path d="M8 16h5"/></svg>',
  card: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/><path d="M7 15h2"/></svg>',
  chart: '<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/></svg>',
  sparkles: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3z"/><path d="M19 14l.9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14z"/></svg>',
  image: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>',
  chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.3-4.3"/></svg>',
  gem: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12l4 6-10 12L2 9l4-6z"/><path d="M2 9h20"/><path d="M12 21L8 9l4-6 4 6-4 12z"/></svg>',
  bell: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
};

async function request(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    headers: options.body instanceof FormData ? {} : { "Content-Type": "application/json" },
    ...options,
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new Error(detail.detail || "通信に失敗しました");
  }
  return response.json();
}

function toast(message) {
  const node = document.createElement("div");
  node.className = "toast";
  node.textContent = message;
  document.body.appendChild(node);
  setTimeout(() => node.remove(), 2800);
}

async function refresh() {
  if (state.view === "home") {
    state.homeSummary = await request(`/api/analytics?month=${state.month}`);
  }
  if (state.view === "expenses") {
    const params = new URLSearchParams({ month: state.month });
    if (state.query) params.set("q", state.query);
    if (state.category !== "すべて") params.set("category", state.category);
    state.expenses = await request(`/api/expenses?${params}`);
  }
  if (state.view === "analytics") {
    state.analytics = await request(`/api/analytics?month=${state.month}`);
  }
  if (state.view === "settings") {
    state.profile = await request("/api/profile");
  }
}

function setView(view) {
  state.view = view;
  document.querySelectorAll(".tab").forEach((button) => button.classList.toggle("active", button.dataset.view === view));
  render();
}

function monthControls() {
  return `
    <div class="month-row">
      <button class="icon-button" data-month="-1" type="button" aria-label="前の月">‹</button>
      <div class="month-label">${state.month}</div>
      <button class="icon-button" data-month="1" type="button" aria-label="次の月">›</button>
    </div>
  `;
}

function moveMonth(delta) {
  const date = new Date(`${state.month}-01T00:00:00`);
  date.setMonth(date.getMonth() + delta);
  state.month = date.toISOString().slice(0, 7);
  render();
}

function renderHome() {
  const summary = state.homeSummary;
  const totalExpense = summary?.total_expense || 0;
  const updatedAt = new Date();
  const updatedLabel = `${String(updatedAt.getMonth() + 1).padStart(2, "0")}/${String(updatedAt.getDate()).padStart(2, "0")} ${String(updatedAt.getHours()).padStart(2, "0")}:${String(updatedAt.getMinutes()).padStart(2, "0")}`;

  return `
    <section class="home-total-card">
      <div class="home-total-head">
        <h1>支出合計</h1>
        <span>更新日時 ${updatedLabel}</span>
      </div>

      <div class="home-total-main">
        <strong>${Number(totalExpense).toLocaleString("ja-JP")}</strong>
        <span>円</span>
      </div>

      <div class="home-total-sub">
        <strong>${yen(summary?.normal_expense || 0)}</strong>
        <span>通常支出</span>
      </div>

      <div class="home-total-chart" aria-hidden="true">
        <svg viewBox="0 0 320 150" preserveAspectRatio="none">
          <line x1="0" y1="20" x2="320" y2="20" />
          <line x1="0" y1="55" x2="320" y2="55" />
          <line x1="0" y1="90" x2="320" y2="90" />
          <line x1="0" y1="125" x2="320" y2="125" />
          <path class="area" d="M0 125 L70 124 L140 123 L210 122 L260 80 L320 66 L320 150 L0 150 Z" />
          <path class="line" d="M0 125 L70 124 L140 123 L210 122 L260 80 L320 66" />
        </svg>
      </div>

      <div class="home-range-tabs">
        <button class="home-range-tab active" type="button">3ヶ月</button>
        <button class="home-range-tab" type="button">6ヶ月</button>
        <button class="home-range-tab" type="button">1年</button>
        <button class="home-range-tab" type="button">全期間</button>
      </div>
    </section>

    <section class="grid-menu">
      ${[
        ["支出一覧", icons.receipt, "expenses"],
        ["固定費", icons.card, "expenses"],
        ["分析", icons.chart, "analytics"],
        ["AI診断", icons.sparkles, "post"],
        ["家計カード", icons.image, "post"],
        ["投稿フィード", icons.chat, "post"],
      ]
        .map(
          ([label, icon, view]) => `
          <button class="menu-tile" data-view-link="${view}" type="button">
            <span class="tile-icon">${icon}</span>
            <span>${label}</span>
          </button>
        `,
        )
        .join("")}
    </section>
  `;
}

function renderExpenseRows() {
  if (!state.expenses.length) {
    return `<div class="card muted">この条件の支出はまだありません。</div>`;
  }
  return state.expenses
    .map((item) => {
      const d = new Date(`${item.date}T00:00:00`);
      return `
        <article class="expense-row">
          <div class="expense-date">${d.getMonth() + 1}/${d.getDate()}</div>
          <div>
            <div class="expense-name">${escapeHtml(item.name)}</div>
            <div class="expense-sub"><span class="category-pill">${item.category}</span>${item.memo ? ` ${escapeHtml(item.memo)}` : ""}</div>
          </div>
          <div>
            <div class="expense-amount">${yen(item.amount)}</div>
            <button class="danger-button" data-delete="${item.id}" type="button" aria-label="削除">削除</button>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderExpenses() {
  const total = state.expenses.reduce((sum, item) => sum + item.amount, 0);
  return `
    <p class="eyebrow">Expenses</p>
    <h1>支出一覧</h1>
    ${monthControls()}
    <div class="total">合計 ${yen(total)}</div>
    <label class="search">
      ${icons.search}
      <input id="searchInput" value="${escapeAttr(state.query)}" placeholder="支出名で検索" />
    </label>
    <div class="chips">
      ${["すべて", ...categories.slice(1, 6)]
        .map((cat) => `<button class="chip ${state.category === cat ? "active" : ""}" data-category="${cat}" type="button">${cat}</button>`)
        .join("")}
    </div>
    <div class="muted" style="font-weight:900;margin-bottom:14px;">${state.expenses.length}件を表示</div>
    <section class="expense-list">${renderExpenseRows()}</section>
    <button class="primary full" data-view-link="post" style="margin-top:16px;" type="button">${icons.plus}支出を入力</button>
  `;
}

function renderAnalytics() {
  const a = state.analytics;
  if (!a) return "";
  const rows = [
    ["手取り収入", yen(a.income)],
    ["通常支出", yen(a.normal_expense)],
    ["診断対象外支出", yen(a.excluded_expense)],
    ["総支出", yen(a.total_expense)],
    ["生活固定費", yen(a.fixed_expense), true],
    ["変動費", yen(a.variable_expense)],
    ["貯金額", yen(a.savings), true],
    ["投資額", yen(a.investment)],
    ["貯金率", `${a.savings_rate}%`],
    ["投資率", `${a.investment_rate}%`, true],
    ["残額", yen(a.balance), false, "balance"],
  ];
  return `
    <p class="eyebrow">Analytics</p>
    <h1>月次分析</h1>
    ${monthControls()}
    <section class="card">
      <h2 class="eyebrow">概要</h2>
      <div class="summary-list">
        ${rows
          .map(
            ([label, value, divider, klass]) => `
              <div class="summary-row ${klass || ""}"><span>${label}</span><strong>${value}</strong></div>
              ${divider ? '<div class="divider"></div>' : ""}
            `,
          )
          .join("")}
      </div>
    </section>
    <section class="card">
      <h2 class="eyebrow">カテゴリ別支出</h2>
      <div class="summary-list">
        ${
          a.by_category.length
            ? a.by_category.map(([label, value]) => `<div class="summary-row"><span>${label}</span><strong>${yen(value)}</strong></div>`).join("")
            : '<p class="muted">まだ支出がありません。</p>'
        }
      </div>
    </section>
  `;
}

function renderPost() {
  return `
    <h1>支出を入力</h1>
    <div class="mode-tabs">
      ${[
        ["manual", "手動"],
        ["text", "テキスト"],
        ["image", "画像"],
      ]
        .map(([mode, label]) => `<button class="mode-tab ${state.mode === mode ? "active" : ""}" data-mode="${mode}" type="button">${label}</button>`)
        .join("")}
    </div>
    <section class="card">
      ${state.mode === "manual" ? manualForm() : aiForm()}
    </section>
  `;
}

function manualForm(candidate = {}) {
  return `
    <form class="form" id="expenseForm">
      <label>日付<input name="date" type="date" value="${candidate.date || today()}" required /></label>
      <label>支出名<input name="name" placeholder="例: スーパー" value="${escapeAttr(candidate.name || "")}" required /></label>
      <label>カテゴリ
        <select name="category">${categories.map((cat) => `<option ${candidate.category === cat ? "selected" : ""}>${cat}</option>`).join("")}</select>
      </label>
      <label>金額（円）<input name="amount" type="number" inputmode="numeric" min="1" placeholder="例: 1500" value="${candidate.amount || ""}" required /></label>
      <label>メモ（任意）<textarea name="memo" placeholder="補足メモ">${escapeHtml(candidate.memo || "")}</textarea></label>
      <label class="switch-row">公開対象外<input class="switch" name="is_public_excluded" type="checkbox" /></label>
      <label class="switch-row">診断対象外<input class="switch" name="is_diagnosis_excluded" type="checkbox" /></label>
      <button class="primary full" type="submit">保存する</button>
    </form>
  `;
}

function aiForm() {
  const isImage = state.mode === "image";
  return `
    <form class="form" id="aiForm">
      ${
        isImage
          ? `
            <div class="upload-zone">
              <input id="cameraInput" name="cameraImage" type="file" accept="image/*" capture="environment" class="hidden-file" />
              <input id="fileInput" name="fileImage" type="file" accept="image/*" class="hidden-file" />
              <div class="upload-actions">
                <button class="upload-choice" data-pick-image="cameraInput" type="button">
                  <span class="tile-icon">${icons.image}</span>
                  <span>カメラで撮る</span>
                </button>
                <button class="upload-choice" data-pick-image="fileInput" type="button">
                  <span class="tile-icon">${icons.receipt}</span>
                  <span>ファイルから選ぶ</span>
                </button>
              </div>
              <p class="upload-hint" id="imageFileName">レシート・スクショ画像を選択してください</p>
            </div>
          `
          : `<label>支出テキスト<textarea name="text" placeholder="例: 5/22 コンビニで紅茶 150円"></textarea></label>`
      }
      <button class="primary full" data-ai-submit type="submit">AIで読み取る</button>
    </form>
    <div id="aiResult" class="ai-candidates"></div>
  `;
}

function renderSettings() {
  const p = state.profile;
  if (!p) return "";
  return `
    <section class="hero settings-hero">
      <p class="eyebrow" style="color:#a6e8bd;">Account</p>
      <h1 class="hero-title" style="margin-bottom:10px;">設定</h1>
      <p>プロフィール、通知、アカウント情報をここで管理します。</p>
    </section>
    <section class="card" style="margin-top:24px;">
      <div class="profile-card">
        <img class="avatar" src="/icon.png" alt="" />
        <div>
          <p class="eyebrow">Profile</p>
          <h2>${escapeHtml(p.nickname)}</h2>
          <p class="muted">プロフィール画像、年代、世帯、職業、月収を設定できます。</p>
        </div>
      </div>
      <div class="profile-meta">${p.age_group} / ${p.region} / ${p.household} / ${p.occupation}<br />月収 ${yen(p.income)}</div>
    </section>
    <section class="card">
      <p class="eyebrow">Settings</p>
      <h2>アカウント設定</h2>
      <button class="menu-tile" style="width:100%;min-height:82px;margin-top:12px;" type="button"><span class="tile-icon">${icons.gem}</span><span>Kakemiru Plus</span></button>
      <button class="menu-tile" style="width:100%;min-height:82px;margin-top:12px;" type="button"><span class="tile-icon">${icons.bell}</span><span>通知設定</span></button>
    </section>
  `;
}

async function render() {
  const view = el("#view");
  view.innerHTML = `<div class="card muted">読み込み中...</div>`;
  try {
    await refresh();
    view.innerHTML = {
      home: renderHome,
      expenses: renderExpenses,
      analytics: renderAnalytics,
      post: renderPost,
      settings: renderSettings,
    }[state.view]();
    bindViewEvents();
  } catch (error) {
    view.innerHTML = `<div class="card">${escapeHtml(error.message)}</div>`;
  }
}

function bindViewEvents() {
  document.querySelectorAll("[data-view-link]").forEach((button) => {
    button.addEventListener("click", () => setView(button.dataset.viewLink));
  });
  document.querySelectorAll("[data-month]").forEach((button) => {
    button.addEventListener("click", () => moveMonth(Number(button.dataset.month)));
  });
  document.querySelectorAll("[data-category]").forEach((button) => {
    button.addEventListener("click", () => {
      state.category = button.dataset.category;
      render();
    });
  });
  document.querySelectorAll("[data-delete]").forEach((button) => {
    button.addEventListener("click", async () => {
      await request(`/api/expenses/${button.dataset.delete}`, { method: "DELETE" });
      toast("削除しました");
      render();
    });
  });
  document.querySelectorAll("[data-mode]").forEach((button) => {
    button.addEventListener("click", () => {
      state.mode = button.dataset.mode;
      render();
    });
  });
  const searchInput = el("#searchInput");
  if (searchInput) {
    searchInput.addEventListener("input", debounce(() => {
      state.query = searchInput.value;
      render();
    }, 250));
  }
  const expenseForm = el("#expenseForm");
  if (expenseForm) expenseForm.addEventListener("submit", saveExpense);
  const aiForm = el("#aiForm");
  if (aiForm) aiForm.addEventListener("submit", parseAi);
  document.querySelectorAll("[data-pick-image]").forEach((button) => {
    button.addEventListener("click", () => el(`#${button.dataset.pickImage}`).click());
  });
  [el("#cameraInput"), el("#fileInput")].filter(Boolean).forEach((input) => {
    input.addEventListener("change", () => handleImageChoice(input));
  });
}

function handleImageChoice(chosenInput) {
  const otherInput = chosenInput.id === "cameraInput" ? el("#fileInput") : el("#cameraInput");
  if (otherInput) otherInput.value = "";
  const fileName = chosenInput.files?.[0]?.name;
  const label = el("#imageFileName");
  if (label) label.textContent = fileName ? `選択中: ${fileName}` : "レシート・スクショ画像を選択してください";
}

async function saveExpense(event) {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const payload = {
    date: data.get("date"),
    name: data.get("name"),
    category: data.get("category"),
    amount: Number(data.get("amount")),
    memo: data.get("memo") || "",
    source: "manual",
    is_public_excluded: data.get("is_public_excluded") === "on",
    is_diagnosis_excluded: data.get("is_diagnosis_excluded") === "on",
  };
  await request("/api/expenses", { method: "POST", body: JSON.stringify(payload) });
  toast("保存しました");
  state.view = "expenses";
  document.querySelectorAll(".tab").forEach((button) => button.classList.toggle("active", button.dataset.view === "expenses"));
  render();
}

async function parseAi(event) {
  event.preventDefault();
  const button = event.currentTarget.querySelector("[data-ai-submit]");
  button.disabled = true;
  button.textContent = "読み取り中...";
  const form = new FormData(event.currentTarget);
  const cameraFile = form.get("cameraImage");
  const fileImage = form.get("fileImage");
  const selectedImage = cameraFile?.size ? cameraFile : fileImage?.size ? fileImage : null;
  if (state.mode === "image") {
    form.delete("cameraImage");
    form.delete("fileImage");
    if (!selectedImage) {
      toast("カメラまたはファイルから画像を選んでください");
      button.disabled = false;
      button.textContent = "AIで読み取る";
      return;
    }
    form.append("image", selectedImage);
  }
  try {
    const result = await request("/api/ai/parse", { method: "POST", body: form });
    const target = el("#aiResult");
    target.innerHTML = result.candidates
      .map(
        (candidate, index) => `
          <div class="candidate">
            <strong>${escapeHtml(candidate.name)} ${yen(candidate.amount)}</strong>
            <span class="muted">${candidate.date} / ${candidate.category} ${candidate.memo ? `/ ${escapeHtml(candidate.memo)}` : ""}</span>
            <button class="ghost" data-save-candidate="${index}" type="button">この内容で保存</button>
          </div>
        `,
      )
      .join("");
    target.querySelectorAll("[data-save-candidate]").forEach((candidateButton) => {
      candidateButton.addEventListener("click", async () => {
        const candidate = result.candidates[Number(candidateButton.dataset.saveCandidate)];
        await request("/api/expenses", {
          method: "POST",
          body: JSON.stringify({ ...candidate, source: state.mode }),
        });
        toast("AI候補を保存しました");
        setView("expenses");
      });
    });
    if (result.confidence_note) toast(result.confidence_note);
  } catch (error) {
    toast(error.message);
  } finally {
    button.disabled = false;
    button.textContent = "AIで読み取る";
  }
}

function debounce(fn, wait) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char]);
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/`/g, "&#096;");
}

document.querySelectorAll(".tab").forEach((button) => button.addEventListener("click", () => setView(button.dataset.view)));

function updateDisplayMode() {
  const isStandalone = displayModeQuery.matches || window.navigator.standalone === true;
  document.documentElement.classList.toggle("is-pwa", isStandalone);
  document.documentElement.classList.toggle("is-web", !isStandalone);
}

displayModeQuery.addEventListener?.("change", updateDisplayMode);
updateDisplayMode();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}

render();
