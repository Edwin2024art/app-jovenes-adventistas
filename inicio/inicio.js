import { supabase } from "../compartido/supabase.js";
import { protegerPagina, RUTAS } from "../compartido/sesion.js";
import { montarMenu } from "../compartido/menu.js";
import { icono } from "../compartido/iconos.js";
import { tiempoRelativo, versiculoDeRespaldo, hoyLocal } from "../compartido/contenido.js";
import { obtenerEventos, tarjetaEventoCompacta } from "../compartido/eventos.js";

const perfil = await protegerPagina();

if (perfil?.rol === "admin") {
  location.replace(RUTAS.administrador + (location.hash.startsWith("#noticia") ? "#noticias" : ""));
} else if (perfil) {
  montarMenu(perfil, "inicio");
  cargarVersiculo();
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

  async function cargarVersiculo() {
    const { data } = await supabase
      .from("versiculos")
      .select("texto, referencia")
      .lte("fecha", hoyLocal())
      .order("fecha", { ascending: false })
      .limit(1)
      .maybeSingle();

    const v = data ?? versiculoDeRespaldo();
    document.getElementById("versiculo-fecha").textContent = new Date().toLocaleDateString("es-DO", {
      weekday: "long",
      day: "numeric",
      month: "short",
    });
    document.getElementById("versiculo-texto").textContent = `“${v.texto}”`;
    document.getElementById("versiculo-referencia").textContent = v.referencia;
    document.getElementById("versiculo").hidden = false;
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
      lista.appendChild(estadoVacio("megafono", "No se pudieron cargar los anuncios", "Revisa tu conexión e intenta de nuevo."));
      return;
    }

    const fijadas = data.filter((n) => n.fijada);
    const normales = data.filter((n) => !n.fijada);

    document.getElementById("seccion-fijadas").hidden = !fijadas.length;
    fijadas.forEach((n) => listaFijadas.appendChild(tarjetaFijada(n)));

    if (!normales.length) {
      lista.appendChild(estadoVacio("megafono", "Todavía no hay anuncios", "Aquí vas a ver los avisos de la administración."));
    } else {
      normales.forEach((n) => lista.appendChild(filaAnuncio(n)));
    }

    const destino = location.hash.match(/^#noticia-(.+)$/);
    if (destino) {
      const el = document.getElementById(`noticia-${destino[1]}`);
      if (el) {
        if (el.classList.contains("anuncio")) abrirAnuncio(el, true);
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        el.classList.add("resaltada");
        setTimeout(() => el.classList.remove("resaltada"), 2500);
      }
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

    const p = document.createElement("p");
    p.className = "noticia-texto";
    p.textContent = n.contenido;

    cuerpo.append(meta, h3, p);
    art.appendChild(cuerpo);
    return art;
  }

  function filaAnuncio(n) {
    const item = document.createElement("article");
    item.className = "anuncio";
    item.id = `noticia-${n.id}`;

    const fila = document.createElement("button");
    fila.type = "button";
    fila.className = "anuncio-boton";
    fila.setAttribute("aria-expanded", "false");

    const contenidoFila = document.createElement("span");
    contenidoFila.className = "anuncio-fila";

    const fecha = new Date(n.creado_en);
    const caja = document.createElement("span");
    caja.className = "anuncio-fecha";
    const dia = document.createElement("strong");
    dia.textContent = fecha.getDate();
    const mes = document.createElement("span");
    mes.textContent = fecha.toLocaleDateString("es-DO", { month: "short" }).replace(".", "");
    caja.append(dia, mes);

    const info = document.createElement("span");
    info.className = "anuncio-info";
    const titulo = document.createElement("span");
    titulo.className = "anuncio-titulo";
    titulo.style.display = "block";
    titulo.textContent = n.titulo;
    const resumen = document.createElement("span");
    resumen.className = "anuncio-resumen";
    resumen.style.display = "block";
    resumen.textContent = n.contenido;
    info.append(titulo, resumen);

    const flecha = document.createElement("span");
    flecha.className = "anuncio-flecha";
    flecha.innerHTML = icono("abajo", 20);

    contenidoFila.append(caja, info, flecha);
    fila.appendChild(contenidoFila);

    const detalle = document.createElement("div");
    detalle.className = "anuncio-detalle";
    detalle.hidden = true;
    if (n.imagen_url) {
      const img = document.createElement("img");
      img.src = n.imagen_url;
      img.alt = "";
      img.loading = "lazy";
      detalle.appendChild(img);
    }
    const p = document.createElement("p");
    p.textContent = n.contenido;
    detalle.appendChild(p);

    fila.addEventListener("click", () => abrirAnuncio(item, detalle.hidden));

    item.append(fila, detalle);
    return item;
  }

  function abrirAnuncio(item, abrir) {
    const fila = item.querySelector("button");
    const detalle = item.querySelector(".anuncio-detalle");
    detalle.hidden = !abrir;
    fila.classList.toggle("abierto", abrir);
    fila.setAttribute("aria-expanded", String(abrir));
  }

  function estadoVacio(nombreIcono, titulo, texto) {
    const div = document.createElement("div");
    div.className = "vacio-estado";
    div.innerHTML = `<div class="vacio-icono">${icono(nombreIcono, 30)}</div>`;
    const h = document.createElement("h3");
    h.textContent = titulo;
    const p = document.createElement("p");
    p.textContent = texto;
    div.append(h, p);
    return div;
  }
}
