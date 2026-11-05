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

const FONDOS = [
  { colores: ["#028859", "#014d32"], texto: "#ffffff", ref: "#FFDD21" },
  { colores: ["#ff9a56", "#e8436e"], texto: "#ffffff", ref: "#fff3b0" },
  { colores: ["#3a7bd5", "#00a3cc"], texto: "#ffffff", ref: "#d6f3ff" },
  { colores: ["#1f1c2c", "#4b3f72"], texto: "#ffffff", ref: "#FFDD21" },
  { colores: ["#FFDD21", "#ffb300"], texto: "#014d32", ref: "#014d32" },
  { colores: ["#fdfcfb", "#e7dccf"], texto: "#10261d", ref: "#028859" },
];

const perfil = await protegerPagina();

if (perfil) {
  montarMenu(perfil, "crear");

  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);

  let tipo = "video";
  let archivo = null;
  let fondo = 0;

  const lienzo = $("lienzo");
  const ctx = lienzo.getContext("2d");
  const descripcion = $("descripcion");
  const botonPublicar = $("publicar");
  const textoVersiculo = $("versiculo-texto");
  const refVersiculo = $("versiculo-ref");

  FONDOS.forEach((f, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "fondo-opcion" + (i === 0 ? " activo" : "");
    b.style.background = `linear-gradient(135deg, ${f.colores[0]}, ${f.colores[1]})`;
    b.setAttribute("aria-label", `Fondo ${i + 1}`);
    b.addEventListener("click", () => {
      fondo = i;
      document.querySelectorAll(".fondo-opcion").forEach((x) => x.classList.toggle("activo", x === b));
      dibujar();
    });
    $("fondos").appendChild(b);
  });

  document.querySelectorAll("[data-tipo]").forEach((b) =>
    b.addEventListener("click", () => cambiarTipo(b.dataset.tipo))
  );

  descripcion.addEventListener("input", () => ($("contador").textContent = descripcion.value.length));
  textoVersiculo.addEventListener("input", () => { dibujar(); validar(); });
  refVersiculo.addEventListener("input", dibujar);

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

  if (params.get("texto")) textoVersiculo.value = params.get("texto");
  if (params.get("ref")) refVersiculo.value = params.get("ref");
  cambiarTipo(["video", "foto", "versiculo"].includes(params.get("tipo")) ? params.get("tipo") : "video");

  await document.fonts.load('700 64px "Sora"').catch(() => {});
  await document.fonts.load('600 36px "Inter"').catch(() => {});
  dibujar();

  function cambiarTipo(nuevo) {
    tipo = nuevo;
    document.querySelectorAll("[data-tipo]").forEach((b) => b.classList.toggle("activa", b.dataset.tipo === tipo));
    document.querySelectorAll("[data-panel]").forEach((el) => (el.hidden = el.dataset.panel !== tipo));
    archivo = null;
    limpiarPrevias();
    if (tipo === "versiculo") dibujar();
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
    botonPublicar.disabled = tipo === "versiculo" ? textoVersiculo.value.trim().length < 3 : !archivo;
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

  function dibujar() {
    const W = lienzo.width;
    const H = lienzo.height;
    const f = FONDOS[fondo];

    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, f.colores[0]);
    g.addColorStop(1, f.colores[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.globalAlpha = 0.1;
    ctx.fillStyle = f.texto;
    ctx.beginPath();
    ctx.arc(W - 60, 120, 260, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(80, H - 80, 200, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '700 380px Georgia, serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("“", 70, 400);
    ctx.globalAlpha = 1;

    const texto = textoVersiculo.value.trim() || "Escribe tu versículo o mensaje aquí";
    const ancho = W - 200;
    let tam = 84;
    let lineas;
    do {
      ctx.font = `700 ${tam}px Sora, sans-serif`;
      lineas = partirLineas(texto, ancho);
      tam -= 4;
    } while (lineas.length * tam * 1.3 > 760 && tam > 34);
    tam += 4;

    const alto = lineas.length * tam * 1.3;
    let y = (H - alto) / 2 - 40 + tam;
    ctx.fillStyle = f.texto;
    ctx.textAlign = "center";
    lineas.forEach((l) => {
      ctx.fillText(l, W / 2, y);
      y += tam * 1.3;
    });

    const ref = refVersiculo.value.trim();
    if (ref) {
      ctx.fillStyle = f.ref;
      ctx.font = "600 44px Inter, sans-serif";
      ctx.fillText("— " + ref, W / 2, y + 40);
    }

    ctx.globalAlpha = 0.85;
    ctx.fillStyle = f.texto;
    ctx.font = "700 34px Sora, sans-serif";
    ctx.fillText("Conecta JA", W / 2, H - 70);
    ctx.globalAlpha = 1;
  }

  function partirLineas(texto, ancho) {
    const lineas = [];
    texto.split(/\n/).forEach((parrafo) => {
      let linea = "";
      parrafo.split(/\s+/).forEach((palabra) => {
        const prueba = linea ? `${linea} ${palabra}` : palabra;
        if (ctx.measureText(prueba).width > ancho && linea) {
          lineas.push(linea);
          linea = palabra;
        } else {
          linea = prueba;
        }
      });
      lineas.push(linea);
    });
    return lineas;
  }

  async function publicar() {
    botonPublicar.classList.add("subiendo");
    botonPublicar.disabled = true;
    $("publicar-texto").textContent = tipo === "video" ? "Subiendo video…" : "Publicando…";

    try {
      let blob = archivo;
      let extension;
      let tipoGuardado = tipo === "video" ? "video" : "foto";

      if (tipo === "versiculo") {
        dibujar();
        blob = await new Promise((r) => lienzo.toBlob(r, "image/jpeg", 0.92));
        extension = "jpg";
      } else {
        extension = (tipo === "video" ? TIPOS_VIDEO : TIPOS_FOTO)[archivo.type];
      }

      const { url, ruta } = await subirArchivo("publicaciones", perfil.id, blob, extension);

      const texto = descripcion.value.trim() || (tipo === "versiculo" ? refVersiculo.value.trim() : "");
      const { data, error } = await supabase
        .from("publicaciones")
        .insert({ autor_id: perfil.id, tipo: tipoGuardado, archivo_url: url, archivo_ruta: ruta, texto: texto || null })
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
