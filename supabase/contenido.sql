alter table public.perfiles add column if not exists descripcion text;
alter table public.perfiles add column if not exists activo_en timestamptz;

create table if not exists public.publicaciones (
  id uuid primary key default gen_random_uuid(),
  autor_id uuid not null references public.perfiles(id) on delete cascade,
  tipo text not null check (tipo in ('video', 'foto')),
  archivo_url text not null,
  archivo_ruta text not null,
  texto text check (char_length(texto) <= 300),
  creado_en timestamptz not null default now()
);

create index if not exists publicaciones_creado_idx on public.publicaciones (creado_en desc);
create index if not exists publicaciones_autor_idx on public.publicaciones (autor_id, creado_en desc);

create table if not exists public.me_gusta (
  usuario_id uuid not null references public.perfiles(id) on delete cascade,
  publicacion_id uuid not null references public.publicaciones(id) on delete cascade,
  creado_en timestamptz not null default now(),
  primary key (usuario_id, publicacion_id)
);

create index if not exists me_gusta_publicacion_idx on public.me_gusta (publicacion_id);

create table if not exists public.seguidores (
  seguidor_id uuid not null references public.perfiles(id) on delete cascade,
  seguido_id uuid not null references public.perfiles(id) on delete cascade,
  creado_en timestamptz not null default now(),
  primary key (seguidor_id, seguido_id),
  check (seguidor_id <> seguido_id)
);

create index if not exists seguidores_seguido_idx on public.seguidores (seguido_id);

create table if not exists public.noticias (
  id uuid primary key default gen_random_uuid(),
  autor_id uuid references public.perfiles(id) on delete set null,
  titulo text not null check (char_length(titulo) between 3 and 120),
  contenido text not null check (char_length(contenido) <= 3000),
  imagen_url text,
  imagen_ruta text,
  fijada boolean not null default false,
  creado_en timestamptz not null default now()
);

create index if not exists noticias_orden_idx on public.noticias (fijada desc, creado_en desc);

create table if not exists public.versiculos (
  fecha date primary key default current_date,
  texto text not null check (char_length(texto) <= 600),
  referencia text not null check (char_length(referencia) <= 60),
  creado_en timestamptz not null default now()
);

create table if not exists public.reportes (
  id uuid primary key default gen_random_uuid(),
  publicacion_id uuid references public.publicaciones(id) on delete set null,
  autor_id uuid references public.perfiles(id) on delete set null,
  reportado_por uuid not null references public.perfiles(id) on delete cascade,
  motivo text not null check (motivo in ('inapropiado', 'violencia', 'acoso', 'spam', 'falso', 'otro')),
  detalle text check (char_length(detalle) <= 500),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'mantenido', 'eliminado')),
  creado_en timestamptz not null default now(),
  revisado_por uuid references public.perfiles(id) on delete set null,
  revisado_en timestamptz
);

create unique index if not exists reportes_unico_pendiente on public.reportes (publicacion_id, reportado_por) where estado = 'pendiente';
create index if not exists reportes_estado_idx on public.reportes (estado, creado_en desc);

create table if not exists public.eventos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) between 3 and 150),
  descripcion text not null check (char_length(descripcion) <= 2000),
  fecha_inicio timestamptz not null,
  ubicacion text not null check (char_length(ubicacion) <= 200),
  categoria text not null check (categoria in ('Espiritual', 'Música', 'Deportes', 'Campamento', 'Social')),
  imagen_url text,
  imagen_ruta text,
  creado_por uuid references public.perfiles(id) on delete set null,
  creado_en timestamptz not null default now()
);

create index if not exists eventos_fecha_idx on public.eventos (fecha_inicio asc);
create index if not exists eventos_categoria_idx on public.eventos (categoria);

create table if not exists public.notificaciones (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfiles(id) on delete cascade,
  actor_id uuid references public.perfiles(id) on delete cascade,
  tipo text not null,
  publicacion_id uuid references public.publicaciones(id) on delete cascade,
  noticia_id uuid references public.noticias(id) on delete cascade,
  evento_id uuid references public.eventos(id) on delete cascade,
  mensaje text,
  leida boolean not null default false,
  creado_en timestamptz not null default now()
);

