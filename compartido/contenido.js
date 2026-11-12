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

    if (cancelar) botones.append(no);
    botones.append(si);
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

export function explicarError(error, archivoSql) {
  const codigo = error?.code ?? "";
  const texto = String(error?.message ?? "").toLowerCase();
  if (["42P01", "42883", "PGRST202", "PGRST205"].includes(codigo) || texto.includes("does not exist") || texto.includes("could not find")) {
    return `Falta configurar la base de datos: corre ${archivoSql} en Supabase.`;
  }
  if (codigo === "42501" || texto.includes("permission denied") || texto.includes("row-level security")) {
    return "No tienes permiso para hacer esto.";
  }
  if (texto.includes("failed to fetch") || texto.includes("network")) {
    return "Revisa tu conexión e intenta de nuevo.";
  }
  return "Intenta de nuevo en un momento.";
}

export function hoyLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
