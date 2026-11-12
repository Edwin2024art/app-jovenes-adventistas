create or replace function public.eliminar_usuario(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  rol_objetivo text;
begin
  if not exists (select 1 from public.perfiles where id = auth.uid() and rol = 'admin') then
    raise exception 'Solo un administrador puede eliminar usuarios.';
  end if;

  if p_id = auth.uid() then
    raise exception 'No puedes eliminar tu propia cuenta desde el panel de administrador.';
  end if;

  select rol into rol_objetivo from public.perfiles where id = p_id;

  if rol_objetivo = 'admin' then
    raise exception 'Primero cambia a este administrador a usuario.';
  end if;

  if to_regclass('public.privacidad') is not null then
    execute 'delete from public.privacidad where usuario_id = $1' using p_id;
  end if;

  delete from auth.users where id = p_id;
end;
$$;

revoke all on function public.eliminar_usuario(uuid) from public, anon;
grant execute on function public.eliminar_usuario(uuid) to authenticated;
