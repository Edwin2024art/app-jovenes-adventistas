# Conecta JA

Red social para jóvenes adventistas hecha con HTML, CSS y JavaScript, usando Supabase como base de datos y autenticación, y publicada en Cloudflare Pages.

## Estructura

```
index.html                  Principal: revisa la sesión y manda a cada quien a su página
principal.css
principal.js
login/                      Iniciar sesión, crear cuenta, recuperar y cambiar contraseña
inicio/                     Noticias y versículo del día (el admin entra directo a su panel)
videos/                     Videos y fotos estilo TikTok (Para ti / Siguiendo)
comunidades/                Comunidades (pendiente, la desarrolla otro integrante)
eventos/                    Eventos: buscar, filtrar por categoría y fecha, ver detalles
chat/                       Chats privados entre jóvenes (en tiempo real)
crear/                      Publicar video o foto (se entra desde el perfil)
buscar/                     Buscador de jóvenes
perfil/                     Mi perfil y el perfil de los demás (seguir, publicaciones)
notificaciones/             Me gusta, seguidores, noticias nuevas y avisos
configuracion/              Editar perfil, cuenta y privacidad
administrador/              Usuarios, noticias, eventos, versículo del día y reportes
compartido/
  config.js                 URL y anon key de Supabase
  supabase.js               Cliente de Supabase
  sesion.js                 Sesión, roles, rutas y errores
  privacidad.js             Preferencias de privacidad y estado activo
  contenido.js              Publicaciones, me gusta, seguir, reportes y utilidades
  eventos.js                Consultas y tarjetas de eventos (Inicio, Eventos, Buscar, Admin)
  menu.js                   Menú de la app (abajo en el teléfono, lateral en la computadora)
  iconos.js                 Íconos de toda la app
  app.css                   Diseño compartido de todas las páginas
supabase/
  esquema.sql               Perfiles, roles y seguridad
  contenido.sql             Publicaciones, me gusta, seguidores, noticias, versículos, eventos, reportes y notificaciones
  mensajes.sql              Chat: mensajes, conversaciones, no leídos y tiempo real
  versiculo_diario.sql      Programa el envío automático del versículo del día (7:00 a. m.)
```

## Base de datos

Corre en el SQL Editor de Supabase, en este orden:

1. `supabase/esquema.sql`
2. El SQL de privacidad (tabla `privacidad` y funciones `buscar_perfiles`, `obtener_perfil_visible`, `permite_visto`, `registrar_actividad`)
3. `supabase/contenido.sql`
4. `supabase/mensajes.sql`
5. `supabase/versiculo_diario.sql` (necesita la extensión `pg_cron`, que se activa en Database → Extensions)

`contenido.sql` también crea los buckets `publicaciones` (videos hasta 50 MB y fotos) y `noticias` (imágenes de hasta 5 MB). Se puede correr más de una vez sin romper nada.

## Cómo funciona la navegación

- Entras a `/` y el `index.html` principal revisa si hay sesión.
- Sin sesión → `/login/`
- Usuario normal → `/inicio/`
- Administrador → `/administrador/`, que es su Inicio (desde el menú usa el resto de la app)

## Cómo trabajar en equipo

1. Clona el repo: `git clone <url-del-repo>`
2. Antes de empezar, baja lo último: `git pull`
3. Crea tu rama: `git checkout -b nombre-de-tu-parte`
4. Haz tus cambios y súbelos: `git add .` → `git commit -m "lo que hiciste"` → `git push -u origin nombre-de-tu-parte`
5. Abre un Pull Request en GitHub hacia `main`.

## Para agregar una sección nueva

Crea su carpeta con su `index.html`, su CSS y su JS, igual que las demás. Por ejemplo `chat/`:

```html
<link rel="stylesheet" href="../compartido/app.css">
<link rel="stylesheet" href="chat.css">
...
<body class="cargando">
  ...
  <script type="module" src="chat.js"></script>
</body>
```

```js
import { supabase } from "../compartido/supabase.js";
import { protegerPagina } from "../compartido/sesion.js";
import { montarMenu } from "../compartido/menu.js";

const perfil = await protegerPagina();
if (perfil) montarMenu(perfil, "chat");
```

`protegerPagina()` saca al que no tiene sesión y devuelve el perfil del que entró. Si le pasas `"admin"` solo deja entrar al administrador. `montarMenu()` pone el menú de la app.

Para íconos usa `<span data-icono="corazon"></span>` en el HTML o `icono("corazon")` en el JS. La lista está en `compartido/iconos.js`.

## Colores

Verde `#028859` · Blanco `#FFFFFF` · Amarillo `#FFDD21` · Fuentes: Sora (títulos) e Inter (texto).

## Chat

El buscador y los perfiles mandan a `/chat/?con=<id-del-usuario>`. Quien haga el chat solo tiene que crear la carpeta `chat/` y leer el parámetro `con`.

## Versículo del día

Todos los días a las 7:00 a. m. (hora de RD) le llega a cada usuario una notificación con el versículo del día. Si el administrador programó uno para ese día en el panel, se envía ese; si no, se envía uno del banco de versículos que trae `contenido.sql`.

Para probarlo sin esperar, corre en el SQL Editor: `select public.enviar_versiculo_del_dia();`

Textos bíblicos tomados de la Reina-Valera 1960™ © Sociedades Bíblicas en América Latina, 1960. Renovado © Sociedades Bíblicas Unidas, 1988. Utilizado con permiso.

