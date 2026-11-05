import { protegerPagina, RUTAS } from "../compartido/sesion.js";
import { montarMenu } from "../compartido/menu.js";
import { icono } from "../compartido/iconos.js";
import {
  obtenerPerfilUsuario,
  obtenerFeed,
  cambiarSeguir,
  crearAvatar,
  numeroCorto,
  nota,
} from "../compartido/contenido.js";

const yo = await protegerPagina();

if (yo) {
  const $ = (id) => document.getElementById(id);
  const idPerfil = new URLSearchParams(location.search).get("u") || yo.id;
  const esYo = idPerfil === yo.id;

  montarMenu(yo, esYo ? "perfil" : "buscar");

  $("perfil-atras").hidden = esYo;
  $("perfil-logo").hidden = !esYo;
  $("perfil-ajustes").hidden = !esYo;
  if (!esYo && history.length > 1) {
    $("perfil-atras").addEventListener("click", (e) => {
      e.preventDefault();
      history.back();
    });
  }

  let datos;
  try {
    datos = await obtenerPerfilUsuario(idPerfil);
  } catch {
    datos = null;
  }

  $("perfil-cargando").remove();

  if (!datos) {
    const vacio = document.createElement("div");
    vacio.className = "vacio-estado tarjeta";
    vacio.innerHTML = `<div class="vacio-icono">${icono("perfil", 30)}</div><h3>No encontramos este perfil</h3><p>Puede que la cuenta ya no exista.</p>`;
    document.querySelector(".contenido").appendChild(vacio);
  } else {
    pintarCabeza();
    cargarPublicaciones();
  }

  function pintarCabeza() {
    $("perfil-titulo").textContent = esYo ? "Mi perfil" : "@" + datos.usuario;
    document.title = `${datos.nombre} | Conecta JA`;
    $("perfil-avatar").appendChild(crearAvatar(datos));
    $("perfil-nombre").textContent = datos.nombre;
    $("perfil-usuario").textContent = "@" + datos.usuario;
    $("perfil-rol").hidden = datos.rol !== "admin";
    $("n-publicaciones").textContent = numeroCorto(Number(datos.total_publicaciones));
    $("n-seguidores").textContent = numeroCorto(Number(datos.total_seguidores));
    $("n-siguiendo").textContent = numeroCorto(Number(datos.total_siguiendo));
    $("n-me-gusta").textContent = numeroCorto(Number(datos.total_me_gusta));

    if (datos.descripcion) {
      $("perfil-descripcion").textContent = datos.descripcion;
      $("perfil-descripcion").hidden = false;
    }

    if (esYo) {
      $("acciones-propias").hidden = false;
      $("ir-admin").hidden = yo.rol !== "admin";
    } else {
      $("acciones-otro").hidden = false;
      $("boton-mensaje").href = `${RUTAS.chat}?con=${encodeURIComponent(datos.id)}`;
      pintarSeguir();
      $("boton-seguir").addEventListener("click", alternarSeguir);
    }

    $("perfil-cabeza").hidden = false;
  }

  function pintarSeguir() {
    const b = $("boton-seguir");
    b.classList.toggle("siguiendo", datos.lo_sigo);
    const texto = datos.lo_sigo ? "Siguiendo" : datos.me_sigue ? "Seguir también" : "Seguir";
    b.innerHTML = `${icono(datos.lo_sigo ? "usuarioCheck" : "usuarioMas", 18)}<span>${texto}</span>`;
  }

  async function alternarSeguir() {
    const activar = !datos.lo_sigo;
    datos.lo_sigo = activar;
    datos.total_seguidores = Number(datos.total_seguidores) + (activar ? 1 : -1);
    pintarSeguir();
    $("n-seguidores").textContent = numeroCorto(datos.total_seguidores);

    try {
      await cambiarSeguir(datos.id, yo.id, activar);
    } catch {
      datos.lo_sigo = !activar;
      datos.total_seguidores = Number(datos.total_seguidores) + (activar ? -1 : 1);
      pintarSeguir();
      $("n-seguidores").textContent = numeroCorto(datos.total_seguidores);
      nota("No se pudo completar. Intenta de nuevo.", "error");
    }
  }

  async function cargarPublicaciones() {
    const rejilla = $("rejilla");
    $("perfil-contenido").hidden = false;

    let lista = [];
    try {
      lista = await obtenerFeed({ autor: datos.id, limite: 30 });
    } catch {
      nota("No se pudieron cargar las publicaciones.", "error");
    }

    if (!lista.length) {
      rejilla.style.display = "block";
      const vacio = document.createElement("div");
      vacio.className = "vacio-estado";
      vacio.innerHTML = `<div class="vacio-icono">${icono("camara", 30)}</div>`;
      const h = document.createElement("h3");
      h.textContent = esYo ? "Todavía no has publicado" : "Todavía no hay publicaciones";
      const p = document.createElement("p");
      p.textContent = esYo ? "Comparte un video, una foto o un versículo con la comunidad." : "Cuando publique algo lo vas a ver aquí.";
      vacio.append(h, p);
      if (esYo) {
        const a = document.createElement("a");
        a.className = "boton";
        a.href = RUTAS.crear;
        a.textContent = "Crear mi primera publicación";
        vacio.appendChild(a);
      }
      rejilla.appendChild(vacio);
      return;
    }

    lista.forEach((p) => {
      const a = document.createElement("a");
      a.className = "celda";
      a.href = `${RUTAS.videos}?autor=${encodeURIComponent(datos.id)}&p=${encodeURIComponent(p.id)}`;
      a.setAttribute("aria-label", p.texto || (p.tipo === "video" ? "Video" : "Foto"));

      if (p.tipo === "video") {
        const v = document.createElement("video");
        v.src = p.archivo_url + "#t=0.5";
        v.muted = true;
        v.playsInline = true;
        v.preload = "metadata";
        a.appendChild(v);
      } else {
        const img = document.createElement("img");
        img.src = p.archivo_url;
        img.alt = "";
        img.loading = "lazy";
        a.appendChild(img);
      }

      const tipo = document.createElement("span");
      tipo.className = "celda-tipo";
      tipo.innerHTML = icono(p.tipo === "video" ? "play" : "imagen", 18);

      const likes = document.createElement("span");
      likes.className = "celda-me-gusta";
      likes.innerHTML = `${icono("corazon", 15)}${numeroCorto(Number(p.total_me_gusta))}`;

      a.append(tipo, likes);
      rejilla.appendChild(a);
    });
  }
}
