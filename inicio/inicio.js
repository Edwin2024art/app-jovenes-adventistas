import { supabase } from "../compartido/supabase.js";
import { protegerPagina, RUTAS } from "../compartido/sesion.js";
import { montarMenu } from "../compartido/menu.js";
import { icono } from "../compartido/iconos.js";
import { tiempoRelativo, dialogo } from "../compartido/contenido.js";
import { obtenerEventos, tarjetaEventoCompacta, cajaFecha } from "../compartido/eventos.js";

const LARGO_RESUMEN = 140;

const perfil = await protegerPagina();

if (perfil?.rol === "admin") {
  location.replace(RUTAS.administrador + (location.hash.startsWith("#noticia") ? "#noticias" : ""));
} else if (perfil) {
  montarMenu(perfil, "inicio");
  cargarNoticias();
  cargarEventos();

  async function cargarEventos() {
    let eventos = [];
    try {
      eventos = await obtenerEventos({ cuando: "proximos", limite: 6 });
    } catch {
      return;
    }
    if (!eventos.length) return;
    const fila = document.getElementById("lista-eventos");
    eventos.forEach((e) => fila.appendChild(tarjetaEventoCompacta(e)));
    document.getElementById("seccion-eventos").hidden = false;
  }

  async function cargarNoticias() {
    const lista = document.getElementById("lista-noticias");
    const listaFijadas = document.getElementById("lista-fijadas");

    const { data, error } = await supabase
      .from("noticias")
      .select("id, titulo, contenido, imagen_url, fijada, creado_en")
      .order("fijada", { ascending: false })
      .order("creado_en", { ascending: false })
      .limit(40);

    lista.innerHTML = "";

    if (error) {
      lista.appendChild(estadoVacio("No se pudieron cargar los anuncios", "Revisa tu conexión e intenta de nuevo."));
      return;
    }

    const fijadas = data.filter((n) => n.fijada);
    const normales = data.filter((n) => !n.fijada);

    document.getElementById("seccion-fijadas").hidden = !fijadas.length;
    fijadas.forEach((n) => listaFijadas.appendChild(tarjetaFijada(n)));

    if (!normales.length) {
      lista.appendChild(estadoVacio("Todavía no hay anuncios", "Aquí vas a ver los avisos de la administración."));
    } else {
      normales.forEach((n) => lista.appendChild(filaAnuncio(n)));
    }

    const destino = location.hash.match(/^#noticia-(.+)$/);
    if (destino) {
      const n = data.find((x) => x.id === destino[1]);
      const el = document.getElementById(`noticia-${destino[1]}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        el.classList.add("resaltada");
        setTimeout(() => el.classList.remove("resaltada"), 2500);
      }
      if (n) abrirAnuncio(n);
    }
  }

  function resumenYLeerMas(n, contenedor) {
    const p = document.createElement("p");
    p.className = "resumen";
    p.textContent = n.contenido.replace(/\s+/g, " ").trim();
    contenedor.appendChild(p);

    if (n.contenido.length > LARGO_RESUMEN || n.contenido.includes("\n") || (n.imagen_url && contenedor.classList.contains("anuncio-info"))) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "leer-mas";
      b.textContent = "Leer más";
      b.setAttribute("aria-label", `Leer más: ${n.titulo}`);
      b.addEventListener("click", () => abrirAnuncio(n));
      contenedor.appendChild(b);
    }
  }

  function tarjetaFijada(n) {
    const art = document.createElement("article");
    art.className = "noticia";
    art.id = `noticia-${n.id}`;

    if (n.imagen_url) {
      const img = document.createElement("img");
      img.className = "noticia-imagen";
      img.src = n.imagen_url;
      img.alt = "";
      img.loading = "lazy";
      art.appendChild(img);
    }

    const cuerpo = document.createElement("div");
    cuerpo.className = "noticia-cuerpo";

    const meta = document.createElement("div");
    meta.className = "noticia-meta";
    meta.textContent = `Administración · ${tiempoRelativo(n.creado_en)}`;

    const h3 = document.createElement("h3");
    h3.textContent = n.titulo;

    cuerpo.append(meta, h3);
    resumenYLeerMas(n, cuerpo);
    art.appendChild(cuerpo);
    return art;
  }

  function filaAnuncio(n) {
    const art = document.createElement("article");
    art.className = "anuncio";
    art.id = `noticia-${n.id}`;

    const info = document.createElement("div");
    info.className = "anuncio-info";
    const titulo = document.createElement("h3");
    titulo.className = "anuncio-titulo";
    titulo.textContent = n.titulo;
    info.appendChild(titulo);
    resumenYLeerMas(n, info);

    art.append(cajaFecha(n.creado_en), info);
    return art;
  }

  function abrirAnuncio(n) {
    const cont = document.createElement("div");
    cont.className = "anuncio-completo";

    const fecha = document.createElement("span");
    fecha.className = "anuncio-fecha-texto";
    fecha.textContent = `Administración · ${tiempoRelativo(n.creado_en)}`;
    cont.appendChild(fecha);

    if (n.imagen_url) {
      const img = document.createElement("img");
      img.src = n.imagen_url;
      img.alt = "";
      cont.appendChild(img);
    }

    const p = document.createElement("p");
    p.textContent = n.contenido;
    cont.appendChild(p);

    dialogo({ titulo: n.titulo, contenido: cont, aceptar: "Cerrar", cancelar: null });
  }

  function estadoVacio(titulo, texto) {
    const div = document.createElement("div");
    div.className = "vacio-estado";
    div.innerHTML = `<div class="vacio-icono">${icono("megafono", 30)}</div>`;
    const h = document.createElement("h3");
    h.textContent = titulo;
    const p = document.createElement("p");
    p.textContent = texto;
    div.append(h, p);
    return div;
  }
}
