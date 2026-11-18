import { supabase } from "./supabase.js";
import { RUTAS } from "./sesion.js";
import { icono } from "./iconos.js";
import { dialogo } from "./contenido.js";

export const ACCESOS = { publica: "Pública", privada: "Privada" };

export const FORMATOS = {
  "image/jpeg": { tipo: "foto", limite: 10 },
  "image/png": { tipo: "foto", limite: 10 },
  "image/webp": { tipo: "foto", limite: 10 },
  "video/mp4": { tipo: "video", limite: 50 },
  "video/webm": { tipo: "video", limite: 50 },
  "video/quicktime": { tipo: "video", limite: 50 },
  "audio/mpeg": { tipo: "audio", limite: 50 },
  "audio/wav": { tipo: "audio", limite: 50 },
  "audio/ogg": { tipo: "audio", limite: 50 },
  "audio/mp4": { tipo: "audio", limite: 50 },
  "audio/x-m4a": { tipo: "audio", limite: 50 },
  "audio/aac": { tipo: "audio", limite: 50 },
  "application/pdf": { tipo: "documento", limite: 20 },
  "application/msword": { tipo: "documento", limite: 20 },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": { tipo: "documento", limite: 20 },
};

export const ACEPTA_ARCHIVOS = Object.keys(FORMATOS).join(",") + ",.doc,.docx,.m4a";

const POR_EXTENSION = {
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  m4a: "audio/x-m4a",
  mov: "video/quicktime",
};

export function formatoDe(archivo) {
  const ext = archivo.name.split(".").pop().toLowerCase();
  const mime = FORMATOS[archivo.type] ? archivo.type : POR_EXTENSION[ext];
  return mime ? { mime, ...FORMATOS[mime] } : null;
}

export function enlaceComunidad(id, extra = "") {
  return `${RUTAS.comunidades}detalle/?id=${encodeURIComponent(id)}${extra}`;
}

export function mensajeError(error, porDefecto = "Ocurrió un error. Intenta de nuevo.") {
  if (!error) return porDefecto;
  const codigo = error.code ?? "";
  const texto = String(error.message ?? "");
  if (codigo === "23505") return "Ya existe una comunidad con ese nombre.";
  if (codigo === "23514") return "Revisa los datos: el nombre debe tener entre 3 y 60 caracteres y la descripción máximo 300.";
  if (["42P01", "42883", "PGRST202", "PGRST205"].includes(codigo) || texto.includes("does not exist") || texto.includes("Could not find")) {
    return "Falta configurar la base de datos: corre supabase/comunidades.sql en Supabase.";
  }
  if (codigo === "P0001" && texto) return texto;
  if (texto.toLowerCase().includes("row-level security")) return "Debes ser miembro de la comunidad para hacer esto.";
  if (texto.toLowerCase().includes("failed to fetch")) return "Revisa tu conexión e intenta de nuevo.";
  return porDefecto;
}

async function rpc(nombre, parametros) {
  const { data, error } = await supabase.rpc(nombre, parametros);
  if (error) throw error;
  return data;
}

export async function listarTemas() {
  const { data, error } = await supabase
    .from("temas")
    .select("clave, nombre, icono, es_base")
    .order("es_base", { ascending: false })
    .order("nombre");
  if (error) throw error;
  return data ?? [];
}

export const crearTema = (nombre) => rpc("crear_tema", { p_nombre: nombre });

export async function listarComunidades({ texto = "", tema = "", soloMias = false } = {}) {
  return (await rpc("listar_comunidades", { p_texto: texto || null, p_tema: tema || null, p_solo_mias: soloMias })) ?? [];
}

export async function detalleComunidad(id) {
  const data = await rpc("detalle_comunidad", { p_id: id });
  return Array.isArray(data) ? data[0] ?? null : data;
}

export const crearComunidad = ({ nombre, descripcion, tema, acceso }) =>
  rpc("crear_comunidad", { p_nombre: nombre, p_descripcion: descripcion, p_tema: tema, p_acceso: acceso });

export const editarComunidad = (id, { nombre, descripcion, tema, acceso }) =>
  rpc("editar_comunidad", { p_id: id, p_nombre: nombre, p_descripcion: descripcion, p_tema: tema, p_acceso: acceso });

export async function eliminarComunidad(id) {
  const { data } = await supabase
    .from("comunidad_publicaciones")
    .select("archivo_ruta")
    .eq("comunidad_id", id)
    .not("archivo_ruta", "is", null);
  const rutas = (data ?? []).map((p) => p.archivo_ruta);
  if (rutas.length) await supabase.storage.from("comunidades").remove(rutas);
  await rpc("eliminar_comunidad", { p_id: id });
}

export const unirseComunidad = (id) => rpc("unirse_comunidad", { p_id: id });
export const salirComunidad = (id) => rpc("salir_comunidad", { p_id: id });
export const listarSolicitudes = async (id) => (await rpc("listar_solicitudes", { p_comunidad: id })) ?? [];
export const responderSolicitud = (id, usuario, aprobar) =>
  rpc("responder_solicitud", { p_comunidad: id, p_usuario: usuario, p_aprobar: aprobar });
