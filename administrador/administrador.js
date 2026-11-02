import { supabase } from "../compartido/supabase.js";
import { protegerPagina, cerrarSesion, iniciales, limpiarBusqueda } from "../compartido/sesion.js";

const perfil = await protegerPagina("admin");

if (perfil) {
  document.getElementById("admin-nombre").textContent = perfil.nombre;
  document.getElementById("btn-salir").addEventListener("click", cerrarSesion);

  const tabla = document.getElementById("tabla-usuarios");
  const buscador = document.getElementById("buscador-admin");
  const totalUsuarios = document.getElementById("total-usuarios");
  const totalAdmins = document.getElementById("total-admins");
  const nuevosSemana = document.getElementById("nuevos-semana");
  let temporizador;

  buscador.addEventListener("input", () => {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => cargarUsuarios(buscador.value), 300);
  });

  await cargarEstadisticas();
  await cargarUsuarios("");

  async function cargarEstadisticas() {
    const haceUnaSemana = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    const [todos, admins, nuevos] = await Promise.all([
      supabase.from("perfiles").select("id", { count: "exact", head: true }),
      supabase.from("perfiles").select("id", { count: "exact", head: true }).eq("rol", "admin"),
      supabase.from("perfiles").select("id", { count: "exact", head: true }).gte("creado_en", haceUnaSemana),
    ]);

    totalUsuarios.textContent = todos.count ?? 0;
    totalAdmins.textContent = admins.count ?? 0;
    nuevosSemana.textContent = nuevos.count ?? 0;
  }

  async function cargarUsuarios(texto) {
    const termino = limpiarBusqueda(texto);
    let consulta = supabase
      .from("perfiles")
      .select("id, nombre, usuario, rol, creado_en")
      .order("creado_en", { ascending: false })
      .limit(100);

    if (termino.length >= 2) {
      consulta = consulta.or(`nombre.ilike.%${termino}%,usuario.ilike.%${termino}%`);
    }

    const { data, error } = await consulta;
    tabla.innerHTML = "";

    if (error) {
      tabla.innerHTML = `<tr><td colspan="4" class="vacio">No se pudieron cargar los usuarios.</td></tr>`;
      return;
    }

    if (!data.length) {
      tabla.innerHTML = `<tr><td colspan="4" class="vacio">No hay usuarios que coincidan.</td></tr>`;
      return;
    }

    data.forEach((u) => tabla.appendChild(filaUsuario(u)));
  }

  function filaUsuario(u) {
    const tr = document.createElement("tr");

    const tdUsuario = document.createElement("td");
    const contenedor = document.createElement("div");
    contenedor.className = "celda-usuario";
    const avatar = document.createElement("div");
    avatar.className = "avatar avatar-pequeno";
    avatar.textContent = iniciales(u.nombre);
    const info = document.createElement("div");
    info.className = "info";
    const nombre = document.createElement("strong");
    nombre.textContent = u.nombre;
    const usuario = document.createElement("span");
    usuario.textContent = "@" + u.usuario;
    info.append(nombre, usuario);
    contenedor.append(avatar, info);
    tdUsuario.appendChild(contenedor);

    const tdFecha = document.createElement("td");
    tdFecha.textContent = new Date(u.creado_en).toLocaleDateString("es-DO");

    const tdRol = document.createElement("td");
    const etiqueta = document.createElement("span");
    etiqueta.className = "etiqueta " + (u.rol === "admin" ? "etiqueta-admin" : "");
    etiqueta.textContent = u.rol === "admin" ? "Administrador" : "Usuario";
    tdRol.appendChild(etiqueta);

    const tdAccion = document.createElement("td");
    if (u.id !== perfil.id) {
      const select = document.createElement("select");
      select.innerHTML = `<option value="usuario">Usuario</option><option value="admin">Administrador</option>`;
      select.value = u.rol;
      select.addEventListener("change", () => cambiarRol(u, select));
      tdAccion.appendChild(select);
    } else {
      tdAccion.textContent = "Tú";
      tdAccion.className = "texto-suave";
    }

    tr.append(tdUsuario, tdFecha, tdRol, tdAccion);
    return tr;
  }

  async function cambiarRol(u, select) {
    const nuevoRol = select.value;
    const texto = nuevoRol === "admin" ? "administrador" : "usuario normal";
    if (!confirm(`¿Seguro que quieres convertir a ${u.nombre} en ${texto}?`)) {
      select.value = u.rol;
      return;
    }

    const { error } = await supabase.from("perfiles").update({ rol: nuevoRol }).eq("id", u.id);

    if (error) {
      alert("No se pudo cambiar el rol: " + error.message);
      select.value = u.rol;
      return;
    }

    await cargarEstadisticas();
    await cargarUsuarios(buscador.value);
  }
}
