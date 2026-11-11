import { supabase } from "./supabase.js";
import { iniciales } from "./sesion.js";
import { icono } from "./iconos.js";

export const MAX_VIDEO = 50 * 1024 * 1024;
export const MAX_SEGUNDOS = 60;
export const MAX_FOTO = 10 * 1024 * 1024;

export const TIPOS_VIDEO = { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" };
export const TIPOS_FOTO = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export const MOTIVOS = {
  inapropiado: "Contenido inapropiado",
  violencia: "Violencia o contenido peligroso",
  acoso: "Acoso o burlas",
  spam: "Spam o publicidad",
  falso: "Información falsa",
  otro: "Otro motivo",
};

export function tiempoRelativo(fecha) {
  const segundos = (Date.now() - new Date(fecha).getTime()) / 1000;
  if (segundos < 60) return "ahora";
  const minutos = Math.floor(segundos / 60);
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.floor(horas / 24);
  if (dias < 7) return `hace ${dias} d`;
  return new Date(fecha).toLocaleDateString("es-DO", { day: "numeric", month: "short", year: dias > 300 ? "numeric" : undefined });
}

export function numeroCorto(n = 0) {
  if (n >= 1000000) return (n / 1000000).toFixed(1).replace(".0", "") + " M";
  if (n >= 1000) return (n / 1000).toFixed(1).replace(".0", "") + " mil";
  return String(n);
}

export function crearAvatar(persona, clase = "") {
  const caja = document.createElement("span");
  caja.className = "avatar " + clase;
  if (persona?.avatar_url) {
    const img = document.createElement("img");
    img.src = persona.avatar_url;
    img.alt = "";
    img.loading = "lazy";
    caja.appendChild(img);
  } else {
    caja.textContent = iniciales(persona?.nombre ?? "");
  }
  return caja;
}

export function nota(texto, tipo = "ok") {
  let zona = document.querySelector(".notas");
  if (!zona) {
    zona = document.createElement("div");
    zona.className = "notas";
    zona.setAttribute("aria-live", "polite");
    document.body.appendChild(zona);
  }
  const el = document.createElement("div");
  el.className = "nota" + (tipo === "error" ? " nota-error" : "");
  el.textContent = texto;
  zona.appendChild(el);
  setTimeout(() => {
    el.classList.add("saliendo");
    setTimeout(() => el.remove(), 300);
  }, 3200);
}

export function dialogo({ titulo, mensaje = "", contenido = null, aceptar = "Aceptar", cancelar = "Cancelar", peligro = false }) {
  return new Promise((resolver) => {
    const d = document.createElement("dialog");
    d.className = "dialogo";

    const h = document.createElement("h2");
    h.textContent = titulo;
    d.appendChild(h);

    if (mensaje) {
      const p = document.createElement("p");
      p.className = "texto-suave";
      p.textContent = mensaje;
      d.appendChild(p);
    }

    if (contenido) d.appendChild(contenido);

    const botones = document.createElement("div");
    botones.className = "dialogo-botones";

    const no = document.createElement("button");
    no.type = "button";
    no.className = "boton boton-secundario";
    no.textContent = cancelar;

    const si = document.createElement("button");
    si.type = "button";
    si.className = "boton" + (peligro ? " boton-peligro" : "");
    si.textContent = aceptar;

    botones.append(no, si);
    d.appendChild(botones);
    document.body.appendChild(d);

    const terminar = (valor) => {
      d.close();
      d.remove();
      resolver(valor);
    };

    no.addEventListener("click", () => terminar(false));
    si.addEventListener("click", () => terminar(true));
    d.addEventListener("cancel", (e) => { e.preventDefault(); terminar(false); });
    d.addEventListener("click", (e) => { if (e.target === d) terminar(false); });
    d.showModal();
  });
}

export async function obtenerFeed({ modo = "para_ti", autor = null, antes = null, limite = 8 } = {}) {
  const { data, error } = await supabase.rpc("feed_publicaciones", {
    p_modo: modo,
    p_autor: autor,
    p_antes: antes,
    p_limite: limite,
  });
  if (error) throw error;
  return data ?? [];
}

export async function obtenerPerfilUsuario(id) {
  const { data, error } = await supabase.rpc("perfil_usuario", { p_id: id });
  if (error) throw error;
  return data?.[0] ?? null;
}

export async function cambiarMeGusta(publicacionId, usuarioId, activar) {
  const consulta = activar
    ? supabase.from("me_gusta").insert({ usuario_id: usuarioId, publicacion_id: publicacionId })
    : supabase.from("me_gusta").delete().eq("usuario_id", usuarioId).eq("publicacion_id", publicacionId);
  const { error } = await consulta;
  if (error && error.code !== "23505") throw error;
}

export async function cambiarSeguir(seguidoId, usuarioId, activar) {
  const consulta = activar
    ? supabase.from("seguidores").insert({ seguidor_id: usuarioId, seguido_id: seguidoId })
    : supabase.from("seguidores").delete().eq("seguidor_id", usuarioId).eq("seguido_id", seguidoId);
  const { error } = await consulta;
  if (error && error.code !== "23505") throw error;
}

export async function subirArchivo(bucket, carpeta, archivo, extension) {
  const ruta = `${carpeta}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from(bucket)
    .upload(ruta, archivo, { contentType: archivo.type, cacheControl: "31536000" });
  if (error) throw error;
  const { data } = supabase.storage.from(bucket).getPublicUrl(ruta);
  return { ruta, url: data.publicUrl };
}

export async function eliminarPublicacion(publicacion) {
  const { data, error } = await supabase
    .from("publicaciones")
    .delete()
    .eq("id", publicacion.id)
    .select("archivo_ruta");
  if (error) throw error;
  const ruta = data?.[0]?.archivo_ruta;
  if (ruta) await supabase.storage.from("publicaciones").remove([ruta]);
}

export async function abrirReporte(publicacionId, usuarioId) {
  const formulario = document.createElement("div");
  formulario.className = "reporte-form";

  const opciones = document.createElement("div");
  opciones.className = "reporte-opciones";
  Object.entries(MOTIVOS).forEach(([valor, texto], i) => {
    const label = document.createElement("label");
    label.className = "reporte-opcion";
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "motivo";
    radio.value = valor;
    if (i === 0) radio.checked = true;
    const span = document.createElement("span");
    span.textContent = texto;
    label.append(radio, span);
    opciones.appendChild(label);
  });

  const detalle = document.createElement("textarea");
  detalle.rows = 3;
  detalle.maxLength = 500;
  detalle.placeholder = "Cuéntale al administrador qué pasa (opcional)";

  formulario.append(opciones, detalle);

  const enviar = await dialogo({
    titulo: "Reportar publicación",
    mensaje: "Tu reporte es anónimo para el autor. El administrador lo revisará y decidirá si se queda o se elimina.",
    contenido: formulario,
    aceptar: "Enviar reporte",
    peligro: true,
  });

  if (!enviar) return false;

  const motivo = formulario.querySelector('input[name="motivo"]:checked').value;
  const { error } = await supabase.from("reportes").insert({
    publicacion_id: publicacionId,
    reportado_por: usuarioId,
    motivo,
    detalle: detalle.value.trim() || null,
  });

  if (error) {
    nota(error.code === "23505" ? "Ya reportaste esta publicación. El administrador la está revisando." : "No se pudo enviar el reporte.", "error");
    return false;
  }

  nota("Gracias. Tu reporte le llegó al administrador.");
  return true;
}

export async function compartirEnlace(url, texto = "Mira esto en Conecta JA") {
  try {
    if (navigator.share) {
      await navigator.share({ title: "Conecta JA", text: texto, url });
      return;
    }
    await navigator.clipboard.writeText(url);
    nota("Enlace copiado.");
  } catch {}
}

export function botonIcono(nombre, etiqueta, clase = "", tamano = 22) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = clase;
  b.setAttribute("aria-label", etiqueta);
  b.innerHTML = icono(nombre, tamano);
  return b;
}

const VERSICULOS = [
  ["Todo lo puedo en Cristo que me fortalece.", "Filipenses 4:13"],
  ["Lámpara es a mis pies tu palabra, y lumbrera a mi camino.", "Salmos 119:105"],
  ["Porque yo sé los pensamientos que tengo acerca de vosotros, dice Jehová, pensamientos de paz, y no de mal, para daros el fin que esperáis.", "Jeremías 29:11"],
  ["Ninguno tenga en poco tu juventud, sino sé ejemplo de los creyentes en palabra, conducta, amor, espíritu, fe y pureza.", "1 Timoteo 4:12"],
  ["Fíate de Jehová de todo tu corazón, y no te apoyes en tu propia prudencia.", "Proverbios 3:5"],
  ["Mira que te mando que te esfuerces y seas valiente; no temas ni desmayes, porque Jehová tu Dios estará contigo dondequiera que vayas.", "Josué 1:9"],
  ["Jehová es mi pastor; nada me faltará.", "Salmos 23:1"],
  ["Venid a mí todos los que estáis trabajados y cargados, y yo os haré descansar.", "Mateo 11:28"],
  ["El amor es sufrido, es benigno; el amor no tiene envidia, el amor no es jactancioso, no se envanece.", "1 Corintios 13:4"],
  ["Acuérdate de tu Creador en los días de tu juventud.", "Eclesiastés 12:1"],
  ["Pero los que esperan a Jehová tendrán nuevas fuerzas; levantarán alas como las águilas.", "Isaías 40:31"],
  ["Echando toda vuestra ansiedad sobre él, porque él tiene cuidado de vosotros.", "1 Pedro 5:7"],
];

export function versiculoDeRespaldo(fecha = new Date()) {
  const inicio = new Date(fecha.getFullYear(), 0, 0);
  const dia = Math.floor((fecha - inicio) / 86400000);
  const [texto, referencia] = VERSICULOS[dia % VERSICULOS.length];
  return { texto, referencia };
}

export function hoyLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/* ==========================================================================
   MÓDULO DE EVENTOS (HU-15)
   ========================================================================== */

/**
 * Obtener eventos con filtros aplicados (Nombre, Categoría, Fecha)
 */
export async function obtenerEventos({ texto = '', categoria = '', fecha = '' } = {}) {
  let query = supabase
    .from('eventos')
    .select('*')
    .order('fecha_inicio', { ascending: true });

  if (texto.trim() !== '') {
    query = query.or(`titulo.ilike.%${texto}%,descripcion.ilike.%${texto}%,ubicacion.ilike.%${texto}%`);
  }

  if (categoria && categoria !== 'todas') {
    query = query.eq('categoria', categoria);
  }

  if (fecha) {
    const fechaInicioDia = `${fecha}T00:00:00.000Z`;
    const fechaFinDia = `${fecha}T23:59:59.999Z`;
    query = query.gte('fecha_inicio', fechaInicioDia).lte('fecha_inicio', fechaFinDia);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error al obtener eventos:', error.message);
    return [];
  }

  return data ?? [];
}
