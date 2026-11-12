create table if not exists public.mensajes (
  id uuid primary key default gen_random_uuid(),
  remitente_id uuid not null references public.perfiles(id) on delete cascade,
  destinatario_id uuid not null references public.perfiles(id) on delete cascade,
  contenido text not null check (char_length(btrim(contenido)) between 1 and 2000),
  creado_en timestamptz not null default now(),
  leida_en timestamptz,
  check (remitente_id <> destinatario_id)
);

create index if not exists mensajes_enviados_idx on public.mensajes (remitente_id, destinatario_id, creado_en desc);
create index if not exists mensajes_recibidos_idx on public.mensajes (destinatario_id, remitente_id, creado_en desc);
create index if not exists mensajes_pendientes_idx on public.mensajes (destinatario_id) where leida_en is null;

alter table public.mensajes enable row level security;

drop policy if exists "Ver mis mensajes" on public.mensajes;
create policy "Ver mis mensajes" on public.mensajes
for select to authenticated
using (remitente_id = auth.uid() or destinatario_id = auth.uid());

drop policy if exists "Enviar mensajes propios" on public.mensajes;
create policy "Enviar mensajes propios" on public.mensajes
for insert to authenticated
with check (remitente_id = auth.uid() and destinatario_id <> auth.uid() and leida_en is null);

revoke all on public.mensajes from anon, authenticated;
grant select (id, remitente_id, destinatario_id, contenido, creado_en) on public.mensajes to authenticated;
grant insert (remitente_id, destinatario_id, contenido) on public.mensajes to authenticated;

create or replace function public.mis_conversaciones()
returns table (
  otro_id uuid,
  nombre text,
  usuario text,
  avatar_url text,
  activo_en timestamptz,
  ultimo_contenido text,
  ultimo_creado_en timestamptz,
  ultimo_es_mio boolean,
  no_leidos bigint
)
language sql
stable
security definer
set search_path = public
as $$
  with propios as (
    select
      case when m.remitente_id = auth.uid() then m.destinatario_id else m.remitente_id end as otro_id,
      m.contenido,
      m.creado_en,
      m.remitente_id = auth.uid() as es_mio
    from public.mensajes m
    where auth.uid() is not null
      and (m.remitente_id = auth.uid() or m.destinatario_id = auth.uid())
  ),
  ultimos as (
    select distinct on (p.otro_id) p.otro_id, p.contenido, p.creado_en, p.es_mio
    from propios p
    order by p.otro_id, p.creado_en desc
  )
  select
    pe.id,
    pe.nombre,
    pe.usuario,
    public.foto_visible(pe.id, pe.avatar_url),
    case when coalesce(pr.mostrar_estado_activo, true) then pe.activo_en end,
    u.contenido,
    u.creado_en,
    u.es_mio,
    (
      select count(*)
      from public.mensajes m
      where m.remitente_id = pe.id
        and m.destinatario_id = auth.uid()
        and m.leida_en is null
    )
  from ultimos u
  join public.perfiles pe on pe.id = u.otro_id
  left join public.privacidad pr on pr.usuario_id = pe.id
  order by u.creado_en desc
  limit 100;
$$;

create or replace function public.obtener_conversacion(
  p_con uuid,
  p_antes timestamptz default null,
  p_limite int default 40
)
returns table (
  id uuid,
  es_mio boolean,
  contenido text,
  creado_en timestamptz,
  leida_en timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    m.id,
    m.remitente_id = auth.uid(),
    m.contenido,
    m.creado_en,
    case
      when m.remitente_id = auth.uid()
        and coalesce((select pr.confirmacion_lectura from public.privacidad pr where pr.usuario_id = m.destinatario_id), true)
      then m.leida_en
    end
  from public.mensajes m
  where auth.uid() is not null
    and (
      (m.remitente_id = auth.uid() and m.destinatario_id = p_con)
      or (m.remitente_id = p_con and m.destinatario_id = auth.uid())
    )
    and (p_antes is null or m.creado_en < p_antes)
  order by m.creado_en desc
  limit least(greatest(coalesce(p_limite, 40), 1), 100);
$$;

create or replace function public.marcar_leidos(p_con uuid)
returns void
language sql
volatile
security definer
set search_path = public
as $$
  update public.mensajes
  set leida_en = now()
  where auth.uid() is not null
    and remitente_id = p_con
    and destinatario_id = auth.uid()
    and leida_en is null;
$$;

create or replace function public.mensajes_no_leidos()
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select count(*)
  from public.mensajes m
  where auth.uid() is not null
    and m.destinatario_id = auth.uid()
    and m.leida_en is null;
$$;

revoke all on function public.mis_conversaciones() from public, anon;
revoke all on function public.obtener_conversacion(uuid, timestamptz, int) from public, anon;
revoke all on function public.marcar_leidos(uuid) from public, anon;
revoke all on function public.mensajes_no_leidos() from public, anon;

grant execute on function public.mis_conversaciones() to authenticated;
grant execute on function public.obtener_conversacion(uuid, timestamptz, int) to authenticated;
grant execute on function public.marcar_leidos(uuid) to authenticated;
grant execute on function public.mensajes_no_leidos() to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.mensajes;
exception
  when duplicate_object then null;
  when undefined_object then null;
end;
$$;