alter table public.notificaciones add column if not exists evento_id uuid references public.eventos(id) on delete cascade;
alter table public.notificaciones add column if not exists mensaje text;
alter table public.notificaciones add column if not exists comunidad_id uuid;
alter table public.notificaciones drop constraint if exists notificaciones_tipo_check;
alter table public.notificaciones add constraint notificaciones_tipo_check
  check (tipo in ('seguir', 'me_gusta', 'noticia', 'reporte', 'contenido_eliminado', 'evento', 'versiculo', 'comunidad_solicitud', 'comunidad_aceptada'));

create index if not exists notificaciones_tipo_fecha_idx on public.notificaciones (tipo, creado_en desc);

create table if not exists public.versiculos_banco (
  id serial primary key,
  referencia text not null unique,
  texto text not null
);

insert into public.versiculos_banco (referencia, texto) values
  ('Filipenses 4:13', 'Todo lo puedo en Cristo que me fortalece.'),
  ('Salmos 119:105', 'Lámpara es a mis pies tu palabra, y lumbrera a mi camino.'),
  ('Jeremías 29:11', 'Porque yo sé los pensamientos que tengo acerca de vosotros, dice Jehová, pensamientos de paz, y no de mal, para daros el fin que esperáis.'),
  ('1 Timoteo 4:12', 'Ninguno tenga en poco tu juventud, sino sé ejemplo de los creyentes en palabra, conducta, amor, espíritu, fe y pureza.'),
  ('Proverbios 3:5', 'Fíate de Jehová de todo tu corazón, y no te apoyes en tu propia prudencia.'),
  ('Josué 1:9', 'Mira que te mando que te esfuerces y seas valiente; no temas ni desmayes, porque Jehová tu Dios estará contigo en dondequiera que vayas.'),
  ('Salmos 23:1', 'Jehová es mi pastor; nada me faltará.'),
  ('Mateo 11:28', 'Venid a mí todos los que estáis trabajados y cargados, y yo os haré descansar.'),
  ('Isaías 40:31', 'Pero los que esperan a Jehová tendrán nuevas fuerzas; levantarán alas como las águilas; correrán, y no se cansarán; caminarán, y no se fatigarán.'),
  ('1 Pedro 5:7', 'Echando toda vuestra ansiedad sobre él, porque él tiene cuidado de vosotros.'),
  ('Juan 3:16', 'Porque de tal manera amó Dios al mundo, que ha dado a su Hijo unigénito, para que todo aquel que en él cree, no se pierda, mas tenga vida eterna.'),
  ('Romanos 8:28', 'Y sabemos que a los que aman a Dios, todas las cosas les ayudan a bien, esto es, a los que conforme a su propósito son llamados.'),
  ('Salmos 46:1', 'Dios es nuestro amparo y fortaleza, nuestro pronto auxilio en las tribulaciones.'),
  ('Isaías 41:10', 'No temas, porque yo estoy contigo; no desmayes, porque yo soy tu Dios que te esfuerzo; siempre te ayudaré, siempre te sustentaré con la diestra de mi justicia.'),
  ('Mateo 6:33', 'Mas buscad primeramente el reino de Dios y su justicia, y todas estas cosas os serán añadidas.'),
  ('Salmos 37:5', 'Encomienda a Jehová tu camino, y confía en él; y él hará.'),
  ('Proverbios 16:3', 'Encomienda a Jehová tus obras, y tus pensamientos serán afirmados.'),
  ('Lamentaciones 3:22-23', 'Por la misericordia de Jehová no hemos sido consumidos, porque nunca decayeron sus misericordias. Nuevas son cada mañana; grande es tu fidelidad.'),
  ('Juan 14:6', 'Jesús le dijo: Yo soy el camino, y la verdad, y la vida; nadie viene al Padre, sino por mí.'),
  ('Salmos 119:9', '¿Con qué limpiará el joven su camino? Con guardar tu palabra.'),
  ('2 Timoteo 1:7', 'Porque no nos ha dado Dios espíritu de cobardía, sino de poder, de amor y de dominio propio.'),
  ('Salmos 121:1-2', 'Alzaré mis ojos a los montes; ¿de dónde vendrá mi socorro? Mi socorro viene de Jehová, que hizo los cielos y la tierra.'),
  ('Romanos 12:2', 'No os conforméis a este siglo, sino transformaos por medio de la renovación de vuestro entendimiento, para que comprobéis cuál sea la buena voluntad de Dios, agradable y perfecta.'),
  ('Gálatas 6:9', 'No nos cansemos, pues, de hacer bien; porque a su tiempo segaremos, si no desmayamos.'),
  ('Hebreos 11:1', 'Es, pues, la fe la certeza de lo que se espera, la convicción de lo que no se ve.'),
  ('Santiago 1:5', 'Y si alguno de vosotros tiene falta de sabiduría, pídala a Dios, el cual da a todos abundantemente y sin reproche, y le será dada.'),
  ('1 Juan 4:19', 'Nosotros le amamos a él, porque él nos amó primero.'),
  ('Salmos 27:1', 'Jehová es mi luz y mi salvación; ¿de quién temeré? Jehová es la fortaleza de mi vida; ¿de quién he de atemorizarme?'),
  ('Mateo 5:14', 'Vosotros sois la luz del mundo; una ciudad asentada sobre un monte no se puede esconder.'),
  ('Filipenses 4:6', 'Por nada estéis afanosos, sino sean conocidas vuestras peticiones delante de Dios en toda oración y ruego, con acción de gracias.'),
  ('Apocalipsis 3:20', 'He aquí, yo estoy a la puerta y llamo; si alguno oye mi voz y abre la puerta, entraré a él, y cenaré con él, y él conmigo.'),
  ('Salmos 34:8', 'Gustad, y ved que es bueno Jehová; dichoso el hombre que confía en él.')
