interface Transaction {
  id: number;
  name: string;
  category: string;
  date: string;
  amount: number;
  type: "income" | "expense";
  recurring: boolean;
}

interface Pot {
  id: number;
  name: string;
  target: number;
  saved: number;
  theme: string;
}

interface Budget {
  id: number;
  category: string;
  maxSpend: number;
  theme: string;
}

interface Bill {
  id: number;
  name: string;
  amount: number;
  dueDay: number;
  isPaid: boolean;
}

interface AppData {
  transactions: Transaction[];
  pots: Pot[];
  budgets: Budget[];
  bills: Bill[];
}

var THEMES: { name: string; color: string }[] = [
  { name: "Green",   color: "#2ea87e" },
  { name: "Yellow",  color: "#f2b01e" },
  { name: "Cyan",    color: "#3ecfcf" },
  { name: "Navy",    color: "#1a4a7a" },
  { name: "Red",     color: "#c0392b" },
  { name: "Purple",  color: "#7c5cbf" },
  { name: "Orange",  color: "#e07a2f" },
  { name: "Pink",    color: "#d66fa0" },
  { name: "Teal",    color: "#1a7a6e" },
  { name: "Brown",   color: "#8b6347" },
  { name: "Magenta", color: "#b03070" },
  { name: "Blue",    color: "#3578e5" },
];

var CATEGORIES: string[] = [
  "Entertainment", "Bills", "Dining Out", "Transportation",
  "Personal Care", "Education", "Lifestyle", "Shopping",
  "General", "Salary", "Savings", "Other"
];

var ITEMS_PER_PAGE = 10;
var appData: AppData = { transactions: [], pots: [], budgets: [], bills: [] };
var txPage = 1;
var txSearch = "";
var txSort = "latest";
var txFilter = "all";
var billSearch = "";
var billSort = "latest";
var selectedTheme = "";

function storageKey(): string {
  var raw = localStorage.getItem("current_user");
  if (!raw) return "data_guest";
  return "data_" + (JSON.parse(raw) as { email: string }).email;
}

function saveAppData(): void {
  localStorage.setItem(storageKey(), JSON.stringify(appData));
}

function loadAppData(): void {
  var raw = localStorage.getItem(storageKey());
  if (raw) appData = JSON.parse(raw) as AppData;
}

function fmt(n: number): string {
  return "$" + Math.abs(n).toFixed(2);
}

function fmtSigned(n: number, type: string): string {
  return (type === "income" ? "+" : "-") + fmt(n);
}

function setEl(id: string, text: string): void {
  var el = document.getElementById(id);
  if (el) el.textContent = text;
}

function setActiveNav(page: string): void {
  var links = document.querySelectorAll(".nav-link");
  for (var i = 0; i < links.length; i++) {
    var link = links[i] as HTMLElement;
    if (link.getAttribute("data-page") === page) {
      link.classList.add("active");
    } else {
      link.classList.remove("active");
    }
  }
}

function openModal(id: string): void {
  var el = document.getElementById(id);
  if (el) el.classList.add("open");
}

function closeModal(id: string): void {
  var el = document.getElementById(id);
  if (el) el.classList.remove("open");
}

document.addEventListener("click", function (e: MouseEvent) {
  var target = e.target as HTMLElement;
  if (target.classList.contains("modal-overlay")) {
    target.classList.remove("open");
  }
});

function showModalError(id: string, msg: string): void {
  var el = document.getElementById(id);
  if (el) { el.textContent = msg; el.style.display = "block"; }
}

function clearModalError(id: string): void {
  var el = document.getElementById(id);
  if (el) el.style.display = "none";
}

function renderSwatches(containerId: string, inputId: string): void {
  var container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = "";
  selectedTheme = "";
  for (var i = 0; i < THEMES.length; i++) {
    (function (theme: { name: string; color: string }) {
      var div = document.createElement("div");
      div.className = "swatch";
      div.style.background = theme.color;
      div.title = theme.name;
      div.onclick = function () {
        var all = container!.querySelectorAll(".swatch");
        for (var j = 0; j < all.length; j++) all[j].classList.remove("selected");
        div.classList.add("selected");
        selectedTheme = theme.color;
        var inp = document.getElementById(inputId) as HTMLInputElement;
        if (inp) inp.value = theme.color;
      };
      container!.appendChild(div);
    })(THEMES[i]);
  }
}

