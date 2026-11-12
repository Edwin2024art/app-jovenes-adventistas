import { supabase } from "../compartido/supabase.js";
import { protegerPagina, RUTAS } from "../compartido/sesion.js";
import { montarMenu } from "../compartido/menu.js";
import { icono } from "../compartido/iconos.js";
import {
  tiempoRelativo,
  dialogo,
  crearAvatar,
  obtenerPerfilUsuario,
  obtenerFeed,
  cambiarSeguir,
  numeroCorto,
  nota,
} from "../compartido/contenido.js";
import { obtenerEventos, tarjetaEventoCompacta, cajaFecha } from "../compartido/eventos.js";

const perfil = await protegerPagina();

if (perfil?.rol === "admin") {
  location.replace(RUTAS.administrador + (location.hash.startsWith("#noticia") ? "#noticias" : ""));
} else if (perfil) {
  montarMenu(perfil, "inicio");
  cargarNoticias();
  cargarEventos();

  if (matchMedia("(min-width: 1100px)").matches) {
    cargarLateral();
  } else {
    const consulta = matchMedia("(min-width: 1100px)");
    consulta.addEventListener("change", function alCambiar(e) {
      if (!e.matches) return;
      consulta.removeEventListener("change", alCambiar);
      cargarLateral();
    });
  }

  async function cargarEventos() {
    let eventos = [];
    try {
      eventos = await obtenerEventos({ cuando: "proximos", limite: 8 });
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

  function miniatura(n) {
    const img = document.createElement("img");
    img.className = "miniatura";
    img.src = n.imagen_url;
    img.alt = "";
    img.loading = "lazy";
    return img;
  }

  function resumen(n) {
    const p = document.createElement("span");
    p.className = "resumen";
    p.textContent = n.contenido.replace(/\s+/g, " ").trim();
    const mas = document.createElement("span");
    mas.className = "leer-mas";
    mas.textContent = "Leer más";
    return [p, mas];
  }

  function tarjetaFijada(n) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "noticia";
    b.id = `noticia-${n.id}`;
    b.addEventListener("click", () => abrirAnuncio(n));

    const fila = document.createElement("span");
    fila.className = "noticia-fila";

    const cuerpo = document.createElement("span");
    cuerpo.className = "noticia-cuerpo";

    const meta = document.createElement("span");
    meta.className = "noticia-meta";
    meta.textContent = `Administración · ${tiempoRelativo(n.creado_en)}`;

    const titulo = document.createElement("span");
    titulo.className = "noticia-titulo";
    titulo.textContent = n.titulo;

    cuerpo.append(meta, titulo, ...resumen(n));
    fila.appendChild(cuerpo);
    if (n.imagen_url) fila.appendChild(miniatura(n));
    b.appendChild(fila);
    return b;
  }

  function filaAnuncio(n) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "anuncio";
    b.id = `noticia-${n.id}`;
    b.addEventListener("click", () => abrirAnuncio(n));

    const info = document.createElement("span");
    info.className = "anuncio-info";
    const titulo = document.createElement("span");
    titulo.className = "anuncio-titulo";
    titulo.textContent = n.titulo;
    info.append(titulo, ...resumen(n));

    b.append(cajaFecha(n.creado_en), info);
    if (n.imagen_url) b.appendChild(miniatura(n));
    return b;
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

  async function cargarLateral() {
    document.getElementById("mini-avatar").appendChild(crearAvatar(perfil));
    document.getElementById("mini-nombre").textContent = perfil.nombre;
    document.getElementById("mini-usuario").textContent = "@" + perfil.usuario;

    obtenerPerfilUsuario(perfil.id)
      .then((d) => {
        if (!d) return;
        document.getElementById("mini-seguidores").textContent = numeroCorto(Number(d.total_seguidores));
        document.getElementById("mini-siguiendo").textContent = numeroCorto(Number(d.total_siguiendo));
      })
      .catch(() => {});

    cargarMiniVideos();
    cargarSugerencias();
  }

  async function cargarMiniVideos() {
    let lista = [];
    try {
      lista = await obtenerFeed({ limite: 6 });
    } catch {
      return;
    }
    if (!lista.length) return;

    const caja = document.getElementById("lista-videos");
    lista.forEach((p) => {
      const a = document.createElement("a");
      a.className = "mini-video";
      a.href = `${RUTAS.videos}?autor=${encodeURIComponent(p.autor_id)}&p=${encodeURIComponent(p.id)}`;
      a.setAttribute("aria-label", `Publicación de @${p.autor_usuario}`);
      if (p.tipo === "video") {
        const v = document.createElement("video");
        v.src = p.archivo_url + "#t=0.5";
        v.muted = true;
        v.playsInline = true;
        v.preload = "metadata";
        a.appendChild(v);
        a.insertAdjacentHTML("beforeend", icono("play", 16));
      } else {
        const img = document.createElement("img");
        img.src = p.archivo_url;
        img.alt = "";
        img.loading = "lazy";
        a.appendChild(img);
      }
      caja.appendChild(a);
    });
    document.getElementById("lateral-videos").hidden = false;
  }

  async function cargarSugerencias() {
    const [sigo, gente] = await Promise.all([
      supabase.from("seguidores").select("seguido_id").eq("seguidor_id", perfil.id),
      supabase.from("perfiles").select("id, nombre, usuario").neq("id", perfil.id).order("creado_en", { ascending: false }).limit(30),
    ]);
    if (gente.error) return;

    const yaSigo = new Set((sigo.data ?? []).map((f) => f.seguido_id));
    const lista = (gente.data ?? []).filter((p) => p.id !== perfil.id && !yaSigo.has(p.id)).slice(0, 4);
    if (!lista.length) return;

    const ul = document.getElementById("lista-sugerencias");
    lista.forEach((p) => {
      const li = document.createElement("li");
      li.className = "sugerencia";

      const a = document.createElement("a");
      a.className = "sugerencia-enlace";
      a.href = `${RUTAS.perfil}?u=${encodeURIComponent(p.id)}`;
      const info = document.createElement("span");
      info.className = "sugerencia-info";
      const n = document.createElement("strong");
      n.textContent = p.nombre;
      const u = document.createElement("span");
      u.textContent = "@" + p.usuario;
      info.append(n, u);
      a.append(crearAvatar({ nombre: p.nombre }), info);

      const b = document.createElement("button");
      b.type = "button";
      b.className = "boton boton-pequeno";
      b.textContent = "Seguir";
      let siguiendo = false;
      b.addEventListener("click", async () => {
        siguiendo = !siguiendo;
        b.textContent = siguiendo ? "Siguiendo" : "Seguir";
        b.classList.toggle("siguiendo", siguiendo);
        try {
          await cambiarSeguir(p.id, perfil.id, siguiendo);
        } catch {
          siguiendo = !siguiendo;
          b.textContent = siguiendo ? "Siguiendo" : "Seguir";
          b.classList.toggle("siguiendo", siguiendo);
          nota("No se pudo completar. Intenta de nuevo.", "error");
        }
      });

      li.append(a, b);
      ul.appendChild(li);
    });
    document.getElementById("lateral-sugerencias").hidden = false;
  }
}
