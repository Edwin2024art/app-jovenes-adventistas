import { protegerPagina, iniciales, limpiarBusqueda, RUTAS } from "../compartido/sesion.js";
import { buscarPerfiles, textoActividad } from "../compartido/privacidad.js";
import { montarMenu } from "../compartido/menu.js";
import { icono } from "../compartido/iconos.js";
import { supabase } from "../compartido/supabase.js"; // Aseguramos la importación de supabase por si acaso

const perfil = await protegerPagina();

if (perfil) {
  montarMenu(perfil, "buscar");

  const buscador = document.getElementById("buscador");
  const resultados = document.getElementById("resultados");
  const estado = document.getElementById("estado-busqueda");
  const tipoFiltro = document.getElementById("tipo-filtro"); // Selector de usuarios/eventos
  let temporizador;

  const inicial = new URLSearchParams(location.search).get("q");
  if (inicial) {
    buscador.value = inicial;
    ejecutarBusqueda(inicial);
  } else {
    buscador.focus();
  }

  buscador.addEventListener("input", () => {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => ejecutarBusqueda(buscador.value), 300);
  });

  // Si cambia el tipo de filtro, relanzamos la búsqueda si ya hay texto
  if (tipoFiltro) {
    tipoFiltro.addEventListener("change", () => {
      if (buscador.value.trim().length >= 2) {
        ejecutarBusqueda(buscador.value);
      }
    });
  }

  async function ejecutarBusqueda(texto) {
    const termino = limpiarBusqueda(texto);
    resultados.innerHTML = "";

    if (termino.length < 2) {
      estado.textContent = "Escribe al menos 2 letras para buscar.";
      return;
    }

    const tipoSeleccionado = tipoFiltro ? tipoFiltro.value : "usuarios";

    if (tipoSeleccionado === "eventos") {
      await buscarEventos(termino);
    } else {
      await buscarUsuarios(termino);
    }
  }

  async function buscarUsuarios(termino) {
    estado.textContent = "Buscando usuarios...";

    let data;
    try {
      data = await buscarPerfiles(termino);
    } catch {
      estado.textContent = "No se pudo buscar. Intenta de nuevo.";
      return;
    }

    data = data.filter((p) => p.id !== perfil.id);

    if (!data.length) {
      estado.textContent = `No encontramos a nadie con "${termino}".`;
      return;
    }

    estado.textContent = `${data.length} resultado${data.length === 1 ? "" : "s"}`;
    data.forEach((p) => resultados.appendChild(tarjetaUsuario(p)));
  }

  async function buscarEventos(termino) {
    estado.textContent = "Buscando eventos...";

    try {
      // Consulta a la tabla de eventos en Supabase (según tu esquema de la HU-15)
      const { data, error } = await supabase
        .from('eventos')
        .select('*')
        .ilike('titulo', `%${termino}%`);

      if (error) throw error;

      if (!data || !data.length) {
        estado.textContent = `No encontramos eventos con "${termino}".`;
        return;
      }

      estado.textContent = `${data.length} evento${data.length === 1 ? "" : "s"} encontrado${data.length === 1 ? "" : "s"}`;
      data.forEach((e) => resultados.appendChild(tarjetaEvento(e)));

    } catch (error) {
      console.error("Error al buscar eventos:", error);
      estado.textContent = "No se pudieron buscar los eventos. Intenta de nuevo.";
    }
  }

  function tarjetaUsuario(p) {
    const li = document.createElement("li");
    li.className = "tarjeta-usuario";

    const enlacePerfil = document.createElement("a");
    enlacePerfil.className = "tarjeta-usuario-enlace";
    enlacePerfil.href = `${RUTAS.perfil}?u=${encodeURIComponent(p.id)}`;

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

    const actividad = textoActividad(p.activo_en);
    if (actividad) {
      const estadoActivo = document.createElement("span");
      estadoActivo.className = "activo";
      estadoActivo.textContent = "● " + actividad;
      info.appendChild(estadoActivo);
    }

    enlacePerfil.append(avatar, info);

    const enlace = document.createElement("a");
    enlace.className = "boton boton-secundario boton-pequeno";
    enlace.href = `${RUTAS.chat}?con=${encodeURIComponent(p.id)}`;
    enlace.setAttribute("aria-label", `Enviar mensaje a ${p.nombre}`);
    enlace.innerHTML = icono("mensaje", 18);

    li.append(enlacePerfil, enlace);
    return li;
  }

  function tarjetaEvento(e) {
    const li = document.createElement("li");
    li.className = "tarjeta-usuario"; // Reutilizamos la clase de tarjeta para mantener consistencia visual

    const info = document.createElement("div");
    info.className = "info";
    
    const titulo = document.createElement("strong");
    titulo.textContent = e.titulo || "Evento sin título";
    
    const detalles = document.createElement("span");
    detalles.textContent = `${e.fecha ? e.fecha : ''} ${e.ubicacion ? '- ' + e.ubicacion : ''}`;
    
    info.append(titulo, detalles);
    li.append(info);
    
    return li;
  }
}