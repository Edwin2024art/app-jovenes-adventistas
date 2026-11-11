import { obtenerEventos } from '../compartido/contenido.js';

const inputBuscador = document.getElementById('inputBuscador');
const selectCategoria = document.getElementById('selectCategoria');
const inputFecha = document.getElementById('inputFecha');
const btnLimpiar = document.getElementById('btnLimpiar');
const contenedorEventos = document.getElementById('contenedorEventos');
const mensajeSinResultados = document.getElementById('mensajeSinResultados');
const modalDetalles = document.getElementById('modalDetalles');
const detalleEventoBody = document.getElementById('detalleEventoBody');
const btnCerrarModal = document.getElementById('btnCerrarModal');

let debounceTimer;

document.addEventListener('DOMContentLoaded', () => {
    cargarEventos();
    asignarEventosUI();
});

function asignarEventosUI() {
    inputBuscador.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(cargarEventos, 300);
    });

    selectCategoria.addEventListener('change', cargarEventos);
    inputFecha.addEventListener('change', cargarEventos);

    btnLimpiar.addEventListener('click', () => {
        inputBuscador.value = '';
        selectCategoria.value = 'todas';
        inputFecha.value = '';
        cargarEventos();
    });

    btnCerrarModal.addEventListener('click', () => {
        modalDetalles.classList.add('hidden');
    });
}

async function cargarEventos() {
    const filtros = {
        texto: inputBuscador.value,
        categoria: selectCategoria.value,
        fecha: inputFecha.value
    };

    contenedorEventos.innerHTML = '<p class="cargando">Cargando eventos...</p>';
    
    const eventos = await obtenerEventos(filtros);
    renderizarEventos(eventos);
}

function renderizarEventos(eventos) {
    contenedorEventos.innerHTML = '';

    if (!eventos || eventos.length === 0) {
        mensajeSinResultados.classList.remove('hidden');
        return;
    }

    mensajeSinResultados.classList.add('hidden');

    eventos.forEach(evento => {
        const tarjeta = document.createElement('article');
        tarjeta.className = 'tarjeta-evento';

        const fechaFormateada = new Date(evento.fecha_inicio).toLocaleDateString('es-DO', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            year: 'numeric'
        });

        tarjeta.innerHTML = `
            <div class="imagen-container">
                <img src="${evento.imagen_url || '../assets/evento-placeholder.jpg'}" alt="${evento.titulo}">
                <span class="badge-categoria">${evento.categoria}</span>
            </div>
            <div class="info-evento">
                <span class="fecha-evento">📅 ${fechaFormateada}</span>
                <h3>${evento.titulo}</h3>
                <p class="ubicacion">📍 ${evento.ubicacion}</p>
                <button class="btn-ver-mas" data-id="${evento.id}">Ver detalles</button>
            </div>
        `;

        tarjeta.querySelector('.btn-ver-mas').addEventListener('click', () => abrirModalDetalles(evento));
        contenedorEventos.appendChild(tarjeta);
    });
}

function abrirModalDetalles(evento) {
    const fechaCompleta = new Date(evento.fecha_inicio).toLocaleString('es-DO', {
        dateStyle: 'full',
        timeStyle: 'short'
    });

    detalleEventoBody.innerHTML = `
        <img src="${evento.imagen_url || '../assets/evento-placeholder.jpg'}" alt="${evento.titulo}" class="modal-imagen">
        <span class="badge-categoria">${evento.categoria}</span>
        <h2>${evento.titulo}</h2>
        <p class="modal-fecha"><strong>Fecha y Hora:</strong> ${fechaCompleta}</p>
        <p class="modal-ubicacion"><strong>Lugar:</strong> ${evento.ubicacion}</p>
        <hr>
        <p class="modal-descripcion">${evento.descripcion}</p>
    `;

    modalDetalles.classList.remove('hidden');
}