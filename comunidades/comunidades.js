import { protegerPagina, limpiarBusqueda } from "../compartido/sesion.js";
import { montarMenu } from "../compartido/menu.js";
import { icono } from "../compartido/iconos.js";
import { nota, dialogo, numeroCorto } from "../compartido/contenido.js";
import {
  listarTemas,
  listarComunidades,
  crearComunidad,
  unirseComunidad,
  salirComunidad,
  formularioComunidad,
  mensajeError,
  enlaceComunidad,
  iconoComunidad,
  etiquetaAcceso,
} from "../compartido/comunidades.js";

const $ = (id) => document.getElementById(id);

const perfil = await protegerPagina();

if (perfil) {
  montarMenu(perfil, "comunidades");

  let vista = new URLSearchParams(location.search).get("vista") === "mias" ? "mias" : "todas";
  let tema = "";
  let temas = [];
  let peticion = 0;
  let espera;

  document.querySelectorAll("[data-vista]").forEach((b) => {
    b.addEventListener("click", () => {
      vista = b.dataset.vista;
      pintarPestanas();
      cargar();
    });
  });

  function pintarPestanas() {
    document.querySelectorAll("[data-vista]").forEach((b) => {
      const activa = b.dataset.vista === vista;
      b.classList.toggle("activa", activa);
      b.setAttribute("aria-selected", String(activa));
    });
  }

  $("buscador").addEventListener("input", () => {
    clearTimeout(espera);
    espera = setTimeout(cargar, 300);
  });

  $("btn-nueva").addEventListener("click", nuevaComunidad);

  async function cargarTemas() {
    try {
      temas = await listarTemas();
    } catch {
      temas = [];
    }
    const caja = $("temas");
    caja.innerHTML = "";
    [{ clave: "", nombre: "Todos" }, ...temas].forEach((t) => {
      const c = document.createElement("button");
      c.type = "button";
      c.className = "chip" + (t.clave === tema ? " activo" : "");
      c.setAttribute("aria-pressed", String(t.clave === tema));
      if (t.icono) c.innerHTML = icono(t.icono, 15);
      c.append(t.nombre);
      c.addEventListener("click", () => {
        tema = t.clave;
        caja.querySelectorAll(".chip").forEach((x) => {
          x.classList.toggle("activo", x === c);
          x.setAttribute("aria-pressed", String(x === c));
        });
        cargar();
      });
      caja.appendChild(c);
    });
  }

  async function cargar() {
    const numero = ++peticion;
    const lista = $("lista");
    const estado = $("estado");
    $("vacio").innerHTML = "";
    estado.hidden = true;
    lista.innerHTML = '<li class="cargador"></li>';

    let datos;
    try {
      datos = await listarComunidades({
        texto: limpiarBusqueda($("buscador").value),
        tema,
        soloMias: vista === "mias",
      });
    } catch (e) {
      if (numero !== peticion) return;
      lista.innerHTML = "";
      estado.textContent = mensajeError(e, "No se pudieron cargar las comunidades.");
      estado.hidden = false;
      return;
    }
    if (numero !== peticion) return;

    lista.innerHTML = "";
    if (!datos.length) {
      $("vacio").appendChild(estadoVacio());
      return;
    }
    datos.forEach((c) => lista.appendChild(tarjeta(c)));
  }

  function estadoVacio() {
    const filtrando = $("buscador").value.trim() || tema;
    const div = document.createElement("div");
    div.className = "vacio-estado";
    div.innerHTML = `<div class="vacio-icono">${icono("comunidad", 30)}</div>`;
    const h = document.createElement("h3");
    const p = document.createElement("p");
    if (filtrando) {
      h.textContent = "No encontramos comunidades";
      p.textContent = "Prueba con otra palabra u otro tema.";
    } else if (vista === "mias") {
      h.textContent = "Todavía no estás en ninguna comunidad";
      p.textContent = "Busca una en Descubrir o crea la tuya.";
    } else {
      h.textContent = "Todavía no hay comunidades";
      p.textContent = "Sé el primero en crear una para tu grupo.";
    }
    div.append(h, p);
    if (!filtrando) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "boton";
      b.innerHTML = icono("crear", 18);
      b.append("Crear comunidad");
      b.addEventListener("click", nuevaComunidad);
      div.appendChild(b);
    }
    return div;
  }

  function tarjeta(c) {
    const li = document.createElement("li");
    li.className = "comunidad-tarjeta";

    const enlace = document.createElement("a");
    enlace.className = "comunidad-enlace";
    enlace.href = enlaceComunidad(c.id);

    const cabeza = document.createElement("span");
    cabeza.className = "comunidad-cabeza";
    const info = document.createElement("span");
    info.className = "comunidad-info";
    const nombre = document.createElement("strong");
    nombre.textContent = c.nombre;
    const meta = document.createElement("span");
    meta.className = "comunidad-meta";
    const miembros = Number(c.total_miembros);
    meta.textContent = `${c.tema_nombre ?? "Comunidad"} · ${numeroCorto(miembros)} miembro${miembros === 1 ? "" : "s"}`;
    info.append(nombre, meta);
    cabeza.append(iconoComunidad(c), info);
    enlace.appendChild(cabeza);

    if (c.descripcion) {
      const d = document.createElement("span");
      d.className = "comunidad-desc";
      d.textContent = c.descripcion;
      enlace.appendChild(d);
    }

    const pie = document.createElement("div");
    pie.className = "comunidad-pie";
    const etiquetas = document.createElement("span");
    etiquetas.className = "comunidad-etiquetas";
    etiquetas.appendChild(etiquetaAcceso(c.acceso));
    if (c.mi_estado === "admin") {
      const e = document.createElement("span");
      e.className = "etiqueta etiqueta-dorada";
      e.textContent = "Administras";
      etiquetas.appendChild(e);
    }
    if (Number(c.solicitudes_pendientes) > 0) {
      const s = document.createElement("a");
      s.className = "etiqueta etiqueta-roja";
      s.href = enlaceComunidad(c.id, "&ver=solicitudes");
      s.textContent = `${c.solicitudes_pendientes} solicitud${c.solicitudes_pendientes == 1 ? "" : "es"}`;
      etiquetas.appendChild(s);
    }
    pie.append(etiquetas, botonAccion(c));

    li.append(enlace, pie);
    return li;
  }

  function botonAccion(c) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "boton boton-pequeno";

    if (c.mi_estado === "admin" || c.mi_estado === "miembro") {
      b.className += " boton-secundario";
      b.innerHTML = icono("check", 16);
      b.append("Miembro");
      b.addEventListener("click", () => (location.href = enlaceComunidad(c.id)));
      return b;
    }

    if (c.mi_estado === "pendiente") {
      b.className += " boton-secundario";
      b.textContent = "Solicitud enviada";
      b.title = "Toca para cancelar la solicitud";
      b.addEventListener("click", async () => {
        const ok = await dialogo({
          titulo: "¿Cancelar solicitud?",
          mensaje: `Ya no vas a esperar respuesta de ${c.nombre}.`,
          aceptar: "Cancelar solicitud",
          cancelar: "Volver",
        });
        if (!ok) return;
        await accion(b, () => salirComunidad(c.id), "Solicitud cancelada.");
      });
      return b;
    }

    b.textContent = c.acceso === "privada" ? "Solicitar" : "Unirme";
    b.addEventListener("click", async () => {
      await accion(
        b,
        async () => {
          const r = await unirseComunidad(c.id);
          return r === "pendiente" ? "Solicitud enviada. Te avisamos cuando te acepten." : `¡Ya eres parte de ${c.nombre}!`;
        },
      );
    });
    return b;
  }

  async function accion(boton, hacer, mensaje) {
    boton.disabled = true;
    try {
      const r = await hacer();
      nota(mensaje ?? r);
      cargar();
    } catch (e) {
      boton.disabled = false;
      nota(mensajeError(e), "error");
    }
  }

  async function nuevaComunidad() {
    if (!temas.length) await cargarTemas();
    const id = await formularioComunidad({ temas, guardar: (datos) => crearComunidad(datos) });
    if (id) location.href = enlaceComunidad(id);
  }

  pintarPestanas();
  cargarTemas();
  cargar();
}
