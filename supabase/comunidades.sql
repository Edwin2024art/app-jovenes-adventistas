create table if not exists public.temas (
  clave text primary key,
  nombre text not null,
  icono text not null default 'comunidad',
  es_base boolean not null default false,
  creado_por uuid references public.perfiles(id) on delete set null,
  creado_en timestamptz not null default now()
);

alter table public.temas add column if not exists icono text not null default 'comunidad';
alter table public.temas add column if not exists es_base boolean not null default false;
alter table public.temas add column if not exists creado_por uuid references public.perfiles(id) on delete set null;
alter table public.temas add column if not exists creado_en timestamptz not null default now();

create unique index if not exists temas_nombre_unico on public.temas (lower(nombre));

insert into public.temas (clave, nombre, icono, es_base) values
  ('espiritual', 'Espiritual', 'biblia', true),
  ('musica', 'Música', 'musica', true),
  ('deportes', 'Deportes', 'deporte', true),
  ('servicio', 'Servicio', 'corazon', true)
on conflict (clave) do update
set nombre = excluded.nombre, icono = excluded.icono, es_base = true;

create table if not exists public.comunidades (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  descripcion text not null default '',
  tema text references public.temas(clave) on update cascade,
  acceso text not null default 'publica',
  creado_por uuid references public.perfiles(id) on delete set null,
  creado_en timestamptz not null default now()
);

alter table public.comunidades add column if not exists descripcion text not null default '';
alter table public.comunidades add column if not exists tema text references public.temas(clave) on update cascade;
alter table public.comunidades add column if not exists acceso text not null default 'publica';
alter table public.comunidades add column if not exists creado_por uuid references public.perfiles(id) on delete set null;
alter table public.comunidades add column if not exists creado_en timestamptz not null default now();

alter table public.comunidades drop constraint if exists comunidades_datos_check;
alter table public.comunidades add constraint comunidades_datos_check check (
  char_length(trim(nombre)) between 3 and 60
  and char_length(descripcion) <= 300
  and acceso in ('publica', 'privada')
);

create unique index if not exists comunidades_nombre_unico on public.comunidades (lower(trim(nombre)));

create table if not exists public.comunidad_miembros (
  comunidad_id uuid not null references public.comunidades(id) on delete cascade,
  usuario_id uuid not null references public.perfiles(id) on delete cascade,
  rol text not null default 'miembro',
  estado text not null default 'activo',
  creado_en timestamptz not null default now(),
  primary key (comunidad_id, usuario_id)
);

alter table public.comunidad_miembros add column if not exists rol text not null default 'miembro';
alter table public.comunidad_miembros add column if not exists estado text not null default 'activo';
alter table public.comunidad_miembros add column if not exists creado_en timestamptz not null default now();

alter table public.comunidad_miembros drop constraint if exists comunidad_miembros_datos_check;
alter table public.comunidad_miembros add constraint comunidad_miembros_datos_check
  check (rol in ('admin', 'miembro') and estado in ('activo', 'pendiente'));

create index if not exists comunidad_miembros_usuario_idx on public.comunidad_miembros (usuario_id);

create table if not exists public.comunidad_publicaciones (
  id uuid primary key default gen_random_uuid(),
  comunidad_id uuid not null references public.comunidades(id) on delete cascade,
  autor_id uuid not null references public.perfiles(id) on delete cascade,
  tipo text not null default 'texto',
  texto text,
  archivo_ruta text,
  archivo_nombre text,
  creado_en timestamptz not null default now()
);

alter table public.comunidad_publicaciones add column if not exists tipo text not null default 'texto';
alter table public.comunidad_publicaciones add column if not exists texto text;
alter table public.comunidad_publicaciones add column if not exists archivo_ruta text;
alter table public.comunidad_publicaciones add column if not exists archivo_nombre text;
alter table public.comunidad_publicaciones add column if not exists creado_en timestamptz not null default now();

alter table public.comunidad_publicaciones drop constraint if exists comunidad_publicaciones_datos_check;
alter table public.comunidad_publicaciones add constraint comunidad_publicaciones_datos_check check (
  tipo in ('texto', 'foto', 'video', 'audio', 'documento')
  and char_length(coalesce(texto, '')) <= 2000
  and (coalesce(trim(texto), '') <> '' or archivo_ruta is not null)
  and ((tipo = 'texto') = (archivo_ruta is null))
);

