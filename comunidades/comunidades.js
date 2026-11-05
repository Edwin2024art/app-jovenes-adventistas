import { protegerPagina } from "../compartido/sesion.js";
import { montarMenu } from "../compartido/menu.js";

const perfil = await protegerPagina();

if (perfil) {
  montarMenu(perfil, "comunidades");
}
