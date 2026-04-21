interface User {
  name: string;
  email: string;
  password: string;
}

function showToast(msg: string, type: "success" | "error"): void {
  var existing = document.getElementById("toast");
  if (existing) existing.remove();
  var toast = document.createElement("div");
  toast.id = "toast";
  toast.className = "toast " + type;
  toast.textContent = msg;
  document.body.appendChild(toast);
  setTimeout(function () { toast.classList.add("show"); }, 10);
  setTimeout(function () {
    toast.classList.remove("show");
    setTimeout(function () { toast.remove(); }, 400);
  }, 3000);
}

function getEl<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

function showError(id: string, msg: string): void {
  var el = document.getElementById(id);
  if (el) { el.textContent = msg; el.style.display = "block"; }
}

function clearError(id: string): void {
  var el = document.getElementById(id);
  if (el) el.style.display = "none";
}

function togglePassword(inputId: string): void {
  var input = getEl<HTMLInputElement>(inputId);
  var btn = document.getElementById("toggle-" + inputId);
  if (input.type === "password") {
    input.type = "text";
    if (btn) btn.textContent = "🙈";
  } else {
    input.type = "password";
    if (btn) btn.textContent = "👁️";
  }
}

function signup(): void {
  clearError("signup-error");
  var name     = getEl<HTMLInputElement>("name").value.trim();
  var email    = getEl<HTMLInputElement>("email").value.trim();
  var password = getEl<HTMLInputElement>("password").value;

  if (!name)               { showError("signup-error", "Please enter your name."); return; }
  if (!email.includes("@")){ showError("signup-error", "Please enter a valid email."); return; }
  if (password.length < 8) { showError("signup-error", "Password must be at least 8 characters."); return; }
  if (localStorage.getItem("user_" + email)) { showError("signup-error", "Email already registered."); return; }

  var user: User = { name: name, email: email, password: password };
  localStorage.setItem("user_" + email, JSON.stringify(user));
  showToast("Account created successfully! Please log in.", "success");
  setTimeout(function () { window.location.href = "index.html"; }, 1800);
}

function login(): void {
  clearError("login-error");
  var email    = getEl<HTMLInputElement>("email").value.trim();
  var password = getEl<HTMLInputElement>("password").value;

  if (!email || !password) { showError("login-error", "Please fill in all fields."); return; }

  var saved = localStorage.getItem("user_" + email);
  if (!saved) { showError("login-error", "No account found with that email."); return; }

  var user: User = JSON.parse(saved);
  if (user.password !== password) { showError("login-error", "Incorrect password."); return; }

  localStorage.setItem("current_user", JSON.stringify(user));
  showToast("Welcome back, " + user.name + "!", "success");
  setTimeout(function () { window.location.href = "dashboard.html"; }, 1200);
}

function logout(): void {
  localStorage.removeItem("current_user");
  window.location.href = "index.html";
}

function requireAuth(): void {
  if (!localStorage.getItem("current_user")) {
    window.location.href = "index.html";
  }
}

function getCurrentUser(): User | null {
  var raw = localStorage.getItem("current_user");
  if (!raw) return null;
  return JSON.parse(raw) as User;
}