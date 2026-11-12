import { supabase } from "../compartido/supabase.js";
import { protegerPagina, cerrarSesion, traducirError, iniciales } from "../compartido/sesion.js";
import { obtenerPrivacidad, guardarPrivacidad } from "../compartido/privacidad.js";
import { montarMenu, modoTema, cambiarTema } from "../compartido/menu.js";
import { crearAvatar, dialogo, nota } from "../compartido/contenido.js";

const $ = (id) => document.getElementById(id);

const perfil = await protegerPagina();

if (perfil) {
  montarMenu(perfil, "perfil");

  let privacidad = null;

  const VISTAS = {
    inicio: "Configuración",
    editar: "Editar perfil",
    privacidad: "Privacidad",
  };

  const config = $("config");
  const escritorio = matchMedia("(min-width: 1000px)");

  function mostrarVista() {
    const pedida = location.hash.replace("#", "");
    const vista = VISTAS[pedida] ? pedida : "inicio";
    config.dataset.vista = vista;

    const enSubpagina = vista !== "inicio" && !escritorio.matches;
    $("config-titulo").textContent = enSubpagina ? VISTAS[vista] : VISTAS.inicio;
    $("config-atras").hidden = !enSubpagina;
    $("guardar-arriba").hidden = !(enSubpagina && vista === "editar");

    const activa = vista === "inicio" ? "editar" : vista;
    document.querySelectorAll("[data-enlace-vista]").forEach((a) => {
      const esta = escritorio.matches && a.dataset.enlaceVista === activa;
      a.classList.toggle("activo", esta);
      if (esta) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });

    if (!escritorio.matches) window.scrollTo(0, 0);
  }

  $("config-atras").addEventListener("click", (e) => {
    e.preventDefault();
    history.replaceState(null, "", location.pathname + location.search);
    mostrarVista();
  });

  addEventListener("hashchange", mostrarVista);
  escritorio.addEventListener("change", mostrarVista);
  mostrarVista();

  function pintarPerfil() {
    $("hub-avatar").replaceChildren(crearAvatar(perfil, "avatar-grande"));
    $("hub-nombre").textContent = perfil.nombre;
    $("hub-usuario").textContent = "@" + perfil.usuario;
    $("hub-correo").textContent = perfil.correo ?? "";
    $("hub-usuario-fijo").textContent = `@${perfil.usuario} · no se puede cambiar`;

    const foto = $("foto-preview");
    foto.replaceChildren();
    if (perfil.avatar_url) {
      const img = document.createElement("img");
      img.src = perfil.avatar_url;
      img.alt = "Tu foto de perfil";
      foto.appendChild(img);
    } else {
      foto.textContent = iniciales(perfil.nombre);
    }
    $("foto-quitar").hidden = !perfil.avatar_url;

    $("previa-nombre").textContent = perfil.nombre;
    $("previa-usuario").textContent = "@" + perfil.usuario;
    $("previa-correo-texto").textContent = perfil.correo ?? "";
  }

  const MAX_FOTO = 2 * 1024 * 1024;
  const TIPOS_FOTO = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
  const fotoInput = $("foto-input");
  const inputNombre = $("perfil-nombre");
  const inputDescripcion = $("perfil-descripcion");
  const contador = $("contador");

  function rutaDeFoto(url) {
    if (!url) return null;
    const marca = "/avatares/";
    const i = url.indexOf(marca);
    return i >= 0 ? decodeURIComponent(url.slice(i + marca.length)) : null;
  }

  async function borrarArchivo(url) {
    const ruta = rutaDeFoto(url);
    if (ruta) await supabase.storage.from("avatares").remove([ruta]);
  }

  inputNombre.value = perfil.nombre;
  $("perfil-usuario").value = "@" + perfil.usuario;
  inputDescripcion.value = perfil.descripcion ?? "";
  contador.textContent = inputDescripcion.value.length;

  inputDescripcion.addEventListener("input", () => {
    contador.textContent = inputDescripcion.value.length;
  });

  fotoInput.addEventListener("change", async () => {
    const archivo = fotoInput.files[0];
    fotoInput.value = "";
    if (!archivo) return;

    const extension = TIPOS_FOTO[archivo.type];
    if (!extension) return nota("Usa una imagen JPG, PNG o WEBP.", "error");
    if (archivo.size > MAX_FOTO) return nota("La imagen pesa más de 2 MB.", "error");

    const ruta = `${perfil.id}/${crypto.randomUUID()}.${extension}`;
    const { error: errorSubir } = await supabase.storage
      .from("avatares")
      .upload(ruta, archivo, { contentType: archivo.type });
    if (errorSubir) return nota("No se pudo subir la foto. Intenta de nuevo.", "error");

    const { data } = supabase.storage.from("avatares").getPublicUrl(ruta);
    const anterior = perfil.avatar_url;

    const { error } = await supabase
      .from("perfiles")
      .update({ avatar_url: data.publicUrl })
      .eq("id", perfil.id);

    if (error) {
      await supabase.storage.from("avatares").remove([ruta]);
      return nota("No se pudo guardar la foto.", "error");
    }

    perfil.avatar_url = data.publicUrl;
    pintarPerfil();
    await borrarArchivo(anterior);
    nota("Foto actualizada.");
  });

  $("foto-quitar").addEventListener("click", async () => {
    const anterior = perfil.avatar_url;
    const { error } = await supabase
      .from("perfiles")
      .update({ avatar_url: null })
      .eq("id", perfil.id);
    if (error) return nota("No se pudo quitar la foto.", "error");

    perfil.avatar_url = null;
    pintarPerfil();
    await borrarArchivo(anterior);
    nota("Foto eliminada.");
  });

  $("form-perfil").addEventListener("submit", async (e) => {
    e.preventDefault();
    const nombre = inputNombre.value.trim();
    const descripcion = inputDescripcion.value.trim();

    if (nombre.length < 2) return nota("El nombre debe tener al menos 2 caracteres.", "error");
    if (descripcion.length > 300) return nota("La descripción no puede pasar de 300 caracteres.", "error");

    const botones = [$("perfil-guardar"), $("guardar-arriba")];
    botones.forEach((b) => (b.disabled = true));

    const { error } = await supabase
      .from("perfiles")
      .update({ nombre, descripcion: descripcion || null })
      .eq("id", perfil.id);

    botones.forEach((b) => (b.disabled = false));

    if (error) return nota("No se pudieron guardar los cambios.", "error");

    perfil.nombre = nombre;
    perfil.descripcion = descripcion || null;
    pintarPerfil();
    pintarPrevia();
    nota("Perfil actualizado.");
  });

  const botonesTema = [...document.querySelectorAll("[data-modo]")];

  function pintarTema() {
    const modo = modoTema();
    botonesTema.forEach((b) => {
      const activo = b.dataset.modo === modo;
      b.classList.toggle("activo", activo);
      b.setAttribute("aria-pressed", String(activo));
    });
  }

  botonesTema.forEach((b) =>
    b.addEventListener("click", () => {
      cambiarTema(b.dataset.modo);
      pintarTema();
    })
  );
  pintarTema();

  $("abrir-clave").addEventListener("click", cambiarClave);

  async function cambiarClave() {
    const caja = document.createElement("div");
    caja.className = "config-clave";
    caja.innerHTML = `
      <div class="campo-grupo">
        <label for="clave-nueva">Nueva contraseña</label>
        <input type="password" id="clave-nueva" autocomplete="new-password">
      </div>
      <div class="campo-grupo">
        <label for="clave-confirmar">Confirmar contraseña</label>
        <input type="password" id="clave-confirmar" autocomplete="new-password">
      </div>
      <p class="ayuda-campo">Mínimo 8 caracteres, con mayúsculas, minúsculas y un número.</p>
      <p class="config-clave-error" hidden></p>`;
    const aviso = caja.querySelector(".config-clave-error");

    while (true) {
      const seguir = await dialogo({ titulo: "Cambiar contraseña", contenido: caja, aceptar: "Cambiar", cancelar: "Cancelar" });
      if (!seguir) return;

      const nueva = caja.querySelector("#clave-nueva").value;
      const confirmar = caja.querySelector("#clave-confirmar").value;
      let problema = "";
      if (nueva.length < 8) problema = "La contraseña debe tener mínimo 8 caracteres.";
      else if (!/[A-Z]/.test(nueva) || !/[a-z]/.test(nueva)) problema = "Combina mayúsculas y minúsculas.";
      else if (!/\d/.test(nueva)) problema = "Incluye al menos un número.";
      else if (nueva !== confirmar) problema = "Las contraseñas no coinciden.";

      if (!problema) {
        const { error } = await supabase.auth.updateUser({ password: nueva });
        if (!error) {
          nota("Contraseña actualizada.");
          return;
        }
        problema = traducirError(error.message);
      }

      aviso.textContent = problema;
      aviso.hidden = false;
    }
  }

  $("abrir-normas").addEventListener("click", () => {
    const lista = document.createElement("ol");
    lista.className = "config-normas";
    [
      "Trata a todos con respeto, como a un hermano en Cristo.",
      "Comparte solo contenido sano, que edifique y no ofenda.",
      "No publiques datos personales tuyos ni de otras personas.",
      "Si ves algo que no está bien, repórtalo para que la administración lo revise.",
      "La administración puede eliminar publicaciones que no cumplan estas normas.",
    ].forEach((texto) => {
      const li = document.createElement("li");
      li.textContent = texto;
      lista.appendChild(li);
    });
    dialogo({ titulo: "Normas de la comunidad", contenido: lista, aceptar: "Entendido", cancelar: null });
  });

  $("btn-salir").addEventListener("click", async () => {
    const salir = await dialogo({
      titulo: "¿Cerrar sesión?",
      mensaje: "Vas a tener que entrar de nuevo con tu correo y contraseña.",
      aceptar: "Cerrar sesión",
      peligro: true,
    });
    if (salir) cerrarSesion();
  });

  const interruptores = [...document.querySelectorAll("[data-campo]")];

  function pintarOpciones() {
    const publico = privacidad.perfil_publico;
    interruptores.forEach((chk) => {
      const fila = chk.closest(".opcion");
      const bloqueado = fila.hasAttribute("data-depende") && !publico;
      chk.checked = Boolean(privacidad[chk.dataset.campo]) && !bloqueado;
      chk.disabled = bloqueado;
      fila.classList.toggle("bloqueada", bloqueado);
      const texto = fila.querySelector("[data-texto]");
      if (texto) texto.textContent = bloqueado ? "Solo funciona con el perfil público." : texto.dataset.texto;
    });

    const total = interruptores.filter((chk) => chk.checked).length;
    $("hub-privacidad").textContent =
      `${publico ? "Perfil público" : "Perfil privado"} · ${total} de ${interruptores.length} opciones activas`;
  }

  function pintarPrevia() {
    if (!privacidad) return;
    const publico = privacidad.perfil_publico;
    const activo = publico && privacidad.mostrar_estado_activo;

    $("previa-avatar").replaceChildren(
      crearAvatar(privacidad.mostrar_foto ? perfil : { nombre: perfil.nombre }, "avatar-grande")
    );
    $("previa-punto").hidden = !activo;
    $("previa-activo").hidden = !activo;

    const descripcion = $("previa-descripcion");
    descripcion.textContent = perfil.descripcion ?? "";
    descripcion.hidden = !publico || !perfil.descripcion;

    $("previa-correo").hidden = !(publico && privacidad.mostrar_correo && perfil.correo);
    $("previa-privado").hidden = publico;
  }

  pintarPerfil();

  try {
    privacidad = await obtenerPrivacidad();
    pintarOpciones();
    pintarPrevia();
  } catch {
    $("hub-privacidad").textContent = "No se pudieron cargar tus preferencias";
    interruptores.forEach((chk) => (chk.disabled = true));
  }

  interruptores.forEach((chk) => {
    chk.addEventListener("change", async () => {
      const campo = chk.dataset.campo;
      const valor = chk.checked;
      const anterior = privacidad[campo];

      privacidad[campo] = valor;
      pintarOpciones();
      pintarPrevia();
      interruptores.forEach((x) => (x.disabled = true));

      try {
        await guardarPrivacidad({ [campo]: valor });
        nota("Preferencia guardada.");
      } catch {
        privacidad[campo] = anterior;
        nota("No se pudo guardar. Intenta de nuevo.", "error");
      } finally {
        pintarOpciones();
        pintarPrevia();
      }
    });
  });
}