export const listarMiembros = async (id) => (await rpc("listar_miembros", { p_comunidad: id })) ?? [];
export const expulsarMiembro = (id, usuario) => rpc("expulsar_miembro", { p_comunidad: id, p_usuario: usuario });
export const nombrarAdministrador = (id, usuario) => rpc("nombrar_administrador", { p_comunidad: id, p_usuario: usuario });

export function iconoComunidad(c, tamano = 24) {
  const caja = document.createElement("span");
  caja.className = "comunidad-icono";
  caja.innerHTML = icono(c.tema_icono || "comunidad", tamano);
  return caja;
}

export function etiquetaAcceso(acceso) {
  const e = document.createElement("span");
  e.className = "etiqueta comunidad-acceso";
  e.innerHTML = acceso === "privada" ? icono("candado", 13) : icono("usuarios", 13);
  e.append(ACCESOS[acceso] ?? "Pública");
  return e;
}

export async function formularioComunidad({ temas, inicial = null, guardar }) {
  const caja = document.createElement("div");
  caja.className = "form-comunidad";
  caja.innerHTML = `
    <div class="campo-grupo">
      <label for="fc-nombre">Nombre</label>
      <input type="text" id="fc-nombre" maxlength="60" placeholder="Ej: Jóvenes que alaban">
    </div>
    <div class="campo-grupo">
      <label for="fc-tema">Tema</label>
      <select id="fc-tema"></select>
    </div>
    <div class="campo-grupo" id="fc-grupo-nuevo" hidden>
      <label for="fc-tema-nuevo">Nombre del tema nuevo</label>
      <input type="text" id="fc-tema-nuevo" maxlength="40" placeholder="Ej: Misiones">
      <span class="ayuda-campo">Otras comunidades también lo van a poder usar.</span>
    </div>
    <div class="campo-grupo">
      <span class="etiqueta-campo">¿Quién puede entrar?</span>
      <div class="fc-accesos">
        <label class="fc-acceso">
          <input type="radio" name="fc-acceso" value="publica">
          <span><strong>Pública</strong><small>Cualquiera se une al momento.</small></span>
        </label>
        <label class="fc-acceso">
          <input type="radio" name="fc-acceso" value="privada">
          <span><strong>Privada</strong><small>Mandan una solicitud y tú decides.</small></span>
        </label>
      </div>
    </div>
    <div class="campo-grupo">
      <label for="fc-desc">Descripción</label>
      <textarea id="fc-desc" rows="3" maxlength="300" placeholder="¿De qué trata esta comunidad?"></textarea>
      <span class="ayuda-campo fc-contador"><span id="fc-contador">0</span>/300</span>
    </div>
    <p class="fc-error" hidden></p>`;

  const $ = (s) => caja.querySelector(s);
  const select = $("#fc-tema");
  temas.forEach((t) => select.add(new Option(t.nombre, t.clave)));
  select.add(new Option("+ Crear un tema nuevo", "__nuevo"));

  $("#fc-nombre").value = inicial?.nombre ?? "";
  $("#fc-desc").value = inicial?.descripcion ?? "";
  $("#fc-contador").textContent = $("#fc-desc").value.length;
  select.value = inicial?.tema && temas.some((t) => t.clave === inicial.tema) ? inicial.tema : temas[0]?.clave ?? "__nuevo";
  caja.querySelector(`input[value="${inicial?.acceso === "privada" ? "privada" : "publica"}"]`).checked = true;

  const alCambiarTema = () => ($("#fc-grupo-nuevo").hidden = select.value !== "__nuevo");
  select.addEventListener("change", alCambiarTema);
  alCambiarTema();
  $("#fc-desc").addEventListener("input", () => ($("#fc-contador").textContent = $("#fc-desc").value.length));

  const aviso = $(".fc-error");

  while (true) {
    const ok = await dialogo({
      titulo: inicial ? "Editar comunidad" : "Nueva comunidad",
      contenido: caja,
      aceptar: inicial ? "Guardar" : "Crear comunidad",
      cancelar: "Cancelar",
    });
    if (!ok) return null;

    const nombre = $("#fc-nombre").value.trim();
    const descripcion = $("#fc-desc").value.trim();
    const acceso = caja.querySelector('input[name="fc-acceso"]:checked').value;
    let tema = select.value;
    let problema = "";

    if (nombre.length < 3) problema = "El nombre debe tener al menos 3 letras.";
    else if (tema === "__nuevo" && $("#fc-tema-nuevo").value.trim().length < 3) problema = "Escribe el nombre del tema nuevo (mínimo 3 letras).";

    if (!problema && tema === "__nuevo") {
      try {
        tema = await crearTema($("#fc-tema-nuevo").value.trim());
      } catch (e) {
        problema = mensajeError(e, "No se pudo crear el tema.");
      }
    }

    if (!problema) {
      try {
        return await guardar({ nombre, descripcion, tema, acceso });
      } catch (e) {
        problema = mensajeError(e, "No se pudo guardar. Intenta de nuevo.");
      }
    }

    aviso.textContent = problema;
    aviso.hidden = false;
  }
}
