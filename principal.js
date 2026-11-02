import { obtenerPerfil, rutaSegunRol, RUTAS } from "./compartido/sesion.js";

const perfil = await obtenerPerfil();
location.replace(perfil ? rutaSegunRol(perfil.rol) : RUTAS.login + location.search + location.hash);
