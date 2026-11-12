import { supabase } from "../compartido/supabase.js";
import { protegerPagina, cerrarSesion, traducirError, iniciales } from "../compartido/sesion.js";
import { obtenerPrivacidad, guardarPrivacidad, iniciarActividad } from "../compartido/privacidad.js";
import { montarMenu, temaOscuro, alternarTema } from "../compartido/menu.js";

const $ = (id) => document.getElementById(id);

const perfil = await protegerPagina();

if (perfil) {
  montarMenu(perfil, "perfil");
  iniciarActividad();

  function aviso(texto, tipo = "ok") {
    const el = document.createElement("div");
    el.className = "aviso" + (tipo === "error" ? " error" : "");
    el.textContent = texto;
    $("avisos").appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }

  // =====================================================
  // EDITAR PERFIL X
  // =====================================================
  const MAX_FOTO = 2 * 1024 * 1024;
  const TIPOS_FOTO = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

  const preview = $("foto-preview");
  const fotoInput = $("foto-input");
  const btnQuitar = $("foto-quitar");
  const inputNombre = $("perfil-nombre");
  const inputDescripcion = $("perfil-descripcion");
  const contador = $("contador");

  function pintarAvatar() {
    preview.textContent = "";
    if (perfil.avatar_url) {
      const img = document.createElement("img");
      img.src = perfil.avatar_url;
      img.alt = "Tu foto de perfil";
      preview.appendChild(img);
    } else {
      preview.textContent = iniciales(perfil.nombre);
    }
    btnQuitar.hidden = !perfil.avatar_url;
  }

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
  inputDescripcion.value = perfil.descripcion ?? "";
  contador.textContent = inputDescripcion.value.length;
  pintarAvatar();

  inputDescripcion.addEventListener("input", () => {
    contador.textContent = inputDescripcion.value.length;
  });

  fotoInput.addEventListener("change", async () => {
    const archivo = fotoInput.files[0];
    fotoInput.value = "";
    if (!archivo) return;

    const extension = TIPOS_FOTO[archivo.type];
    if (!extension) return aviso("Usa una imagen JPG, PNG o WEBP.", "error");
    if (archivo.size > MAX_FOTO) return aviso("La imagen pesa más de 2 MB.", "error");

    const ruta = `${perfil.id}/${crypto.randomUUID()}.${extension}`;
    const { error: errorSubir } = await supabase.storage
      .from("avatares")
      .upload(ruta, archivo, { contentType: archivo.type });
    if (errorSubir) return aviso("No se pudo subir la foto. Intenta de nuevo.", "error");

    const { data } = supabase.storage.from("avatares").getPublicUrl(ruta);
    const anterior = perfil.avatar_url;

    const { error } = await supabase
      .from("perfiles")
      .update({ avatar_url: data.publicUrl })
      .eq("id", perfil.id);

    if (error) {
      await supabase.storage.from("avatares").remove([ruta]);
      return aviso("No se pudo guardar la foto.", "error");
    }

    perfil.avatar_url = data.publicUrl;
    pintarAvatar();
    await borrarArchivo(anterior);
    aviso("Foto actualizada.");
  });

  btnQuitar.addEventListener("click", async () => {
    const anterior = perfil.avatar_url;
    const { error } = await supabase
      .from("perfiles")
      .update({ avatar_url: null })
      .eq("id", perfil.id);
    if (error) return aviso("No se pudo quitar la foto.", "error");

    perfil.avatar_url = null;
    pintarAvatar();
    await borrarArchivo(anterior);
    aviso("Foto eliminada.");
  });

  $("form-perfil").addEventListener("submit", async (e) => {
    e.preventDefault();
    const nombre = inputNombre.value.trim();
    const descripcion = inputDescripcion.value.trim();

    if (nombre.length < 2) return aviso("El nombre debe tener al menos 2 caracteres.", "error");
    if (descripcion.length > 300) return aviso("La descripción no puede pasar de 300 caracteres.", "error");

    const boton = $("perfil-guardar");
    boton.disabled = true;

    const { error } = await supabase
      .from("perfiles")
      .update({ nombre, descripcion: descripcion || null })
      .eq("id", perfil.id);

    boton.disabled = false;

    if (error) return aviso("No se pudieron guardar los cambios.", "error");

    perfil.nombre = nombre;
    perfil.descripcion = descripcion || null;
    pintarAvatar();
    aviso("Perfil actualizado.");
  });

  const interruptorTema = $("tema-oscuro");
  interruptorTema.checked = temaOscuro();
  interruptorTema.addEventListener("change", () => {
    if (interruptorTema.checked !== temaOscuro()) alternarTema();
  });
  new MutationObserver(() => (interruptorTema.checked = temaOscuro())).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-tema"],
  });

  // =====================================================
  // CUENTA
  // =====================================================
  $("cuenta-correo").value = perfil.correo ?? "";
  $("cuenta-usuario").value = "@" + perfil.usuario;
  $("btn-salir").addEventListener("click", cerrarSesion);

  $("form-password").addEventListener("submit", async (e) => {
    e.preventDefault();
    const nueva = $("pass-nueva").value;
    const confirmar = $("pass-confirmar").value;

    if (nueva.length < 8) return aviso("La contraseña debe tener mínimo 8 caracteres.", "error");
    if (!/[A-Z]/.test(nueva) || !/[a-z]/.test(nueva)) return aviso("Combina mayúsculas y minúsculas.", "error");
    if (!/\d/.test(nueva)) return aviso("Incluye al menos un número.", "error");
    if (nueva !== confirmar) return aviso("Las contraseñas no coinciden.", "error");

    const boton = $("pass-guardar");
    boton.disabled = true;
    const { error } = await supabase.auth.updateUser({ password: nueva });
    boton.disabled = false;

    if (error) return aviso(traducirError(error.message), "error");

    $("form-password").reset();
    aviso("Contraseña actualizada.");
  });

  // =====================================================
  // PRIVACIDAD
  // =====================================================
  const interruptores = [...document.querySelectorAll("[data-campo]")];

  try {
    const prefs = await obtenerPrivacidad();
    interruptores.forEach((chk) => {
      chk.checked = Boolean(prefs[chk.dataset.campo]);
    });
  } catch {
    aviso("No se pudieron cargar tus preferencias de privacidad.", "error");
    interruptores.forEach((chk) => (chk.disabled = true));
  }

  interruptores.forEach((chk) => {
    chk.addEventListener("change", async () => {
      chk.disabled = true;
      try {
        await guardarPrivacidad({ [chk.dataset.campo]: chk.checked });
        aviso("Preferencia guardada.");
      } catch {
        chk.checked = !chk.checked;
        aviso("No se pudo guardar. Intenta de nuevo.", "error");
      } finally {
        chk.disabled = false;
      }
    });
  });
}