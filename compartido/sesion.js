import { supabase } from "./supabase.js";

export const RUTAS = {
  principal: new URL("../", import.meta.url).href,
  login: new URL("../login/", import.meta.url).href,
  inicio: new URL("../inicio/", import.meta.url).href,
  videos: new URL("../videos/", import.meta.url).href,
  comunidades: new URL("../comunidades/", import.meta.url).href,
  eventos: new URL("../eventos/", import.meta.url).href,
  crear: new URL("../crear/", import.meta.url).href,
  buscar: new URL("../buscar/", import.meta.url).href,
  perfil: new URL("../perfil/", import.meta.url).href,
  notificaciones: new URL("../notificaciones/", import.meta.url).href,
  configuracion: new URL("../configuracion/", import.meta.url).href,
  administrador: new URL("../administrador/", import.meta.url).href,
  chat: new URL("../chat/", import.meta.url).href,
};

export async function obtenerPerfil() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return null;
  const { data, error } = await supabase
    .from("perfiles")
    .select("*")
    .eq("id", session.user.id)
    .single();
  if (error) return null;
  return data;
}

export function rutaSegunRol(rol) {
  return rol === "admin" ? RUTAS.administrador : RUTAS.inicio;
}

export async function protegerPagina(rolRequerido) {
  const perfil = await obtenerPerfil();
  if (!perfil) {
    location.replace(RUTAS.login);
    return null;
  }
  if (rolRequerido && perfil.rol !== rolRequerido) {
    location.replace(rutaSegunRol(perfil.rol));
    return null;
  }
  document.body.classList.remove("cargando");
  return perfil;
}

export async function cerrarSesion() {
  await supabase.auth.signOut();
  location.replace(RUTAS.login);
}

export function traducirError(mensaje = "") {
  const m = mensaje.toLowerCase();
  if (m.includes("invalid login credentials")) return "Correo o contraseña incorrectos.";
  if (m.includes("email not confirmed")) return "Todavía no has confirmado tu correo. Revisa tu bandeja de entrada.";
  if (m.includes("user already registered")) return "Ya existe una cuenta con ese correo.";
  if (m.includes("password should be at least")) return "La contraseña debe tener al menos 6 caracteres.";
  if (m.includes("unable to validate email") || m.includes("invalid format")) return "El correo no es válido.";
  if (m.includes("database error saving new user")) return "Ese nombre de usuario ya está en uso.";
  if (m.includes("should be different")) return "La nueva contraseña tiene que ser diferente a la anterior.";
  if (m.includes("weak") || m.includes("pwned")) return "Esa contraseña es muy débil. Prueba con otra más segura.";
  if (m.includes("email rate limit")) return "Se enviaron demasiados correos en poco tiempo. Intenta de nuevo en un rato.";
  if (m.includes("for security purposes")) return "Por seguridad, espera unos segundos antes de volver a intentarlo.";
  if (m.includes("rate limit") || m.includes("too many")) return "Demasiados intentos. Espera un momento y vuelve a probar.";
  return "Ocurrió un error: " + mensaje;
}

export function iniciales(nombre = "") {
  return nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function limpiarBusqueda(texto) {
  return texto.replace(/[,()%*\\]/g, " ").trim();
}
