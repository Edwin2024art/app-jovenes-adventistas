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
const POR_PAGINA = 15;
const escritorio = matchMedia("(min-width: 1100px)");

const perfil = await protegerPagina();

if (perfil) {
  montarMenu(perfil, "comunidades");

  let comunidad = null;
  let participa = false;
  let masAntiguo = null;
  let archivo = null;

  const mensajes = $("mensajes");
  const lista = $("lista");
  const info = $("info");
  const canal = document.querySelector(".canal");
  const hojaInfo = $("hoja-info");

  if (!comunidadId) {
    mostrarError("No encontramos esa comunidad.");
  } else {
    cargarDetalle(true).then(() => {
      if (parametros.get("ver") === "solicitudes" && comunidad?.puedo_gestionar) abrirSolicitudes();
    });
  }

  function mostrarError(texto) {
    $("cargando").hidden = true;
    $("subtitulo").textContent = "";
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

  async function cargarDetalle(recargarMuro = false) {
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

    const antes = participa;
    participa = comunidad.mi_estado === "admin" || comunidad.mi_estado === "miembro";
    pintarTodo();

    if (comunidad.puedo_ver && (recargarMuro || antes !== participa)) {
      reiniciarMuro();
      await cargarMuro();
    } else if (!comunidad.puedo_ver) {
      $("cargando").hidden = true;
      lista.innerHTML = "";
      $("anteriores").hidden = true;
      $("bienvenida").hidden = true;
    }
  }

  function pintarTodo() {
    document.title = `${comunidad.nombre} | Conecta JA`;
    const miembros = Number(comunidad.total_miembros);
    const publicaciones = Number(comunidad.total_publicaciones);

    $("cabecera-icono").replaceChildren(iconoComunidad(comunidad, 20));
    $("titulo").textContent = comunidad.nombre;
    $("subtitulo").textContent = `${numeroCorto(miembros)} miembro${miembros === 1 ? "" : "s"} · ${comunidad.acceso === "privada" ? "Privada" : "Pública"}`;

    $("info-icono").replaceChildren(iconoComunidad(comunidad, 34));
    $("info-nombre").textContent = comunidad.nombre;
    const etiquetas = $("info-etiquetas");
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
    $("info-descripcion").textContent = comunidad.descripcion ?? "";
    $("info-descripcion").hidden = !comunidad.descripcion;
    $("total-miembros").textContent = numeroCorto(miembros);
    $("texto-miembros").textContent = miembros === 1 ? "miembro" : "miembros";
    $("total-publicaciones").textContent = numeroCorto(publicaciones);
    $("texto-publicaciones").textContent = publicaciones === 1 ? "publicación" : "publicaciones";

    $("bienvenida-icono").replaceChildren(iconoComunidad(comunidad, 30));
    $("bienvenida-nombre").textContent = `Bienvenido a ${comunidad.nombre}`;
    $("bienvenida-texto").textContent = comunidad.descripcion || "Aquí empieza la conversación de esta comunidad.";

    $("gestion").hidden = !comunidad.puedo_gestionar;
    const pendientes = Number(comunidad.solicitudes_pendientes);
    $("num-solicitudes").hidden = !pendientes;
    $("num-solicitudes").textContent = pendientes;
    $("btn-solicitudes").hidden = comunidad.acceso !== "privada" && !pendientes;
    $("aviso-solicitudes").hidden = !(comunidad.puedo_gestionar && pendientes);
    $("aviso-solicitudes-texto").textContent =
      `${pendientes} solicitud${pendientes === 1 ? "" : "es"} para unirse`;

    $("privada").hidden = comunidad.puedo_ver;
    $("redactor").hidden = !participa;
    pintarUnirse();
    pintarAccionInfo();
  }

  function pintarUnirse() {
    const barra = $("unirse-barra");
    barra.hidden = participa;
    if (participa) return;
    const caja = $("unirse-accion");
    caja.innerHTML = "";
    const b = document.createElement("button");
    b.type = "button";
    b.className = "boton boton-pequeno";

    if (comunidad.mi_estado === "pendiente") {
      $("unirse-texto").textContent = "Tu solicitud está esperando respuesta.";
      b.className += " boton-secundario";
      b.textContent = "Cancelar";
      b.addEventListener("click", () => ejecutar(b, () => salirComunidad(comunidad.id), "Solicitud cancelada."));
    } else if (comunidad.acceso === "privada") {
      $("unirse-texto").textContent = "Únete para ver y participar.";
      b.textContent = "Solicitar unirme";
      b.addEventListener("click", () =>
        ejecutar(b, () => unirseComunidad(comunidad.id), "Solicitud enviada. Te avisamos cuando te acepten.")
      );
    } else {
      $("unirse-texto").textContent = "Únete para publicar, reaccionar y comentar.";
      b.textContent = "Unirme";
      b.addEventListener("click", () => ejecutar(b, () => unirseComunidad(comunidad.id), "¡Ya eres parte de la comunidad!"));
    }
    caja.appendChild(b);
  }

  function pintarAccionInfo() {
    const caja = $("info-accion");
    caja.innerHTML = "";
    if (!participa) return;
    const b = document.createElement("button");
    b.type = "button";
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
      if (ok) {
        cerrarInfo();
        ejecutar(b, () => salirComunidad(comunidad.id), "Saliste de la comunidad.");
      }
    });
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

  function abrirInfo() {
    if (escritorio.matches) return;
    hojaInfo.appendChild(info);
    hojaInfo.showModal();
  }

  function cerrarInfo() {
    if (hojaInfo.open) hojaInfo.close();
  }

  hojaInfo.addEventListener("close", () => canal.appendChild(info));
  hojaInfo.addEventListener("click", (e) => {
    if (e.target === hojaInfo) cerrarInfo();
  });
  $("abrir-info").addEventListener("click", abrirInfo);
  $("abrir-info-boton").addEventListener("click", abrirInfo);
  $("cerrar-info").addEventListener("click", cerrarInfo);
  escritorio.addEventListener("change", () => {
    if (escritorio.matches) cerrarInfo();
  });

  $("aviso-solicitudes").addEventListener("click", (e) => {
    e.preventDefault();
    abrirSolicitudes();
  });

  $("btn-editar").addEventListener("click", async () => {
    let temas = [];
    try {
      temas = await listarTemas();
    } catch (e) {
      nota(mensajeError(e), "error");
      return;
    }
    cerrarInfo();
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
    cerrarInfo();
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

  $("btn-solicitudes").addEventListener("click", () => {
    cerrarInfo();
    abrirSolicitudes();
  });
  $("ver-miembros").addEventListener("click", () => {
    cerrarInfo();
    abrirMiembros();
  });

  function filaPersona(p, ...extras) {
    const li = document.createElement("li");
    li.className = "persona";
    const a = document.createElement("a");
    a.className = "persona-enlace";
    a.href = `${RUTAS.perfil}?u=${encodeURIComponent(p.usuario_id)}`;
    const datos = document.createElement("span");
    datos.className = "persona-info";
    const n = document.createElement("strong");
    n.textContent = p.nombre;
    const u = document.createElement("span");
    u.textContent = "@" + p.usuario;
    datos.append(n, u);
    a.append(crearAvatar({ nombre: p.nombre, avatar_url: p.avatar_url }), datos);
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

  function textoVacio(texto) {
    const li = document.createElement("li");
    li.className = "lista-vacia";
    li.textContent = texto;
    return li;
  }

  async function abrirSolicitudes() {
    const ul = document.createElement("ul");
    ul.className = "lista-personas";

    async function pintar() {
      ul.innerHTML = '<li class="cargador"></li>';
      let datos = [];
      try {
        datos = await listarSolicitudes(comunidad.id);
      } catch (e) {
        ul.replaceChildren(textoVacio(mensajeError(e)));
        return;
      }
      ul.innerHTML = "";
      if (!datos.length) {
        ul.appendChild(textoVacio("No hay solicitudes pendientes."));
        return;
      }
      datos.forEach((s) => {
        ul.appendChild(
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
    await dialogo({ titulo: "Solicitudes para unirse", contenido: ul, aceptar: "Listo", cancelar: null });
    cargarDetalle();
  }

  async function abrirMiembros() {
    const ul = document.createElement("ul");
    ul.className = "lista-personas";

    async function pintar() {
      ul.innerHTML = '<li class="cargador"></li>';
      let datos = [];
      try {
        datos = await listarMiembros(comunidad.id);
      } catch (e) {
        ul.replaceChildren(textoVacio(mensajeError(e, "Únete para ver quiénes son los miembros.")));
        return;
      }
      ul.innerHTML = "";
      if (!datos.length) {
        ul.appendChild(textoVacio("Esta comunidad todavía no tiene miembros."));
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
        ul.appendChild(filaPersona(m, ...extras));
      });
    }

    pintar();
    await dialogo({ titulo: "Miembros", contenido: ul, aceptar: "Cerrar", cancelar: null });
    cargarDetalle();
  }

  const texto = $("texto");
  const enviar = $("enviar");
  const inputArchivo = $("archivo");
  inputArchivo.accept = ACEPTA_ARCHIVOS;

  function actualizarRedactor() {
    enviar.disabled = !texto.value.trim() && !archivo;
    texto.style.height = "auto";
    texto.style.height = Math.min(texto.scrollHeight + 2, 140) + "px";
  }

  texto.addEventListener("input", actualizarRedactor);
  texto.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && matchMedia("(hover: hover)").matches) {
      e.preventDefault();
      if (!enviar.disabled) $("redactor").requestSubmit();
    }
  });

  inputArchivo.addEventListener("change", () => {
    const f = inputArchivo.files[0];
    inputArchivo.value = "";
    if (!f) return;
    const formato = formatoDe(f);
    if (!formato) return errorRedactor("Ese tipo de archivo no se puede subir. Usa foto, video, audio, PDF o Word.");
    if (f.size > formato.limite * 1024 * 1024) return errorRedactor(`Ese archivo pesa más de ${formato.limite} MB.`);
    archivo = { file: f, ...formato };
    $("redactor-error").hidden = true;
    pintarAdjunto();
    actualizarRedactor();
    texto.focus();
  });

  function errorRedactor(t) {
    $("redactor-error").textContent = t;
    $("redactor-error").hidden = false;
  }

  function pintarAdjunto() {
    const caja = $("adjunto");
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
    const datos = document.createElement("span");
    datos.className = "archivo-info";
    const n = document.createElement("strong");
    n.textContent = archivo.file.name;
    const t = document.createElement("span");
    t.textContent = `${(archivo.file.size / 1024 / 1024).toFixed(1)} MB`;
    datos.append(n, t);
    const quitar = document.createElement("button");
    quitar.type = "button";
    quitar.className = "boton-redondo archivo-quitar";
    quitar.setAttribute("aria-label", "Quitar archivo");
    quitar.innerHTML = icono("cerrar", 16);
    quitar.addEventListener("click", () => {
      archivo = null;
      pintarAdjunto();
      actualizarRedactor();
    });
    caja.append(datos, quitar);
  }

  $("redactor").addEventListener("submit", async (e) => {
    e.preventDefault();
    const contenido = texto.value.trim();
    if (!contenido && !archivo) return;

    enviar.disabled = true;
    enviar.classList.add("enviando");
    $("redactor-error").hidden = true;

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
        texto: contenido || null,
        archivo_ruta: ruta,
        archivo_nombre: archivo ? archivo.file.name.slice(0, 120) : null,
      });
      if (error) {
        if (ruta) await supabase.storage.from("comunidades").remove([ruta]);
        throw error;
      }

      texto.value = "";
      archivo = null;
      pintarAdjunto();
      comunidad.total_publicaciones = Number(comunidad.total_publicaciones) + 1;
      pintarTodo();
      reiniciarMuro();
      await cargarMuro();
    } catch (err) {
      errorRedactor(mensajeError(err, "No se pudo publicar. Intenta de nuevo."));
    } finally {
      enviar.classList.remove("enviando");
      actualizarRedactor();
    }
  });

  $("anteriores").addEventListener("click", () => cargarMuro(true));

  let pegadoAbajo = true;
  mensajes.addEventListener("scroll", () => {
    pegadoAbajo = mensajes.scrollHeight - mensajes.scrollTop - mensajes.clientHeight < 80;
  }, { passive: true });

  function bajar() {
    mensajes.scrollTop = mensajes.scrollHeight;
    requestAnimationFrame(() => (mensajes.scrollTop = mensajes.scrollHeight));
  }

  function reiniciarMuro() {
    masAntiguo = null;
    lista.innerHTML = "";
    $("anteriores").hidden = true;
    $("bienvenida").hidden = true;
  }

  function claveDia(fecha) {
    const d = new Date(fecha);
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  }

  function nombreDia(fecha) {
    const d = new Date(fecha);
    const hoy = new Date();
    const ayer = new Date();
    ayer.setDate(hoy.getDate() - 1);
    if (claveDia(d) === claveDia(hoy)) return "Hoy";
    if (claveDia(d) === claveDia(ayer)) return "Ayer";
    const texto = d.toLocaleDateString("es-DO", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: d.getFullYear() === hoy.getFullYear() ? undefined : "numeric",
    });
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  function separador(fecha) {
    const s = document.createElement("div");
    s.className = "canal-dia";
    s.dataset.dia = claveDia(fecha);
    const t = document.createElement("span");
    t.textContent = nombreDia(fecha);
    s.appendChild(t);
    return s;
  }

  async function cargarMuro(anteriores = false) {
    $("anteriores").hidden = true;
    if (!anteriores) $("cargando").hidden = false;

    let datos = [];
    try {
      const { data, error } = await supabase.rpc("feed_comunidad", {
        p_comunidad: comunidad.id,
        p_antes: masAntiguo,
        p_limite: POR_PAGINA,
      });
      if (error) throw error;
      datos = (data ?? []).slice().reverse();
    } catch (e) {
      $("cargando").hidden = true;
      if (!anteriores) {
        const p = document.createElement("p");
        p.className = "lista-vacia";
        p.textContent = mensajeError(e, "No se pudieron cargar las publicaciones.");
        lista.replaceChildren(p);
      } else {
        nota(mensajeError(e), "error");
        $("anteriores").hidden = false;
      }
      return;
    }
    $("cargando").hidden = true;

    const hayMas = datos.length === POR_PAGINA;
    $("anteriores").hidden = !hayMas;
    $("bienvenida").hidden = hayMas;
    if (!datos.length) return;

    masAntiguo = datos[0].creado_en;

    const rutas = datos.filter((p) => p.archivo_ruta && p.tipo !== "documento").map((p) => p.archivo_ruta);
    const urls = new Map();
    if (rutas.length) {
      const { data } = await supabase.storage.from("comunidades").createSignedUrls(rutas, 3600);
      (data ?? []).forEach((r) => r.signedUrl && urls.set(r.path, r.signedUrl));
    }

    const bloque = document.createDocumentFragment();
    let dia = null;
    datos.forEach((p) => {
      const clave = claveDia(p.creado_en);
      if (clave !== dia) {
        dia = clave;
        bloque.appendChild(separador(p.creado_en));
      }
      bloque.appendChild(burbuja(p, urls.get(p.archivo_ruta)));
    });

    if (anteriores) {
      const altura = mensajes.scrollHeight;
      const primero = lista.querySelector(".canal-dia");
      if (primero && primero.dataset.dia === dia) primero.remove();
      lista.prepend(bloque);
      mensajes.scrollTop += mensajes.scrollHeight - altura;
    } else {
      const nuevos = [...bloque.querySelectorAll("img, video")];
      lista.appendChild(bloque);
      pegadoAbajo = true;
      bajar();
      nuevos.forEach((m) => m.addEventListener(m.tagName === "IMG" ? "load" : "loadedmetadata", () => pegadoAbajo && bajar(), { once: true }));
    }
  }

  function colorNombre(id) {
    let n = 0;
    for (const c of id) n = (n * 31 + c.charCodeAt(0)) % 997;
    return `nombre-${n % 6}`;
  }

  function burbuja(p, url) {
    const mio = p.autor_id === perfil.id;
    const fila = document.createElement("article");
    fila.className = "msg" + (mio ? " mio" : "");

    if (!mio) {
      const a = document.createElement("a");
      a.className = "msg-avatar";
      a.href = `${RUTAS.perfil}?u=${encodeURIComponent(p.autor_id)}`;
      a.setAttribute("aria-label", `Perfil de ${p.autor_nombre}`);
      a.appendChild(crearAvatar({ nombre: p.autor_nombre, avatar_url: p.autor_avatar }));
      fila.appendChild(a);
    }

    const caja = document.createElement("div");
    caja.className = "msg-burbuja" + (p.archivo_ruta && p.tipo !== "documento" && p.tipo !== "audio" ? " con-media" : "");

    if (!mio) {
      const n = document.createElement("strong");
      n.className = `msg-nombre ${colorNombre(p.autor_id)}`;
      n.textContent = p.autor_nombre;
      caja.appendChild(n);
    }

    const media = contenidoArchivo(p, url);
    if (media) caja.appendChild(media);

    if (p.texto) {
      const t = document.createElement("p");
      t.className = "msg-texto";
      t.textContent = p.texto;
      caja.appendChild(t);
    }

    const pie = document.createElement("div");
    pie.className = "msg-pie";

    let total = Number(p.total_me_gusta);
    let gusta = p.me_gusta_mio;
    const corazon = document.createElement("button");
    corazon.type = "button";
    const pintarCorazon = () => {
      corazon.className = "msg-accion" + (gusta ? " activo" : "");
      corazon.setAttribute("aria-pressed", String(gusta));
      corazon.setAttribute("aria-label", gusta ? "Quitar me gusta" : "Me gusta");
      corazon.innerHTML = icono("corazon", 17);
      if (total) corazon.append(numeroCorto(total));
    };
    pintarCorazon();
    corazon.addEventListener("click", async () => {
      if (!participa) return nota("Únete a la comunidad para reaccionar.");
      gusta = !gusta;
      total += gusta ? 1 : -1;
      pintarCorazon();
      const tabla = supabase.from("comunidad_publicacion_reacciones");
      const { error } = gusta
        ? await tabla.insert({ publicacion_id: p.id, usuario_id: perfil.id })
        : await tabla.delete().eq("publicacion_id", p.id).eq("usuario_id", perfil.id);
      if (error && error.code !== "23505") {
        gusta = !gusta;
        total += gusta ? 1 : -1;
        pintarCorazon();
        nota(mensajeError(error), "error");
      }
    });

    let totalComentarios = Number(p.total_comentarios);
    const comentar = document.createElement("button");
    comentar.type = "button";
    comentar.className = "msg-accion";
    const pintarComentar = () => {
      comentar.setAttribute("aria-label", `Comentarios (${totalComentarios})`);
      comentar.innerHTML = icono("mensaje", 17);
      if (totalComentarios) comentar.append(numeroCorto(totalComentarios));
    };
    pintarComentar();
    comentar.addEventListener("click", () =>
      abrirComentarios(p, (n) => {
        totalComentarios = n;
        pintarComentar();
      })
    );

    pie.append(corazon, comentar);

    if (p.puedo_borrar) {
      const borrar = document.createElement("button");
      borrar.type = "button";
      borrar.className = "msg-accion msg-borrar";
      borrar.setAttribute("aria-label", "Eliminar publicación");
      borrar.innerHTML = icono("basura", 16);
      borrar.addEventListener("click", () => borrarPublicacion(p, fila));
      pie.appendChild(borrar);
    }

    const hora = document.createElement("time");
    hora.className = "msg-hora";
    hora.dateTime = p.creado_en;
    hora.title = tiempoRelativo(p.creado_en);
    hora.textContent = new Date(p.creado_en).toLocaleTimeString("es-DO", { hour: "numeric", minute: "2-digit" });
    pie.appendChild(hora);

    caja.appendChild(pie);
    fila.appendChild(caja);
    return fila;
  }

  function contenidoArchivo(p, url) {
    if (!p.archivo_ruta) return null;

    if (p.tipo === "documento") {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "msg-documento";
      const ext = (p.archivo_nombre ?? p.archivo_ruta).split(".").pop().toUpperCase().slice(0, 4);
      const ic = document.createElement("span");
      ic.className = "msg-documento-tipo";
      ic.textContent = ext;
      const datos = document.createElement("span");
      datos.className = "archivo-info";
      const n = document.createElement("strong");
      n.textContent = p.archivo_nombre || "Documento";
      const t = document.createElement("span");
      t.textContent = "Toca para abrir";
      datos.append(n, t);
      b.append(ic, datos);
      b.addEventListener("click", async () => {
        const esPdf = ext === "PDF";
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
      aviso.className = "msg-sin-archivo";
      aviso.textContent = "No se pudo cargar el archivo.";
      return aviso;
    }

    let el;
    if (p.tipo === "foto") {
      el = document.createElement("img");
      el.alt = p.texto ? "" : `Foto de ${p.autor_nombre}`;
      el.loading = "lazy";
      el.addEventListener("click", () => window.open(url, "_blank", "noopener"));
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
    el.className = `msg-media msg-${p.tipo}`;
    return el;
  }

  async function borrarPublicacion(p, fila) {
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
    const antes = fila.previousElementSibling;
    const despues = fila.nextElementSibling;
    fila.remove();
    if (antes?.classList.contains("canal-dia") && (!despues || despues.classList.contains("canal-dia"))) antes.remove();
    comunidad.total_publicaciones = Math.max(0, Number(comunidad.total_publicaciones) - 1);
    pintarTodo();
    nota("Publicación eliminada.");
  }

  const hoja = $("hoja-comentarios");
  $("cerrar-comentarios").addEventListener("click", () => hoja.close());
  hoja.addEventListener("click", (e) => {
    if (e.target === hoja) hoja.close();
  });

  function abrirComentarios(p, alContar) {
    const cuerpo = $("hoja-cuerpo");
    cuerpo.innerHTML = "";
    montarComentarios(p, cuerpo, alContar);
    hoja.showModal();
  }

  function montarComentarios(p, zona, alContar) {
    const caja = document.createElement("div");
    caja.className = "comentarios-lista";
    zona.appendChild(caja);

    let destino = null;
    const respondiendo = document.createElement("div");
    respondiendo.className = "respondiendo";
    respondiendo.hidden = true;
    let entrada = null;

    if (participa) {
      const form = document.createElement("form");
      form.className = "comentar";
      form.noValidate = true;
      const fila = document.createElement("div");
      fila.className = "comentar-fila";
      entrada = document.createElement("textarea");
      entrada.rows = 1;
      entrada.maxLength = 1000;
      entrada.placeholder = "Escribe un comentario";
      entrada.setAttribute("aria-label", "Escribe un comentario");
      const boton = document.createElement("button");
      boton.type = "submit";
      boton.className = "canal-enviar comentar-enviar";
      boton.setAttribute("aria-label", "Enviar comentario");
      boton.innerHTML = icono("enviar", 18);
      boton.disabled = true;
      entrada.addEventListener("input", () => {
        boton.disabled = !entrada.value.trim();
        entrada.style.height = "auto";
        entrada.style.height = Math.min(entrada.scrollHeight + 2, 120) + "px";
      });
      entrada.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey && matchMedia("(hover: hover)").matches) {
          e.preventDefault();
          if (!boton.disabled) form.requestSubmit();
        }
      });
      fila.append(entrada, boton);
      form.append(respondiendo, fila);

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const contenido = entrada.value.trim();
        if (!contenido) return;
        boton.disabled = true;
        const { error } = destino
          ? await supabase.from("comunidad_comentario_respuestas").insert({
              comentario_id: destino.comentario,
              respuesta_padre_id: destino.padre,
              autor_id: perfil.id,
              texto: contenido,
            })
          : await supabase.from("comunidad_publicacion_comentarios").insert({
              publicacion_id: p.id,
              autor_id: perfil.id,
              texto: contenido,
            });
        if (error) {
          boton.disabled = false;
          return nota(mensajeError(error, "No se pudo comentar."), "error");
        }
        entrada.value = "";
        entrada.style.height = "auto";
        quitarDestino();
        cargar(true);
      });
      zona.appendChild(form);
    } else {
      const aviso = document.createElement("p");
      aviso.className = "comentar-aviso";
      aviso.textContent = "Únete a la comunidad para comentar.";
      zona.appendChild(aviso);
    }

    function responderA(d) {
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
      entrada?.focus();
    }

    function quitarDestino() {
      destino = null;
      respondiendo.hidden = true;
    }

    async function cargar(alFinal = false) {
      caja.innerHTML = '<div class="cargador"></div>';
      const { data, error } = await supabase.rpc("comentarios_comunidad", { p_publicacion: p.id });
      caja.innerHTML = "";
      if (error) {
        caja.appendChild(Object.assign(document.createElement("p"), {
          className: "lista-vacia",
          textContent: mensajeError(error, "No se pudieron cargar los comentarios."),
        }));
        return;
      }
      const filas = data ?? [];
      alContar(filas.length);
      if (!filas.length) {
        caja.appendChild(Object.assign(document.createElement("p"), {
          className: "lista-vacia",
          textContent: participa ? "Nadie ha comentado todavía. ¡Sé el primero!" : "Nadie ha comentado todavía.",
        }));
        return;
      }
      const respuestas = filas.filter((f) => f.clase === "respuesta");
      filas
        .filter((f) => f.clase === "comentario")
        .forEach((c) => {
          caja.appendChild(itemComentario(c, false));
          const hijas = respuestas.filter((r) => r.comentario_id === c.id);
          if (hijas.length) {
            const sub = document.createElement("div");
            sub.className = "respuestas";
            hijas.forEach((r) => sub.appendChild(itemComentario(r, true)));
            caja.appendChild(sub);
          }
        });
      if (alFinal) caja.scrollTop = caja.scrollHeight;
    }

    function itemComentario(c, esRespuesta) {
      const item = document.createElement("div");
      item.className = "comentario";

      const avatar = document.createElement("a");
      avatar.href = `${RUTAS.perfil}?u=${encodeURIComponent(c.autor_id)}`;
      avatar.setAttribute("aria-label", `Perfil de ${c.autor_nombre}`);
      avatar.appendChild(crearAvatar({ nombre: c.autor_nombre, avatar_url: c.autor_avatar }));

      const cuerpo = document.createElement("div");
      cuerpo.className = "comentario-cuerpo";
      const globo = document.createElement("div");
      globo.className = "comentario-burbuja";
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
      globo.append(n, t);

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
          g.innerHTML = icono("corazon", 14);
          g.append(total ? String(total) : "Me gusta");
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
          responderA({ comentario: c.comentario_id, padre: esRespuesta ? c.id : null, usuario: c.autor_usuario })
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

      cuerpo.append(globo, acciones);
      item.append(avatar, cuerpo);
      return item;
    }

    cargar();
  }
}
