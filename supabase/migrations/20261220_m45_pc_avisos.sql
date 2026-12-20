-- M45 (20 dic 2026, Victor): avisos de cambios hechos en el sistema, para que
-- quien entre al panel de admin (Laura) vea todo lo que ha pasado.
-- Ya aplicada en Supabase (como m44_pc_avisos, por cruce de nombre con la de muestras).
create table if not exists public.pc_avisos (
  id bigint generated always as identity primary key,
  creado timestamptz not null default now(),
  tipo text not null default 'sistema',      -- inventario | precio | venta | cliente | sistema
  titulo text not null,
  detalle text,
  entidad text,
  entidad_id text,
  autor text,
  leido_por text[] not null default '{}'
);
alter table public.pc_avisos enable row level security;
create policy "pc_avisos admin lee" on public.pc_avisos
  for select to authenticated using (public.pc_es_admin());
create policy "pc_avisos admin crea" on public.pc_avisos
  for insert to authenticated with check (public.pc_es_admin());
create policy "pc_avisos admin actualiza" on public.pc_avisos
  for update to authenticated using (public.pc_es_admin()) with check (public.pc_es_admin());
create index if not exists pc_avisos_creado_idx on public.pc_avisos (creado desc);

create or replace function public.pc_avisos_marcar_vistos(p_ids bigint[])
returns integer language plpgsql security invoker set search_path = public as $$
declare
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  n integer;
begin
  if v_email = '' then return 0; end if;
  update public.pc_avisos set leido_por = array_append(leido_por, v_email)
   where id = any(p_ids) and not (v_email = any(leido_por));
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.pc_avisos_marcar_vistos(bigint[]) from public, anon;
grant execute on function public.pc_avisos_marcar_vistos(bigint[]) to authenticated;
