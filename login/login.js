import { supabase } from "../compartido/supabase.js";
import { obtenerPerfil, rutaSegunRol, traducirError, RUTAS } from "../compartido/sesion.js";

const CONFIG = {
  maxAttempts: 5,
  lockSeconds: 30,
  minPassword: 8,
  redirectDelay: 1800,
  storage: {
    remember: "conectaja_remember_email",
    lock: "conectaja_lock_until",
    attempts: "conectaja_attempts",
  },
};

const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;
const esRecuperacion = new URLSearchParams(location.search).has("recuperar");

const store = {
  get(key, fallback = null) {
    try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); }
    catch { return fallback; }
  },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} },
  del(key) { try { localStorage.removeItem(key); } catch {} },
};

function toast(message, type = "ok", ms = 3800) {
  const el = document.createElement("div");
  el.className = "toast" + (type === "error" ? " is-error" : "");
  el.textContent = message;
  $("#toasts").appendChild(el);
  setTimeout(() => {
    el.classList.add("is-out");
    el.addEventListener("animationend", () => el.remove(), { once: true });
  }, ms);
}

function setError(input, message) {
  const field = input.closest(".field") || input.parentElement;
  const out = document.getElementById(`${input.id}-error`);
  field.classList.toggle("has-error", Boolean(message));
  field.classList.toggle("is-valid", !message && input.value.trim() !== "");
  if (out) out.textContent = message || "";
  input.setAttribute("aria-invalid", message ? "true" : "false");
  return !message;
}
const clearError = (input) => setError(input, "");

const validators = {
  email(input) {
    const v = input.value.trim();
    if (!v) return setError(input, "Ingresa tu correo electrónico.");
    if (!EMAIL_RE.test(v)) return setError(input, "El formato del correo no es válido.");
    return setError(input, "");
  },
  password(input) {
    if (!input.value) return setError(input, "Ingresa tu contraseña.");
    return setError(input, "");
  },
  name(input) {
    const v = input.value.trim();
    if (v.length < 2) return setError(input, "Ingresa tu nombre completo.");
    return setError(input, "");
  },
  username(input) {
    const v = input.value.trim().toLowerCase();
    if (!v) return setError(input, "Elige un nombre de usuario.");
    if (!USERNAME_RE.test(v)) return setError(input, "De 3 a 20 caracteres: letras, números, punto o guion bajo.");
    return setError(input, "");
  },
  newPassword(input) {
    const v = input.value;
    if (v.length < CONFIG.minPassword) return setError(input, `Mínimo ${CONFIG.minPassword} caracteres.`);
    if (!/[A-Z]/.test(v) || !/[a-z]/.test(v)) return setError(input, "Combina mayúsculas y minúsculas.");
    if (!/\d/.test(v)) return setError(input, "Incluye al menos un número.");
    return setError(input, "");
  },
  confirm(input, original) {
    if (!input.value) return setError(input, "Confirma tu contraseña.");
    if (input.value !== original.value) return setError(input, "Las contraseñas no coinciden.");
    return setError(input, "");
  },
};

const tabs = $(".tabs");
const card = $(".card");
const views = {
  login: $("#view-login"),
  register: $("#view-register"),
  forgot: $("#view-forgot"),
  reset: $("#view-reset"),
  success: $("#view-success"),
};

function showView(name) {
  Object.entries(views).forEach(([key, el]) => {
    const active = key === name;
    el.hidden = !active;
    el.classList.toggle("is-active", active);
  });
  const isTab = name === "login" || name === "register";
  tabs.classList.toggle("is-hidden", !isTab);
  if (isTab) {
    tabs.dataset.active = name;
    $$(".tabs__btn").forEach((b) => {
      const on = b.dataset.view === name;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", String(on));
    });
  }
  const firstInput = $("input:not([type=checkbox])", views[name]);
  if (firstInput && name !== "success") setTimeout(() => firstInput.focus({ preventScroll: true }), 60);
}

