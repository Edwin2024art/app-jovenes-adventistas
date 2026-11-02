create table if not exists public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null,
  usuario text not null unique,
  rol text not null default 'usuario' check (rol in ('usuario', 'admin')),
  avatar_url text,
  creado_en timestamptz not null default now()
);

alter table public.perfiles enable row level security;

create or replace function public.es_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.perfiles where id = auth.uid() and rol = 'admin'
  );
$$;

create or replace function public.crear_perfil()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.perfiles (id, nombre, usuario)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'nombre', ''), split_part(new.email, '@', 1)),
    lower(coalesce(nullif(new.raw_user_meta_data->>'usuario', ''), split_part(new.email, '@', 1)))
  );
  return new;
end;
$$;

drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario
after insert on auth.users
for each row execute function public.crear_perfil();

create or replace function public.proteger_rol()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.rol is distinct from old.rol
     and auth.uid() is not null
     and not public.es_admin() then
    raise exception 'No tienes permiso para cambiar el rol';
  end if;
  return new;
end;
$$;

drop trigger if exists antes_de_actualizar_perfil on public.perfiles;
create trigger antes_de_actualizar_perfil
before update on public.perfiles
for each row execute function public.proteger_rol();

create or replace function public.usuario_disponible(nombre_usuario text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select not exists (
    select 1 from public.perfiles where usuario = lower(nombre_usuario)
  );
$$;

grant execute on function public.usuario_disponible(text) to anon, authenticated;

drop policy if exists "Usuarios logueados ven perfiles" on public.perfiles;
create policy "Usuarios logueados ven perfiles"
on public.perfiles for select
to authenticated
using (true);

drop policy if exists "Cada quien edita su perfil" on public.perfiles;
create policy "Cada quien edita su perfil"
on public.perfiles for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

drop policy if exists "Admin edita todos los perfiles" on public.perfiles;
create policy "Admin edita todos los perfiles"
on public.perfiles for update
to authenticated
using (public.es_admin())
with check (public.es_admin());

drop policy if exists "Admin elimina perfiles" on public.perfiles;
create policy "Admin elimina perfiles"
on public.perfiles for delete
to authenticated
using (public.es_admin());