create index if not exists comunidad_publicaciones_feed_idx on public.comunidad_publicaciones (comunidad_id, creado_en desc);

create table if not exists public.comunidad_publicacion_reacciones (
  publicacion_id uuid not null references public.comunidad_publicaciones(id) on delete cascade,
  usuario_id uuid not null references public.perfiles(id) on delete cascade,
  creado_en timestamptz not null default now(),
  primary key (publicacion_id, usuario_id)
);

create table if not exists public.comunidad_publicacion_comentarios (
  id uuid primary key default gen_random_uuid(),
  publicacion_id uuid not null references public.comunidad_publicaciones(id) on delete cascade,
  autor_id uuid not null references public.perfiles(id) on delete cascade,
  texto text not null,
  creado_en timestamptz not null default now()
);

alter table public.comunidad_publicacion_comentarios drop constraint if exists comunidad_comentarios_texto_check;
alter table public.comunidad_publicacion_comentarios add constraint comunidad_comentarios_texto_check
  check (char_length(trim(texto)) between 1 and 1000);

create index if not exists comunidad_comentarios_pub_idx on public.comunidad_publicacion_comentarios (publicacion_id, creado_en);

create table if not exists public.comunidad_comentario_reacciones (
  comentario_id uuid not null references public.comunidad_publicacion_comentarios(id) on delete cascade,
  usuario_id uuid not null references public.perfiles(id) on delete cascade,
  creado_en timestamptz not null default now(),
  primary key (comentario_id, usuario_id)
);

create table if not exists public.comunidad_comentario_respuestas (
  id uuid primary key default gen_random_uuid(),
  comentario_id uuid not null references public.comunidad_publicacion_comentarios(id) on delete cascade,
  respuesta_padre_id uuid references public.comunidad_comentario_respuestas(id) on delete cascade,
  autor_id uuid not null references public.perfiles(id) on delete cascade,
  texto text not null,
  creado_en timestamptz not null default now()
);

alter table public.comunidad_comentario_respuestas add column if not exists respuesta_padre_id uuid references public.comunidad_comentario_respuestas(id) on delete cascade;

alter table public.comunidad_comentario_respuestas drop constraint if exists comunidad_respuestas_texto_check;
alter table public.comunidad_comentario_respuestas add constraint comunidad_respuestas_texto_check
  check (char_length(trim(texto)) between 1 and 1000);

create index if not exists comunidad_respuestas_com_idx on public.comunidad_comentario_respuestas (comentario_id, creado_en);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'notificaciones_comunidad_fk') then
    alter table public.notificaciones
      add constraint notificaciones_comunidad_fk
      foreign key (comunidad_id) references public.comunidades(id) on delete cascade;
  end if;
end $$;

create or replace function public.uuid_seguro(p_texto text)
returns uuid
language plpgsql
immutable
as $$
begin
  return p_texto::uuid;
exception when others then
  return null;
end;
$$;

create or replace function public.miembro_comunidad(p_comunidad uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.comunidad_miembros m
    where m.comunidad_id = p_comunidad and m.usuario_id = auth.uid() and m.estado = 'activo'
  );
$$;