document.addEventListener("click", (e) => {
  const trigger = e.target.closest("[data-view]");
  if (trigger) { e.preventDefault(); showView(trigger.dataset.view); }
});

document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-toggle]");
  if (!btn) return;
  const input = document.getElementById(btn.dataset.toggle);
  const show = input.type === "password";
  input.type = show ? "text" : "password";
  btn.classList.toggle("is-on", show);
  btn.setAttribute("aria-label", show ? "Ocultar contraseña" : "Mostrar contraseña");
  input.focus();
});

const loginPass = $("#login-password");
const capsHint = $("#login-caps");
const checkCaps = (e) => {
  if (typeof e.getModifierState !== "function") return;
  capsHint.hidden = !e.getModifierState("CapsLock");
};
loginPass.addEventListener("keydown", checkCaps);
loginPass.addEventListener("keyup", checkCaps);
loginPass.addEventListener("blur", () => (capsHint.hidden = true));

const strengthEl = $("#strength");
const strengthText = $("#strength-text");
const regPass = $("#reg-password");
const labels = ["Usa mayúsculas, números y símbolos.", "Muy débil", "Débil", "Buena", "Excelente"];

function scorePassword(v) {
  if (!v) return 0;
  let s = 0;
  if (v.length >= CONFIG.minPassword) s++;
  if (/[A-Z]/.test(v) && /[a-z]/.test(v)) s++;
  if (/\d/.test(v)) s++;
  if (/[^A-Za-z0-9]/.test(v) || v.length >= 14) s++;
  return Math.max(1, s);
}
regPass.addEventListener("input", () => {
  const level = regPass.value ? scorePassword(regPass.value) : 0;
  strengthEl.dataset.level = level;
  strengthText.textContent = labels[level];
});

const regUsername = $("#reg-username");
regUsername.addEventListener("input", () => {
  regUsername.value = regUsername.value.toLowerCase().replace(/\s/g, "");
});

const bindBlur = (id, fn) => {
  const el = document.getElementById(id);
  el.addEventListener("blur", () => { if (el.value || el.closest(".field").classList.contains("has-error")) fn(el); });
  el.addEventListener("input", () => { if (el.closest(".field").classList.contains("has-error")) fn(el); });
};
bindBlur("login-email", validators.email);
bindBlur("login-password", validators.password);
bindBlur("reg-name", validators.name);
bindBlur("reg-username", validators.username);
bindBlur("reg-email", validators.email);
bindBlur("reg-password", validators.newPassword);
bindBlur("forgot-email", validators.email);
bindBlur("reset-password", validators.newPassword);
$("#reg-confirm").addEventListener("input", (e) => { if (e.target.value) validators.confirm(e.target, regPass); });
$("#reset-confirm").addEventListener("input", (e) => { if (e.target.value) validators.confirm(e.target, $("#reset-password")); });
$("#reg-terms").addEventListener("change", () => ($("#reg-terms-error").textContent = ""));

function setLoading(btn, loading, label) {
  btn.classList.toggle("is-loading", loading);
  btn.disabled = loading;
  if (label) $(".btn__label", btn).textContent = label;
}
function showAlert(id, msg) {
  const el = document.getElementById(id);
  el.textContent = msg || "";
  el.hidden = !msg;
}
function shakeCard() {
  card.classList.remove("shake");
  void card.offsetWidth;
  card.classList.add("shake");
}

const loginBtn = $("#login-submit");
let lockTimer = null;

