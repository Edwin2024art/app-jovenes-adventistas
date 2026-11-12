import { supabase } from "./supabase.js";
import { RUTAS } from "./sesion.js";
import { icono } from "./iconos.js";
import { dialogo } from "./contenido.js";

export const CATEGORIAS = ["Espiritual", "Música", "Deportes", "Campamento", "Social"];

const COLORES = {
  Espiritual: { fondo: "#E2F1EA", texto: "#0B5D40" },
  Música: { fondo: "#FFF4C2", texto: "#6B5600" },
  Deportes: { fondo: "#E3ECFB", texto: "#1D4E9E" },
  Campamento: { fondo: "#F1EAE0", texto: "#6B4A1F" },
  Social: { fondo: "#F6E6EE", texto: "#8A2D5A" },
};

export function colorCategoria(categoria) {
  return COLORES[categoria] ?? { fondo: "#F1F3EF", texto: "#3A4842" };
}

function inicioDelDia(fechaTexto) {
  const [a, m, d] = fechaTexto.split("-").map(Number);
  return new Date(a, m - 1, d);
}

export async function obtenerEventos({ texto = "", categoria = "", fecha = "", cuando = "proximos", limite = 60 } = {}) {
  const ahora = new Date();
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()).toISOString();

  let consulta = supabase
    .from("eventos")
    .select("id, titulo, descripcion, fecha_inicio, ubicacion, categoria, imagen_url, imagen_ruta")
    .limit(limite);

  const termino = texto.replace(/[,()%*\\]/g, " ").trim();
  if (termino) {
    consulta = consulta.or(`titulo.ilike.%${termino}%,descripcion.ilike.%${termino}%,ubicacion.ilike.%${termino}%`);
  }

  if (categoria && CATEGORIAS.includes(categoria)) {
    consulta = consulta.eq("categoria", categoria);
  }

  if (fecha) {
    const desde = inicioDelDia(fecha);
    const hasta = new Date(desde);
    hasta.setDate(hasta.getDate() + 1);
    consulta = consulta.gte("fecha_inicio", desde.toISOString()).lt("fecha_inicio", hasta.toISOString());
  } else if (cuando === "proximos") {
    consulta = consulta.gte("fecha_inicio", hoy);
  } else if (cuando === "pasados") {
    consulta = consulta.lt("fecha_inicio", hoy);
  }

  consulta = consulta.order("fecha_inicio", { ascending: cuando !== "pasados" || Boolean(fecha) });

  const { data, error } = await consulta;
  if (error) throw error;
  return data ?? [];
}

export async function obtenerEvento(id) {
  const { data, error } = await supabase
    .from("eventos")
    .select("id, titulo, descripcion, fecha_inicio, ubicacion, categoria, imagen_url, imagen_ruta")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export function fechaLarga(fecha) {
  const d = new Date(fecha);
  const dia = d.toLocaleDateString("es-DO", { weekday: "long", day: "numeric", month: "long" });
  const hora = d.toLocaleTimeString("es-DO", { hour: "numeric", minute: "2-digit" });
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)} · ${hora}`;
}

export function cajaFecha(fecha, clase = "evento-fecha") {
  const d = new Date(fecha);
  const caja = document.createElement("span");
  caja.className = clase;
  const dia = document.createElement("strong");
  dia.textContent = d.getDate();
  const mes = document.createElement("span");
  mes.textContent = d.toLocaleDateString("es-DO", { month: "short" }).replace(".", "");
  caja.append(dia, mes);
  return caja;
}

export function etiquetaCategoria(categoria) {
  const et = document.createElement("span");
  et.className = "evento-categoria";
  const c = colorCategoria(categoria);
  et.style.background = c.fondo;
  et.style.color = c.texto;
  et.textContent = categoria;
  return et;
}

export function enlaceEvento(id) {
  return `${RUTAS.eventos}?id=${encodeURIComponent(id)}`;
}

export function tarjetaEventoCompacta(e) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "evento-mini";
  b.setAttribute("aria-label", `${e.titulo}. Ver detalles`);
  b.addEventListener("click", () => abrirEvento(e));

  const cabeza = document.createElement("span");
  cabeza.className = "evento-mini-cabeza";
  cabeza.appendChild(cajaFecha(e.fecha_inicio));

  if (e.imagen_url) {
    const img = document.createElement("img");
    img.className = "evento-mini-imagen";
    img.src = e.imagen_url;
    img.alt = "";
    img.loading = "lazy";
    cabeza.appendChild(img);
  } else {
    cabeza.appendChild(etiquetaCategoria(e.categoria));
  }

  const titulo = document.createElement("strong");
  titulo.className = "evento-mini-titulo";
  titulo.textContent = e.titulo;

  const lugar = document.createElement("span");
  lugar.className = "evento-mini-lugar";
  lugar.innerHTML = icono("ubicacion", 15);
  lugar.append(e.ubicacion);

  b.append(cabeza, titulo, lugar);
  if (e.imagen_url) b.appendChild(etiquetaCategoria(e.categoria));
  return b;
}

export function abrirEvento(e) {
  const cont = document.createElement("div");
  cont.className = "evento-detalle";

  if (e.imagen_url) {
    const img = document.createElement("img");
    img.className = "evento-detalle-imagen";
    img.src = e.imagen_url;
    img.alt = "";
    cont.appendChild(img);
  }

  cont.appendChild(etiquetaCategoria(e.categoria));

  const datos = document.createElement("ul");
  datos.className = "evento-detalle-datos";
  [
    ["calendario", fechaLarga(e.fecha_inicio)],
    ["ubicacion", e.ubicacion],
  ].forEach(([ic, texto]) => {
    const li = document.createElement("li");
    li.innerHTML = icono(ic, 18);
    li.append(texto);
    datos.appendChild(li);
  });
  cont.appendChild(datos);

  const desc = document.createElement("p");
  desc.className = "evento-detalle-texto";
  desc.textContent = e.descripcion;
  cont.appendChild(desc);

  return dialogo({ titulo: e.titulo, contenido: cont, aceptar: "Cerrar", cancelar: null });
}
