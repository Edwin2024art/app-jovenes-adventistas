import { protegerPagina, iniciales, limpiarBusqueda, RUTAS } from "../compartido/sesion.js";
import { buscarPerfiles, textoActividad } from "../compartido/privacidad.js";
import { montarMenu } from "../compartido/menu.js";
import { icono } from "../compartido/iconos.js";
import { obtenerEventos, cajaFecha, enlaceEvento, fechaLarga } from "../compartido/eventos.js";

const perfil = await protegerPagina();

if (perfil) {
  montarMenu(perfil, "buscar");

  const buscador = document.getElementById("buscador");
  const resultados = document.getElementById("resultados");
  const estado = document.getElementById("estado-busqueda");
  let temporizador;
  let tipo = new URLSearchParams(location.search).get("tipo") === "eventos" ? "eventos" : "personas";
  let peticion = 0;

  const AYUDA = {
    personas: "Encuentra a otros miembros por su nombre o usuario, síguelos y conversa con ellos.",
    eventos: "Busca actividades por nombre, lugar o descripción.",
  };

  document.querySelectorAll("[data-tipo]").forEach((b) =>
    b.addEventListener("click", () => cambiarTipo(b.dataset.tipo))
  );
  cambiarTipo(tipo, false);

  function cambiarTipo(nuevo, relanzar = true) {
    tipo = nuevo;
    document.querySelectorAll("[data-tipo]").forEach((x) => {
      x.classList.toggle("activa", x.dataset.tipo === tipo);
      x.setAttribute("aria-selected", String(x.dataset.tipo === tipo));
    });
    buscador.placeholder = tipo === "eventos" ? "Buscar eventos por nombre o lugar" : "Buscar por nombre o @usuario";
    if (relanzar) buscar(buscador.value);
  }

  const inicial = new URLSearchParams(location.search).get("q");
  if (inicial) {
    buscador.value = inicial;
    buscar(inicial);
  } else {
    buscador.focus();
  }

  buscador.addEventListener("input", () => {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => buscar(buscador.value), 300);
  });

  async function buscar(texto) {
    const numero = ++peticion;
    const termino = limpiarBusqueda(texto);
    resultados.innerHTML = "";

    if (termino.length < 2) {
      estado.textContent = termino.length ? "Escribe al menos 2 letras para buscar." : AYUDA[tipo];
      return;
    }

    estado.textContent = "Buscando...";

    if (tipo === "eventos") {
      let eventos;
      try {
        eventos = await obtenerEventos({ texto: termino, cuando: "todos", limite: 30 });
      } catch {
        if (numero === peticion) estado.textContent = "No se pudo buscar. Intenta de nuevo.";
        return;
      }
      if (numero !== peticion) return;
      if (!eventos.length) {
        estado.textContent = `No encontramos eventos con "${termino}".`;
        return;
      }
      estado.textContent = `${eventos.length} evento${eventos.length === 1 ? "" : "s"}`;
      eventos.forEach((e) => resultados.appendChild(tarjetaEvento(e)));
      return;
    }

    let data;
    try {
      data = await buscarPerfiles(termino);
    } catch {
      estado.textContent = "No se pudo buscar. Intenta de nuevo.";
      return;
    }

    if (numero !== peticion) return;
    data = data.filter((p) => p.id !== perfil.id);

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
    li.className = "tarjeta-usuario";

    const a = document.createElement("a");
    a.className = "tarjeta-usuario-enlace";
    a.href = enlaceEvento(e.id);

    const info = document.createElement("div");
    info.className = "info";
    const titulo = document.createElement("strong");
    titulo.textContent = e.titulo;
    const cuando = document.createElement("span");
    cuando.textContent = fechaLarga(e.fecha_inicio);
    const lugar = document.createElement("span");
    lugar.textContent = e.ubicacion;
    info.append(titulo, cuando, lugar);

    a.append(cajaFecha(e.fecha_inicio), info);
    li.appendChild(a);
    return li;
  }
}
