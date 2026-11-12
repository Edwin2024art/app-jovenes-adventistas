import { protegerPagina, rutaSegunRol } from "../compartido/sesion.js";
import { montarMenu } from "../compartido/menu.js";
import { icono } from "../compartido/iconos.js";
import {
  CATEGORIAS,
  obtenerEventos,
  obtenerEvento,
  abrirEvento,
  cajaFecha,
  etiquetaCategoria,
  fechaLarga,
} from "../compartido/eventos.js";

const perfil = await protegerPagina();

if (perfil) {
  montarMenu(perfil, "inicio");

  const $ = (id) => document.getElementById(id);
  const buscador = $("buscador");
  const fecha = $("fecha");
  const limpiar = $("limpiar");
  const lista = $("lista");
  const estado = $("estado");

  let categoria = "";
  let cuando = "proximos";
  let temporizador;
  let peticion = 0;

  const volver = $("eventos-volver");
  volver.href = rutaSegunRol(perfil.rol);
  if (history.length > 1) {
    volver.addEventListener("click", (e) => {
      e.preventDefault();
      history.back();
    });
  }

  ["", ...CATEGORIAS].forEach((c) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip" + (c === "" ? " activo" : "");
    b.textContent = c || "Todas";
    b.setAttribute("aria-pressed", String(c === ""));
    b.addEventListener("click", () => {
      categoria = c;
      document.querySelectorAll(".chip").forEach((x) => {
        x.classList.toggle("activo", x === b);
        x.setAttribute("aria-pressed", String(x === b));
      });
      cargar();
    });
    $("categorias").appendChild(b);
  });

  document.querySelectorAll("[data-cuando]").forEach((b) =>
    b.addEventListener("click", () => {
      cuando = b.dataset.cuando;
      document.querySelectorAll("[data-cuando]").forEach((x) => {
        x.classList.toggle("activa", x === b);
        x.setAttribute("aria-selected", String(x === b));
      });
      cargar();
    })
  );

  buscador.addEventListener("input", () => {
    clearTimeout(temporizador);
    temporizador = setTimeout(cargar, 300);
  });

  fecha.addEventListener("change", cargar);

  limpiar.addEventListener("click", () => {
    buscador.value = "";
    fecha.value = "";
    document.querySelector(".chip").click();
  });

  await cargar();

  const idInicial = new URLSearchParams(location.search).get("id");
  if (idInicial) {
    try {
      const ev = await obtenerEvento(idInicial);
      if (ev) abrirEvento(ev);
    } catch {}
  }

  async function cargar() {
    const numero = ++peticion;
    limpiar.hidden = !buscador.value.trim() && !fecha.value && !categoria;
    lista.innerHTML = '<div class="cargador"></div>';
    estado.textContent = "";

    let eventos = [];
    let fallo = false;
    try {
      eventos = await obtenerEventos({ texto: buscador.value, categoria, fecha: fecha.value, cuando });
    } catch {
      fallo = true;
    }

    if (numero !== peticion) return;
    lista.innerHTML = "";

    if (fallo) {
      lista.appendChild(vacio("No se pudieron cargar los eventos", "Revisa tu conexión e intenta de nuevo."));
      return;
    }

    if (!eventos.length) {
      const filtrando = !limpiar.hidden;
      lista.appendChild(
        vacio(
          filtrando ? "No encontramos eventos" : cuando === "proximos" ? "No hay eventos próximos" : "No hay eventos pasados",
          filtrando ? "Prueba con otra palabra, categoría o fecha." : "Cuando la administración publique actividades, las vas a ver aquí."
        )
      );
      return;
    }

    estado.textContent = `${eventos.length} evento${eventos.length === 1 ? "" : "s"}`;
    const ahora = Date.now();
    eventos.forEach((e) => lista.appendChild(tarjeta(e, new Date(e.fecha_inicio).getTime() < ahora)));
  }

  function tarjeta(e, pasado) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "evento" + (pasado ? " pasado" : "");
    b.addEventListener("click", () => abrirEvento(e));

    if (e.imagen_url) {
      const img = document.createElement("img");
      img.className = "evento-imagen";
      img.src = e.imagen_url;
      img.alt = "";
      img.loading = "lazy";
      b.appendChild(img);
    }

    const cuerpo = document.createElement("span");
    cuerpo.className = "evento-cuerpo";

    const info = document.createElement("span");
    info.className = "evento-info";

    const titulo = document.createElement("span");
    titulo.className = "evento-titulo";
    titulo.textContent = e.titulo;

    const cuandoLinea = document.createElement("span");
    cuandoLinea.className = "evento-linea";
    cuandoLinea.innerHTML = icono("reloj", 15);
    cuandoLinea.append(fechaLarga(e.fecha_inicio));

    const lugar = document.createElement("span");
    lugar.className = "evento-linea";
    lugar.innerHTML = icono("ubicacion", 15);
    lugar.append(e.ubicacion);

    info.append(etiquetaCategoria(e.categoria), titulo, cuandoLinea, lugar);
    cuerpo.append(cajaFecha(e.fecha_inicio), info);
    b.appendChild(cuerpo);
    return b;
  }

  function vacio(titulo, texto) {
    const div = document.createElement("div");
    div.className = "vacio-estado tarjeta";
    div.style.gridColumn = "1 / -1";
    div.innerHTML = `<div class="vacio-icono">${icono("calendario", 30)}</div>`;
    const h = document.createElement("h3");
    h.textContent = titulo;
    const p = document.createElement("p");
    p.textContent = texto;
    div.append(h, p);
    return div;
  }
}