on conflict (referencia) do nothing;

create index if not exists notificaciones_usuario_idx on public.notificaciones (usuario_id, creado_en desc);

alter table public.publicaciones enable row level security;
alter table public.me_gusta enable row level security;
alter table public.seguidores enable row level security;
alter table public.noticias enable row level security;
alter table public.versiculos enable row level security;
alter table public.eventos enable row level security;
alter table public.versiculos_banco enable row level security;
alter table public.reportes enable row level security;
alter table public.notificaciones enable row level security;

drop policy if exists "Ver publicaciones" on public.publicaciones;
create policy "Ver publicaciones" on public.publicaciones
for select to authenticated using (true);

drop policy if exists "Crear publicaciones propias" on public.publicaciones;
create policy "Crear publicaciones propias" on public.publicaciones
for insert to authenticated with check (autor_id = auth.uid());

drop policy if exists "Editar publicaciones propias" on public.publicaciones;
create policy "Editar publicaciones propias" on public.publicaciones
for update to authenticated using (autor_id = auth.uid()) with check (autor_id = auth.uid());

drop policy if exists "Borrar publicaciones propias o admin" on public.publicaciones;
create policy "Borrar publicaciones propias o admin" on public.publicaciones
for delete to authenticated using (autor_id = auth.uid() or public.es_admin());

drop policy if exists "Ver me gusta" on public.me_gusta;
create policy "Ver me gusta" on public.me_gusta
for select to authenticated using (true);

drop policy if exists "Dar me gusta" on public.me_gusta;
create policy "Dar me gusta" on public.me_gusta
for insert to authenticated with check (usuario_id = auth.uid());

drop policy if exists "Quitar me gusta" on public.me_gusta;
create policy "Quitar me gusta" on public.me_gusta
for delete to authenticated using (usuario_id = auth.uid());

drop policy if exists "Ver seguidores" on public.seguidores;
create policy "Ver seguidores" on public.seguidores
for select to authenticated using (true);

drop policy if exists "Seguir" on public.seguidores;
create policy "Seguir" on public.seguidores
for insert to authenticated with check (seguidor_id = auth.uid());

