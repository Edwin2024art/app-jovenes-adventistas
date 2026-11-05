import { supabase } from "./supabase.js";

// Valores que se usan si el usuario todavía no ha guardado nada
export const PRIVACIDAD_POR_DEFECTO = {
  perfil_publico: true,
  mostrar_foto: true,
  mostrar_correo: false,
  mostrar_estado_activo: true,
  confirmacion_lectura: true,
};

const CAMPOS = Object.keys(PRIVACIDAD_POR_DEFECTO);

async function idUsuarioActual() {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.user.id ?? null;
}

// ---------- Mis preferencias ----------

export async function obtenerPrivacidad() {
  const id = await idUsuarioActual();
  if (!id) return null;
  const { data, error } = await supabase
    .from("privacidad")
    .select(CAMPOS.join(","))
    .eq("usuario_id", id)
    .maybeSingle();
  if (error) throw error;
  return { ...PRIVACIDAD_POR_DEFECTO, ...(data ?? {}) };
}

// cambios = { mostrar_foto: false } (solo los campos que cambian)
export async function guardarPrivacidad(cambios) {
  const id = await idUsuarioActual();
  if (!id) throw new Error("No hay sesión iniciada.");
  const limpio = {};
  for (const campo of CAMPOS) {
    if (campo in cambios) limpio[campo] = Boolean(cambios[campo]);
  }
  const { error } = await supabase
    .from("privacidad")
    .upsert({ usuario_id: id, ...limpio });
  if (error) throw error;
}

// ---------- Ver a otros usuarios (respeta su privacidad) ----------
// Nunca leas "perfiles" directo para mostrar a otro usuario: usa estas funciones.

export async function buscarPerfiles(texto) {
  const { data, error } = await supabase.rpc("buscar_perfiles", { texto });
  if (error) throw error;
  return data ?? [];
}

export async function obtenerPerfilVisible(idUsuario) {
  const { data, error } = await supabase.rpc("obtener_perfil_visible", {
    p_id: idUsuario,
  });
  if (error) throw error;
  return data?.[0] ?? null;
}

// Para el chat: ¿este usuario permite que se vea su "visto"?
export async function permiteVisto(idUsuario) {
  const { data, error } = await supabase.rpc("permite_visto", { p_id: idUsuario });
  if (error) throw error;
  return data !== false;
}

// ---------- Estado "activo" ----------

let latidoIniciado = false;

export async function registrarActividad() {
  await supabase.rpc("registrar_actividad");
}

// Avisa a la base de datos cada minuto que el usuario está en la página
export function iniciarActividad() {
  if (latidoIniciado) return;
  latidoIniciado = true;
  registrarActividad();
  setInterval(() => {
    if (document.visibilityState === "visible") registrarActividad();
  }, 60000);
}

// Convierte la fecha en texto: "Activo ahora", "Activo hace 5 min"...
export function textoActividad(activoEn) {
  if (!activoEn) return "";
  const minutos = (Date.now() - new Date(activoEn).getTime()) / 60000;
  if (minutos < 3) return "Activo ahora";
  if (minutos < 60) return `Activo hace ${Math.floor(minutos)} min`;
  if (minutos < 1440) return `Activo hace ${Math.floor(minutos / 60)} h`;
  return "";
}