create or replace function public.gestiona_comunidad(p_comunidad uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.es_admin() or exists (
    select 1 from public.comunidad_miembros m
    where m.comunidad_id = p_comunidad and m.usuario_id = auth.uid()
      and m.estado = 'activo' and m.rol = 'admin'
  );
$$;

create or replace function public.ve_comunidad(p_comunidad uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.es_admin()
    or public.miembro_comunidad(p_comunidad)
    or exists (select 1 from public.comunidades c where c.id = p_comunidad and c.acceso = 'publica');
$$;

create or replace function public.comunidad_de_publicacion(p_publicacion uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select comunidad_id from public.comunidad_publicaciones where id = p_publicacion;
$$;

create or replace function public.comunidad_de_comentario(p_comentario uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select p.comunidad_id
  from public.comunidad_publicacion_comentarios c
  join public.comunidad_publicaciones p on p.id = c.publicacion_id
  where c.id = p_comentario;
$$;

alter table public.temas enable row level security;
alter table public.comunidades enable row level security;
alter table public.comunidad_miembros enable row level security;
alter table public.comunidad_publicaciones enable row level security;
alter table public.comunidad_publicacion_reacciones enable row level security;
alter table public.comunidad_publicacion_comentarios enable row level security;
alter table public.comunidad_comentario_reacciones enable row level security;
alter table public.comunidad_comentario_respuestas enable row level security;

do $$
declare
  r record;
begin
  for r in
    select policyname, tablename from pg_policies
    where schemaname = 'public' and tablename in (
      'temas', 'comunidades', 'comunidad_miembros', 'comunidad_publicaciones',
      'comunidad_publicacion_reacciones', 'comunidad_publicacion_comentarios',
      'comunidad_comentario_reacciones', 'comunidad_comentario_respuestas'
    )
  loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

create policy "Ver temas" on public.temas
for select to authenticated using (true);

create policy "Ver comunidades" on public.comunidades
for select to authenticated using (true);

create policy "Ver membresias" on public.comunidad_miembros
for select to authenticated
using (usuario_id = auth.uid() or public.gestiona_comunidad(comunidad_id) or public.ve_comunidad(comunidad_id));

create policy "Ver publicaciones de comunidad" on public.comunidad_publicaciones
for select to authenticated using (public.ve_comunidad(comunidad_id));

create policy "Publicar en comunidad" on public.comunidad_publicaciones
for insert to authenticated
with check (autor_id = auth.uid() and public.miembro_comunidad(comunidad_id));

create policy "Borrar publicacion de comunidad" on public.comunidad_publicaciones
for delete to authenticated
using (autor_id = auth.uid() or public.gestiona_comunidad(comunidad_id));

create policy "Ver reacciones de comunidad" on public.comunidad_publicacion_reacciones
for select to authenticated using (public.ve_comunidad(public.comunidad_de_publicacion(publicacion_id)));

create policy "Reaccionar en comunidad" on public.comunidad_publicacion_reacciones
for insert to authenticated
with check (usuario_id = auth.uid() and public.miembro_comunidad(public.comunidad_de_publicacion(publicacion_id)));

create policy "Quitar reaccion de comunidad" on public.comunidad_publicacion_reacciones
for delete to authenticated using (usuario_id = auth.uid());

create policy "Ver comentarios de comunidad" on public.comunidad_publicacion_comentarios
for select to authenticated using (public.ve_comunidad(public.comunidad_de_publicacion(publicacion_id)));

create policy "Comentar en comunidad" on public.comunidad_publicacion_comentarios
for insert to authenticated
with check (autor_id = auth.uid() and public.miembro_comunidad(public.comunidad_de_publicacion(publicacion_id)));

create policy "Borrar comentario de comunidad" on public.comunidad_publicacion_comentarios
for delete to authenticated
using (autor_id = auth.uid() or public.gestiona_comunidad(public.comunidad_de_publicacion(publicacion_id)));

create policy "Ver reacciones de comentarios" on public.comunidad_comentario_reacciones
for select to authenticated using (public.ve_comunidad(public.comunidad_de_comentario(comentario_id)));

create policy "Reaccionar a comentario" on public.comunidad_comentario_reacciones
for insert to authenticated
with check (usuario_id = auth.uid() and public.miembro_comunidad(public.comunidad_de_comentario(comentario_id)));

create policy "Quitar reaccion de comentario" on public.comunidad_comentario_reacciones
for delete to authenticated using (usuario_id = auth.uid());

create policy "Ver respuestas de comunidad" on public.comunidad_comentario_respuestas
for select to authenticated using (public.ve_comunidad(public.comunidad_de_comentario(comentario_id)));

create policy "Responder en comunidad" on public.comunidad_comentario_respuestas
for insert to authenticated
with check (autor_id = auth.uid() and public.miembro_comunidad(public.comunidad_de_comentario(comentario_id)));

create policy "Borrar respuesta de comunidad" on public.comunidad_comentario_respuestas
for delete to authenticated
using (autor_id = auth.uid() or public.gestiona_comunidad(public.comunidad_de_comentario(comentario_id)));

drop function if exists public.crear_tema(text);
create function public.crear_tema(p_nombre text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  limpio text := regexp_replace(trim(coalesce(p_nombre, '')), '\s+', ' ', 'g');
  existente text;
  base text;
  clave_nueva text;
  n int := 1;
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión.';
  end if;

  if char_length(limpio) not between 3 and 40 then
    raise exception 'El tema debe tener entre 3 y 40 caracteres.';
  end if;

  select clave into existente from public.temas where lower(nombre) = lower(limpio);
  if existente is not null then
    return existente;
  end if;

  if (select count(*) from public.temas where creado_por = auth.uid()) >= 5 then
    raise exception 'Ya creaste el máximo de temas nuevos (5).';
  end if;

  base := trim(both '-' from regexp_replace(
    lower(translate(limpio, 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun')),
    '[^a-z0-9]+', '-', 'g'
  ));
  if base = '' then
    base := 'tema';
  end if;

  clave_nueva := base;
  while exists (select 1 from public.temas where clave = clave_nueva) loop
    n := n + 1;
    clave_nueva := base || '-' || n;
  end loop;

  insert into public.temas (clave, nombre, icono, es_base, creado_por)
  values (clave_nueva, limpio, 'comunidad', false, auth.uid());

  return clave_nueva;
end;
$$;

drop function if exists public.listar_comunidades(text, text, boolean);
create function public.listar_comunidades(
  p_texto text default null,
  p_tema text default null,
  p_solo_mias boolean default false
)
returns table (
  id uuid,
  nombre text,
  descripcion text,
  acceso text,
  tema text,
  tema_nombre text,
  tema_icono text,
  total_miembros bigint,
  mi_estado text,
  puedo_gestionar boolean,
  solicitudes_pendientes bigint,
  creado_en timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.id,
    c.nombre,
    c.descripcion,
    c.acceso,
    c.tema,
    t.nombre,
    coalesce(t.icono, 'comunidad'),
    (select count(*) from public.comunidad_miembros m where m.comunidad_id = c.id and m.estado = 'activo'),
    case
      when yo.estado = 'pendiente' then 'pendiente'
      when yo.rol = 'admin' then 'admin'
      when yo.estado = 'activo' then 'miembro'
    end,
    public.gestiona_comunidad(c.id),
    case when public.gestiona_comunidad(c.id) then
      (select count(*) from public.comunidad_miembros m where m.comunidad_id = c.id and m.estado = 'pendiente')
    else 0 end,
    c.creado_en
  from public.comunidades c
  left join public.temas t on t.clave = c.tema
  left join public.comunidad_miembros yo on yo.comunidad_id = c.id and yo.usuario_id = auth.uid()
  where auth.uid() is not null
    and (coalesce(trim(p_texto), '') = ''
      or c.nombre ilike '%' || trim(p_texto) || '%'
      or c.descripcion ilike '%' || trim(p_texto) || '%')
    and (coalesce(p_tema, '') = '' or c.tema = p_tema)
    and (not coalesce(p_solo_mias, false) or yo.usuario_id is not null)
  order by (yo.usuario_id is not null) desc,
    (select count(*) from public.comunidad_miembros m where m.comunidad_id = c.id and m.estado = 'activo') desc,
    c.creado_en desc
  limit 100;
$$;

drop function if exists public.detalle_comunidad(uuid);
create function public.detalle_comunidad(p_id uuid)
returns table (
  id uuid,
  nombre text,
  descripcion text,
  acceso text,
  tema text,
  tema_nombre text,
  tema_icono text,
  total_miembros bigint,
  mi_estado text,
  puedo_gestionar boolean,
  solicitudes_pendientes bigint,
  creado_en timestamptz,
  total_publicaciones bigint,
  puedo_ver boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.id,
    c.nombre,
    c.descripcion,
    c.acceso,
    c.tema,
    t.nombre,
    coalesce(t.icono, 'comunidad'),
    (select count(*) from public.comunidad_miembros m where m.comunidad_id = c.id and m.estado = 'activo'),
    case
      when yo.estado = 'pendiente' then 'pendiente'
      when yo.rol = 'admin' then 'admin'
      when yo.estado = 'activo' then 'miembro'
    end,
    public.gestiona_comunidad(c.id),
    case when public.gestiona_comunidad(c.id) then
      (select count(*) from public.comunidad_miembros m where m.comunidad_id = c.id and m.estado = 'pendiente')
    else 0 end,
    c.creado_en,
    (select count(*) from public.comunidad_publicaciones p where p.comunidad_id = c.id),
    public.ve_comunidad(c.id)
  from public.comunidades c
  left join public.temas t on t.clave = c.tema
  left join public.comunidad_miembros yo on yo.comunidad_id = c.id and yo.usuario_id = auth.uid()
  where c.id = p_id and auth.uid() is not null;
$$;

drop function if exists public.crear_comunidad(text, text, text, text);
create function public.crear_comunidad(p_nombre text, p_descripcion text, p_tema text, p_acceso text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  nueva uuid;
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión.';
  end if;

  if not exists (select 1 from public.temas where clave = p_tema) then
    raise exception 'Elige un tema válido.';
  end if;

  insert into public.comunidades (nombre, descripcion, tema, acceso, creado_por)
  values (trim(p_nombre), trim(coalesce(p_descripcion, '')), p_tema, p_acceso, auth.uid())
  returning id into nueva;

  insert into public.comunidad_miembros (comunidad_id, usuario_id, rol, estado)
  values (nueva, auth.uid(), 'admin', 'activo');

  return nueva;
end;
$$;

drop function if exists public.editar_comunidad(uuid, text, text, text, text);
create function public.editar_comunidad(p_id uuid, p_nombre text, p_descripcion text, p_tema text, p_acceso text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.gestiona_comunidad(p_id) then
    raise exception 'No tienes permiso para editar esta comunidad.';
  end if;

  if not exists (select 1 from public.temas where clave = p_tema) then
    raise exception 'Elige un tema válido.';
  end if;

  update public.comunidades
  set nombre = trim(p_nombre),
      descripcion = trim(coalesce(p_descripcion, '')),
      tema = p_tema,
      acceso = p_acceso
  where id = p_id;

  if p_acceso = 'publica' then
    update public.comunidad_miembros
    set estado = 'activo'
    where comunidad_id = p_id and estado = 'pendiente';
  end if;
end;
$$;

drop function if exists public.eliminar_comunidad(uuid);
create function public.eliminar_comunidad(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.gestiona_comunidad(p_id) then
    raise exception 'No tienes permiso para eliminar esta comunidad.';
  end if;

  delete from public.comunidades where id = p_id;
end;
$$;

drop function if exists public.unirse_comunidad(uuid);
create function public.unirse_comunidad(p_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  tipo_acceso text;
  estado_nuevo text;
  admin record;
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión.';
  end if;

  select acceso into tipo_acceso from public.comunidades where id = p_id;
  if tipo_acceso is null then
    raise exception 'La comunidad no existe.';
  end if;

  estado_nuevo := case when tipo_acceso = 'privada' then 'pendiente' else 'activo' end;

  insert into public.comunidad_miembros (comunidad_id, usuario_id, rol, estado)
  values (p_id, auth.uid(), 'miembro', estado_nuevo)
  on conflict (comunidad_id, usuario_id) do nothing;

  select estado into estado_nuevo
  from public.comunidad_miembros
  where comunidad_id = p_id and usuario_id = auth.uid();

  if estado_nuevo = 'pendiente' then
    for admin in
      select m.usuario_id from public.comunidad_miembros m
      where m.comunidad_id = p_id and m.rol = 'admin' and m.estado = 'activo'
    loop
      if not exists (
        select 1 from public.notificaciones n
        where n.usuario_id = admin.usuario_id and n.actor_id = auth.uid()
          and n.tipo = 'comunidad_solicitud' and n.comunidad_id = p_id and not n.leida
      ) then
        insert into public.notificaciones (usuario_id, actor_id, tipo, comunidad_id, mensaje)
        select admin.usuario_id, auth.uid(), 'comunidad_solicitud', p_id, c.nombre
        from public.comunidades c where c.id = p_id;
      end if;
    end loop;
    return 'pendiente';
  end if;

  return 'miembro';
end;
$$;

drop function if exists public.salir_comunidad(uuid);
create function public.salir_comunidad(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  yo record;
begin
  select * into yo from public.comunidad_miembros
  where comunidad_id = p_id and usuario_id = auth.uid();

  if not found then
    return;
  end if;

  if yo.rol = 'admin' and yo.estado = 'activo'
    and not exists (
      select 1 from public.comunidad_miembros m
      where m.comunidad_id = p_id and m.rol = 'admin' and m.estado = 'activo' and m.usuario_id <> auth.uid()
    )
    and exists (
      select 1 from public.comunidad_miembros m
      where m.comunidad_id = p_id and m.estado = 'activo' and m.usuario_id <> auth.uid()
    )
  then
    raise exception 'Eres el único administrador. Nombra a otro administrador antes de salir.';
  end if;

  delete from public.comunidad_miembros where comunidad_id = p_id and usuario_id = auth.uid();
end;
$$;

drop function if exists public.listar_solicitudes(uuid);
create function public.listar_solicitudes(p_comunidad uuid)
returns table (usuario_id uuid, nombre text, usuario text, avatar_url text, creado_en timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.gestiona_comunidad(p_comunidad) then
    raise exception 'No tienes permiso para ver las solicitudes.';
  end if;

  return query
  select p.id, p.nombre, p.usuario, public.foto_visible(p.id, p.avatar_url), m.creado_en
  from public.comunidad_miembros m
  join public.perfiles p on p.id = m.usuario_id
  where m.comunidad_id = p_comunidad and m.estado = 'pendiente'
  order by m.creado_en;
end;
$$;

drop function if exists public.responder_solicitud(uuid, uuid, boolean);
create function public.responder_solicitud(p_comunidad uuid, p_usuario uuid, p_aprobar boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.gestiona_comunidad(p_comunidad) then
    raise exception 'No tienes permiso para responder solicitudes.';
  end if;

  if not exists (
    select 1 from public.comunidad_miembros
    where comunidad_id = p_comunidad and usuario_id = p_usuario and estado = 'pendiente'
  ) then
    raise exception 'La solicitud ya no está pendiente.';
  end if;

  if p_aprobar then
    update public.comunidad_miembros set estado = 'activo', creado_en = now()
    where comunidad_id = p_comunidad and usuario_id = p_usuario;

    insert into public.notificaciones (usuario_id, actor_id, tipo, comunidad_id, mensaje)
    select p_usuario, auth.uid(), 'comunidad_aceptada', p_comunidad, c.nombre
    from public.comunidades c where c.id = p_comunidad;
  else
    delete from public.comunidad_miembros
    where comunidad_id = p_comunidad and usuario_id = p_usuario;
  end if;

  update public.notificaciones set leida = true
  where tipo = 'comunidad_solicitud' and comunidad_id = p_comunidad and actor_id = p_usuario;
end;
$$;

drop function if exists public.listar_miembros(uuid);
create function public.listar_miembros(p_comunidad uuid)
returns table (usuario_id uuid, nombre text, usuario text, avatar_url text, rol text, creado_en timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.ve_comunidad(p_comunidad) then
    raise exception 'No tienes permiso para ver los miembros.';
  end if;

  return query
  select p.id, p.nombre, p.usuario, public.foto_visible(p.id, p.avatar_url), m.rol, m.creado_en
  from public.comunidad_miembros m
  join public.perfiles p on p.id = m.usuario_id
  where m.comunidad_id = p_comunidad and m.estado = 'activo'
  order by (m.rol = 'admin') desc, p.nombre;
end;
$$;

drop function if exists public.expulsar_miembro(uuid, uuid);
create function public.expulsar_miembro(p_comunidad uuid, p_usuario uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.gestiona_comunidad(p_comunidad) then
    raise exception 'No tienes permiso para expulsar miembros.';
  end if;

  if p_usuario = auth.uid() then
    raise exception 'No puedes expulsarte a ti mismo. Usa Salir de la comunidad.';
  end if;

  if exists (
    select 1 from public.comunidad_miembros
    where comunidad_id = p_comunidad and usuario_id = p_usuario and rol = 'admin'
  ) and not public.es_admin() then
    raise exception 'No puedes expulsar a otro administrador de la comunidad.';
  end if;

  delete from public.comunidad_miembros where comunidad_id = p_comunidad and usuario_id = p_usuario;
end;
$$;

drop function if exists public.nombrar_administrador(uuid, uuid);
create function public.nombrar_administrador(p_comunidad uuid, p_usuario uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.gestiona_comunidad(p_comunidad) then
    raise exception 'No tienes permiso para nombrar administradores.';
  end if;

  update public.comunidad_miembros set rol = 'admin'
  where comunidad_id = p_comunidad and usuario_id = p_usuario and estado = 'activo';

  if not found then
    raise exception 'Esa persona no es miembro de la comunidad.';
  end if;
end;
$$;

drop function if exists public.feed_comunidad(uuid, timestamptz, int);
create function public.feed_comunidad(p_comunidad uuid, p_antes timestamptz default null, p_limite int default 10)
returns table (
  id uuid,
  tipo text,
  texto text,
  archivo_ruta text,
  archivo_nombre text,
  creado_en timestamptz,
  autor_id uuid,
  autor_nombre text,
  autor_usuario text,
  autor_avatar text,
  total_me_gusta bigint,
  me_gusta_mio boolean,
  total_comentarios bigint,
  puedo_borrar boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id, p.tipo, p.texto, p.archivo_ruta, p.archivo_nombre, p.creado_en,
    a.id, a.nombre, a.usuario, public.foto_visible(a.id, a.avatar_url),
    (select count(*) from public.comunidad_publicacion_reacciones r where r.publicacion_id = p.id),
    exists (select 1 from public.comunidad_publicacion_reacciones r where r.publicacion_id = p.id and r.usuario_id = auth.uid()),
    (select count(*) from public.comunidad_publicacion_comentarios c where c.publicacion_id = p.id)
      + (select count(*) from public.comunidad_comentario_respuestas r
         join public.comunidad_publicacion_comentarios c on c.id = r.comentario_id
         where c.publicacion_id = p.id),
    p.autor_id = auth.uid() or public.gestiona_comunidad(p.comunidad_id)
  from public.comunidad_publicaciones p
  join public.perfiles a on a.id = p.autor_id
  where p.comunidad_id = p_comunidad
    and public.ve_comunidad(p_comunidad)
    and (p_antes is null or p.creado_en < p_antes)
  order by p.creado_en desc
  limit least(greatest(coalesce(p_limite, 10), 1), 30);
$$;

drop function if exists public.comentarios_comunidad(uuid);
create function public.comentarios_comunidad(p_publicacion uuid)
returns table (
  id uuid,
  clase text,
  comentario_id uuid,
  respuesta_padre_id uuid,
  texto text,
  creado_en timestamptz,
  autor_id uuid,
  autor_nombre text,
  autor_usuario text,
  autor_avatar text,
  responde_a text,
  total_me_gusta bigint,
  me_gusta_mio boolean,
  puedo_borrar boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.id, 'comentario', c.id, null::uuid, c.texto, c.creado_en,
    a.id, a.nombre, a.usuario, public.foto_visible(a.id, a.avatar_url), null::text,
    (select count(*) from public.comunidad_comentario_reacciones r where r.comentario_id = c.id),
    exists (select 1 from public.comunidad_comentario_reacciones r where r.comentario_id = c.id and r.usuario_id = auth.uid()),
    c.autor_id = auth.uid() or public.gestiona_comunidad(p.comunidad_id)
  from public.comunidad_publicacion_comentarios c
  join public.comunidad_publicaciones p on p.id = c.publicacion_id
  join public.perfiles a on a.id = c.autor_id
  where c.publicacion_id = p_publicacion and public.ve_comunidad(p.comunidad_id)
  union all
  select
    r.id, 'respuesta', r.comentario_id, r.respuesta_padre_id, r.texto, r.creado_en,
    a.id, a.nombre, a.usuario, public.foto_visible(a.id, a.avatar_url),
    coalesce(pa.usuario, ca.usuario),
    0::bigint, false,
    r.autor_id = auth.uid() or public.gestiona_comunidad(p.comunidad_id)
  from public.comunidad_comentario_respuestas r
  join public.comunidad_publicacion_comentarios c on c.id = r.comentario_id
  join public.comunidad_publicaciones p on p.id = c.publicacion_id
  join public.perfiles a on a.id = r.autor_id
  join public.perfiles ca on ca.id = c.autor_id
  left join public.comunidad_comentario_respuestas rp on rp.id = r.respuesta_padre_id
  left join public.perfiles pa on pa.id = rp.autor_id
  where c.publicacion_id = p_publicacion and public.ve_comunidad(p.comunidad_id)
  order by 6;
$$;

grant select on public.temas, public.comunidades, public.comunidad_miembros to authenticated;
grant select, insert, delete on public.comunidad_publicaciones, public.comunidad_publicacion_reacciones,
  public.comunidad_publicacion_comentarios, public.comunidad_comentario_reacciones,
  public.comunidad_comentario_respuestas to authenticated;

revoke all on function public.crear_tema(text) from public, anon;
revoke all on function public.listar_comunidades(text, text, boolean) from public, anon;
revoke all on function public.detalle_comunidad(uuid) from public, anon;
revoke all on function public.crear_comunidad(text, text, text, text) from public, anon;
revoke all on function public.editar_comunidad(uuid, text, text, text, text) from public, anon;
revoke all on function public.eliminar_comunidad(uuid) from public, anon;
revoke all on function public.unirse_comunidad(uuid) from public, anon;
revoke all on function public.salir_comunidad(uuid) from public, anon;
revoke all on function public.listar_solicitudes(uuid) from public, anon;
revoke all on function public.responder_solicitud(uuid, uuid, boolean) from public, anon;
revoke all on function public.listar_miembros(uuid) from public, anon;
revoke all on function public.expulsar_miembro(uuid, uuid) from public, anon;
revoke all on function public.nombrar_administrador(uuid, uuid) from public, anon;
revoke all on function public.feed_comunidad(uuid, timestamptz, int) from public, anon;
revoke all on function public.comentarios_comunidad(uuid) from public, anon;

grant execute on function public.uuid_seguro(text) to authenticated;
grant execute on function public.miembro_comunidad(uuid) to authenticated;
grant execute on function public.gestiona_comunidad(uuid) to authenticated;
grant execute on function public.ve_comunidad(uuid) to authenticated;
grant execute on function public.comunidad_de_publicacion(uuid) to authenticated;
grant execute on function public.comunidad_de_comentario(uuid) to authenticated;
grant execute on function public.crear_tema(text) to authenticated;
grant execute on function public.listar_comunidades(text, text, boolean) to authenticated;
grant execute on function public.detalle_comunidad(uuid) to authenticated;
grant execute on function public.crear_comunidad(text, text, text, text) to authenticated;
grant execute on function public.editar_comunidad(uuid, text, text, text, text) to authenticated;
grant execute on function public.eliminar_comunidad(uuid) to authenticated;
grant execute on function public.unirse_comunidad(uuid) to authenticated;
grant execute on function public.salir_comunidad(uuid) to authenticated;
grant execute on function public.listar_solicitudes(uuid) to authenticated;
grant execute on function public.responder_solicitud(uuid, uuid, boolean) to authenticated;
grant execute on function public.listar_miembros(uuid) to authenticated;
grant execute on function public.expulsar_miembro(uuid, uuid) to authenticated;
grant execute on function public.nombrar_administrador(uuid, uuid) to authenticated;
grant execute on function public.feed_comunidad(uuid, timestamptz, int) to authenticated;
grant execute on function public.comentarios_comunidad(uuid) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'comunidades',
  'comunidades',
  false,
  52428800,
  array[
    'image/jpeg', 'image/png', 'image/webp',
    'video/mp4', 'video/webm', 'video/quicktime',
    'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4', 'audio/aac', 'audio/x-m4a',
    'application/pdf', 'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Ver archivos de comunidades" on storage.objects;
create policy "Ver archivos de comunidades" on storage.objects
for select to authenticated
using (
  bucket_id = 'comunidades'
  and public.ve_comunidad(public.uuid_seguro((storage.foldername(name))[1]))
);

drop policy if exists "Subir archivos a comunidades" on storage.objects;
create policy "Subir archivos a comunidades" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'comunidades'
  and (storage.foldername(name))[2] = auth.uid()::text
  and public.miembro_comunidad(public.uuid_seguro((storage.foldername(name))[1]))
);

drop policy if exists "Borrar archivos de comunidades" on storage.objects;
create policy "Borrar archivos de comunidades" on storage.objects
for delete to authenticated
using (
  bucket_id = 'comunidades'
  and (
    (storage.foldername(name))[2] = auth.uid()::text
    or public.gestiona_comunidad(public.uuid_seguro((storage.foldername(name))[1]))
  )
);