function checkLock() {
  const until = store.get(CONFIG.storage.lock, 0);
  const remaining = Math.ceil((until - Date.now()) / 1000);
  if (remaining > 0) {
    loginBtn.disabled = true;
    $(".btn__label", loginBtn).textContent = `Bloqueado · ${remaining}s`;
    showAlert("login-alert", "Demasiados intentos fallidos. Espera un momento para volver a intentarlo.");
    clearTimeout(lockTimer);
    lockTimer = setTimeout(checkLock, 1000);
    return true;
  }
  if (until) {
    store.del(CONFIG.storage.lock);
    store.set(CONFIG.storage.attempts, 0);
    showAlert("login-alert", "");
  }
  loginBtn.disabled = false;
  $(".btn__label", loginBtn).textContent = "Iniciar sesión";
  return false;
}
function registerFailedAttempt() {
  const attempts = store.get(CONFIG.storage.attempts, 0) + 1;
  store.set(CONFIG.storage.attempts, attempts);
  if (attempts >= CONFIG.maxAttempts) {
    store.set(CONFIG.storage.lock, Date.now() + CONFIG.lockSeconds * 1000);
    checkLock();
    return 0;
  }
  return CONFIG.maxAttempts - attempts;
}

function showSuccess(title, text, redirectTo = null) {
  $("#success-title").textContent = title;
  $("#success-text").textContent = text;
  $("#success-bar").hidden = !redirectTo;
  $("#success-back").hidden = Boolean(redirectTo);
  showView("success");
  if (redirectTo) setTimeout(() => location.replace(redirectTo), CONFIG.redirectDelay);
}

$("#form-login").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (checkLock()) return;
  showAlert("login-alert", "");

  const email = $("#login-email");
  const pass = $("#login-password");
  const okEmail = validators.email(email);
  const okPass = validators.password(pass);
  if (!okEmail || !okPass) { shakeCard(); (okEmail ? pass : email).focus(); return; }

  setLoading(loginBtn, true, "Verificando…");

  const { error } = await supabase.auth.signInWithPassword({
    email: email.value.trim(),
    password: pass.value,
  });

  if (error) {
    setLoading(loginBtn, false, "Iniciar sesión");
    const credencialesMalas = error.message.toLowerCase().includes("invalid login credentials");
    const left = credencialesMalas ? registerFailedAttempt() : 1;
    if (left > 0) {
      const extra = credencialesMalas ? ` Te quedan ${left} intento${left === 1 ? "" : "s"}.` : "";
      showAlert("login-alert", traducirError(error.message) + extra);
    }
    shakeCard();
    pass.value = "";
    pass.focus();
    return;
  }

  const perfil = await obtenerPerfil();
  setLoading(loginBtn, false, "Iniciar sesión");

  if (!perfil) {
    await supabase.auth.signOut();
    showAlert("login-alert", "Tu cuenta no tiene perfil. Habla con el administrador.");
    shakeCard();
    return;
  }

  store.set(CONFIG.storage.attempts, 0);
  if ($("#remember").checked) store.set(CONFIG.storage.remember, email.value.trim());
  else store.del(CONFIG.storage.remember);

  const destino = perfil.rol === "admin" ? "Entrando al panel de administrador…" : "Acceso concedido. Entrando a tu comunidad…";
  showSuccess(`¡Hola, ${perfil.nombre.split(" ")[0]}!`, destino, rutaSegunRol(perfil.rol));
});

