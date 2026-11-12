import { supabase } from "./supabase.js";
import { RUTAS, cerrarSesion, iniciales } from "./sesion.js";
import { icono, pintarIconos } from "./iconos.js";
import { iniciarActividad } from "./privacidad.js";

const ENLACES = [
  { id: "inicio", texto: "Inicio", icono: "inicio", ruta: RUTAS.inicio },
  { id: "videos", texto: "Videos", icono: "videos", ruta: RUTAS.videos },
  { id: "chat", texto: "Chats", icono: "mensaje", ruta: RUTAS.chat, insignia: "mensajes" },
  { id: "comunidades", texto: "Comunidad", icono: "comunidad", ruta: RUTAS.comunidades },
  { id: "buscar", texto: "Buscar", icono: "buscar", ruta: RUTAS.buscar },
  { id: "notificaciones", texto: "Notificaciones", icono: "campana", ruta: RUTAS.notificaciones, escritorio: true, insignia: "notificaciones" },
  { id: "perfil", texto: "Perfil", icono: "perfil", ruta: RUTAS.perfil },
];

let temporizador = null;

export function montarMenu(perfil, activo) {
  document.querySelector(".menu-app")?.remove();
  document.body.classList.add("con-menu");

  const nav = document.createElement("nav");
  nav.className = "menu-app";
  nav.setAttribute("aria-label", "Menú principal");

  const marca = document.createElement("a");
  marca.className = "menu-marca";
  marca.href = RUTAS.inicio;
  marca.innerHTML = `<span class="logo">${icono("perfil", 20)}</span><strong>Conecta JA</strong>`;
  nav.appendChild(marca);

  const lista = document.createElement("ul");
  lista.className = "menu-lista";

  const esAdmin = perfil?.rol === "admin";
  if (esAdmin && activo === "administrador") activo = "inicio";
  marca.href = esAdmin ? RUTAS.administrador : RUTAS.inicio;

  ENLACES.forEach((e) => {
    const li = document.createElement("li");
    if (e.escritorio) li.className = "solo-escritorio";

    const a = document.createElement("a");
    a.href = e.id === "inicio" && esAdmin ? RUTAS.administrador : e.ruta;
    a.className = "menu-enlace" + (e.id === activo ? " activo" : "");
    if (e.id === activo) a.setAttribute("aria-current", "page");

    const caja = document.createElement("span");
    caja.className = "menu-icono";
    caja.innerHTML = icono(e.icono, 23);
    if (e.insignia) {
      const badge = document.createElement("span");
      badge.className = "insignia";
      badge.dataset.insignia = e.insignia;
      badge.hidden = true;
      caja.appendChild(badge);
    }

    if (e.id === "perfil" && perfil) {
      const foto = document.createElement("span");
      foto.className = "menu-avatar";
      if (perfil.avatar_url) {
        const img = document.createElement("img");
        img.src = perfil.avatar_url;
        img.alt = "";
        foto.appendChild(img);
      } else {
        foto.textContent = iniciales(perfil.nombre);
      }
      caja.innerHTML = "";
      caja.appendChild(foto);
    }

    const texto = document.createElement("span");
    texto.className = "menu-texto";
    texto.textContent = e.texto;

    a.append(caja, texto);
    li.appendChild(a);
    lista.appendChild(li);
  });

  nav.appendChild(lista);

  if (perfil) {
    const pie = document.createElement("div");
    pie.className = "menu-pie";

    const ajustes = document.createElement("a");
    ajustes.href = RUTAS.configuracion;
    ajustes.className = "menu-enlace menu-chico" + (activo === "configuracion" ? " activo" : "");
    ajustes.innerHTML = `<span class="menu-icono">${icono("ajustes", 20)}</span><span class="menu-texto">Configuración</span>`;

    const salir = document.createElement("button");
    salir.type = "button";
    salir.className = "menu-enlace menu-chico";
    salir.innerHTML = `<span class="menu-icono">${icono("salir", 20)}</span><span class="menu-texto">Cerrar sesión</span>`;
    salir.addEventListener("click", cerrarSesion);

    const tema = document.createElement("button");
    tema.type = "button";
    tema.className = "menu-enlace menu-chico";
    tema.dataset.botonTema = "";
    tema.addEventListener("click", alternarTema);

    pie.append(tema, ajustes, salir);
    nav.appendChild(pie);
  }

  document.body.appendChild(nav);
  pintarBotonesTema();
  observarTema();
  pintarIconos();

  if (perfil) {
    iniciarActividad();
    actualizarInsignia();
    clearInterval(temporizador);
    temporizador = setInterval(() => {
      if (document.visibilityState === "visible") actualizarInsignia();
    }, 60000);
  }
}

function pintarInsignia(nombre, total) {
  document.querySelectorAll(`[data-insignia="${nombre}"]`).forEach((el) => {
    el.textContent = total > 9 ? "9+" : String(total ?? 0);
    el.hidden = !total;
  });
}

export async function actualizarInsignia() {
  const [notificaciones, mensajes] = await Promise.all([
    supabase.from("notificaciones").select("id", { count: "exact", head: true }).eq("leida", false),
    supabase.rpc("mensajes_no_leidos"),
  ]);

  pintarInsignia("notificaciones", notificaciones.count);
  pintarInsignia("mensajes", mensajes.error ? 0 : Number(mensajes.data));
}

export function temaOscuro() {
  return document.documentElement.getAttribute("data-tema") === "oscuro";
}

export function modoTema() {
  try {
    const modo = localStorage.getItem("conectaja_tema");
    return ["claro", "oscuro", "auto"].includes(modo) ? modo : "claro";
  } catch {
    return "claro";
  }
}

export function cambiarTema(modo) {
  try { localStorage.setItem("conectaja_tema", modo); } catch {}
  if (window.conectaAplicarTema) {
    window.conectaAplicarTema();
  } else if (modo === "oscuro") {
    document.documentElement.setAttribute("data-tema", "oscuro");
  } else {
    document.documentElement.removeAttribute("data-tema");
  }
  pintarBotonesTema();
}

export function alternarTema() {
  cambiarTema(temaOscuro() ? "claro" : "oscuro");
}

let observandoTema = false;

function observarTema() {
  if (observandoTema) return;
  observandoTema = true;
  new MutationObserver(pintarBotonesTema).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-tema"],
  });
}

export function pintarBotonesTema() {
  const oscuro = temaOscuro();
  document.querySelectorAll("[data-boton-tema]").forEach((b) => {
    const texto = oscuro ? "Modo claro" : "Modo oscuro";
    b.setAttribute("aria-label", texto);
    b.innerHTML = b.classList.contains("menu-enlace")
      ? `<span class="menu-icono">${icono(oscuro ? "sol" : "luna", 20)}</span><span class="menu-texto">${texto}</span>`
      : icono(oscuro ? "sol" : "luna", 20);
  });
}