// ── OVERVIEW ──────────────────────────────────
function initOverview(): void {
  requireAuth();
  loadAppData();
  setActiveNav("overview");
  var user = getCurrentUser();
  var el = document.getElementById("user-greeting");
  if (el && user) el.textContent = "Hi, " + user.name;
  renderOverview();
}

function renderOverview(): void {
  var income = 0; var expense = 0;
  appData.transactions.forEach(function (t: Transaction) {
    if (t.type === "income") income += t.amount; else expense += t.amount;
  });
  setEl("ov-balance", fmt(income - expense));
  setEl("ov-income",  fmt(income));
  setEl("ov-expense", fmt(expense));
  renderPotsPreview();
  renderTxPreview();
  renderBudgetsPreview();
  renderBillsPreview();
}

function renderPotsPreview(): void {
  var wrap = document.getElementById("ov-pots");
  if (!wrap) return;
  wrap.innerHTML = "";
  var total = 0;
  appData.pots.forEach(function (p: Pot) { total += p.saved; });
  setEl("ov-pots-total", fmt(total));
  if (appData.pots.length === 0) { wrap.innerHTML = "<p class='no-data'>No pots yet.</p>"; return; }
  appData.pots.slice(0, 4).forEach(function (p: Pot) {
    var div = document.createElement("div");
    div.className = "pot-chip";
    div.innerHTML =
      "<div class='pot-chip-top'>" +
        "<div class='pot-dot' style='background:" + p.theme + "'></div>" +
        "<span class='pot-chip-label'>" + p.name + "</span>" +
      "</div>" +
      "<div class='pot-chip-amount'>" + fmt(p.saved) + "</div>";
    wrap.appendChild(div);
  });
}

function renderTxPreview(): void {
  var list = document.getElementById("ov-tx-list");
  if (!list) return;
  list.innerHTML = "";
  if (appData.transactions.length === 0) {
    list.innerHTML = "<li class='no-data' style='padding:8px 0'>No Data Provided</li>";
    return;
  }
  appData.transactions.slice(0, 5).forEach(function (t: Transaction) {
    var li = document.createElement("li");
    li.className = "tx-preview-item";
    li.innerHTML =
      "<div>" +
        "<div class='tx-preview-name'>" + t.name + "</div>" +
        "<div class='tx-preview-meta'>" + t.date + " · " + t.category + "</div>" +
      "</div>" +
      "<span class='tx-preview-amt " + t.type + "'>" + fmtSigned(t.amount, t.type) + "</span>";
    list.appendChild(li);
  });
}

function renderBudgetsPreview(): void {
  var wrap = document.getElementById("ov-budgets");
  if (!wrap) return;
  wrap.innerHTML = "";
  if (appData.budgets.length === 0) { wrap.innerHTML = "<p class='no-data'>No Data Provided.</p>"; return; }
  appData.budgets.slice(0, 4).forEach(function (b: Budget) {
    var spent = 0;
    appData.transactions.forEach(function (t: Transaction) {
      if (t.category === b.category && t.type === "expense") spent += t.amount;
    });
    var pct = b.maxSpend > 0 ? Math.min(100, (spent / b.maxSpend) * 100) : 0;
    var over = spent > b.maxSpend;
    var div = document.createElement("div");
    div.className = "budget-preview-item";
    div.innerHTML =
      "<div class='budget-row'>" +
        "<span class='budget-cat-name'>" + b.category + "</span>" +
        "<span class='budget-cat-amt" + (over ? " over" : "") + "'>" + fmt(spent) + " of " + fmt(b.maxSpend) + "</span>" +
      "</div>" +
      "<div class='progress-bar'>" +
        "<div class='progress-fill' style='width:" + pct + "%;background:" + b.theme + "'></div>" +
      "</div>";
    wrap.appendChild(div);
  });
}