$("#form-register").addEventListener("submit", async (e) => {
  e.preventDefault();
  showAlert("register-alert", "");

  const name = $("#reg-name");
  const username = $("#reg-username");
  const email = $("#reg-email");
  const pass = $("#reg-password");
  const confirm = $("#reg-confirm");
  const terms = $("#reg-terms");

  const inputs = [name, username, email, pass, confirm];
  const results = [
    validators.name(name),
    validators.username(username),
    validators.email(email),
    validators.newPassword(pass),
    validators.confirm(confirm, pass),
  ];
  const okTerms = terms.checked;
  $("#reg-terms-error").textContent = okTerms ? "" : "Debes aceptar los términos para continuar.";

  if (!results.every(Boolean) || !okTerms) {
    shakeCard();
    const firstBad = inputs[results.findIndex((r) => !r)];
    if (firstBad) firstBad.focus();
    return;
  }

  const btn = $("#register-submit");
  setLoading(btn, true, "Creando cuenta…");

  const usuario = username.value.trim().toLowerCase();
  const { data: disponible, error: errorDisponible } = await supabase.rpc("usuario_disponible", {
    nombre_usuario: usuario,
  });

  if (errorDisponible) {
    setLoading(btn, false, "Crear cuenta");
    showAlert("register-alert", traducirError(errorDisponible.message));
    shakeCard();
    return;
  }

  if (!disponible) {
    setLoading(btn, false, "Crear cuenta");
    setError(username, "Ese nombre de usuario ya está en uso.");
    shakeCard();
    username.focus();
    return;
  }

  const nombre = name.value.trim();
  const { data, error } = await supabase.auth.signUp({
    email: email.value.trim().toLowerCase(),
    password: pass.value,
    options: {
      data: { nombre, usuario },
      emailRedirectTo: RUTAS.principal,
    },
  });

  setLoading(btn, false, "Crear cuenta");

  if (error) {
    showAlert("register-alert", traducirError(error.message));
    shakeCard();
    return;
  }

  $("#form-register").reset();
  strengthEl.dataset.level = 0;
  strengthText.textContent = labels[0];
  inputs.forEach(clearError);

  if (data.session) {
    showSuccess(`¡Cuenta creada, ${nombre.split(" ")[0]}!`, "Bienvenido a la comunidad. Redirigiendo…", RUTAS.inicio);
  } else {
    showSuccess(`¡Ya casi, ${nombre.split(" ")[0]}!`, "Te enviamos un correo para confirmar tu cuenta. Después de confirmarlo ya puedes iniciar sesión.");
  }
});

$("#form-forgot").addEventListener("submit", async (e) => {
  e.preventDefault();
  showAlert("forgot-alert", "");
  const email = $("#forgot-email");
  if (!validators.email(email)) { shakeCard(); email.focus(); return; }

  const btn = $("#forgot-submit");
  setLoading(btn, true, "Enviando…");

  const { error } = await supabase.auth.resetPasswordForEmail(email.value.trim(), {
    redirectTo: RUTAS.login + "?recuperar=1",
  });

  setLoading(btn, false, "Enviar enlace");

  if (error) {
    showAlert("forgot-alert", traducirError(error.message));
    shakeCard();
    return;
  }

  toast("Si el correo existe, recibirás un enlace en unos minutos.");
  email.value = "";
  clearError(email);
  showView("login");
});

$("#form-reset").addEventListener("submit", async (e) => {
  e.preventDefault();
  showAlert("reset-alert", "");

  const pass = $("#reset-password");
  const confirm = $("#reset-confirm");
  const okPass = validators.newPassword(pass);
  const okConfirm = validators.confirm(confirm, pass);
  if (!okPass || !okConfirm) { shakeCard(); (okPass ? confirm : pass).focus(); return; }

  const btn = $("#reset-submit");
  setLoading(btn, true, "Guardando…");

  const { error } = await supabase.auth.updateUser({ password: pass.value });

  setLoading(btn, false, "Guardar contraseña");

  if (error) {
    showAlert("reset-alert", traducirError(error.message));
    shakeCard();
    return;
  }

  history.replaceState(null, "", location.pathname);
  const perfil = await obtenerPerfil();
  showSuccess("¡Contraseña actualizada!", "Ya puedes usar tu nueva contraseña. Entrando…", perfil ? rutaSegunRol(perfil.rol) : null);
});

$$("[data-social]").forEach((b) =>
  b.addEventListener("click", () => toast(`El acceso con ${b.dataset.social} estará disponible muy pronto.`))
);

$("#year").textContent = new Date().getFullYear();
const remembered = store.get(CONFIG.storage.remember);
if (remembered) { $("#login-email").value = remembered; $("#remember").checked = true; }
checkLock();

if (esRecuperacion) {
  const { data: { session } } = await supabase.auth.getSession();
  if (session) {
    showView("reset");
  } else {
    history.replaceState(null, "", location.pathname);
    toast("El enlace de recuperación venció o ya se usó. Pide uno nuevo.", "error");
    showView("forgot");
  }
} else {
  const perfilActual = await obtenerPerfil();
  if (perfilActual) location.replace(rutaSegunRol(perfilActual.rol));
}
