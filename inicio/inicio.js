import { supabase } from "../compartido/supabase.js";
import { protegerPagina } from "../compartido/sesion.js";
import { montarMenu } from "../compartido/menu.js";
import { icono } from "../compartido/iconos.js";
import { tiempoRelativo, versiculoDeRespaldo, hoyLocal } from "../compartido/contenido.js";

const perfil = await protegerPagina();

if (perfil) {
  montarMenu(perfil, "inicio");

  const hora = new Date().getHours();
  const saludo = hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches";
  document.getElementById("saludo").textContent = `${saludo}, ${perfil.nombre.split(" ")[0]} 👋`;
  document.getElementById("fecha-hoy").textContent = new Date().toLocaleDateString("es-DO", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  document.getElementById("btn-publicar-noticia").hidden = perfil.rol !== "admin";

  cargarVersiculo();
  cargarNoticias();

  async function cargarVersiculo() {
    const { data } = await supabase
      .from("versiculos")
      .select("texto, referencia")
      .lte("fecha", hoyLocal())
      .order("fecha", { ascending: false })
      .limit(1)
      .maybeSingle();

    const v = data ?? versiculoDeRespaldo();
    document.getElementById("versiculo-texto").textContent = v.texto;
    document.getElementById("versiculo-referencia").textContent = v.referencia;
    document.getElementById("versiculo-crear").href =
      `../crear/?tipo=versiculo&texto=${encodeURIComponent(v.texto)}&ref=${encodeURIComponent(v.referencia)}`;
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
      lista.appendChild(estadoVacio("megafono", "No se pudieron cargar las noticias", "Revisa tu conexión e intenta de nuevo."));
      return;
    }

    const fijadas = data.filter((n) => n.fijada);
    const normales = data.filter((n) => !n.fijada);

    document.getElementById("seccion-fijadas").hidden = !fijadas.length;
    fijadas.forEach((n) => listaFijadas.appendChild(tarjetaNoticia(n)));

    if (!normales.length) {
      lista.appendChild(estadoVacio("megafono", "Todavía no hay noticias", "Aquí vas a ver los anuncios y avisos importantes de la administración."));
    } else {
      normales.forEach((n) => lista.appendChild(tarjetaNoticia(n)));
    }

    const destino = location.hash.match(/^#noticia-(.+)$/);
    if (destino) {
      const el = document.getElementById(`noticia-${destino[1]}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        el.classList.add("resaltada");
        setTimeout(() => el.classList.remove("resaltada"), 2500);
      }
    }
  }

  function tarjetaNoticia(n) {
    const art = document.createElement("article");
    art.className = "noticia" + (n.fijada ? " fijada" : "");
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
    meta.innerHTML = `<span class="noticia-autor"><span class="logo">${icono("usuarios", 13)}</span>Conecta JA</span><span>·</span>`;
    const fecha = document.createElement("span");
    fecha.textContent = tiempoRelativo(n.creado_en);
    meta.appendChild(fecha);
    if (n.fijada) {
      const et = document.createElement("span");
      et.className = "etiqueta etiqueta-dorada";
      et.innerHTML = `${icono("pin", 12)}Fijada`;
      meta.appendChild(et);
    }

    const h3 = document.createElement("h3");
    h3.textContent = n.titulo;

    const p = document.createElement("p");
    p.className = "noticia-texto";
    p.textContent = n.contenido;

    cuerpo.append(meta, h3, p);
    art.appendChild(cuerpo);
    return art;
  }

  function estadoVacio(nombreIcono, titulo, texto) {
    const div = document.createElement("div");
    div.className = "vacio-estado tarjeta";
    div.innerHTML = `<div class="vacio-icono">${icono(nombreIcono, 30)}</div>`;
    const h = document.createElement("h3");
    h.textContent = titulo;
    const p = document.createElement("p");
    p.textContent = texto;
    div.append(h, p);
    return div;
  }
}
