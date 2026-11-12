import { supabase } from "../compartido/supabase.js";
import { protegerPagina, iniciales, limpiarBusqueda, RUTAS } from "../compartido/sesion.js";
import { montarMenu } from "../compartido/menu.js";
import { icono } from "../compartido/iconos.js";
import {
  MOTIVOS,
  TIPOS_FOTO,
  subirArchivo,
  tiempoRelativo,
  dialogo,
  nota,
  hoyLocal,
  explicarError,
} from "../compartido/contenido.js";
import { CATEGORIAS, fechaLarga } from "../compartido/eventos.js";

const perfil = await protegerPagina("admin");

if (perfil) {
  montarMenu(perfil, "administrador");

  const $ = (id) => document.getElementById(id);
  const cargadas = new Set();
  let vistaReportes = "pendientes";

  document.querySelectorAll("[data-seccion]").forEach((b) =>
    b.addEventListener("click", () => abrirSeccion(b.dataset.seccion))
  );

  window.addEventListener("hashchange", () => abrirSeccion(location.hash.slice(1) || "resumen", false));

  abrirSeccion(location.hash.slice(1) || "resumen", false);
  contarReportes();

  function abrirSeccion(nombre, cambiarHash = true) {
    if (!document.querySelector(`[data-panel="${nombre}"]`)) nombre = "resumen";
    document.querySelectorAll("[data-seccion]").forEach((b) => {
      b.classList.toggle("activa", b.dataset.seccion === nombre);
      if (b.dataset.seccion === nombre) b.scrollIntoView({ block: "nearest", inline: "center" });
    });
    document.querySelectorAll(".contenido-admin > [data-panel]").forEach((p) => (p.hidden = p.dataset.panel !== nombre));
    if (cambiarHash) history.replaceState(null, "", nombre === "resumen" ? location.pathname : `#${nombre}`);

    if (nombre === "resumen" && !cargadas.has("resumen")) iniciarResumen();
    if (nombre === "noticias" && !cargadas.has("noticias")) iniciarNoticias();
    if (nombre === "versiculo" && !cargadas.has("versiculo")) iniciarVersiculo();
    if (nombre === "eventos" && !cargadas.has("eventos")) iniciarEventos();
    if (nombre === "reportes") cargarReportes();
    cargadas.add(nombre);
  }

  async function contarReportes() {
    const { count } = await supabase
      .from("reportes")
      .select("id", { count: "exact", head: true })
      .eq("estado", "pendiente");
    const n = count ?? 0;
    $("insignia-reportes").textContent = n > 99 ? "99+" : String(n);
    $("insignia-reportes").hidden = !n;
    $("total-reportes").textContent = n;
  }

  function iniciarResumen() {
    const buscador = $("buscador-admin");
    let temporizador;
    buscador.addEventListener("input", () => {
      clearTimeout(temporizador);
      temporizador = setTimeout(() => cargarUsuarios(buscador.value), 300);
    });
    cargarEstadisticas();
    cargarUsuarios("");
  }

  async function cargarEstadisticas() {
    const haceUnaSemana = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const [todos, nuevos, publicaciones] = await Promise.all([
      supabase.from("perfiles").select("id", { count: "exact", head: true }),
      supabase.from("perfiles").select("id", { count: "exact", head: true }).gte("creado_en", haceUnaSemana),
      supabase.from("publicaciones").select("id", { count: "exact", head: true }),
    ]);
    $("total-usuarios").textContent = todos.count ?? 0;
    $("nuevos-semana").textContent = nuevos.count ?? 0;
    $("total-publicaciones").textContent = publicaciones.count ?? 0;
  }

  async function cargarUsuarios(texto) {
    const tabla = $("tabla-usuarios");
    const termino = limpiarBusqueda(texto);
    let consulta = supabase
      .from("perfiles")
      .select("id, nombre, usuario, rol, creado_en")
      .order("creado_en", { ascending: false })
      .limit(100);

    if (termino.length >= 2) {
      consulta = consulta.or(`nombre.ilike.%${termino}%,usuario.ilike.%${termino}%`);
    }

    const { data, error } = await consulta;
    tabla.innerHTML = "";

    if (error || !data.length) {
      tabla.innerHTML = `<tr><td colspan="4" class="vacio">${error ? "No se pudieron cargar los usuarios." : "No hay usuarios que coincidan."}</td></tr>`;
      return;
    }

    data.forEach((u) => tabla.appendChild(filaUsuario(u)));
  }

  function filaUsuario(u) {
    const tr = document.createElement("tr");

    const tdUsuario = document.createElement("td");
    const contenedor = document.createElement("a");
    contenedor.className = "celda-usuario";
    contenedor.href = `${RUTAS.perfil}?u=${encodeURIComponent(u.id)}`;
    const avatar = document.createElement("div");
    avatar.className = "avatar avatar-pequeno";
    avatar.textContent = iniciales(u.nombre);
    const info = document.createElement("div");
    info.className = "info";
    const nombre = document.createElement("strong");
    nombre.textContent = u.nombre;
    const usuario = document.createElement("span");
    usuario.textContent = "@" + u.usuario;
    info.append(nombre, usuario);
    contenedor.append(avatar, info);
    tdUsuario.appendChild(contenedor);

    const tdFecha = document.createElement("td");
    tdFecha.textContent = new Date(u.creado_en).toLocaleDateString("es-DO");

    const tdRol = document.createElement("td");
    const etiqueta = document.createElement("span");
    etiqueta.className = "etiqueta " + (u.rol === "admin" ? "etiqueta-admin" : "");
    etiqueta.textContent = u.rol === "admin" ? "Administrador" : "Usuario";
    tdRol.appendChild(etiqueta);

    const tdAccion = document.createElement("td");
    if (u.id !== perfil.id) {
      const acciones = document.createElement("div");
      acciones.className = "acciones-usuario";

      const select = document.createElement("select");
      select.innerHTML = `<option value="usuario">Usuario</option><option value="admin">Administrador</option>`;
      select.value = u.rol;
      select.setAttribute("aria-label", `Rol de ${u.nombre}`);
      select.addEventListener("change", () => cambiarRol(u, select));

      const borrar = document.createElement("button");
      borrar.type = "button";
      borrar.className = "boton-icono peligro";
      borrar.title = "Eliminar usuario";
      borrar.setAttribute("aria-label", `Eliminar a ${u.nombre}`);
      borrar.innerHTML = icono("basura", 18);
      borrar.addEventListener("click", () => eliminarUsuario(u));

      acciones.append(select, borrar);
      tdAccion.appendChild(acciones);
    } else {
      tdAccion.textContent = "Tú";
      tdAccion.className = "texto-suave";
    }

    tr.append(tdUsuario, tdFecha, tdRol, tdAccion);
    return tr;
  }

  async function cambiarRol(u, select) {
    const nuevoRol = select.value;
    const ok = await dialogo({
      titulo: "Cambiar rol",
      mensaje: `¿Seguro que quieres convertir a ${u.nombre} en ${nuevoRol === "admin" ? "administrador" : "usuario normal"}?`,
      aceptar: "Sí, cambiar",
    });
    if (!ok) {
      select.value = u.rol;
      return;
    }

    const { error } = await supabase.from("perfiles").update({ rol: nuevoRol }).eq("id", u.id);
    if (error) {
      nota("No se pudo cambiar el rol.", "error");
      select.value = u.rol;
      return;
    }

    nota("Rol actualizado.");
    cargarEstadisticas();
    cargarUsuarios($("buscador-admin").value);
  }

  async function eliminarUsuario(u) {
    if (u.rol === "admin") {
      await dialogo({
        titulo: "No se puede eliminar",
        mensaje: `${u.nombre} es administrador. Primero cámbialo a usuario y después lo puedes eliminar.`,
        aceptar: "Entendido",
        cancelar: null,
      });
      return;
    }

    const ok = await dialogo({
      titulo: `¿Eliminar a ${u.nombre}?`,
      mensaje: `Se borra la cuenta de @${u.usuario} con sus publicaciones, mensajes, seguidores y notificaciones. Esto no se puede deshacer.`,
      aceptar: "Eliminar usuario",
      peligro: true,
    });
    if (!ok) return;

    const { error } = await supabase.rpc("eliminar_usuario", { p_id: u.id });
    if (error) {
      nota(error.message?.includes("administrador") ? error.message : `No se pudo eliminar. ${explicarError(error, "supabase/usuarios.sql")}`, "error");
      return;
    }

    nota("Usuario eliminado.");
    cargarEstadisticas();
    cargarUsuarios($("buscador-admin").value);
  }

  function iniciarNoticias() {
    const input = $("noticia-imagen");
    input.addEventListener("change", () => {
      const f = input.files[0];
      const previa = $("noticia-previa");
      if (!f) return;
      if (!TIPOS_FOTO[f.type] || f.size > 5 * 1024 * 1024) {
        input.value = "";
        nota("Usa una imagen JPG, PNG o WEBP de hasta 5 MB.", "error");
        return;
      }
      $("noticia-imagen-nombre").textContent = f.name;
      previa.src = URL.createObjectURL(f);
      previa.hidden = false;
    });

    $("form-noticia").addEventListener("submit", publicarNoticia);
    cargarNoticias();
  }

  async function publicarNoticia(e) {
    e.preventDefault();
    const titulo = $("noticia-titulo").value.trim();
    const contenido = $("noticia-contenido").value.trim();
    const archivo = $("noticia-imagen").files[0];

    if (titulo.length < 3) return nota("Escribe un título de al menos 3 letras.", "error");
    if (!contenido) return nota("Escribe el contenido de la noticia.", "error");

    const boton = $("noticia-publicar");
    boton.disabled = true;
    boton.textContent = "Publicando…";

    let imagen = null;
    try {
      if (archivo) imagen = await subirArchivo("noticias", perfil.id, archivo, TIPOS_FOTO[archivo.type]);

      const { error } = await supabase.from("noticias").insert({
        autor_id: perfil.id,
        titulo,
        contenido,
        imagen_url: imagen?.url ?? null,
        imagen_ruta: imagen?.ruta ?? null,
        fijada: $("noticia-fijada").checked,
      });
      if (error) throw error;

      $("form-noticia").reset();
      $("noticia-previa").hidden = true;
      $("noticia-imagen-nombre").textContent = "Elegir imagen · JPG, PNG o WEBP · hasta 5 MB";
      nota("Noticia publicada. Ya les llegó a todos.");
      cargarNoticias();
    } catch {
      if (imagen) await supabase.storage.from("noticias").remove([imagen.ruta]);
      nota("No se pudo publicar la noticia.", "error");
    } finally {
      boton.disabled = false;
      boton.textContent = "Publicar noticia";
    }
  }

  async function cargarNoticias() {
    const lista = $("lista-noticias");
    lista.innerHTML = '<div class="cargador"></div>';

    const { data, error } = await supabase
      .from("noticias")
      .select("id, titulo, contenido, imagen_url, imagen_ruta, fijada, creado_en")
      .order("fijada", { ascending: false })
      .order("creado_en", { ascending: false })
      .limit(50);

    lista.innerHTML = "";
    if (error || !data.length) {
      lista.innerHTML = `<p class="vacio">${error ? "No se pudieron cargar." : "Todavía no has publicado noticias."}</p>`;
      return;
    }

    data.forEach((n) => {
      const item = document.createElement("div");
      item.className = "item-admin";

      if (n.imagen_url) {
        const img = document.createElement("img");
        img.src = n.imagen_url;
        img.alt = "";
        item.appendChild(img);
      }

      const texto = document.createElement("div");
      texto.className = "item-admin-texto";
      const t = document.createElement("strong");
      t.textContent = n.titulo;
      const d = document.createElement("span");
      d.textContent = `${tiempoRelativo(n.creado_en)} · ${n.contenido}`;
      texto.append(t, d);

      const botones = document.createElement("div");
      botones.className = "item-admin-botones";

      const fijar = document.createElement("button");
      fijar.type = "button";
      fijar.className = "boton-icono" + (n.fijada ? " activo" : "");
      fijar.title = n.fijada ? "Quitar de Importante" : "Fijar en Importante";
      fijar.setAttribute("aria-label", fijar.title);
      fijar.innerHTML = icono("pin", 18);
      fijar.addEventListener("click", async () => {
        const { error: err } = await supabase.from("noticias").update({ fijada: !n.fijada }).eq("id", n.id);
        if (err) return nota("No se pudo actualizar.", "error");
        cargarNoticias();
      });

      const borrar = document.createElement("button");
      borrar.type = "button";
      borrar.className = "boton-icono peligro";
      borrar.title = "Eliminar";
      borrar.setAttribute("aria-label", "Eliminar noticia");
      borrar.innerHTML = icono("basura", 18);
      borrar.addEventListener("click", async () => {
        const ok = await dialogo({ titulo: "¿Eliminar noticia?", mensaje: n.titulo, aceptar: "Eliminar", peligro: true });
        if (!ok) return;
        const { error: err } = await supabase.from("noticias").delete().eq("id", n.id);
        if (err) return nota("No se pudo eliminar.", "error");
        if (n.imagen_ruta) await supabase.storage.from("noticias").remove([n.imagen_ruta]);
        nota("Noticia eliminada.");
        cargarNoticias();
      });

      botones.append(fijar, borrar);
      item.append(texto, botones);
      lista.appendChild(item);
    });
  }

  function iniciarEventos() {
    const select = $("evento-categoria");
    CATEGORIAS.forEach((c) => {
      const o = document.createElement("option");
      o.value = c;
      o.textContent = c;
      select.appendChild(o);
    });
    $("evento-fecha").min = hoyLocal();

    const input = $("evento-imagen");
    input.addEventListener("change", () => {
      const f = input.files[0];
      if (!f) return;
      if (!TIPOS_FOTO[f.type] || f.size > 5 * 1024 * 1024) {
        input.value = "";
        nota("Usa una imagen JPG, PNG o WEBP de hasta 5 MB.", "error");
        return;
      }
      $("evento-imagen-nombre").textContent = f.name;
      $("evento-previa").src = URL.createObjectURL(f);
      $("evento-previa").hidden = false;
    });

    $("form-evento").addEventListener("submit", crearEvento);
    cargarEventos();
  }

  async function crearEvento(e) {
    e.preventDefault();
    const titulo = $("evento-titulo").value.trim();
    const descripcion = $("evento-descripcion").value.trim();
    const dia = $("evento-fecha").value;
    const hora = $("evento-hora").value || "09:00";
    const ubicacion = $("evento-ubicacion").value.trim();
    const categoria = $("evento-categoria").value;
    const archivo = $("evento-imagen").files[0];

    if (titulo.length < 3) return nota("Escribe el nombre del evento (mínimo 3 letras).", "error");
    if (!descripcion) return nota("Escribe la descripción del evento.", "error");
    if (!dia) return nota("Elige la fecha del evento.", "error");
    if (!ubicacion) return nota("Escribe el lugar del evento.", "error");

    const [a, m, d] = dia.split("-").map(Number);
    const [h, min] = hora.split(":").map(Number);
    const fechaInicio = new Date(a, m - 1, d, h, min);

    const boton = $("evento-publicar");
    boton.disabled = true;
    boton.textContent = "Creando…";

    let imagen = null;
    try {
      if (archivo) imagen = await subirArchivo("noticias", "eventos", archivo, TIPOS_FOTO[archivo.type]);

      const { error } = await supabase.from("eventos").insert({
        titulo,
        descripcion,
        fecha_inicio: fechaInicio.toISOString(),
        ubicacion,
        categoria,
        imagen_url: imagen?.url ?? null,
        imagen_ruta: imagen?.ruta ?? null,
        creado_por: perfil.id,
      });
      if (error) throw error;

      $("form-evento").reset();
      $("evento-hora").value = "09:00";
      $("evento-previa").hidden = true;
      $("evento-imagen-nombre").textContent = "Elegir imagen · JPG, PNG o WEBP · hasta 5 MB";
      nota("Evento creado. Ya les llegó a todos.");
      cargarEventos();
    } catch (err) {
      if (imagen) await supabase.storage.from("noticias").remove([imagen.ruta]);
      nota(`No se pudo crear el evento. ${explicarError(err, "contenido.sql")}`, "error");
    } finally {
      boton.disabled = false;
      boton.textContent = "Crear evento";
    }
  }

  async function cargarEventos() {
    const lista = $("lista-eventos");
    lista.innerHTML = '<div class="cargador"></div>';

    const ayer = new Date();
    ayer.setDate(ayer.getDate() - 1);

    const { data, error } = await supabase
      .from("eventos")
      .select("id, titulo, fecha_inicio, ubicacion, categoria, imagen_url, imagen_ruta")
      .gte("fecha_inicio", ayer.toISOString())
      .order("fecha_inicio", { ascending: true })
      .limit(50);

    lista.innerHTML = "";
    if (error || !data.length) {
      lista.innerHTML = `<p class="vacio">${error ? "No se pudieron cargar." : "No hay eventos próximos. Crea el primero arriba."}</p>`;
      return;
    }

    data.forEach((ev) => {
      const item = document.createElement("div");
      item.className = "item-admin";

      if (ev.imagen_url) {
        const img = document.createElement("img");
        img.src = ev.imagen_url;
        img.alt = "";
        item.appendChild(img);
      }

      const texto = document.createElement("div");
      texto.className = "item-admin-texto";
      const t = document.createElement("strong");
      t.textContent = ev.titulo;
      const d = document.createElement("span");
      d.textContent = `${fechaLarga(ev.fecha_inicio)} · ${ev.ubicacion} · ${ev.categoria}`;
      texto.append(t, d);

      const borrar = document.createElement("button");
      borrar.type = "button";
      borrar.className = "boton-icono peligro";
      borrar.setAttribute("aria-label", "Eliminar evento");
      borrar.innerHTML = icono("basura", 18);
      borrar.addEventListener("click", async () => {
        const ok = await dialogo({ titulo: "¿Eliminar evento?", mensaje: ev.titulo, aceptar: "Eliminar", peligro: true });
        if (!ok) return;
        const { error: err } = await supabase.from("eventos").delete().eq("id", ev.id);
        if (err) return nota("No se pudo eliminar.", "error");
        if (ev.imagen_ruta) await supabase.storage.from("noticias").remove([ev.imagen_ruta]);
        nota("Evento eliminado.");
        cargarEventos();
      });

      item.append(texto, borrar);
      lista.appendChild(item);
    });
  }

  function iniciarVersiculo() {
    $("versiculo-fecha").value = hoyLocal();
    $("form-versiculo").addEventListener("submit", guardarVersiculo);
    cargarVersiculos();
  }

  async function guardarVersiculo(e) {
    e.preventDefault();
    const texto = $("versiculo-texto").value.trim();
    const referencia = $("versiculo-ref").value.trim();
    const fecha = $("versiculo-fecha").value || hoyLocal();

    if (texto.length < 5) return nota("Escribe el versículo.", "error");
    if (!referencia) return nota("Escribe la referencia. Ej: Juan 3:16", "error");

    const { error } = await supabase.from("versiculos").upsert({ fecha, texto, referencia });
    if (error) return nota("No se pudo guardar el versículo.", "error");

    $("versiculo-texto").value = "";
    $("versiculo-ref").value = "";
    nota("Versículo guardado.");
    cargarVersiculos();
  }

  async function cargarVersiculos() {
    const lista = $("lista-versiculos");
    const { data, error } = await supabase
      .from("versiculos")
      .select("fecha, texto, referencia")
      .order("fecha", { ascending: false })
      .limit(14);

    lista.innerHTML = "";
    if (error || !data.length) {
      lista.innerHTML = `<p class="vacio">${error ? "No se pudieron cargar." : "Todavía no has puesto versículos. Mientras tanto, la app muestra uno automático cada día."}</p>`;
      return;
    }

    const hoy = hoyLocal();
    data.forEach((v) => {
      const item = document.createElement("div");
      item.className = "item-admin";

      const texto = document.createElement("div");
      texto.className = "item-admin-texto";
      const t = document.createElement("strong");
      const fecha = new Date(v.fecha + "T12:00:00").toLocaleDateString("es-DO", { weekday: "short", day: "numeric", month: "short" });
      t.textContent = `${v.referencia} · ${v.fecha === hoy ? "Hoy" : fecha}`;
      const d = document.createElement("span");
      d.textContent = v.texto;
      texto.append(t, d);

      const borrar = document.createElement("button");
      borrar.type = "button";
      borrar.className = "boton-icono peligro";
      borrar.setAttribute("aria-label", "Eliminar versículo");
      borrar.innerHTML = icono("basura", 18);
      borrar.addEventListener("click", async () => {
        const { error: err } = await supabase.from("versiculos").delete().eq("fecha", v.fecha);
        if (err) return nota("No se pudo eliminar.", "error");
        cargarVersiculos();
      });

      item.append(texto, borrar);
      lista.appendChild(item);
    });
  }

  document.querySelectorAll("[data-reportes]").forEach((b) =>
    b.addEventListener("click", () => {
      vistaReportes = b.dataset.reportes;
      document.querySelectorAll("[data-reportes]").forEach((x) => x.classList.toggle("activa", x === b));
      cargarReportes();
    })
  );

  async function cargarReportes() {
    const lista = $("lista-reportes");
    lista.innerHTML = '<div class="cargador"></div>';

    if (vistaReportes === "revisados") {
      const { data, error } = await supabase.rpc("reportes_revisados");
      lista.innerHTML = "";
      if (error || !data.length) {
        lista.innerHTML = `<p class="vacio">${error ? "No se pudieron cargar." : "Todavía no has revisado reportes."}</p>`;
        return;
      }
      data.forEach((r) => {
        const item = document.createElement("div");
        item.className = "revisado";
        const et = document.createElement("span");
        et.className = "etiqueta " + (r.estado === "eliminado" ? "etiqueta-roja" : "etiqueta-verde");
        et.textContent = r.estado === "eliminado" ? "Eliminado" : "Se quedó";
        const info = document.createElement("div");
        const t = document.createElement("strong");
        t.textContent = MOTIVOS[r.motivo] ?? r.motivo;
        const s = document.createElement("small");
        s.textContent = `Publicación de @${r.autor_usuario ?? "—"} · reportó @${r.reportado_por_usuario ?? "—"} · revisó @${r.revisado_por_usuario ?? "—"} ${r.revisado_en ? tiempoRelativo(r.revisado_en) : ""}`;
        info.append(t, s);
        item.append(et, info);
        lista.appendChild(item);
      });
      return;
    }

    const { data, error } = await supabase.rpc("reportes_pendientes");
    lista.innerHTML = "";

    if (error || !data.length) {
      const vacio = document.createElement("div");
      vacio.className = "vacio-estado tarjeta";
      vacio.innerHTML = `<div class="vacio-icono">${icono("check", 30)}</div><h3>${error ? "No se pudieron cargar" : "No hay reportes pendientes"}</h3><p>${error ? "Revisa tu conexión." : "Cuando alguien reporte una publicación, te va a llegar aquí con el motivo."}</p>`;
      lista.appendChild(vacio);
      return;
    }

    data.forEach((r) => lista.appendChild(tarjetaReporte(r)));
  }

  function tarjetaReporte(r) {
    const art = document.createElement("article");
    art.className = "reporte";

    const medio = document.createElement("div");
    medio.className = "reporte-medio";
    if (r.tipo === "video") {
      const v = document.createElement("video");
      v.src = r.archivo_url;
      v.controls = true;
      v.playsInline = true;
      v.preload = "metadata";
      medio.appendChild(v);
    } else {
      const img = document.createElement("img");
      img.src = r.archivo_url;
      img.alt = "";
      medio.appendChild(img);
    }

    const cuerpo = document.createElement("div");

    const cabeza = document.createElement("div");
    cabeza.className = "reporte-cabeza";
    const autor = document.createElement("a");
    autor.className = "reporte-autor";
    autor.href = `${RUTAS.perfil}?u=${encodeURIComponent(r.autor_id)}`;
    const av = document.createElement("span");
    av.className = "avatar avatar-pequeno";
    av.textContent = iniciales(r.autor_nombre);
    const info = document.createElement("span");
    info.className = "info";
    const n = document.createElement("strong");
    n.textContent = r.autor_nombre;
    const u = document.createElement("span");
    u.textContent = `@${r.autor_usuario} · publicó ${tiempoRelativo(r.publicado_en)}`;
    info.append(n, u);
    autor.append(av, info);

    const total = document.createElement("span");
    total.className = "etiqueta etiqueta-roja";
    total.innerHTML = `${icono("bandera", 13)}${r.total} reporte${Number(r.total) === 1 ? "" : "s"}`;
    cabeza.append(autor, total);
    cuerpo.appendChild(cabeza);

    if (r.texto) {
      const t = document.createElement("p");
      t.className = "reporte-texto";
      t.textContent = r.texto;
      cuerpo.appendChild(t);
    }

    const motivos = document.createElement("ul");
    motivos.className = "reporte-motivos";
    (r.detalles ?? []).forEach((d) => {
      const li = document.createElement("li");
      const m = document.createElement("strong");
      m.textContent = MOTIVOS[d.motivo] ?? d.motivo;
      const s = document.createElement("small");
      s.textContent = `Reportó @${d.usuario ?? "—"} · ${tiempoRelativo(d.fecha)}`;
      li.append(m, s);
      if (d.detalle) {
        const p = document.createElement("p");
        p.textContent = `“${d.detalle}”`;
        li.appendChild(p);
      }
      motivos.appendChild(li);
    });
    cuerpo.appendChild(motivos);

    const botones = document.createElement("div");
    botones.className = "reporte-botones";
    const mantener = document.createElement("button");
    mantener.type = "button";
    mantener.className = "boton boton-secundario";
    mantener.innerHTML = `${icono("check", 18)}Mantener`;
    mantener.addEventListener("click", () => resolver(r, "mantener", art));
    const eliminar = document.createElement("button");
    eliminar.type = "button";
    eliminar.className = "boton boton-peligro";
    eliminar.innerHTML = `${icono("basura", 18)}Eliminar contenido`;
    eliminar.addEventListener("click", () => resolver(r, "eliminar", art));
    botones.append(mantener, eliminar);
    cuerpo.appendChild(botones);

    art.append(medio, cuerpo);
    return art;
  }

  async function resolver(r, accion, tarjeta) {
    const ok = await dialogo({
      titulo: accion === "eliminar" ? "¿Eliminar este contenido?" : "¿Mantener este contenido?",
      mensaje:
        accion === "eliminar"
          ? `Se borra para siempre y @${r.autor_usuario} recibe un aviso de que no cumplía las normas.`
          : "La publicación se queda en la plataforma y los reportes se marcan como revisados.",
      aceptar: accion === "eliminar" ? "Eliminar" : "Mantener",
      peligro: accion === "eliminar",
    });
    if (!ok) return;

    const { data: ruta, error } = await supabase.rpc("resolver_reporte", { p_publicacion: r.publicacion_id, p_accion: accion });
    if (error) return nota("No se pudo completar la revisión.", "error");

    if (accion === "eliminar" && ruta) await supabase.storage.from("publicaciones").remove([ruta]);

    tarjeta.remove();
    nota(accion === "eliminar" ? "Contenido eliminado." : "Contenido mantenido.");
    contarReportes();
    if (!$("lista-reportes").children.length) cargarReportes();
  }
}
