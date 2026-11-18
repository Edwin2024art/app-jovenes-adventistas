import { supabase } from "../../compartido/supabase.js";
import { protegerPagina, RUTAS } from "../../compartido/sesion.js";
import { montarMenu } from "../../compartido/menu.js";
import { icono } from "../../compartido/iconos.js";
import { crearAvatar, dialogo, nota, tiempoRelativo, numeroCorto } from "../../compartido/contenido.js";
import {
  detalleComunidad,
  listarTemas,
  editarComunidad,
  eliminarComunidad,
  unirseComunidad,
  salirComunidad,
  listarSolicitudes,
  responderSolicitud,
  listarMiembros,
  expulsarMiembro,
  nombrarAdministrador,
  formularioComunidad,
  mensajeError,
  iconoComunidad,
  etiquetaAcceso,
  formatoDe,
  ACEPTA_ARCHIVOS,
} from "../../compartido/comunidades.js";

const $ = (id) => document.getElementById(id);
const parametros = new URLSearchParams(location.search);
const comunidadId = parametros.get("id");
const POR_PAGINA = 10;

const perfil = await protegerPagina();

if (perfil) {
  montarMenu(perfil, "comunidades");

  let comunidad = null;
  let participa = false;
  let cursor = null;
  let archivo = null;

  if (!comunidadId) {
    mostrarError("No encontramos esa comunidad.");
  } else {
    cargarDetalle().then(() => {
      if (parametros.get("ver") === "solicitudes" && comunidad?.puedo_gestionar) abrirSolicitudes();
    });
  }

  function mostrarError(texto) {
    $("cargando").hidden = true;
    $("portada").hidden = true;
    const caja = $("error");
    caja.hidden = false;
    caja.innerHTML = "";
    const div = document.createElement("div");
    div.className = "vacio-estado";
    div.innerHTML = `<div class="vacio-icono">${icono("comunidad", 30)}</div>`;
    const h = document.createElement("h3");
    h.textContent = texto;
    const a = document.createElement("a");
    a.className = "boton boton-secundario";
    a.href = RUTAS.comunidades;
    a.textContent = "Ver comunidades";
    div.append(h, a);
    caja.appendChild(div);
  }

  async function cargarDetalle() {
    try {
      comunidad = await detalleComunidad(comunidadId);
    } catch (e) {
      mostrarError(mensajeError(e, "No se pudo cargar la comunidad."));
      return;
    }
    if (!comunidad) {
      mostrarError("Esta comunidad no existe o ya fue eliminada.");
      return;
    }

    const yaParticipaba = participa;
    participa = comunidad.mi_estado === "admin" || comunidad.mi_estado === "miembro";
    $("cargando").hidden = true;
    pintarPortada();

    $("privada").hidden = comunidad.puedo_ver;
    $("muro").hidden = !comunidad.puedo_ver;
    $("publicar").hidden = !participa;

    if (comunidad.puedo_ver && (!$("lista").childElementCount || yaParticipaba !== participa)) {
      cursor = null;
      $("lista").innerHTML = "";
      cargarMuro();
    }
  }

  function pintarPortada() {
    document.title = `${comunidad.nombre} | Conecta JA`;
    $("titulo").textContent = comunidad.nombre;
    $("portada").hidden = false;
    $("portada-icono").replaceChildren(iconoComunidad(comunidad, 30));
    $("nombre").textContent = comunidad.nombre;

    const etiquetas = $("etiquetas");
    etiquetas.innerHTML = "";
    const tema = document.createElement("span");
    tema.className = "etiqueta etiqueta-verde";
    tema.textContent = comunidad.tema_nombre ?? "Comunidad";
    etiquetas.append(tema, etiquetaAcceso(comunidad.acceso));
    if (comunidad.mi_estado === "admin") {
      const e = document.createElement("span");
      e.className = "etiqueta etiqueta-dorada";
      e.textContent = "Administras";
      etiquetas.appendChild(e);
    }

    $("descripcion").textContent = comunidad.descripcion ?? "";
    $("descripcion").hidden = !comunidad.descripcion;

    const miembros = Number(comunidad.total_miembros);
    const publicaciones = Number(comunidad.total_publicaciones);
    $("total-miembros").textContent = numeroCorto(miembros);
    $("texto-miembros").textContent = miembros === 1 ? "miembro" : "miembros";
    $("total-publicaciones").textContent = numeroCorto(publicaciones);
    $("texto-publicaciones").textContent = publicaciones === 1 ? "publicación" : "publicaciones";

    pintarAcciones();

    $("gestion").hidden = !comunidad.puedo_gestionar;
    const pendientes = Number(comunidad.solicitudes_pendientes);
    $("num-solicitudes").hidden = !pendientes;
    $("num-solicitudes").textContent = pendientes;
    $("btn-solicitudes").hidden = comunidad.acceso !== "privada" && !pendientes;
  }

  function pintarAcciones() {
    const caja = $("acciones");
    caja.innerHTML = "";
    const b = document.createElement("button");
    b.type = "button";
    b.className = "boton boton-completo";

    if (participa) {
      b.className = "boton boton-secundario boton-completo";
      b.innerHTML = icono("salir", 18);
      b.append("Salir de la comunidad");
      b.addEventListener("click", async () => {
        const ok = await dialogo({
          titulo: "¿Salir de la comunidad?",
          mensaje: comunidad.acceso === "privada"
            ? "Para volver a entrar vas a tener que mandar otra solicitud."
            : "Puedes volver a unirte cuando quieras.",
          aceptar: "Salir",
          peligro: true,
        });
        if (ok) ejecutar(b, () => salirComunidad(comunidad.id), "Saliste de la comunidad.");
      });
    } else if (comunidad.mi_estado === "pendiente") {
      b.className = "boton boton-secundario boton-completo";
      b.innerHTML = icono("reloj", 18);
      b.append("Solicitud enviada · Cancelar");
      b.addEventListener("click", () => ejecutar(b, () => salirComunidad(comunidad.id), "Solicitud cancelada."));
    } else if (comunidad.acceso === "privada") {
      b.innerHTML = icono("usuarioMas", 18);
      b.append("Solicitar unirme");
      b.addEventListener("click", () =>
        ejecutar(b, () => unirseComunidad(comunidad.id), "Solicitud enviada. Te avisamos cuando te acepten.")
      );
    } else {
      b.innerHTML = icono("usuarioMas", 18);
      b.append("Unirme a la comunidad");
      b.addEventListener("click", () => ejecutar(b, () => unirseComunidad(comunidad.id), "¡Ya eres parte de la comunidad!"));
    }
    caja.appendChild(b);
  }

  async function ejecutar(boton, hacer, mensaje) {
    boton.disabled = true;
    try {
      await hacer();
      nota(mensaje);
      await cargarDetalle();
    } catch (e) {
      boton.disabled = false;
      nota(mensajeError(e), "error");
    }
  }

  $("btn-editar").addEventListener("click", async () => {
    let temas = [];
    try {
      temas = await listarTemas();
    } catch (e) {
      nota(mensajeError(e), "error");
      return;
    }
    const ok = await formularioComunidad({
      temas,
      inicial: comunidad,
      guardar: async (datos) => {
        await editarComunidad(comunidad.id, datos);
        return true;
      },
    });
    if (ok) {
      nota("Comunidad actualizada.");
      cargarDetalle();
    }
  });

  $("btn-eliminar").addEventListener("click", async () => {
    const ok = await dialogo({
      titulo: `¿Eliminar ${comunidad.nombre}?`,
      mensaje: "Se borran sus publicaciones, comentarios y archivos, y todos los miembros salen. No se puede deshacer.",
      aceptar: "Eliminar comunidad",
      peligro: true,
    });
    if (!ok) return;
    try {
      await eliminarComunidad(comunidad.id);
      location.href = `${RUTAS.comunidades}?vista=mias`;
    } catch (e) {
      nota(mensajeError(e), "error");
    }
  });

  $("btn-solicitudes").addEventListener("click", abrirSolicitudes);
  $("ver-miembros").addEventListener("click", abrirMiembros);

  function filaPersona(p, ...extras) {
    const li = document.createElement("li");
    li.className = "persona";
    const a = document.createElement("a");
    a.className = "persona-enlace";
    a.href = `${RUTAS.perfil}?u=${encodeURIComponent(p.usuario_id)}`;
    const info = document.createElement("span");
    info.className = "persona-info";
    const n = document.createElement("strong");
    n.textContent = p.nombre;
    const u = document.createElement("span");
    u.textContent = "@" + p.usuario;
    info.append(n, u);
    a.append(crearAvatar({ nombre: p.nombre, avatar_url: p.avatar_url }), info);
    li.appendChild(a);
    if (extras.length) {
      const acciones = document.createElement("span");
      acciones.className = "persona-acciones";
      acciones.append(...extras);
      li.appendChild(acciones);
    }
    return li;
  }

  function botonChico(texto, clase, alHacer) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `boton boton-pequeno ${clase}`;
    b.textContent = texto;
    b.addEventListener("click", async () => {
      b.disabled = true;
      try {
        await alHacer();
      } catch (e) {
        b.disabled = false;
        nota(mensajeError(e), "error");
      }
    });
    return b;
  }

  async function abrirSolicitudes() {
    const lista = document.createElement("ul");
    lista.className = "lista-personas";

    async function pintar() {
      lista.innerHTML = '<li class="cargador"></li>';
      let datos = [];
      try {
        datos = await listarSolicitudes(comunidad.id);
      } catch (e) {
        lista.innerHTML = "";
        lista.appendChild(textoVacio(mensajeError(e)));
        return;
      }
      lista.innerHTML = "";
      if (!datos.length) {
        lista.appendChild(textoVacio("No hay solicitudes pendientes."));
        return;
      }
      datos.forEach((s) => {
        lista.appendChild(
          filaPersona(
            s,
            botonChico("Rechazar", "boton-secundario", async () => {
              await responderSolicitud(comunidad.id, s.usuario_id, false);
              pintar();
            }),
            botonChico("Aceptar", "", async () => {
              await responderSolicitud(comunidad.id, s.usuario_id, true);
              nota(`${s.nombre} ya es parte de la comunidad.`);
              pintar();
            })
          )
        );
      });
    }

    pintar();
    await dialogo({ titulo: "Solicitudes para unirse", contenido: lista, aceptar: "Listo", cancelar: null });
    cargarDetalle();
  }

  async function abrirMiembros() {
    const lista = document.createElement("ul");
    lista.className = "lista-personas";

    async function pintar() {
      lista.innerHTML = '<li class="cargador"></li>';
      let datos = [];
      try {
        datos = await listarMiembros(comunidad.id);
      } catch (e) {
        lista.innerHTML = "";
        lista.appendChild(textoVacio(mensajeError(e, "Únete para ver quiénes son los miembros.")));
        return;
      }
      lista.innerHTML = "";
      if (!datos.length) {
        lista.appendChild(textoVacio("Esta comunidad todavía no tiene miembros."));
        return;
      }
      datos.forEach((m) => {
        const extras = [];
        if (m.rol === "admin") {
          const e = document.createElement("span");
          e.className = "etiqueta etiqueta-dorada";
          e.textContent = "Admin";
          extras.push(e);
        }
        if (comunidad.puedo_gestionar && m.usuario_id !== perfil.id) {
          if (m.rol !== "admin") {
            extras.push(
              botonChico("Hacer admin", "boton-secundario", async () => {
                await nombrarAdministrador(comunidad.id, m.usuario_id);
                nota(`${m.nombre} ahora también administra la comunidad.`);
                pintar();
              })
            );
          }
          if (m.rol !== "admin" || perfil.rol === "admin") {
            extras.push(
              botonChico("Expulsar", "boton-peligro", async () => {
                await expulsarMiembro(comunidad.id, m.usuario_id);
                nota(`${m.nombre} ya no es parte de la comunidad.`);
                pintar();
              })
            );
          }
        }
        lista.appendChild(filaPersona(m, ...extras));
      });
    }

    pintar();
    await dialogo({ titulo: "Miembros", contenido: lista, aceptar: "Cerrar", cancelar: null });
    cargarDetalle();
  }

  function textoVacio(texto) {
    const li = document.createElement("li");
    li.className = "lista-vacia";
    li.textContent = texto;
    return li;
  }

  const campoTexto = $("publicar-texto");
  const botonPublicar = $("publicar-boton");
  const inputArchivo = $("publicar-input");
  inputArchivo.accept = ACEPTA_ARCHIVOS;
  $("publicar-avatar").appendChild(crearAvatar(perfil));

  function actualizarPublicar() {
    const largo = campoTexto.value.length;
    $("publicar-contador").textContent = `${largo}/2000`;
    $("publicar-contador").hidden = largo < 1500;
    botonPublicar.disabled = !campoTexto.value.trim() && !archivo;
    campoTexto.style.height = "auto";
    campoTexto.style.height = Math.min(campoTexto.scrollHeight, 240) + "px";
  }

  campoTexto.addEventListener("input", actualizarPublicar);

  inputArchivo.addEventListener("change", () => {
    const f = inputArchivo.files[0];
    inputArchivo.value = "";
    if (!f) return;
    const formato = formatoDe(f);
    if (!formato) return errorPublicar("Ese tipo de archivo no se puede subir. Usa foto, video, audio, PDF o Word.");
    if (f.size > formato.limite * 1024 * 1024) return errorPublicar(`Ese archivo pesa más de ${formato.limite} MB.`);
    archivo = { file: f, ...formato };
    $("publicar-error").hidden = true;
    pintarArchivo();
    actualizarPublicar();
  });

  function errorPublicar(texto) {
    $("publicar-error").textContent = texto;
    $("publicar-error").hidden = false;
  }

  function pintarArchivo() {
    const caja = $("publicar-archivo");
    caja.innerHTML = "";
    caja.hidden = !archivo;
    if (!archivo) return;

    if (archivo.tipo === "foto") {
      const img = document.createElement("img");
      img.src = URL.createObjectURL(archivo.file);
      img.alt = "";
      caja.appendChild(img);
    } else {
      const ic = document.createElement("span");
      ic.className = "archivo-icono";
      ic.innerHTML = icono({ video: "videos", audio: "musica", documento: "documento" }[archivo.tipo], 20);
      caja.appendChild(ic);
    }
    const info = document.createElement("span");
    info.className = "archivo-info";
    const n = document.createElement("strong");
    n.textContent = archivo.file.name;
    const t = document.createElement("span");
    t.textContent = `${(archivo.file.size / 1024 / 1024).toFixed(1)} MB`;
    info.append(n, t);
    const quitar = document.createElement("button");
    quitar.type = "button";
    quitar.className = "boton-redondo archivo-quitar";
    quitar.setAttribute("aria-label", "Quitar archivo");
    quitar.innerHTML = icono("cerrar", 16);
    quitar.addEventListener("click", () => {
      archivo = null;
      pintarArchivo();
      actualizarPublicar();
    });
    caja.append(info, quitar);
  }

  $("publicar").addEventListener("submit", async (e) => {
    e.preventDefault();
    const texto = campoTexto.value.trim();
    if (!texto && !archivo) return;

    botonPublicar.disabled = true;
    botonPublicar.textContent = archivo ? "Subiendo..." : "Publicando...";
    $("publicar-error").hidden = true;

    let ruta = null;
    try {
      if (archivo) {
        const ext = archivo.file.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
        ruta = `${comunidad.id}/${perfil.id}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage
          .from("comunidades")
          .upload(ruta, archivo.file, { contentType: archivo.mime, upsert: false });
        if (error) throw error;
      }

      const { error } = await supabase.from("comunidad_publicaciones").insert({
        comunidad_id: comunidad.id,
        autor_id: perfil.id,
        tipo: archivo ? archivo.tipo : "texto",
        texto: texto || null,
        archivo_ruta: ruta,
        archivo_nombre: archivo ? archivo.file.name.slice(0, 120) : null,
      });
      if (error) {
        if (ruta) await supabase.storage.from("comunidades").remove([ruta]);
        throw error;
      }

      campoTexto.value = "";
      archivo = null;
      pintarArchivo();
      nota("Publicado en la comunidad.");
      cursor = null;
      $("lista").innerHTML = "";
      await cargarMuro();
      comunidad.total_publicaciones = Number(comunidad.total_publicaciones) + 1;
      pintarPortada();
    } catch (err) {
      errorPublicar(mensajeError(err, "No se pudo publicar. Intenta de nuevo."));
    } finally {
      botonPublicar.textContent = "Publicar";
      actualizarPublicar();
    }
  });

  $("mas").addEventListener("click", cargarMuro);

  async function cargarMuro() {
    const lista = $("lista");
    const mas = $("mas");
    mas.hidden = true;
    const cargador = document.createElement("div");
    cargador.className = "cargador";
    lista.appendChild(cargador);

    let datos = [];
    try {
      const { data, error } = await supabase.rpc("feed_comunidad", {
        p_comunidad: comunidad.id,
        p_antes: cursor,
        p_limite: POR_PAGINA,
      });
      if (error) throw error;
      datos = data ?? [];
    } catch (e) {
      cargador.remove();
      const p = document.createElement("p");
      p.className = "lista-vacia";
      p.textContent = mensajeError(e, "No se pudieron cargar las publicaciones.");
      lista.appendChild(p);
      return;
    }
    cargador.remove();

    if (!datos.length && !cursor) {
      const div = document.createElement("div");
      div.className = "vacio-estado muro-vacio";
      div.innerHTML = `<div class="vacio-icono">${icono("chispa", 28)}</div>`;
      const h = document.createElement("h3");
      h.textContent = "Todavía no hay publicaciones";
      const p = document.createElement("p");
      p.textContent = participa ? "Sé el primero en compartir algo." : "Únete para ser el primero en publicar.";
      div.append(h, p);
      lista.appendChild(div);
      return;
    }

    const rutas = datos.filter((p) => p.archivo_ruta && p.tipo !== "documento").map((p) => p.archivo_ruta);
    const urls = new Map();
    if (rutas.length) {
      const { data } = await supabase.storage.from("comunidades").createSignedUrls(rutas, 3600);
      (data ?? []).forEach((r) => r.signedUrl && urls.set(r.path, r.signedUrl));
    }

    datos.forEach((p) => lista.appendChild(tarjetaPublicacion(p, urls.get(p.archivo_ruta))));
    cursor = datos[datos.length - 1]?.creado_en ?? cursor;
    mas.hidden = datos.length < POR_PAGINA;
  }

  function cabeceraAutor(p) {
    const cab = document.createElement("div");
    cab.className = "pub-cabeza";
    const a = document.createElement("a");
    a.className = "pub-autor";
    a.href = `${RUTAS.perfil}?u=${encodeURIComponent(p.autor_id)}`;
    const info = document.createElement("span");
    info.className = "pub-autor-info";
    const n = document.createElement("strong");
    n.textContent = p.autor_nombre;
    const u = document.createElement("span");
    u.textContent = `@${p.autor_usuario} · ${tiempoRelativo(p.creado_en)}`;
    info.append(n, u);
    a.append(crearAvatar({ nombre: p.autor_nombre, avatar_url: p.autor_avatar }), info);
    cab.appendChild(a);
    return cab;
  }

  function tarjetaPublicacion(p, url) {
    const art = document.createElement("article");
    art.className = "pub";

    const cab = cabeceraAutor(p);
    if (p.puedo_borrar) {
      const borrar = document.createElement("button");
      borrar.type = "button";
      borrar.className = "boton-redondo pub-borrar";
      borrar.setAttribute("aria-label", "Eliminar publicación");
      borrar.innerHTML = icono("basura", 17);
      borrar.addEventListener("click", () => borrarPublicacion(p, art));
      cab.appendChild(borrar);
    }
    art.appendChild(cab);

    if (p.texto) {
      const t = document.createElement("p");
      t.className = "pub-texto";
      t.textContent = p.texto;
      art.appendChild(t);
    }

    const media = contenidoArchivo(p, url);
    if (media) art.appendChild(media);

    const pie = document.createElement("div");
    pie.className = "pub-pie";

    const gusta = document.createElement("button");
    gusta.type = "button";
    gusta.className = "pub-boton" + (p.me_gusta_mio ? " activo" : "");
    let total = Number(p.total_me_gusta);
    let mio = p.me_gusta_mio;
    const pintarGusta = () => {
      gusta.classList.toggle("activo", mio);
      gusta.setAttribute("aria-pressed", String(mio));
      gusta.innerHTML = icono("corazon", 19);
      gusta.append(total ? numeroCorto(total) : "Me gusta");
    };
    pintarGusta();
    gusta.addEventListener("click", async () => {
      if (!participa) return nota("Únete a la comunidad para reaccionar.");
      mio = !mio;
      total += mio ? 1 : -1;
      pintarGusta();
      const tabla = supabase.from("comunidad_publicacion_reacciones");
      const { error } = mio
        ? await tabla.insert({ publicacion_id: p.id, usuario_id: perfil.id })
        : await tabla.delete().eq("publicacion_id", p.id).eq("usuario_id", perfil.id);
      if (error && error.code !== "23505") {
        mio = !mio;
        total += mio ? 1 : -1;
        pintarGusta();
        nota(mensajeError(error), "error");
      }
    });

    const comentar = document.createElement("button");
    comentar.type = "button";
    comentar.className = "pub-boton";
    let totalComentarios = Number(p.total_comentarios);
    const pintarComentar = () => {
      comentar.innerHTML = icono("mensaje", 19);
      comentar.append(totalComentarios ? `${numeroCorto(totalComentarios)} comentario${totalComentarios === 1 ? "" : "s"}` : "Comentar");
    };
    pintarComentar();

    pie.append(gusta, comentar);
    art.appendChild(pie);

    const zona = document.createElement("div");
    zona.className = "comentarios";
    zona.hidden = true;
    art.appendChild(zona);

    comentar.addEventListener("click", () => {
      zona.hidden = !zona.hidden;
      comentar.setAttribute("aria-expanded", String(!zona.hidden));
      if (!zona.hidden && !zona.dataset.listo) {
        zona.dataset.listo = "1";
        montarComentarios(p, zona, (n) => {
          totalComentarios = n;
          pintarComentar();
        });
      }
    });

    return art;
  }

  function contenidoArchivo(p, url) {
    if (!p.archivo_ruta) return null;

    if (p.tipo === "documento") {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pub-documento";
      const ic = document.createElement("span");
      ic.className = "archivo-icono";
      ic.innerHTML = icono("documento", 22);
      const info = document.createElement("span");
      info.className = "archivo-info";
      const n = document.createElement("strong");
      n.textContent = p.archivo_nombre || "Documento";
      const t = document.createElement("span");
      t.textContent = "Toca para abrir o descargar";
      info.append(n, t);
      b.append(ic, info);
      b.addEventListener("click", async () => {
        const esPdf = (p.archivo_nombre ?? p.archivo_ruta).toLowerCase().endsWith(".pdf");
        const { data, error } = await supabase.storage
          .from("comunidades")
          .createSignedUrl(p.archivo_ruta, 600, esPdf ? undefined : { download: p.archivo_nombre || true });
        if (error || !data?.signedUrl) return nota("No se pudo abrir el documento.", "error");
        window.open(data.signedUrl, "_blank", "noopener");
      });
      return b;
    }

    if (!url) {
      const aviso = document.createElement("p");
      aviso.className = "lista-vacia";
      aviso.textContent = "No se pudo cargar el archivo.";
      return aviso;
    }

    let el;
    if (p.tipo === "foto") {
      el = document.createElement("img");
      el.alt = p.texto ? "" : "Foto publicada en la comunidad";
      el.loading = "lazy";
    } else if (p.tipo === "video") {
      el = document.createElement("video");
      el.controls = true;
      el.playsInline = true;
      el.preload = "metadata";
    } else {
      el = document.createElement("audio");
      el.controls = true;
      el.preload = "metadata";
    }
    el.src = url;
    el.className = `pub-media pub-${p.tipo}`;
    return el;
  }

  async function borrarPublicacion(p, art) {
    const ok = await dialogo({
      titulo: "¿Eliminar publicación?",
      mensaje: "Se borra con sus comentarios. No se puede deshacer.",
      aceptar: "Eliminar",
      peligro: true,
    });
    if (!ok) return;
    const { error } = await supabase.from("comunidad_publicaciones").delete().eq("id", p.id);
    if (error) return nota(mensajeError(error, "No se pudo eliminar."), "error");
    if (p.archivo_ruta) await supabase.storage.from("comunidades").remove([p.archivo_ruta]);
    art.remove();
    comunidad.total_publicaciones = Math.max(0, Number(comunidad.total_publicaciones) - 1);
    pintarPortada();
    nota("Publicación eliminada.");
  }

  function montarComentarios(p, zona, alContar) {
    const lista = document.createElement("div");
    lista.className = "comentarios-lista";
    zona.appendChild(lista);

    let destino = null;

    const form = document.createElement("form");
    form.className = "comentar";
    form.noValidate = true;

    const respondiendo = document.createElement("div");
    respondiendo.className = "respondiendo";
    respondiendo.hidden = true;

    if (participa) {
      const fila = document.createElement("div");
      fila.className = "comentar-fila";
      const input = document.createElement("textarea");
      input.rows = 1;
      input.maxLength = 1000;
      input.placeholder = "Escribe un comentario";
      input.setAttribute("aria-label", "Escribe un comentario");
      const enviar = document.createElement("button");
      enviar.type = "submit";
      enviar.className = "boton-redondo comentar-enviar";
      enviar.setAttribute("aria-label", "Enviar comentario");
      enviar.innerHTML = icono("enviar", 18);
      enviar.disabled = true;
      input.addEventListener("input", () => {
        enviar.disabled = !input.value.trim();
        input.style.height = "auto";
        input.style.height = Math.min(input.scrollHeight, 140) + "px";
      });
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey && matchMedia("(hover: hover)").matches) {
          e.preventDefault();
          form.requestSubmit();
        }
      });
      fila.append(crearAvatar(perfil), input, enviar);
      form.append(respondiendo, fila);

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const texto = input.value.trim();
        if (!texto) return;
        enviar.disabled = true;
        const { error } = destino
          ? await supabase.from("comunidad_comentario_respuestas").insert({
              comentario_id: destino.comentario,
              respuesta_padre_id: destino.padre,
              autor_id: perfil.id,
              texto,
            })
          : await supabase.from("comunidad_publicacion_comentarios").insert({
              publicacion_id: p.id,
              autor_id: perfil.id,
              texto,
            });
        if (error) {
          enviar.disabled = false;
          return nota(mensajeError(error, "No se pudo comentar."), "error");
        }
        input.value = "";
        input.style.height = "auto";
        quitarDestino();
        cargar();
      });

      zona.appendChild(form);

      zona.responder = (d) => {
        destino = d;
        respondiendo.hidden = false;
        respondiendo.innerHTML = "";
        const t = document.createElement("span");
        t.textContent = `Respondiendo a @${d.usuario}`;
        const x = document.createElement("button");
        x.type = "button";
        x.setAttribute("aria-label", "Cancelar respuesta");
        x.innerHTML = icono("cerrar", 14);
        x.addEventListener("click", quitarDestino);
        respondiendo.append(t, x);
        input.focus();
      };
    } else {
      const aviso = document.createElement("p");
      aviso.className = "comentar-aviso";
      aviso.textContent = "Únete a la comunidad para comentar.";
      zona.appendChild(aviso);
    }

    function quitarDestino() {
      destino = null;
      respondiendo.hidden = true;
    }

    async function cargar() {
      lista.innerHTML = '<div class="cargador"></div>';
      const { data, error } = await supabase.rpc("comentarios_comunidad", { p_publicacion: p.id });
      lista.innerHTML = "";
      if (error) {
        lista.appendChild(Object.assign(document.createElement("p"), {
          className: "lista-vacia",
          textContent: mensajeError(error, "No se pudieron cargar los comentarios."),
        }));
        return;
      }
      const filas = data ?? [];
      alContar(filas.length);
      if (!filas.length) {
        lista.appendChild(Object.assign(document.createElement("p"), {
          className: "lista-vacia",
          textContent: "Nadie ha comentado todavía.",
        }));
        return;
      }
      const respuestas = filas.filter((f) => f.clase === "respuesta");
      filas
        .filter((f) => f.clase === "comentario")
        .forEach((c) => {
          lista.appendChild(itemComentario(c, false));
          const hijas = respuestas.filter((r) => r.comentario_id === c.id);
          if (hijas.length) {
            const sub = document.createElement("div");
            sub.className = "respuestas";
            hijas.forEach((r) => sub.appendChild(itemComentario(r, true)));
            lista.appendChild(sub);
          }
        });
    }

    function itemComentario(c, esRespuesta) {
      const item = document.createElement("div");
      item.className = "comentario";

      const avatar = document.createElement("a");
      avatar.href = `${RUTAS.perfil}?u=${encodeURIComponent(c.autor_id)}`;
      avatar.setAttribute("aria-label", c.autor_nombre);
      avatar.appendChild(crearAvatar({ nombre: c.autor_nombre, avatar_url: c.autor_avatar }));

      const cuerpo = document.createElement("div");
      cuerpo.className = "comentario-cuerpo";
      const burbuja = document.createElement("div");
      burbuja.className = "comentario-burbuja";
      const n = document.createElement("strong");
      n.textContent = c.autor_nombre;
      const t = document.createElement("p");
      if (esRespuesta && c.respuesta_padre_id && c.responde_a) {
        const m = document.createElement("span");
        m.className = "mencion";
        m.textContent = `@${c.responde_a} `;
        t.appendChild(m);
      }
      t.append(c.texto);
      burbuja.append(n, t);

      const acciones = document.createElement("div");
      acciones.className = "comentario-acciones";
      const tiempo = document.createElement("span");
      tiempo.textContent = tiempoRelativo(c.creado_en);
      acciones.appendChild(tiempo);

      if (!esRespuesta) {
        let mio = c.me_gusta_mio;
        let total = Number(c.total_me_gusta);
        const g = document.createElement("button");
        g.type = "button";
        const pintar = () => {
          g.className = "comentario-gusta" + (mio ? " activo" : "");
          g.setAttribute("aria-pressed", String(mio));
          g.textContent = total ? `Me gusta · ${total}` : "Me gusta";
        };
        pintar();
        g.addEventListener("click", async () => {
          if (!participa) return nota("Únete a la comunidad para reaccionar.");
          mio = !mio;
          total += mio ? 1 : -1;
          pintar();
          const tabla = supabase.from("comunidad_comentario_reacciones");
          const { error } = mio
            ? await tabla.insert({ comentario_id: c.id, usuario_id: perfil.id })
            : await tabla.delete().eq("comentario_id", c.id).eq("usuario_id", perfil.id);
          if (error && error.code !== "23505") {
            mio = !mio;
            total += mio ? 1 : -1;
            pintar();
          }
        });
        acciones.appendChild(g);
      }

      if (participa) {
        const r = document.createElement("button");
        r.type = "button";
        r.textContent = "Responder";
        r.addEventListener("click", () =>
          zona.responder({
            comentario: c.comentario_id,
            padre: esRespuesta ? c.id : null,
            usuario: c.autor_usuario,
          })
        );
        acciones.appendChild(r);
      }

      if (c.puedo_borrar) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "peligro";
        b.textContent = "Eliminar";
        b.addEventListener("click", async () => {
          const ok = await dialogo({
            titulo: esRespuesta ? "¿Eliminar respuesta?" : "¿Eliminar comentario?",
            mensaje: esRespuesta ? "No se puede deshacer." : "También se borran sus respuestas.",
            aceptar: "Eliminar",
            peligro: true,
          });
          if (!ok) return;
          const { error } = await supabase
            .from(esRespuesta ? "comunidad_comentario_respuestas" : "comunidad_publicacion_comentarios")
            .delete()
            .eq("id", c.id);
          if (error) return nota(mensajeError(error, "No se pudo eliminar."), "error");
          cargar();
        });
        acciones.appendChild(b);
      }

      cuerpo.append(burbuja, acciones);
      item.append(avatar, cuerpo);
      return item;
    }

    cargar();
  }
}
