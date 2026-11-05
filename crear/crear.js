import { supabase } from "../compartido/supabase.js";
import { protegerPagina, RUTAS } from "../compartido/sesion.js";
import { montarMenu } from "../compartido/menu.js";
import {
  MAX_VIDEO,
  MAX_SEGUNDOS,
  MAX_FOTO,
  TIPOS_VIDEO,
  TIPOS_FOTO,
  subirArchivo,
  nota,
} from "../compartido/contenido.js";

const perfil = await protegerPagina();

if (perfil) {
  montarMenu(perfil, "perfil");

  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);

  let tipo = "video";
  let archivo = null;

  const descripcion = $("descripcion");
  const botonPublicar = $("publicar");

  document.querySelectorAll("[data-tipo]").forEach((b) =>
    b.addEventListener("click", () => cambiarTipo(b.dataset.tipo))
  );

  descripcion.addEventListener("input", () => ($("contador").textContent = descripcion.value.length));

  $("archivo-video").addEventListener("change", (e) => elegirVideo(e.target.files[0]));
  $("archivo-foto").addEventListener("change", (e) => elegirFoto(e.target.files[0]));
  $("cambiar-archivo").addEventListener("click", () => $(tipo === "video" ? "archivo-video" : "archivo-foto").click());

  ["soltar-video", "soltar-foto"].forEach((id) => {
    const zona = $(id);
    zona.addEventListener("dragover", (e) => { e.preventDefault(); zona.classList.add("encima"); });
    zona.addEventListener("dragleave", () => zona.classList.remove("encima"));
    zona.addEventListener("drop", (e) => {
      e.preventDefault();
      zona.classList.remove("encima");
      const f = e.dataTransfer.files[0];
      if (id === "soltar-video") elegirVideo(f);
      else elegirFoto(f);
    });
  });

  botonPublicar.addEventListener("click", publicar);

  cambiarTipo(params.get("tipo") === "foto" ? "foto" : "video");

  function cambiarTipo(nuevo) {
    tipo = nuevo;
    document.querySelectorAll("[data-tipo]").forEach((b) => b.classList.toggle("activa", b.dataset.tipo === tipo));
    document.querySelectorAll("[data-panel]").forEach((el) => (el.hidden = el.dataset.panel !== tipo));
    archivo = null;
    limpiarPrevias();
    validar();
  }

  function limpiarPrevias() {
    const v = $("previa-video");
    v.pause();
    if (v.src) URL.revokeObjectURL(v.src);
    v.removeAttribute("src");
    v.hidden = true;
    $("soltar-video").hidden = false;

    const f = $("previa-foto");
    if (f.src) URL.revokeObjectURL(f.src);
    f.removeAttribute("src");
    f.hidden = true;
    $("soltar-foto").hidden = false;

    $("cambiar-archivo").hidden = true;
    $("archivo-video").value = "";
    $("archivo-foto").value = "";
  }

  function validar() {
    botonPublicar.disabled = !archivo;
  }

  async function elegirVideo(f) {
    if (!f) return;
    if (!TIPOS_VIDEO[f.type]) return nota("Usa un video MP4, WEBM o MOV.", "error");
    if (f.size > MAX_VIDEO) return nota("El video pesa más de 50 MB. Prueba con uno más corto.", "error");

    const url = URL.createObjectURL(f);
    const duracion = await medirDuracion(url);
    if (duracion > MAX_SEGUNDOS + 0.5) {
      URL.revokeObjectURL(url);
      return nota(`El video dura ${Math.round(duracion)} segundos. El máximo es ${MAX_SEGUNDOS}.`, "error");
    }

    limpiarPrevias();
    archivo = f;
    const v = $("previa-video");
    v.src = url;
    v.hidden = false;
    $("soltar-video").hidden = true;
    $("cambiar-archivo").hidden = false;
    validar();
  }

  function medirDuracion(url) {
    return new Promise((resolver) => {
      const v = document.createElement("video");
      v.preload = "metadata";
      v.onloadedmetadata = () => resolver(v.duration || 0);
      v.onerror = () => resolver(0);
      v.src = url;
    });
  }

  function elegirFoto(f) {
    if (!f) return;
    if (!TIPOS_FOTO[f.type]) return nota("Usa una imagen JPG, PNG o WEBP.", "error");
    if (f.size > MAX_FOTO) return nota("La imagen pesa más de 10 MB.", "error");

    limpiarPrevias();
    archivo = f;
    const img = $("previa-foto");
    img.src = URL.createObjectURL(f);
    img.hidden = false;
    $("soltar-foto").hidden = true;
    $("cambiar-archivo").hidden = false;
    validar();
  }

  async function publicar() {
    botonPublicar.classList.add("subiendo");
    botonPublicar.disabled = true;
    $("publicar-texto").textContent = tipo === "video" ? "Subiendo video…" : "Publicando…";

    try {
      const extension = (tipo === "video" ? TIPOS_VIDEO : TIPOS_FOTO)[archivo.type];
      const { url, ruta } = await subirArchivo("publicaciones", perfil.id, archivo, extension);

      const texto = descripcion.value.trim();
      const { data, error } = await supabase
        .from("publicaciones")
        .insert({ autor_id: perfil.id, tipo, archivo_url: url, archivo_ruta: ruta, texto: texto || null })
        .select("id")
        .single();

      if (error) {
        await supabase.storage.from("publicaciones").remove([ruta]);
        throw error;
      }

      nota("¡Listo! Tu publicación ya está en Videos.");
      setTimeout(() => {
        location.href = `${RUTAS.videos}?autor=${encodeURIComponent(perfil.id)}&p=${encodeURIComponent(data.id)}`;
      }, 700);
    } catch (e) {
      const mensaje = String(e?.message || "").toLowerCase();
      nota(
        mensaje.includes("exceeded") || mensaje.includes("too large") || mensaje.includes("payload")
          ? "El archivo es muy pesado para subirlo."
          : "No se pudo publicar. Revisa tu conexión e intenta de nuevo.",
        "error"
      );
      botonPublicar.classList.remove("subiendo");
      $("publicar-texto").textContent = "Publicar";
      validar();
    }
  }
}
