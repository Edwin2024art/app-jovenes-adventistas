# Conecta JA

Red social para jóvenes adventistas hecha con HTML, CSS y JavaScript, usando Supabase como base de datos y autenticación, y publicada en Cloudflare Pages.

## Estructura

```
index.html                  Principal: revisa la sesión y manda a cada quien a su página
principal.css               Estilos de la pantalla de carga
principal.js                Redirección según el rol
login/
  index.html                Iniciar sesión, crear cuenta, recuperar y cambiar contraseña
  login.css
  login.js
inicio/
  index.html                Página del usuario (buscador de jóvenes)
  inicio.css
  inicio.js
administrador/
  index.html                Panel de administrador
  administrador.css
  administrador.js
compartido/
  config.js                 URL y anon key de Supabase
  supabase.js               Cliente de Supabase
  sesion.js                 Sesión, roles, rutas y errores
supabase/
  esquema.sql               Tablas, roles y seguridad
```

## Cómo funciona la navegación

- Entras a `/` y el `index.html` principal revisa si hay sesión.
- Sin sesión → `/login/`
- Usuario normal → `/inicio/`
- Administrador → `/administrador/`

## Cómo trabajar en equipo

1. Clona el repo: `git clone <url-del-repo>`
2. Crea tu rama: `git checkout -b nombre-de-tu-parte`
3. Haz tus cambios y súbelos: `git add .` → `git commit -m "lo que hiciste"` → `git push -u origin nombre-de-tu-parte`
4. Abre un Pull Request en GitHub hacia `main`.

## Para agregar una sección nueva

Crea su carpeta con su `index.html`, su CSS y su JS, igual que las demás. Por ejemplo `chat/`:

```html
<body class="cargando">
  ...
  <script type="module" src="chat.js"></script>
</body>
```

```js
import { supabase } from "../compartido/supabase.js";
import { protegerPagina, cerrarSesion } from "../compartido/sesion.js";

const perfil = await protegerPagina();
```

`protegerPagina()` saca al que no tiene sesión y devuelve el perfil del que entró: `id`, `nombre`, `usuario`, `rol` y `avatar_url`. Si le pasas `"admin"` o `"usuario"` solo deja entrar a ese rol.

Las rutas de todas las secciones están en `RUTAS` dentro de `compartido/sesion.js`.

## Colores

Verde `#028859` · Blanco `#FFFFFF` · Amarillo `#FFDD21` · Fuentes: Sora (títulos) e Inter (texto).

## Chat

El buscador manda a `/chat/?con=<id-del-usuario>`. Quien haga el chat solo tiene que crear la carpeta `chat/` y leer el parámetro `con`.
