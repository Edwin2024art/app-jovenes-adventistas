import { supabase } from "../compartido/supabase.js";
import { protegerPagina, RUTAS } from "../compartido/sesion.js";
import { montarMenu } from "../compartido/menu.js";
import { icono } from "../compartido/iconos.js";
import { crearAvatar, nota, tiempoRelativo, obtenerPerfilUsuario, explicarError } from "../compartido/contenido.js";
import { obtenerPerfilVisible, textoActividad } from "../compartido/privacidad.js";

const yo = await protegerPagina();

if (yo) {
  montarMenu(yo, "chat");

  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const PAGINA = 40;
  const MAX_ALTURA = 140;
  const $ = (id) => document.getElementById(id);

  const raiz = $("chat");
  const listaEl = $("conversaciones");
  const filtro = $("filtro");
  const hilo = $("hilo");
  const hiloVacio = $("hilo-vacio");
  const cajaMensajes = $("mensajes");
  const burbujas = $("burbujas");
  const botonAnteriores = $("boton-anteriores");
  const formulario = $("redactor");
  const texto = $("texto");
  const contador = $("contador");
  const botonEnviar = $("boton-enviar");

  let conversaciones = [];
  let actual = null;
  let mensajes = new Map();
  let pendientes = [];
  let hayAnteriores = false;
  let firma = "";
  let firmaLista = "";
  let version = 0;
  let cargadas = false;
  let refrescando = false;
  let repetir = false;

  const plano = (t = "") => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  function idDeURL() {
    const con = new URLSearchParams(location.search).get("con");
    return con && UUID.test(con) && con !== yo.id ? con.toLowerCase() : null;
  }

  function hora(fecha) {
    return new Date(fecha).toLocaleTimeString("es-DO", { hour: "numeric", minute: "2-digit" });
  }

  function inicioDia(fecha) {
    const d = new Date(fecha);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }

  function etiquetaDia(fecha) {
    const dias = Math.round((inicioDia(Date.now()) - inicioDia(fecha)) / 86400000);
    if (dias === 0) return "Hoy";
    if (dias === 1) return "Ayer";
    const d = new Date(fecha);
    return d.toLocaleDateString("es-DO", {
      day: "numeric",
      month: "long",
      year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
    });
  }

  function pintarInsigniaMensajes(total) {
    document.querySelectorAll('[data-insignia="mensajes"]').forEach((el) => {
      el.textContent = total > 9 ? "9+" : String(total);
      el.hidden = !total;
    });
  }

  function enlaceBuscar() {
    const a = document.createElement("a");
    a.className = "boton";
    a.href = RUTAS.buscar;
    a.innerHTML = `${icono("buscar", 18)}<span>Buscar jóvenes</span>`;
    return a;
  }

  function estadoLista(titulo, mensaje, accion) {
    const li = document.createElement("li");
    li.className = "vacio-estado";
    const caja = document.createElement("div");
    caja.className = "vacio-icono";
    caja.innerHTML = icono("mensaje", 30);
    const h = document.createElement("h3");
    h.textContent = titulo;
    const p = document.createElement("p");
    p.textContent = mensaje;
    li.append(caja, h, p);
    if (accion) li.appendChild(accion);
    listaEl.replaceChildren(li);
  }

  function itemConversacion(c) {
    const li = document.createElement("li");
    const sinLeer = Number(c.no_leidos);

    const a = document.createElement("a");
    a.href = `${RUTAS.chat}?con=${encodeURIComponent(c.otro_id)}`;
    a.className = "conv" + (actual?.id === c.otro_id ? " activa" : "") + (sinLeer ? " sin-leer" : "");
    if (actual?.id === c.otro_id) a.setAttribute("aria-current", "true");
    a.addEventListener("click", (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      abrir(c.otro_id, true);
    });

    const cuerpo = document.createElement("span");
    cuerpo.className = "conv-texto";
    const nombre = document.createElement("span");
    nombre.className = "conv-nombre";
    nombre.textContent = c.nombre;
    const vista = document.createElement("span");
    vista.className = "conv-vista";
    vista.textContent = (c.ultimo_es_mio ? "Tú: " : "") + String(c.ultimo_contenido ?? "").replace(/\s+/g, " ");
    cuerpo.append(nombre, vista);

    const meta = document.createElement("span");
    meta.className = "conv-meta";
    const tiempo = document.createElement("span");
    tiempo.textContent = tiempoRelativo(c.ultimo_creado_en);
    meta.appendChild(tiempo);
    if (sinLeer) {
      const n = document.createElement("span");
      n.className = "conv-contador";
      n.textContent = sinLeer > 99 ? "99+" : String(sinLeer);
      meta.appendChild(n);
    }

    a.append(crearAvatar({ nombre: c.nombre, avatar_url: c.avatar_url }), cuerpo, meta);
    li.appendChild(a);
    return li;
  }

  function pintarConversaciones() {
    const termino = plano(filtro.value.trim());
    const visibles = termino
      ? conversaciones.filter((c) => plano(c.nombre).includes(termino) || plano(c.usuario).includes(termino))
      : conversaciones;

    const nueva = [actual?.id ?? "", termino, Math.floor(Date.now() / 60000), JSON.stringify(visibles)].join("|");
    if (nueva === firmaLista) return;
    firmaLista = nueva;

    if (!conversaciones.length) {
      estadoLista("Aún no tienes mensajes", "Busca a otro joven y escríbele para empezar una conversación.", enlaceBuscar());
      return;
    }
    if (!visibles.length) {
      estadoLista("Sin resultados", `No hay conversaciones con "${filtro.value.trim()}".`);
      return;
    }
    listaEl.replaceChildren(...visibles.map(itemConversacion));
  }

  async function cargarConversaciones() {
    const { data, error } = await supabase.rpc("mis_conversaciones");
    if (error) {
      if (!cargadas) estadoLista("No se pudieron cargar tus chats", explicarError(error, "mensajes.sql"));
      return;
    }
    cargadas = true;
    conversaciones = data ?? [];
    pintarInsigniaMensajes(conversaciones.reduce((total, c) => total + Number(c.no_leidos), 0));

    if (actual && !actual.invalido) {
      const c = conversaciones.find((x) => x.otro_id === actual.id);
      if (c) {
        actual.activo_en = c.activo_en;
        pintarEstado();
      }
    }
    pintarConversaciones();
  }

  function pintarEstado() {
    const estado = $("hilo-estado");
    const actividad = actual && !actual.invalido ? textoActividad(actual.activo_en) : "";
    estado.textContent = actividad || (actual?.usuario ? "@" + actual.usuario : "");
    estado.classList.toggle("activo", actividad === "Activo ahora");
  }

  function pintarCabeceraHilo() {
    if (!actual) return;
    $("hilo-nombre").textContent = actual.invalido ? "Conversación" : actual.nombre || "Cargando...";
    $("hilo-avatar").replaceChildren(crearAvatar({ nombre: actual.nombre, avatar_url: actual.avatar_url }, "avatar-pequeno"));
    const enlace = $("hilo-persona");
    if (actual.invalido) {
      enlace.removeAttribute("href");
    } else {
      enlace.href = `${RUTAS.perfil}?u=${encodeURIComponent(actual.id)}`;
    }
    document.title = (actual.nombre || "Chats") + " | Conecta JA";
    pintarEstado();
  }

  function burbuja(contenido, mio, textoHora, pendiente = false) {
    const li = document.createElement("li");
    li.className = "burbuja " + (mio ? "mio" : "suyo") + (pendiente ? " pendiente" : "");
    const t = document.createElement("span");
    t.className = "burbuja-texto";
    t.textContent = contenido;
    const h = document.createElement("span");
    h.className = "burbuja-hora";
    h.textContent = textoHora;
    li.append(t, h);
    return li;
  }

  function separadorDia(fecha) {
    const li = document.createElement("li");
    li.className = "dia";
    li.textContent = etiquetaDia(fecha);
    return li;
  }

  function pintarMensajes({ modo = "auto", forzar = false } = {}) {
    if (!actual) return;

    const propios = [...mensajes.values()].sort((a, b) => new Date(a.creado_en) - new Date(b.creado_en));
    const cola = pendientes.filter((p) => p.para === actual.id);
    const nueva = [
      propios.map((m) => m.id + (m.leida_en ? "1" : "0")).join(),
      cola.map((p) => p.tmp).join(),
      hayAnteriores,
      actual.invalido,
      actual.listo,
      actual.nombre,
    ].join("|");

    if (nueva === firma && !forzar) return;
    firma = nueva;

    const alto = cajaMensajes.scrollHeight;
    const tope = cajaMensajes.scrollTop;
    const alFinal = alto - tope - cajaMensajes.clientHeight < 140;

    const fragmento = document.createDocumentFragment();

    if (!propios.length && !cola.length) {
      const li = document.createElement("li");
      if (!actual.listo) {
        li.className = "cargador";
      } else {
        li.className = "hilo-nuevo";
        li.textContent = actual.invalido
          ? "No encontramos a esta persona. Puede que la cuenta ya no exista."
          : `Aún no hay mensajes. Escríbele a ${actual.nombre || "esta persona"} para empezar.`;
      }
      fragmento.appendChild(li);
    }

    let ultimoMio = null;
    propios.forEach((m) => {
      if (m.es_mio) ultimoMio = m;
    });

    let dia = null;
    propios.forEach((m) => {
      const clave = inicioDia(m.creado_en);
      if (clave !== dia) {
        dia = clave;
        fragmento.appendChild(separadorDia(m.creado_en));
      }
      fragmento.appendChild(burbuja(m.contenido, m.es_mio, hora(m.creado_en)));
      if (m === ultimoMio && !cola.length) {
        const estado = document.createElement("li");
        estado.className = "visto";
        estado.textContent = m.leida_en ? "Visto" : "Enviado";
        fragmento.appendChild(estado);
      }
    });

    cola.forEach((p) => {
      const clave = inicioDia(p.creado_en);
      if (clave !== dia) {
        dia = clave;
        fragmento.appendChild(separadorDia(p.creado_en));
      }
      fragmento.appendChild(burbuja(p.contenido, true, "Enviando...", true));
    });

    burbujas.replaceChildren(fragmento);
    botonAnteriores.hidden = !hayAnteriores;

    if (modo === "final" || forzar || (modo === "auto" && alFinal)) {
      cajaMensajes.scrollTop = cajaMensajes.scrollHeight;
    } else if (modo === "anteriores") {
      cajaMensajes.scrollTop = tope + (cajaMensajes.scrollHeight - alto);
    } else {
      cajaMensajes.scrollTop = tope;
    }
  }

  async function cargarMensajes(id, { anteriores = false, primera = false } = {}) {
    let antes = null;
    if (anteriores) {
      for (const m of mensajes.values()) {
        if (!antes || new Date(m.creado_en) < new Date(antes)) antes = m.creado_en;
      }
    }

    const { data, error } = await supabase.rpc("obtener_conversacion", {
      p_con: id,
      p_antes: antes,
      p_limite: PAGINA,
    });

    if (actual?.id !== id) return false;

    if (error) {
      if (primera) {
        actual.listo = true;
        pintarMensajes();
      }
      if (primera || anteriores) nota(`No se pudieron cargar los mensajes. ${explicarError(error, "mensajes.sql")}`, "error");
      return false;
    }

    const filas = data ?? [];
    if (primera || anteriores) hayAnteriores = filas.length === PAGINA;
    if (primera) actual.listo = true;

    let entrante = false;
    filas.forEach((m) => {
      if (!m.es_mio && !mensajes.has(m.id)) entrante = true;
      mensajes.set(m.id, m);
    });

    pintarMensajes({ modo: anteriores ? "anteriores" : "auto", forzar: primera });
    return entrante;
  }

  async function cargarPersona(id, intento) {
    let p = null;
    try {
      p = await obtenerPerfilVisible(id);
    } catch {}
    if (!p) {
      try {
        p = await obtenerPerfilUsuario(id);
      } catch {}
    }
    if (intento !== version || actual?.id !== id) return;

    if (p) {
      actual.nombre = p.nombre;
      actual.usuario = p.usuario;
      actual.avatar_url = p.avatar_url ?? null;
      actual.activo_en = p.activo_en ?? actual.activo_en;
    } else if (!actual.nombre) {
      actual.invalido = true;
    }

    pintarCabeceraHilo();
    pintarMensajes();
    actualizarControles();
    pintarConversaciones();
  }

  async function marcarLeidos(id) {
    if (document.visibilityState !== "visible") return;
    const { error } = await supabase.rpc("marcar_leidos", { p_con: id });
    if (!error) cargarConversaciones();
  }

  function mostrarHilo() {
    hilo.hidden = false;
    hiloVacio.hidden = true;
    raiz.classList.add("abierta");
    document.body.classList.add("chat-abierto");
  }

  function cerrarHilo() {
    version++;
    actual = null;
    mensajes = new Map();
    pendientes = [];
    firma = "";
    raiz.classList.remove("abierta");
    document.body.classList.remove("chat-abierto");
    hilo.hidden = true;
    hiloVacio.hidden = false;
    document.title = "Chats | Conecta JA";
    pintarConversaciones();
  }

  async function abrir(id, empujar) {
    if (empujar) history.pushState({ chat: true }, "", `${location.pathname}?con=${encodeURIComponent(id)}`);
    if (actual?.id === id) {
      mostrarHilo();
      return;
    }

    const intento = ++version;
    const previo = conversaciones.find((c) => c.otro_id === id);
    actual = {
      id,
      nombre: previo?.nombre ?? "",
      usuario: previo?.usuario ?? "",
      avatar_url: previo?.avatar_url ?? null,
      activo_en: previo?.activo_en ?? null,
      invalido: false,
      listo: false,
    };
    mensajes = new Map();
    hayAnteriores = false;
    firma = "";
    texto.value = "";
    ajustarAltura();
    actualizarContador();
    burbujas.replaceChildren();
    botonAnteriores.hidden = true;

    mostrarHilo();
    ajustarAltura();
    pintarCabeceraHilo();
    pintarMensajes({ forzar: true });
    actualizarControles();
    pintarConversaciones();

    await Promise.all([cargarPersona(id, intento), cargarMensajes(id, { primera: true })]);
    if (intento !== version) return;

    marcarLeidos(id);
    if (!actual.invalido && matchMedia("(pointer: fine)").matches) texto.focus();
  }

  function ajustarAltura() {
    if (hilo.hidden) return;
    texto.style.height = "auto";
    const borde = texto.offsetHeight - texto.clientHeight;
    texto.style.height = Math.min(texto.scrollHeight + borde, MAX_ALTURA) + "px";
  }

  function actualizarContador() {
    const largo = texto.value.length;
    contador.hidden = largo < 1800;
    contador.textContent = `${largo}/${texto.maxLength}`;
    contador.classList.toggle("limite", largo >= texto.maxLength - 10);
  }

  function actualizarControles() {
    const bloqueado = !actual || actual.invalido;
    texto.disabled = bloqueado;
    botonEnviar.disabled = bloqueado || !texto.value.trim();
  }

  async function enviar() {
    const contenido = texto.value.trim();
    if (!contenido || !actual || actual.invalido) return;

    const para = actual.id;
    const tmp = "tmp-" + crypto.randomUUID();
    pendientes.push({ tmp, para, contenido, creado_en: new Date().toISOString() });

    texto.value = "";
    ajustarAltura();
    actualizarContador();
    actualizarControles();
    pintarMensajes({ modo: "final" });
    texto.focus();

    const { data, error } = await supabase
      .from("mensajes")
      .insert({ remitente_id: yo.id, destinatario_id: para, contenido })
      .select("id, contenido, creado_en")
      .single();

    pendientes = pendientes.filter((p) => p.tmp !== tmp);

    if (error || !data) {
      if (actual?.id === para) {
        if (!texto.value) {
          texto.value = contenido;
          ajustarAltura();
          actualizarContador();
          actualizarControles();
        }
        pintarMensajes({ modo: "final" });
      }
      nota(`No se pudo enviar el mensaje. ${explicarError(error, "mensajes.sql")}`, "error");
      return;
    }

    if (actual?.id === para) {
      mensajes.set(data.id, { id: data.id, es_mio: true, contenido: data.contenido, creado_en: data.creado_en, leida_en: null });
      pintarMensajes({ modo: "final" });
    }
    cargarConversaciones();
  }

  async function refrescar() {
    if (document.visibilityState !== "visible") return;
    if (refrescando) {
      repetir = true;
      return;
    }
    refrescando = true;
    try {
      const tareas = [cargarConversaciones()];
      if (actual && !actual.invalido && actual.listo) {
        const id = actual.id;
        tareas.push(
          cargarMensajes(id).then((nuevo) => {
            if (nuevo && actual?.id === id) marcarLeidos(id);
          })
        );
      }
      await Promise.all(tareas);
    } finally {
      refrescando = false;
    }
    if (repetir) {
      repetir = false;
      refrescar();
    }
  }

  filtro.addEventListener("input", pintarConversaciones);

  texto.addEventListener("input", () => {
    ajustarAltura();
    actualizarContador();
    actualizarControles();
  });

  texto.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing && matchMedia("(pointer: fine)").matches) {
      e.preventDefault();
      formulario.requestSubmit();
    }
  });

  formulario.addEventListener("submit", (e) => {
    e.preventDefault();
    enviar();
  });

  botonAnteriores.addEventListener("click", async () => {
    if (!actual) return;
    botonAnteriores.disabled = true;
    await cargarMensajes(actual.id, { anteriores: true });
    botonAnteriores.disabled = false;
  });

  $("boton-atras").addEventListener("click", (e) => {
    e.preventDefault();
    if (history.state?.chat) {
      history.back();
      return;
    }
    history.replaceState(null, "", location.pathname);
    cerrarHilo();
  });

  window.addEventListener("popstate", () => {
    const id = idDeURL();
    if (id) abrir(id, false);
    else cerrarHilo();
  });

  document.addEventListener("visibilitychange", refrescar);

  await cargarConversaciones();
  const inicial = idDeURL();
  if (inicial) abrir(inicial, false);

  setInterval(refrescar, 8000);

  supabase
    .channel(`mensajes-${yo.id}`)
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "mensajes", filter: `destinatario_id=eq.${yo.id}` },
      refrescar
    )
    .subscribe();
}
