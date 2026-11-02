import { supabase } from "../compartido/supabase.js";
import { protegerPagina, cerrarSesion, iniciales, limpiarBusqueda, RUTAS } from "../compartido/sesion.js";

const perfil = await protegerPagina("usuario");

if (perfil) {
  document.getElementById("saludo").textContent = `Hola, ${perfil.nombre.split(" ")[0]}`;
  document.getElementById("mi-usuario").textContent = "@" + perfil.usuario;
  document.getElementById("mi-avatar").textContent = iniciales(perfil.nombre);
  document.getElementById("btn-salir").addEventListener("click", cerrarSesion);

  const buscador = document.getElementById("buscador");
  const resultados = document.getElementById("resultados");
  const estado = document.getElementById("estado-busqueda");
  let temporizador;

  buscador.addEventListener("input", () => {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => buscar(buscador.value), 300);
  });

  async function buscar(texto) {
    const termino = limpiarBusqueda(texto);
    resultados.innerHTML = "";

    if (termino.length < 2) {
      estado.textContent = "Escribe al menos 2 letras para buscar.";
      return;
    }

    estado.textContent = "Buscando...";

    const { data, error } = await supabase
      .from("perfiles")
      .select("id, nombre, usuario, avatar_url")
      .or(`nombre.ilike.%${termino}%,usuario.ilike.%${termino}%`)
      .neq("id", perfil.id)
      .order("nombre")
      .limit(20);

    if (error) {
      estado.textContent = "No se pudo buscar. Intenta de nuevo.";
      return;
    }

    if (!data.length) {
      estado.textContent = `No encontramos a nadie con "${termino}".`;
      return;
    }

    estado.textContent = `${data.length} resultado${data.length === 1 ? "" : "s"}`;
    data.forEach((p) => resultados.appendChild(tarjetaUsuario(p)));
  }

  function tarjetaUsuario(p) {
    const li = document.createElement("li");
    li.className = "tarjeta-usuario";

    const avatar = document.createElement("div");
    avatar.className = "avatar";
    if (p.avatar_url) {
      const img = document.createElement("img");
      img.src = p.avatar_url;
      img.alt = "";
      avatar.appendChild(img);
    } else {
      avatar.textContent = iniciales(p.nombre);
    }

    const info = document.createElement("div");
    info.className = "info";
    const nombre = document.createElement("strong");
    nombre.textContent = p.nombre;
    const usuario = document.createElement("span");
    usuario.textContent = "@" + p.usuario;
    info.append(nombre, usuario);

    const enlace = document.createElement("a");
    enlace.className = "boton boton-pequeno";
    enlace.href = `${RUTAS.chat}?con=${encodeURIComponent(p.id)}`;
    enlace.textContent = "Mensaje";

    li.append(avatar, info, enlace);
    return li;
  }
}