drop policy if exists "Dejar de seguir" on public.seguidores;
create policy "Dejar de seguir" on public.seguidores
for delete to authenticated using (seguidor_id = auth.uid());

drop policy if exists "Ver noticias" on public.noticias;
create policy "Ver noticias" on public.noticias
for select to authenticated using (true);

drop policy if exists "Admin gestiona noticias" on public.noticias;
create policy "Admin gestiona noticias" on public.noticias
for all to authenticated using (public.es_admin()) with check (public.es_admin());

drop policy if exists "Ver versiculos" on public.versiculos;
create policy "Ver versiculos" on public.versiculos
for select to authenticated using (true);

drop policy if exists "Admin gestiona versiculos" on public.versiculos;
create policy "Admin gestiona versiculos" on public.versiculos
for all to authenticated using (public.es_admin()) with check (public.es_admin());

drop policy if exists "Ver banco de versiculos" on public.versiculos_banco;
create policy "Ver banco de versiculos" on public.versiculos_banco
for select to authenticated using (true);

drop policy if exists "Ver eventos" on public.eventos;
create policy "Ver eventos" on public.eventos
for select to authenticated using (true);

drop policy if exists "Admin gestiona eventos" on public.eventos;
create policy "Admin gestiona eventos" on public.eventos
for all to authenticated using (public.es_admin()) with check (public.es_admin());

drop policy if exists "Crear reportes" on public.reportes;
create policy "Crear reportes" on public.reportes
for insert to authenticated with check (reportado_por = auth.uid());

drop policy if exists "Ver reportes propios o admin" on public.reportes;
create policy "Ver reportes propios o admin" on public.reportes
for select to authenticated using (reportado_por = auth.uid() or public.es_admin());

drop policy if exists "Admin revisa reportes" on public.reportes;
create policy "Admin revisa reportes" on public.reportes
for update to authenticated using (public.es_admin()) with check (public.es_admin());

drop policy if exists "Ver mis notificaciones" on public.notificaciones;
create policy "Ver mis notificaciones" on public.notificaciones
for select to authenticated using (usuario_id = auth.uid());

drop policy if exists "Marcar mis notificaciones" on public.notificaciones;
create policy "Marcar mis notificaciones" on public.notificaciones
for update to authenticated using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

drop policy if exists "Borrar mis notificaciones" on public.notificaciones;
create policy "Borrar mis notificaciones" on public.notificaciones
for delete to authenticated using (usuario_id = auth.uid());

