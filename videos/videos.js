import { protegerPagina, RUTAS } from "../compartido/sesion.js";
import { montarMenu } from "../compartido/menu.js";
import { icono } from "../compartido/iconos.js";
import {
  obtenerFeed,
  cambiarMeGusta,
  cambiarSeguir,
  eliminarPublicacion,
  abrirReporte,
  compartirEnlace,
  crearAvatar,
  numeroCorto,
  tiempoRelativo,
  dialogo,
  nota,
} from "../compartido/contenido.js";

const perfil = await protegerPagina();

if (perfil) {
  montarMenu(perfil, "videos");

  const params = new URLSearchParams(location.search);
  const autor = params.get("autor");
  const inicialId = params.get("p");

  const feed = document.getElementById("feed");
  const pestanas = document.getElementById("feed-pestanas");
  const titulo = document.getElementById("feed-titulo");
  const volver = document.getElementById("feed-volver");
  const botonSonido = document.getElementById("boton-sonido");

  let modo = "para_ti";
  let cursor = null;
  let cargando = false;
  let sinMas = false;
  let silenciado = leerSonido();
  let actual = null;
  const publicaciones = new Map();

  const observador = new IntersectionObserver(
    (entradas) => {
      entradas.forEach((e) => {
        if (e.isIntersecting) activar(e.target);
      });
    },
    { root: feed, threshold: 0.6 }
  );

  pintarSonido();

  if (autor) {
    pestanas.hidden = true;
    volver.hidden = false;
    volver.href = `${RUTAS.perfil}?u=${encodeURIComponent(autor)}`;
    titulo.hidden = false;
  }

  pestanas.addEventListener("click", (e) => {
    const b = e.target.closest("[data-modo]");
    if (!b || b.dataset.modo === modo) return;
    modo = b.dataset.modo;
    pestanas.querySelectorAll("[data-modo]").forEach((x) => x.classList.toggle("activa", x === b));
    reiniciar();
  });

  botonSonido.addEventListener("click", () => {
    silenciado = !silenciado;
    try { sessionStorage.setItem("conectaja_sonido", silenciado ? "0" : "1"); } catch {}
    pintarSonido();
    feed.querySelectorAll("video").forEach((v) => (v.muted = silenciado));
    if (actual) reproducir(actual);
  });

  document.getElementById("ir-arriba").addEventListener("click", () => mover(-1));
  document.getElementById("ir-abajo").addEventListener("click", () => mover(1));

  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea, dialog")) return;
    if (e.key === "ArrowDown" || e.key === "j") { e.preventDefault(); mover(1); }
    if (e.key === "ArrowUp" || e.key === "k") { e.preventDefault(); mover(-1); }
    if (e.key === " " && actual) { e.preventDefault(); alternarPausa(actual); }
  });

  document.addEventListener("visibilitychange", () => {
    const v = actual?.querySelector("video");
    if (!v) return;
    if (document.hidden) v.pause();
    else if (!actual.classList.contains("pausado")) reproducir(actual);
  });

  await cargar();

  if (inicialId) {
    const destino = feed.querySelector(`[data-id="${CSS.escape(inicialId)}"]`);
    if (destino) feed.scrollTo({ top: destino.offsetTop, behavior: "instant" });
  }

  function leerSonido() {
    try { return sessionStorage.getItem("conectaja_sonido") !== "1"; } catch { return true; }
  }

  function pintarSonido() {
    botonSonido.innerHTML = icono(silenciado ? "silencio" : "sonido", 22);
    botonSonido.setAttribute("aria-label", silenciado ? "Activar sonido" : "Silenciar");
  }

  function reiniciar() {
    feed.querySelectorAll(".slide").forEach((s) => observador.unobserve(s));
    feed.innerHTML = "";
    publicaciones.clear();
    cursor = null;
    sinMas = false;
    actual = null;
    cargar();
  }

  async function cargar() {
    if (cargando || sinMas) return;
    cargando = true;

    const marcador = document.createElement("section");
    marcador.className = "slide slide-cargando";
    marcador.innerHTML = '<div class="cargador"></div>';
    feed.appendChild(marcador);

    let lote = [];
    try {
      lote = await obtenerFeed({ modo, autor, antes: cursor, limite: autor ? 30 : 8 });
    } catch {
      marcador.remove();
      cargando = false;
      if (!publicaciones.size) feed.appendChild(slideVacio("videos", "No se pudo cargar", "Revisa tu conexión e intenta de nuevo."));
      return;
    }

    marcador.remove();

    if (autor && lote[0]) titulo.textContent = "@" + lote[0].autor_usuario;

    if (lote.length < (autor ? 30 : 8)) sinMas = true;
    if (lote.length) cursor = lote[lote.length - 1].creado_en;

    lote.forEach((p) => {
      if (publicaciones.has(p.id)) return;
      publicaciones.set(p.id, p);
      const slide = crearSlide(p);
      feed.appendChild(slide);
      observador.observe(slide);
    });

    if (!publicaciones.size) {
      if (modo === "siguiendo") {
        feed.appendChild(slideVacio("usuarioMas", "Todavía no sigues a nadie", "Cuando sigas a otros jóvenes, sus videos y fotos van a salir aquí.", "Buscar jóvenes", RUTAS.buscar));
      } else {
        feed.appendChild(slideVacio("videos", "Todavía no hay publicaciones", "Sé el primero en compartir un video o un versículo con la comunidad.", "Publicar", RUTAS.crear));
      }
    }

    cargando = false;
  }

  function crearSlide(p) {
    const slide = document.createElement("section");
    slide.className = "slide";
    slide.dataset.id = p.id;

    const marco = document.createElement("div");
    marco.className = "slide-marco";

    const medio = document.createElement("div");
    medio.className = "slide-medio";

    if (p.tipo === "video") {
      const video = document.createElement("video");
      video.src = p.archivo_url;
      video.loop = true;
      video.muted = silenciado;
      video.playsInline = true;
      video.setAttribute("playsinline", "");
      video.preload = "metadata";
      medio.appendChild(video);
    } else {
      const fondo = document.createElement("img");
      fondo.className = "slide-fondo";
      fondo.src = p.archivo_url;
      fondo.alt = "";
      const img = document.createElement("img");
      img.className = "slide-foto";
      img.src = p.archivo_url;
      img.alt = p.texto ?? "Publicación";
      img.loading = "lazy";
      medio.append(fondo, img);
    }

    const sombra = document.createElement("div");
    sombra.className = "slide-sombra";

    const toque = document.createElement("div");
    toque.className = "slide-toque";
    let ultimoToque = 0;
    let temporizadorToque;
    toque.addEventListener("click", (e) => {
      const ahora = Date.now();
      if (ahora - ultimoToque < 300) {
        clearTimeout(temporizadorToque);
        ultimoToque = 0;
        corazonGrande(marco, e);
        if (!publicaciones.get(p.id).me_gusta_yo) alternarMeGusta(slide, p.id);
        return;
      }
      ultimoToque = ahora;
      temporizadorToque = setTimeout(() => {
        if (p.tipo === "video") alternarPausa(slide);
      }, 280);
    });

    const pausa = document.createElement("div");
    pausa.className = "slide-pausa";
    pausa.innerHTML = icono("play", 38);

    const info = document.createElement("div");
    info.className = "slide-info";
    const enlaceAutor = document.createElement("a");
    enlaceAutor.className = "slide-autor";
    enlaceAutor.href = `${RUTAS.perfil}?u=${encodeURIComponent(p.autor_id)}`;
    enlaceAutor.textContent = "@" + p.autor_usuario;
    const fecha = document.createElement("span");
    fecha.className = "slide-fecha";
    fecha.textContent = " · " + tiempoRelativo(p.creado_en);
    info.append(enlaceAutor, fecha);
    if (p.texto) {
      const texto = document.createElement("p");
      texto.className = "slide-texto";
      texto.textContent = p.texto;
      texto.addEventListener("click", () => texto.classList.toggle("abierto"));
      info.appendChild(texto);
    }

    const acciones = document.createElement("div");
    acciones.className = "slide-acciones";

    const caja = document.createElement("div");
    caja.className = "accion-perfil";
    const enlaceAvatar = document.createElement("a");
    enlaceAvatar.href = enlaceAutor.href;
    enlaceAvatar.setAttribute("aria-label", `Ver perfil de ${p.autor_nombre}`);
    enlaceAvatar.appendChild(crearAvatar({ nombre: p.autor_nombre, avatar_url: p.autor_avatar }));
    caja.appendChild(enlaceAvatar);
    if (p.autor_id !== perfil.id) {
      const seguir = document.createElement("button");
      seguir.type = "button";
      seguir.className = "boton-seguir";
      seguir.dataset.seguir = p.autor_id;
      pintarSeguir(seguir, p.lo_sigo);
      seguir.addEventListener("click", () => alternarSeguir(p.autor_id));
      caja.appendChild(seguir);
    }

    const meGusta = document.createElement("button");
    meGusta.type = "button";
    meGusta.className = "accion accion-me-gusta" + (p.me_gusta_yo ? " activo" : "");
    meGusta.setAttribute("aria-label", "Me gusta");
    meGusta.innerHTML = `${icono("corazon", 34)}<span>${numeroCorto(Number(p.total_me_gusta))}</span>`;
    meGusta.addEventListener("click", () => alternarMeGusta(slide, p.id));

    const compartir = document.createElement("button");
    compartir.type = "button";
    compartir.className = "accion";
    compartir.setAttribute("aria-label", "Compartir");
    compartir.innerHTML = `${icono("compartir", 30)}<span>Compartir</span>`;
    compartir.addEventListener("click", () => {
      const url = new URL(RUTAS.videos);
      url.searchParams.set("autor", p.autor_id);
      url.searchParams.set("p", p.id);
      compartirEnlace(url.href, p.texto || `Mira esta publicación de @${p.autor_usuario}`);
    });

    acciones.append(caja, meGusta, compartir);

    const puedeBorrar = p.autor_id === perfil.id || perfil.rol === "admin";
    if (p.autor_id !== perfil.id) {
      const reportar = document.createElement("button");
      reportar.type = "button";
      reportar.className = "accion";
      reportar.setAttribute("aria-label", "Reportar");
      reportar.innerHTML = `${icono("bandera", 28)}<span>Reportar</span>`;
      reportar.addEventListener("click", () => abrirReporte(p.id, perfil.id));
      acciones.appendChild(reportar);
    }
    if (puedeBorrar) {
      const borrar = document.createElement("button");
      borrar.type = "button";
      borrar.className = "accion";
      borrar.setAttribute("aria-label", "Eliminar");
      borrar.innerHTML = `${icono("basura", 28)}<span>Eliminar</span>`;
      borrar.addEventListener("click", () => borrarPublicacion(slide, p));
      acciones.appendChild(borrar);
    }

    marco.append(medio, sombra, toque, pausa, info, acciones);
    slide.appendChild(marco);
    return slide;
  }

  function slideVacio(nombreIcono, tituloTexto, texto, boton, ruta) {
    const s = document.createElement("section");
    s.className = "slide slide-vacio";
    s.innerHTML = `<div class="vacio-icono">${icono(nombreIcono, 34)}</div>`;
    const h = document.createElement("h2");
    h.textContent = tituloTexto;
    const p = document.createElement("p");
    p.textContent = texto;
    s.append(h, p);
    if (boton) {
      const a = document.createElement("a");
      a.className = "boton boton-dorado";
      a.href = ruta;
      a.textContent = boton;
      s.appendChild(a);
    }
    return s;
  }

  function activar(slide) {
    if (actual === slide) return;
    if (actual) {
      const anterior = actual.querySelector("video");
      if (anterior) anterior.pause();
    }
    actual = slide;
    slide.classList.remove("pausado");
    reproducir(slide);

    const siguiente = slide.nextElementSibling?.querySelector("video");
    if (siguiente) siguiente.preload = "auto";

    const slides = [...feed.querySelectorAll(".slide[data-id]")];
    if (slides.indexOf(slide) >= slides.length - 3) cargar();
  }

  function reproducir(slide) {
    const v = slide.querySelector("video");
    if (!v) return;
    v.muted = silenciado;
    v.play().catch(() => {
      v.muted = true;
      silenciado = true;
      pintarSonido();
      v.play().catch(() => slide.classList.add("pausado"));
    });
  }

  function alternarPausa(slide) {
    const v = slide.querySelector("video");
    if (!v) return;
    if (v.paused) {
      slide.classList.remove("pausado");
      reproducir(slide);
    } else {
      v.pause();
      slide.classList.add("pausado");
    }
  }

  function mover(direccion) {
    const slides = [...feed.querySelectorAll(".slide")];
    const i = Math.max(0, slides.indexOf(actual));
    const destino = slides[Math.min(slides.length - 1, Math.max(0, i + direccion))];
    if (destino) feed.scrollTo({ top: destino.offsetTop, behavior: "smooth" });
  }

  function corazonGrande(marco, e) {
    const rect = marco.getBoundingClientRect();
    const c = document.createElement("div");
    c.className = "corazon-grande";
    c.style.left = `${e.clientX - rect.left}px`;
    c.style.top = `${e.clientY - rect.top}px`;
    c.innerHTML = icono("corazon", 110);
    marco.appendChild(c);
    setTimeout(() => c.remove(), 900);
  }

  async function alternarMeGusta(slide, id) {
    const p = publicaciones.get(id);
    const boton = slide.querySelector(".accion-me-gusta");
    const activar = !p.me_gusta_yo;

    p.me_gusta_yo = activar;
    p.total_me_gusta = Number(p.total_me_gusta) + (activar ? 1 : -1);
    boton.classList.toggle("activo", activar);
    boton.querySelector("span").textContent = numeroCorto(p.total_me_gusta);

    try {
      await cambiarMeGusta(id, perfil.id, activar);
    } catch {
      p.me_gusta_yo = !activar;
      p.total_me_gusta = Number(p.total_me_gusta) + (activar ? -1 : 1);
      boton.classList.toggle("activo", !activar);
      boton.querySelector("span").textContent = numeroCorto(p.total_me_gusta);
      nota("No se pudo guardar tu me gusta.", "error");
    }
  }

  function pintarSeguir(boton, siguiendo) {
    boton.classList.toggle("siguiendo", siguiendo);
    boton.innerHTML = icono(siguiendo ? "check" : "crear", 15);
    boton.setAttribute("aria-label", siguiendo ? "Dejar de seguir" : "Seguir");
  }

  async function alternarSeguir(autorId) {
    const primero = [...publicaciones.values()].find((x) => x.autor_id === autorId);
    const activar = !primero.lo_sigo;

    const actualizar = (valor) => {
      publicaciones.forEach((x) => { if (x.autor_id === autorId) x.lo_sigo = valor; });
      feed.querySelectorAll(`[data-seguir="${CSS.escape(autorId)}"]`).forEach((b) => pintarSeguir(b, valor));
    };

    actualizar(activar);
    try {
      await cambiarSeguir(autorId, perfil.id, activar);
      nota(activar ? `Ahora sigues a @${primero.autor_usuario}` : `Dejaste de seguir a @${primero.autor_usuario}`);
    } catch {
      actualizar(!activar);
      nota("No se pudo completar. Intenta de nuevo.", "error");
    }
  }

  async function borrarPublicacion(slide, p) {
    const propia = p.autor_id === perfil.id;
    const ok = await dialogo({
      titulo: "¿Eliminar publicación?",
      mensaje: propia ? "Se va a borrar para siempre de tu perfil y del feed." : `Vas a eliminar la publicación de @${p.autor_usuario} como administrador.`,
      aceptar: "Eliminar",
      peligro: true,
    });
    if (!ok) return;

    try {
      await eliminarPublicacion(p);
    } catch {
      nota("No se pudo eliminar.", "error");
      return;
    }

    const siguiente = slide.nextElementSibling || slide.previousElementSibling;
    observador.unobserve(slide);
    slide.querySelector("video")?.pause();
    slide.remove();
    publicaciones.delete(p.id);
    actual = null;
    if (siguiente) feed.scrollTo({ top: siguiente.offsetTop });
    nota("Publicación eliminada.");
  }
}
