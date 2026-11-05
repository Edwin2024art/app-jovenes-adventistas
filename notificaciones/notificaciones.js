import { supabase } from "../compartido/supabase.js";
import { protegerPagina, RUTAS } from "../compartido/sesion.js";
import { montarMenu, actualizarInsignia } from "../compartido/menu.js";
import { icono } from "../compartido/iconos.js";
import { crearAvatar, tiempoRelativo } from "../compartido/contenido.js";

const perfil = await protegerPagina();

if (perfil) {
  montarMenu(perfil, "notificaciones");

  const lista = document.getElementById("lista");
  const { data, error } = await supabase.rpc("mis_notificaciones");

  lista.innerHTML = "";

  if (error || !data?.length) {
    const li = document.createElement("li");
    li.className = "vacio-estado tarjeta";
    li.innerHTML = `<div class="vacio-icono">${icono("campana", 30)}</div>`;
    const h = document.createElement("h3");
    h.textContent = error ? "No se pudieron cargar" : "Todo al día";
    const p = document.createElement("p");
    p.textContent = error ? "Revisa tu conexión e intenta de nuevo." : "Aquí vas a ver cuando alguien te siga, le dé me gusta a lo que publicas o haya una noticia nueva.";
    li.append(h, p);
    lista.appendChild(li);
  } else {
    let grupoActual = "";
    data.forEach((n) => {
      const grupo = nombreGrupo(n.creado_en);
      if (grupo !== grupoActual) {
        grupoActual = grupo;
        const t = document.createElement("li");
        t.className = "grupo-titulo";
        t.textContent = grupo;
        lista.appendChild(t);
      }
      lista.appendChild(crearNotificacion(n));
    });

    await supabase.from("notificaciones").update({ leida: true }).eq("usuario_id", perfil.id).eq("leida", false);
    actualizarInsignia();
  }

  function nombreGrupo(fecha) {
    const horas = (Date.now() - new Date(fecha).getTime()) / 3600000;
    if (horas < 24) return "Hoy";
    if (horas < 24 * 7) return "Esta semana";
    return "Antes";
  }

  function crearNotificacion(n) {
    const li = document.createElement("li");
    const destino = enlaceDe(n);
    const caja = document.createElement(destino ? "a" : "div");
    caja.className = "notif" + (n.leida ? "" : " nueva");
    if (destino) caja.href = destino;

    const iconoCaja = document.createElement("div");
    iconoCaja.className = "notif-icono";

    if (n.tipo === "seguir" || n.tipo === "me_gusta") {
      iconoCaja.appendChild(crearAvatar({ nombre: n.actor_nombre, avatar_url: n.actor_avatar }));
      const marca = document.createElement("span");
      marca.className = `notif-marca ${n.tipo}`;
      marca.innerHTML = icono(n.tipo === "seguir" ? "usuarioMas" : "corazon", 12);
      iconoCaja.appendChild(marca);
    } else {
      const s = document.createElement("span");
      s.className = `notif-sistema ${n.tipo}`;
      s.innerHTML = icono(n.tipo === "noticia" ? "megafono" : n.tipo === "reporte" ? "bandera" : "escudo", 22);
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
    } else if (n.tipo === "reporte") {
      fuerte.textContent = "Nuevo reporte";
      resto.textContent = " de contenido para revisar.";
    } else {
      fuerte.textContent = "Una de tus publicaciones fue eliminada";
      resto.textContent = " porque no cumplía las normas de la comunidad.";
    }

    const tiempo = document.createElement("span");
    tiempo.className = "notif-tiempo";
    tiempo.textContent = tiempoRelativo(n.creado_en);
    texto.append(fuerte, resto, tiempo);

    caja.append(iconoCaja, texto);

    if (n.publicacion_url && n.tipo !== "reporte") {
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

  function enlaceDe(n) {
    if (n.tipo === "seguir" && n.actor_id) return `${RUTAS.perfil}?u=${encodeURIComponent(n.actor_id)}`;
    if (n.tipo === "me_gusta" && n.publicacion_id) return `${RUTAS.videos}?autor=${encodeURIComponent(perfil.id)}&p=${encodeURIComponent(n.publicacion_id)}`;
    if (n.tipo === "noticia" && n.noticia_id) return `${RUTAS.inicio}#noticia-${n.noticia_id}`;
    if (n.tipo === "reporte") return `${RUTAS.administrador}#reportes`;
    return null;
  }
}