create or replace function public.foto_visible(p_id uuid, p_url text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when p_id = auth.uid()
      or coalesce((select pr.mostrar_foto from public.privacidad pr where pr.usuario_id = p_id), true)
    then p_url
  end;
$$;

create or replace function public.feed_publicaciones(
  p_modo text default 'para_ti',
  p_autor uuid default null,
  p_antes timestamptz default null,
  p_limite int default 8
)
returns table (
  id uuid,
  tipo text,
  archivo_url text,
  texto text,
  creado_en timestamptz,
  autor_id uuid,
  autor_nombre text,
  autor_usuario text,
  autor_avatar text,
  total_me_gusta bigint,
  me_gusta_yo boolean,
  lo_sigo boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.tipo,
    p.archivo_url,
    p.texto,
    p.creado_en,
    p.autor_id,
    pe.nombre,
    pe.usuario,
    public.foto_visible(pe.id, pe.avatar_url),
    (select count(*) from public.me_gusta m where m.publicacion_id = p.id),
    exists (select 1 from public.me_gusta m where m.publicacion_id = p.id and m.usuario_id = auth.uid()),
    exists (select 1 from public.seguidores s where s.seguido_id = p.autor_id and s.seguidor_id = auth.uid())
  from public.publicaciones p
  join public.perfiles pe on pe.id = p.autor_id
  where auth.uid() is not null
    and (p_antes is null or p.creado_en < p_antes)
    and (p_autor is null or p.autor_id = p_autor)
    and (
      coalesce(p_modo, 'para_ti') <> 'siguiendo'
      or exists (select 1 from public.seguidores s where s.seguido_id = p.autor_id and s.seguidor_id = auth.uid())
    )
  order by p.creado_en desc
  limit least(greatest(coalesce(p_limite, 8), 1), 30);
$$;

create or replace function public.perfil_usuario(p_id uuid)
returns table (
  id uuid,
  nombre text,
  usuario text,
  avatar_url text,
  descripcion text,
  rol text,
  total_publicaciones bigint,
  total_seguidores bigint,
  total_siguiendo bigint,
  total_me_gusta bigint,
  lo_sigo boolean,
  me_sigue boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    pe.id,
    pe.nombre,
    pe.usuario,
    public.foto_visible(pe.id, pe.avatar_url),
    case when pe.id = auth.uid() or coalesce(pr.perfil_publico, true) then pe.descripcion end,
    pe.rol,
    (select count(*) from public.publicaciones p where p.autor_id = pe.id),
    (select count(*) from public.seguidores s where s.seguido_id = pe.id),
    (select count(*) from public.seguidores s where s.seguidor_id = pe.id),
    (select count(*) from public.me_gusta m join public.publicaciones p on p.id = m.publicacion_id where p.autor_id = pe.id),
    exists (select 1 from public.seguidores s where s.seguidor_id = auth.uid() and s.seguido_id = pe.id),
    exists (select 1 from public.seguidores s where s.seguidor_id = pe.id and s.seguido_id = auth.uid())
  from public.perfiles pe
  left join public.privacidad pr on pr.usuario_id = pe.id
  where pe.id = p_id
    and auth.uid() is not null;
$$;

drop function if exists public.mis_notificaciones();

create function public.mis_notificaciones()
returns table (
  id uuid,
  tipo text,
  leida boolean,
  creado_en timestamptz,
  actor_id uuid,
  actor_nombre text,
  actor_usuario text,
  actor_avatar text,
  publicacion_id uuid,
  publicacion_tipo text,
  publicacion_url text,
  noticia_id uuid,
  noticia_titulo text,
  evento_id uuid,
  evento_titulo text,
  mensaje text,
  comunidad_id uuid
)
language sql
stable
security definer
set search_path = public
as $$
  select
    n.id,
    n.tipo,
    n.leida,
    n.creado_en,
    a.id,
    a.nombre,
    a.usuario,
    public.foto_visible(a.id, a.avatar_url),
    p.id,
    p.tipo,
    p.archivo_url,
    no.id,
    no.titulo,
    ev.id,
    ev.titulo,
    n.mensaje,
    n.comunidad_id
  from public.notificaciones n
  left join public.perfiles a on a.id = n.actor_id
  left join public.publicaciones p on p.id = n.publicacion_id
  left join public.noticias no on no.id = n.noticia_id
  left join public.eventos ev on ev.id = n.evento_id
  where n.usuario_id = auth.uid()
  order by n.creado_en desc
  limit 60;
$$;

create or replace function public.reportes_pendientes()
returns table (
  publicacion_id uuid,
  tipo text,
  archivo_url text,
  archivo_ruta text,
  texto text,
  publicado_en timestamptz,
  autor_id uuid,
  autor_nombre text,
  autor_usuario text,
  total bigint,
  ultimo timestamptz,
  detalles json
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.tipo,
    p.archivo_url,
    p.archivo_ruta,
    p.texto,
    p.creado_en,
    pe.id,
    pe.nombre,
    pe.usuario,
    count(r.id),
    max(r.creado_en),
    json_agg(
      json_build_object(
        'motivo', r.motivo,
        'detalle', r.detalle,
        'usuario', rp.usuario,
        'fecha', r.creado_en
      )
      order by r.creado_en desc
    )
  from public.reportes r
  join public.publicaciones p on p.id = r.publicacion_id
  join public.perfiles pe on pe.id = p.autor_id
  left join public.perfiles rp on rp.id = r.reportado_por
  where r.estado = 'pendiente'
    and public.es_admin()
  group by p.id, pe.id
  order by count(r.id) desc, max(r.creado_en) desc;
$$;

create or replace function public.reportes_revisados()
returns table (
  id uuid,
  motivo text,
  detalle text,
  estado text,
  creado_en timestamptz,
  revisado_en timestamptz,
  autor_usuario text,
  reportado_por_usuario text,
  revisado_por_usuario text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    r.id,
    r.motivo,
    r.detalle,
    r.estado,
    r.creado_en,
    r.revisado_en,
    au.usuario,
    rp.usuario,
    rv.usuario
  from public.reportes r
  left join public.perfiles au on au.id = r.autor_id
  left join public.perfiles rp on rp.id = r.reportado_por
  left join public.perfiles rv on rv.id = r.revisado_por
  where r.estado <> 'pendiente'
    and public.es_admin()
  order by r.revisado_en desc nulls last
  limit 50;
$$;

create or replace function public.resolver_reporte(p_publicacion uuid, p_accion text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ruta text;
  v_autor uuid;
begin
  if not public.es_admin() then
    raise exception 'Solo el administrador puede revisar reportes';
  end if;

  if p_accion not in ('mantener', 'eliminar') then
    raise exception 'Acción no válida';
  end if;

  update public.reportes
  set estado = case when p_accion = 'eliminar' then 'eliminado' else 'mantenido' end,
      revisado_por = auth.uid(),
      revisado_en = now()
  where publicacion_id = p_publicacion
    and estado = 'pendiente';

  if p_accion = 'eliminar' then
    delete from public.publicaciones
    where id = p_publicacion
    returning archivo_ruta, autor_id into v_ruta, v_autor;

    if v_autor is not null then
      insert into public.notificaciones (usuario_id, actor_id, tipo)
      values (v_autor, auth.uid(), 'contenido_eliminado');
    end if;
  end if;

  return v_ruta;
end;
$$;

create or replace function public.antes_de_reportar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  select p.autor_id into new.autor_id
  from public.publicaciones p
  where p.id = new.publicacion_id;

  if new.autor_id is null then
    raise exception 'La publicación ya no existe';
  end if;

  new.estado := 'pendiente';
  new.revisado_por := null;
  new.revisado_en := null;
  return new;
end;
$$;

drop trigger if exists al_reportar on public.reportes;
create trigger al_reportar
before insert on public.reportes
for each row execute function public.antes_de_reportar();

create or replace function public.notificar_reporte()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notificaciones (usuario_id, actor_id, tipo, publicacion_id)
  select pe.id, new.reportado_por, 'reporte', new.publicacion_id
  from public.perfiles pe
  where pe.rol = 'admin';
  return new;
end;
$$;

drop trigger if exists despues_de_reportar on public.reportes;
create trigger despues_de_reportar
after insert on public.reportes
for each row execute function public.notificar_reporte();

create or replace function public.notificar_me_gusta()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_autor uuid;
begin
  select autor_id into v_autor from public.publicaciones where id = new.publicacion_id;

  if v_autor is not null and v_autor <> new.usuario_id then
    delete from public.notificaciones
    where usuario_id = v_autor
      and actor_id = new.usuario_id
      and tipo = 'me_gusta'
      and publicacion_id = new.publicacion_id;

    insert into public.notificaciones (usuario_id, actor_id, tipo, publicacion_id)
    values (v_autor, new.usuario_id, 'me_gusta', new.publicacion_id);
  end if;

  return new;
end;
$$;

drop trigger if exists al_dar_me_gusta on public.me_gusta;
create trigger al_dar_me_gusta
after insert on public.me_gusta
for each row execute function public.notificar_me_gusta();

create or replace function public.notificar_seguidor()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.notificaciones
  where usuario_id = new.seguido_id
    and actor_id = new.seguidor_id
    and tipo = 'seguir';

  insert into public.notificaciones (usuario_id, actor_id, tipo)
  values (new.seguido_id, new.seguidor_id, 'seguir');

  return new;
end;
$$;

drop trigger if exists al_seguir on public.seguidores;
create trigger al_seguir
after insert on public.seguidores
for each row execute function public.notificar_seguidor();

create or replace function public.notificar_noticia()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notificaciones (usuario_id, actor_id, tipo, noticia_id)
  select pe.id, new.autor_id, 'noticia', new.id
  from public.perfiles pe
  where pe.id is distinct from new.autor_id;
  return new;
end;
$$;

drop trigger if exists al_publicar_noticia on public.noticias;
create trigger al_publicar_noticia
after insert on public.noticias
for each row execute function public.notificar_noticia();

create or replace function public.notificar_evento()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notificaciones (usuario_id, actor_id, tipo, evento_id)
  select pe.id, new.creado_por, 'evento', new.id
  from public.perfiles pe
  where pe.id is distinct from new.creado_por;
  return new;
end;
$$;

drop trigger if exists al_crear_evento on public.eventos;
create trigger al_crear_evento
after insert on public.eventos
for each row execute function public.notificar_evento();

create or replace function public.enviar_versiculo_del_dia()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hoy date := (now() at time zone 'America/Santo_Domingo')::date;
  v_inicio timestamptz := v_hoy::timestamp at time zone 'America/Santo_Domingo';
  v_texto text;
  v_referencia text;
  v_total int;
begin
  if exists (
    select 1 from public.notificaciones
    where tipo = 'versiculo' and creado_en >= v_inicio
  ) then
    return;
  end if;

  select texto, referencia into v_texto, v_referencia
  from public.versiculos
  where fecha = v_hoy;

  if v_texto is null then
    select count(*) into v_total from public.versiculos_banco;
    if v_total = 0 then
      return;
    end if;

    select texto, referencia into v_texto, v_referencia
    from public.versiculos_banco
    order by id
    offset (extract(doy from v_hoy)::int % v_total)
    limit 1;
  end if;

  insert into public.notificaciones (usuario_id, tipo, mensaje)
  select pe.id, 'versiculo', '“' || v_texto || '” — ' || v_referencia || ' (RVR1960)'
  from public.perfiles pe;
end;
$$;

revoke all on function public.enviar_versiculo_del_dia() from public, anon, authenticated;

grant select, insert, update, delete on
  public.publicaciones,
  public.me_gusta,
  public.seguidores,
  public.noticias,
  public.versiculos,
  public.eventos,
  public.reportes,
  public.notificaciones
to authenticated;

grant select on public.versiculos_banco to authenticated;

grant execute on function public.foto_visible(uuid, text) to authenticated;
grant execute on function public.feed_publicaciones(text, uuid, timestamptz, int) to authenticated;
grant execute on function public.perfil_usuario(uuid) to authenticated;
grant execute on function public.mis_notificaciones() to authenticated;
grant execute on function public.reportes_pendientes() to authenticated;
grant execute on function public.reportes_revisados() to authenticated;
grant execute on function public.resolver_reporte(uuid, text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'publicaciones',
  'publicaciones',
  true,
  52428800,
  array['video/mp4', 'video/webm', 'video/quicktime', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'noticias',
  'noticias',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Ver archivos de contenido" on storage.objects;
create policy "Ver archivos de contenido" on storage.objects
for select to authenticated
using (bucket_id in ('publicaciones', 'noticias'));

drop policy if exists "Subir publicaciones propias" on storage.objects;
create policy "Subir publicaciones propias" on storage.objects
for insert to authenticated
with check (bucket_id = 'publicaciones' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Borrar publicaciones propias o admin" on storage.objects;
create policy "Borrar publicaciones propias o admin" on storage.objects
for delete to authenticated
using (
  bucket_id = 'publicaciones'
  and ((storage.foldername(name))[1] = auth.uid()::text or public.es_admin())
);

drop policy if exists "Admin sube imagenes de noticias" on storage.objects;
create policy "Admin sube imagenes de noticias" on storage.objects
for insert to authenticated
with check (bucket_id = 'noticias' and public.es_admin());

drop policy if exists "Admin borra imagenes de noticias" on storage.objects;
create policy "Admin borra imagenes de noticias" on storage.objects
for delete to authenticated
using (bucket_id = 'noticias' and public.es_admin());
