import { supabase } from "../compartido/supabase.js";
import { protegerPagina, rutaSegunRol, RUTAS } from "../compartido/sesion.js";
import { montarMenu, actualizarInsignia } from "../compartido/menu.js";
import { icono } from "../compartido/iconos.js";
import { crearAvatar, tiempoRelativo, cambiarSeguir, nota } from "../compartido/contenido.js";

const perfil = await protegerPagina();

if (perfil) {
  montarMenu(perfil, "notificaciones");

  const volver = document.getElementById("notif-volver");
  volver.href = rutaSegunRol(perfil.rol);
  if (history.length > 1) {
    volver.addEventListener("click", (e) => {
      e.preventDefault();
      history.back();
    });
  }

  const lista = document.getElementById("lista");
  const { data, error } = await supabase.rpc("mis_notificaciones");

  lista.innerHTML = "";

  if (error || !data?.length) {
    const div = document.createElement("div");
    div.className = "vacio-estado tarjeta";
    div.innerHTML = `<div class="vacio-icono">${icono("campana", 30)}</div>`;
    const h = document.createElement("h3");
    h.textContent = error ? "No se pudieron cargar" : "Todo al día";
    const p = document.createElement("p");
    p.textContent = error ? "Revisa tu conexión e intenta de nuevo." : "Aquí vas a ver el versículo del día, cuando alguien te siga, le dé me gusta a lo que publicas o haya noticias y eventos nuevos.";
    div.append(h, p);
    lista.appendChild(div);
  } else {
    const seguidos = await obtenerSeguidos(data);
    let grupoActual = "";
    let ul = null;

    data.forEach((n) => {
      const grupo = nombreGrupo(n.creado_en);
      if (grupo !== grupoActual) {
        grupoActual = grupo;
        const t = document.createElement("h2");
        t.className = "grupo-titulo";
        t.textContent = grupo;
        ul = document.createElement("ul");
        ul.className = "grupo";
        lista.append(t, ul);
      }
      ul.appendChild(crearNotificacion(n, seguidos));
    });

    await supabase.from("notificaciones").update({ leida: true }).eq("usuario_id", perfil.id).eq("leida", false);
    actualizarInsignia();
  }

  async function obtenerSeguidos(lista) {
    const ids = [...new Set(lista.filter((n) => n.tipo === "seguir" && n.actor_id).map((n) => n.actor_id))];
    if (!ids.length) return new Set();
    const { data: filas } = await supabase
      .from("seguidores")
      .select("seguido_id")
      .eq("seguidor_id", perfil.id)
      .in("seguido_id", ids);
    return new Set((filas ?? []).map((f) => f.seguido_id));
  }

  function nombreGrupo(fecha) {
    const horas = (Date.now() - new Date(fecha).getTime()) / 3600000;
    if (horas < 24) return "Hoy";
    if (horas < 24 * 7) return "Esta semana";
    return "Antes";
  }

  function crearNotificacion(n, seguidos) {
    const li = document.createElement("li");
    const destino = enlaceDe(n);
    const caja = document.createElement(destino ? "a" : "div");
    caja.className = "notif" + (n.leida ? "" : " nueva");
    if (destino) caja.href = destino;

    const iconoCaja = document.createElement("div");
    iconoCaja.className = "notif-icono";

    if (["seguir", "me_gusta", "comunidad_solicitud"].includes(n.tipo)) {
      iconoCaja.appendChild(crearAvatar({ nombre: n.actor_nombre, avatar_url: n.actor_avatar }));
      const marca = document.createElement("span");
      marca.className = `notif-marca ${n.tipo}`;
      marca.innerHTML = icono(n.tipo === "me_gusta" ? "corazon" : n.tipo === "seguir" ? "crear" : "comunidad", 11);
      iconoCaja.appendChild(marca);
    } else {
      const s = document.createElement("span");
      s.className = `notif-sistema ${n.tipo}`;
      const iconos = { noticia: "megafono", evento: "calendario", reporte: "bandera", versiculo: "biblia", comunidad_aceptada: "comunidad" };
      s.innerHTML = icono(iconos[n.tipo] ?? "escudo", 21);
      iconoCaja.appendChild(s);
    }

    const texto = document.createElement("div");
    texto.className = "notif-texto";
    const fuerte = document.createElement("strong");
    const resto = document.createElement("span");

    if (n.tipo === "seguir") {
      fuerte.textContent = n.actor_nombre ?? "Alguien";
      resto.textContent = " comenzó a seguirte.";
    } else if (n.tipo === "me_gusta") {
      fuerte.textContent = n.actor_nombre ?? "Alguien";
      resto.textContent = " le dio me gusta a tu publicación.";
    } else if (n.tipo === "noticia") {
      fuerte.textContent = "Nueva noticia: ";
      resto.textContent = n.noticia_titulo ?? "Hay un anuncio nuevo.";
    } else if (n.tipo === "versiculo") {
      fuerte.textContent = "Versículo del día";
      resto.className = "notif-versiculo";
      resto.textContent = n.mensaje ?? "";
    } else if (n.tipo === "evento") {
      fuerte.textContent = "Nuevo evento: ";
      resto.textContent = n.evento_titulo ?? "Hay una actividad nueva.";
    } else if (n.tipo === "comunidad_solicitud") {
      fuerte.textContent = n.actor_nombre ?? "Alguien";
      resto.textContent = ` quiere unirse a ${n.mensaje ?? "tu comunidad"}.`;
    } else if (n.tipo === "comunidad_aceptada") {
      fuerte.textContent = "¡Ya eres parte!";
      resto.textContent = ` Te aceptaron en ${n.mensaje ?? "una comunidad"}.`;
    } else if (n.tipo === "reporte") {
      fuerte.textContent = "Nuevo reporte";
      resto.textContent = " de contenido para revisar.";
    } else {
      fuerte.textContent = "Una de tus publicaciones fue retirada";
      resto.textContent = " porque no cumplía las normas de la comunidad.";
    }

    const tiempo = document.createElement("span");
    tiempo.className = "notif-tiempo";
    tiempo.textContent = tiempoRelativo(n.creado_en);
    texto.append(fuerte, resto, tiempo);

    caja.append(iconoCaja, texto);

    if (n.tipo === "seguir" && n.actor_id) {
      caja.appendChild(botonSeguir(n.actor_id, seguidos.has(n.actor_id)));
    } else if (n.publicacion_url && n.tipo !== "reporte") {
      const mini = document.createElement("span");
      mini.className = "notif-miniatura";
      if (n.publicacion_tipo === "video") {
        const v = document.createElement("video");
        v.src = n.publicacion_url + "#t=0.5";
        v.muted = true;
        v.preload = "metadata";
        mini.appendChild(v);
      } else {
        const img = document.createElement("img");
        img.src = n.publicacion_url;
        img.alt = "";
        img.loading = "lazy";
        mini.appendChild(img);
      }
      caja.appendChild(mini);
    } else if (!n.leida) {
      const punto = document.createElement("span");
      punto.className = "notif-punto";
      caja.appendChild(punto);
    }

    li.appendChild(caja);
    return li;
  }

  function botonSeguir(actorId, yaSigo) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "boton boton-pequeno notif-seguir";
    let sigo = yaSigo;

    const pintar = () => {
      b.textContent = sigo ? "Siguiendo" : "Seguir";
      b.classList.toggle("siguiendo", sigo);
    };
    pintar();

    b.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopPropagation();
      sigo = !sigo;
      pintar();
      try {
        await cambiarSeguir(actorId, perfil.id, sigo);
      } catch {
        sigo = !sigo;
        pintar();
        nota("No se pudo completar. Intenta de nuevo.", "error");
      }
    });

    return b;
  }

  function enlaceDe(n) {
    if (n.tipo === "seguir" && n.actor_id) return `${RUTAS.perfil}?u=${encodeURIComponent(n.actor_id)}`;
    if (n.tipo === "me_gusta" && n.publicacion_id) return `${RUTAS.videos}?autor=${encodeURIComponent(perfil.id)}&p=${encodeURIComponent(n.publicacion_id)}`;
    if (n.tipo === "noticia" && n.noticia_id) return `${RUTAS.inicio}#noticia-${n.noticia_id}`;
    if (n.tipo === "evento" && n.evento_id) return `${RUTAS.eventos}?id=${encodeURIComponent(n.evento_id)}`;
    if (n.tipo === "reporte") return `${RUTAS.administrador}#reportes`;
    if (n.tipo === "comunidad_solicitud" && n.comunidad_id) return `${RUTAS.comunidades}detalle/?id=${encodeURIComponent(n.comunidad_id)}&ver=solicitudes`;
    if (n.tipo === "comunidad_aceptada" && n.comunidad_id) return `${RUTAS.comunidades}detalle/?id=${encodeURIComponent(n.comunidad_id)}`;
    return null;
  }
}