function renderBillsPreview(): void {
  var paid = 0; var upcoming = 0; var dueSoon = 0;
  var today = new Date().getDate();
  appData.bills.forEach(function (b: Bill) {
    if (b.isPaid) { paid += b.amount; }
    else {
      upcoming += b.amount;
      if (b.dueDay >= today && b.dueDay - today <= 5) dueSoon += b.amount;
    }
  });
  setEl("ov-bills-paid",     fmt(paid));
  setEl("ov-bills-upcoming", fmt(upcoming));
  setEl("ov-bills-duesoon",  fmt(dueSoon));
}

// ── TRANSACTIONS ──────────────────────────────
function initTransactions(): void {
  requireAuth();
  loadAppData();
  setActiveNav("transactions");
  populateCategoryFilter();
  renderTransactions();
  var s = document.getElementById("tx-search") as HTMLInputElement;
  if (s) s.addEventListener("input", function () { txSearch = s.value.toLowerCase(); txPage = 1; renderTransactions(); });
  var sort = document.getElementById("tx-sort") as HTMLSelectElement;
  if (sort) sort.addEventListener("change", function () { txSort = sort.value; txPage = 1; renderTransactions(); });
  var filter = document.getElementById("tx-filter") as HTMLSelectElement;
  if (filter) filter.addEventListener("change", function () { txFilter = filter.value; txPage = 1; renderTransactions(); });
}

function populateCategoryFilter(): void {
  var sel = document.getElementById("tx-filter") as HTMLSelectElement;
  if (!sel) return;
  sel.innerHTML = "<option value='all'>All Transactions</option>";
  CATEGORIES.forEach(function (cat: string) {
    var opt = document.createElement("option");
    opt.value = cat; opt.textContent = cat;
    sel.appendChild(opt);
  });
}

function getFilteredTx(): Transaction[] {
  var list = appData.transactions.slice();
  if (txSearch) list = list.filter(function (t: Transaction) { return t.name.toLowerCase().indexOf(txSearch) !== -1; });
  if (txFilter !== "all") list = list.filter(function (t: Transaction) { return t.category === txFilter; });
  list.sort(function (a: Transaction, b: Transaction) {
    if (txSort === "latest")  return b.id - a.id;
    if (txSort === "oldest")  return a.id - b.id;
    if (txSort === "a-z")     return a.name.localeCompare(b.name);
    if (txSort === "z-a")     return b.name.localeCompare(a.name);
    if (txSort === "highest") return b.amount - a.amount;
    if (txSort === "lowest")  return a.amount - b.amount;
    return 0;
  });
  return list;
}

