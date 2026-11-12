import { protegerPagina, iniciales, limpiarBusqueda, RUTAS } from "../compartido/sesion.js";
import { buscarPerfiles, textoActividad } from "../compartido/privacidad.js";
import { montarMenu } from "../compartido/menu.js";
import { icono } from "../compartido/iconos.js";
import { obtenerEventos, cajaFecha, enlaceEvento, fechaLarga, CATEGORIAS, etiquetaCategoria } from "../compartido/eventos.js";

const perfil = await protegerPagina();

if (perfil) {
  montarMenu(perfil, "buscar");

  const buscador = document.getElementById("buscador");
  const resultados = document.getElementById("resultados");
  const estado = document.getElementById("estado-busqueda");
  let temporizador;
  let tipo = new URLSearchParams(location.search).get("tipo") === "eventos" ? "eventos" : "personas";
  let peticion = 0;
  let categoria = "";
  const chips = document.getElementById("filtro-categorias");

  ["Todas", ...CATEGORIAS].forEach((nombre, i) => {
    const c = document.createElement("button");
    c.type = "button";
    c.className = "chip" + (i === 0 ? " activo" : "");
    c.textContent = nombre;
    c.dataset.categoria = i === 0 ? "" : nombre;
    c.setAttribute("aria-pressed", String(i === 0));
    c.addEventListener("click", () => {
      categoria = c.dataset.categoria;
      chips.querySelectorAll(".chip").forEach((x) => {
        x.classList.toggle("activo", x === c);
        x.setAttribute("aria-pressed", String(x === c));
      });
      buscar(buscador.value);
    });
    chips.appendChild(c);
  });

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
    chips.hidden = tipo !== "eventos";
    if (relanzar || tipo === "eventos") buscar(buscador.value);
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

    if (tipo === "eventos") {
      const conTexto = termino.length >= 2;
      estado.textContent = "Buscando...";
      let eventos;
      try {
        eventos = await obtenerEventos({
          texto: conTexto ? termino : "",
          categoria,
          cuando: conTexto ? "todos" : "proximos",
          limite: 30,
        });
      } catch {
        if (numero === peticion) estado.textContent = "No se pudo buscar. Intenta de nuevo.";
        return;
      }
      if (numero !== peticion) return;
      const enCategoria = categoria ? ` de ${categoria}` : "";
      if (!eventos.length) {
        estado.textContent = conTexto
          ? `No encontramos eventos${enCategoria} con "${termino}".`
          : `No hay próximos eventos${enCategoria}.`;
        return;
      }
      estado.textContent = conTexto
        ? `${eventos.length} evento${eventos.length === 1 ? "" : "s"}${enCategoria}`
        : `Próximos eventos${enCategoria}`;
      eventos.forEach((e) => resultados.appendChild(tarjetaEvento(e)));
      return;
    }

    if (termino.length < 2) {
      estado.textContent = termino.length ? "Escribe al menos 2 letras para buscar." : AYUDA[tipo];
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
    const cat = etiquetaCategoria(e.categoria);
    cat.classList.add("buscar-etiqueta");
    info.append(titulo, cuando, lugar, cat);

    a.append(cajaFecha(e.fecha_inicio), info);
    li.appendChild(a);
    return li;
  }
}
