import { protegerPagina, cerrarSesion, iniciales, limpiarBusqueda } from "../compartido/sesion.js";
import { RUTAS } from "../compartido/sesion.js";
import { buscarPerfiles, iniciarActividad, textoActividad } from "../compartido/privacidad.js";

const perfil = await protegerPagina("usuario");

if (perfil) {
  iniciarActividad();

  document.getElementById("saludo").textContent = `Hola, ${perfil.nombre.split(" ")[0]}`;
  document.getElementById("mi-usuario").textContent = "@" + perfil.usuario;
  const miAvatar = document.getElementById("mi-avatar");
  if (perfil.avatar_url) {
    const img = document.createElement("img");
    img.src = perfil.avatar_url;
    img.alt = "";
    miAvatar.appendChild(img);
  } else {
    miAvatar.textContent = iniciales(perfil.nombre);
  }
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

    let data;
    try {
      data = await buscarPerfiles(termino);
    } catch {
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

    // Solo llega con valor si el usuario permite mostrar su estado activo
    const actividad = textoActividad(p.activo_en);
    if (actividad) {
      const estadoActivo = document.createElement("span");
      estadoActivo.textContent = actividad;
      info.appendChild(estadoActivo);
    }

    const enlace = document.createElement("a");
    enlace.className = "boton boton-pequeno";
    enlace.href = `${RUTAS.chat}?con=${encodeURIComponent(p.id)}`;
    enlace.textContent = "Mensaje";

    li.append(avatar, info, enlace);
    return li;
  }
}