function renderTransactions(): void {
  var filtered = getFilteredTx();
  var pages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  if (txPage > pages) txPage = pages;
  var start = (txPage - 1) * ITEMS_PER_PAGE;
  var items = filtered.slice(start, start + ITEMS_PER_PAGE);
  var tbody = document.getElementById("tx-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";
  if (items.length === 0) {
    var empty = document.createElement("div");
    empty.className = "tx-no-results";
    empty.textContent = "No results.";
    tbody.appendChild(empty);
  } else {
    items.forEach(function (t: Transaction) {
      var row = document.createElement("div");
      row.className = "tx-table-row";
      row.innerHTML =
        "<div class='tx-row-name'>" + t.name + "</div>" +
        "<div class='tx-row-cat'>"  + t.category + "</div>" +
        "<div class='tx-row-date'>" + t.date + "</div>" +
        "<div class='tx-row-amt " + t.type + "'>" + fmtSigned(t.amount, t.type) + "</div>";
      tbody.appendChild(row);
    });
  }
  setEl("page-info", "Page " + txPage + " of " + pages);
  var prev = document.getElementById("btn-prev") as HTMLButtonElement;
  var next = document.getElementById("btn-next") as HTMLButtonElement;
  if (prev) prev.disabled = txPage <= 1;
  if (next) next.disabled = txPage >= pages;
}

function txPrevPage(): void { if (txPage > 1) { txPage--; renderTransactions(); } }
function txNextPage(): void {
  var pages = Math.max(1, Math.ceil(getFilteredTx().length / ITEMS_PER_PAGE));
  if (txPage < pages) { txPage++; renderTransactions(); }
}

function openAddTxModal(): void {
  clearModalError("tx-modal-error");
  (document.getElementById("tx-name")      as HTMLInputElement).value = "";
  (document.getElementById("tx-date")      as HTMLInputElement).value = "";
  (document.getElementById("tx-amount")    as HTMLInputElement).value = "";
  (document.getElementById("tx-recurring") as HTMLInputElement).checked = false;
  populateTxCategorySelect();
  updateTxNameCount();
  openModal("tx-modal");
}

function populateTxCategorySelect(): void {
  var sel = document.getElementById("tx-category") as HTMLSelectElement;
  if (!sel) return;
  sel.innerHTML = "<option value=''>Select a category</option>";
  CATEGORIES.forEach(function (cat: string) {
    var opt = document.createElement("option");
    opt.value = cat; opt.textContent = cat;
    sel.appendChild(opt);
  });
}

function updateTxNameCount(): void {
  var input = document.getElementById("tx-name") as HTMLInputElement;
  var count = document.getElementById("tx-name-count");
  if (input && count) count.textContent = (30 - input.value.length) + " characters left";
}

function submitTransaction(): void {
  clearModalError("tx-modal-error");
  var name      = (document.getElementById("tx-name")      as HTMLInputElement).value.trim();
  var date      = (document.getElementById("tx-date")      as HTMLInputElement).value;
  var category  = (document.getElementById("tx-category")  as HTMLSelectElement).value;
  var amountStr = (document.getElementById("tx-amount")    as HTMLInputElement).value;
  var recurring = (document.getElementById("tx-recurring") as HTMLInputElement).checked;

  if (!name)     { showModalError("tx-modal-error", "Please enter a transaction name."); return; }
  if (!date)     { showModalError("tx-modal-error", "Please pick a date."); return; }
  if (!category) { showModalError("tx-modal-error", "Please select a category."); return; }
  var amount = parseFloat(amountStr);
  if (isNaN(amount) || amount <= 0) { showModalError("tx-modal-error", "Please enter a valid amount."); return; }

  var type: "income" | "expense" = (category === "Salary" || category === "Savings") ? "income" : "expense";
  var tx: Transaction = { id: Date.now(), name: name, category: category, date: date, amount: amount, type: type, recurring: recurring };
  appData.transactions.unshift(tx);
  saveAppData();
  closeModal("tx-modal");
  renderTransactions();
}

// ── POTS ──────────────────────────────────────
function initPots(): void {
  requireAuth();
  loadAppData();
  setActiveNav("pots");
  renderPots();
}

function renderPots(): void {
  var grid = document.getElementById("pots-grid");
  if (!grid) return;
  grid.innerHTML = "";
  if (appData.pots.length === 0) { grid.innerHTML = "<p class='empty-state'>You don't have a pot account yet.</p>"; return; }
  appData.pots.forEach(function (p: Pot) {
    var pct = p.target > 0 ? Math.min(100, (p.saved / p.target) * 100) : 0;
    var card = document.createElement("div");
    card.className = "pot-card";
    card.innerHTML =
      "<div class='pot-card-top'>" +
        "<div class='pot-color-dot' style='background:" + p.theme + "'></div>" +
        "<span class='pot-card-name'>" + p.name + "</span>" +
      "</div>" +
      "<div class='pot-card-saved'>" + fmt(p.saved) + "</div>" +
      "<div class='pot-card-target'>Target: " + fmt(p.target) + "</div>" +
      "<div class='pot-progress-bar'>" +
        "<div class='pot-progress-fill' style='width:" + pct + "%;background:" + p.theme + "'></div>" +
      "</div>" +
      "<div class='pot-progress-pct'>" + Math.round(pct) + "%</div>";
    grid.appendChild(card);
  });
}

function openAddPotModal(): void {
  clearModalError("pot-modal-error");
  (document.getElementById("pot-name")   as HTMLInputElement).value = "";
  (document.getElementById("pot-target") as HTMLInputElement).value = "";
  (document.getElementById("pot-theme")  as HTMLInputElement).value = "";
  renderSwatches("pot-swatches", "pot-theme");
  updatePotNameCount();
  openModal("pot-modal");
}

function updatePotNameCount(): void {
  var input = document.getElementById("pot-name") as HTMLInputElement;
  var count = document.getElementById("pot-name-count");
  if (input && count) count.textContent = (30 - input.value.length) + " characters left";
}

function submitPot(): void {
  clearModalError("pot-modal-error");
  var name  = (document.getElementById("pot-name")   as HTMLInputElement).value.trim();
  var tStr  = (document.getElementById("pot-target") as HTMLInputElement).value;
  var theme = (document.getElementById("pot-theme")  as HTMLInputElement).value;

  if (!name)  { showModalError("pot-modal-error", "Please enter a pot name."); return; }
  if (!theme) { showModalError("pot-modal-error", "Please select a theme colour."); return; }
  var target = parseFloat(tStr);
  if (isNaN(target) || target <= 0) { showModalError("pot-modal-error", "Please enter a valid target amount."); return; }

  var pot: Pot = { id: Date.now(), name: name, target: target, saved: 0, theme: theme };
  appData.pots.push(pot);
  saveAppData();
  closeModal("pot-modal");
  renderPots();
}

// ── BUDGETS ───────────────────────────────────
function initBudgets(): void {
  requireAuth();
  loadAppData();
  setActiveNav("budgets");
  renderBudgets();
}

function renderBudgets(): void {
  var grid = document.getElementById("budgets-grid");
  if (!grid) return;
  grid.innerHTML = "";
  if (appData.budgets.length === 0) { grid.innerHTML = "<p class='empty-state'>You haven't created a budget yet.</p>"; return; }
  appData.budgets.forEach(function (b: Budget) {
    var spent = 0;
    appData.transactions.forEach(function (t: Transaction) {
      if (t.category === b.category && t.type === "expense") spent += t.amount;
    });
    var pct = b.maxSpend > 0 ? Math.min(100, (spent / b.maxSpend) * 100) : 0;
    var over = spent > b.maxSpend;
    var card = document.createElement("div");
    card.className = "budget-card";
    card.innerHTML =
      "<div class='budget-card-top'>" +
        "<div class='budget-color-bar' style='background:" + b.theme + "'></div>" +
        "<span class='budget-card-cat'>" + b.category + "</span>" +
      "</div>" +
      "<div class='budget-card-limit'>Maximum: " + fmt(b.maxSpend) + " / month</div>" +
      "<div class='budget-card-bar'>" +
        "<div class='budget-card-fill' style='width:" + pct + "%;background:" + b.theme + "'></div>" +
      "</div>" +
      "<div class='budget-card-numbers'>" +
        "<span class='" + (over ? "over" : "spent") + "'>" + fmt(spent) + " spent</span>" +
        "<span>" + fmt(Math.max(0, b.maxSpend - spent)) + " remaining</span>" +
      "</div>";
    grid.appendChild(card);
  });
}

function openAddBudgetModal(): void {
  clearModalError("budget-modal-error");
  (document.getElementById("budget-maxspend") as HTMLInputElement).value = "";
  (document.getElementById("budget-theme")    as HTMLInputElement).value = "";
  populateBudgetCategorySelect();
  renderSwatches("budget-swatches", "budget-theme");
  openModal("budget-modal");
}

function populateBudgetCategorySelect(): void {
  var sel = document.getElementById("budget-category") as HTMLSelectElement;
  if (!sel) return;
  sel.innerHTML = "<option value=''>Select a category</option>";
  CATEGORIES.forEach(function (cat: string) {
    var opt = document.createElement("option");
    opt.value = cat; opt.textContent = cat;
    sel.appendChild(opt);
  });
}

function submitBudget(): void {
  clearModalError("budget-modal-error");
  var category = (document.getElementById("budget-category") as HTMLSelectElement).value;
  var maxStr   = (document.getElementById("budget-maxspend") as HTMLInputElement).value;
  var theme    = (document.getElementById("budget-theme")    as HTMLInputElement).value;

  if (!category) { showModalError("budget-modal-error", "Please select a category."); return; }
  if (!theme)    { showModalError("budget-modal-error", "Please select a theme colour."); return; }
  var maxSpend = parseFloat(maxStr);
  if (isNaN(maxSpend) || maxSpend <= 0) { showModalError("budget-modal-error", "Please enter a valid maximum spend."); return; }

  var budget: Budget = { id: Date.now(), category: category, maxSpend: maxSpend, theme: theme };
  appData.budgets.push(budget);
  saveAppData();
  closeModal("budget-modal");
  renderBudgets();
}

// ── BILLS ─────────────────────────────────────
function initBills(): void {
  requireAuth();
  loadAppData();
  setActiveNav("bills");
  renderBills();
  var s = document.getElementById("bills-search") as HTMLInputElement;
  if (s) s.addEventListener("input", function () { billSearch = s.value.toLowerCase(); renderBills(); });
  var sort = document.getElementById("bills-sort") as HTMLSelectElement;
  if (sort) sort.addEventListener("change", function () { billSort = sort.value; renderBills(); });
}

function renderBills(): void {
  var list = appData.bills.slice();
  if (billSearch) list = list.filter(function (b: Bill) { return b.name.toLowerCase().indexOf(billSearch) !== -1; });
  list.sort(function (a: Bill, b: Bill) {
    if (billSort === "latest")  return b.id - a.id;
    if (billSort === "oldest")  return a.id - b.id;
    if (billSort === "a-z")     return a.name.localeCompare(b.name);
    if (billSort === "z-a")     return b.name.localeCompare(a.name);
    if (billSort === "highest") return b.amount - a.amount;
    if (billSort === "lowest")  return a.amount - b.amount;
    return 0;
  });

  var tbody = document.getElementById("bills-tbody");
  if (tbody) {
    tbody.innerHTML = "";
    if (list.length === 0) {
      var empty = document.createElement("div");
      empty.className = "tx-no-results";
      empty.textContent = "No results.";
      tbody.appendChild(empty);
    } else {
      list.forEach(function (b: Bill) {
        var row = document.createElement("div");
        row.className = "bills-table-row";
        row.innerHTML =
          "<div class='bill-row-name" + (b.isPaid ? " bill-row-paid" : "") + "'>" + b.name + "</div>" +
          "<div class='bill-row-due'>Day " + b.dueDay + " of month</div>" +
          "<div class='bill-row-amt" + (b.isPaid ? " paid-amt" : "") + "'>" + fmt(b.amount) + "</div>";
        tbody.appendChild(row);
      });
    }
  }

  var paid = 0; var upcoming = 0; var dueSoon = 0;
  var today = new Date().getDate();
  appData.bills.forEach(function (b: Bill) {
    if (b.isPaid) { paid += b.amount; }
    else { upcoming += b.amount; if (b.dueDay >= today && b.dueDay - today <= 5) dueSoon += b.amount; }
  });
  var total = appData.bills.reduce(function (s: number, b: Bill) { return s + b.amount; }, 0);
  setEl("bills-total-val",    fmt(total));
  setEl("bills-paid-val",     fmt(paid));
  setEl("bills-upcoming-val", fmt(upcoming));
  setEl("bills-duesoon-val",  fmt(dueSoon));
}

function openAddBillModal(): void {
  clearModalError("bill-modal-error");
  (document.getElementById("bill-name")   as HTMLInputElement).value = "";
  (document.getElementById("bill-amount") as HTMLInputElement).value = "";
  (document.getElementById("bill-due")    as HTMLInputElement).value = "";
  openModal("bill-modal");
}

function submitBill(): void {
  clearModalError("bill-modal-error");
  var name      = (document.getElementById("bill-name")   as HTMLInputElement).value.trim();
  var amountStr = (document.getElementById("bill-amount") as HTMLInputElement).value;
  var dueStr    = (document.getElementById("bill-due")    as HTMLInputElement).value;

  if (!name) { showModalError("bill-modal-error", "Please enter a bill name."); return; }
  var amount = parseFloat(amountStr);
  if (isNaN(amount) || amount <= 0) { showModalError("bill-modal-error", "Please enter a valid amount."); return; }
  var dueDay = parseInt(dueStr);
  if (isNaN(dueDay) || dueDay < 1 || dueDay > 31) { showModalError("bill-modal-error", "Please enter a due day (1–31)."); return; }

  var bill: Bill = { id: Date.now(), name: name, amount: amount, dueDay: dueDay, isPaid: false };
  appData.bills.push(bill);
  saveAppData();
  closeModal("bill-modal");
  renderBills();
}
