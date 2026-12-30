-- M48 (30 dic 2026) — Fotos de la mascota y de su carnet de vacunas, desde el formulario web.
-- Va despues de M47.
--
-- Las fotos son de clientes: el bucket `mascotas` es PRIVADO. Nadie las ve ni las lista desde
-- internet; el personal con sesion las abre con un enlace firmado de pocos minutos. Nadie sube
-- con la llave publica ni con una sesion: solo la Edge Function `registro-web`, que revisa que
-- sea un JPEG de verdad, le quita los datos ocultos (como la ubicacion) y pide permiso aqui.
--
-- Una foto solo entra si viene del MISMO envio que acaba de crear o completar la ficha: quien
-- la manda no escoge a que ficha va, y no recibe ningun dato de ella.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mascotas', 'mascotas', false, 1572864, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "mascotas personal lee" on storage.objects;
create policy "mascotas personal lee" on storage.objects for select to authenticated
  using (bucket_id = 'mascotas' and (select public.pc_es_personal()));

create table if not exists public.pc_mascota_fotos (
  id         uuid primary key,               -- lo pone la pagina: reintentar no repite la foto
  clienteid  numeric not null,               -- pc_clientes.id
  tipo       text not null check (tipo in ('mascota', 'carnet')),
  path       text not null unique,
  origen     text not null default 'Formulario web',
  envio_id   uuid,
  lista      boolean not null default false,  -- true cuando el archivo ya esta guardado
  oculta     boolean not null default false,  -- "Quitar" en la ficha: no se borra
  creado     timestamptz not null default now()
);
create index if not exists pc_mascota_fotos_cliente on public.pc_mascota_fotos (clienteid);
alter table public.pc_mascota_fotos enable row level security;
revoke all on public.pc_mascota_fotos from anon, authenticated;
grant select on public.pc_mascota_fotos to authenticated;
-- clienteid: al unir dos fichas, las fotos pasan a la que se queda.
grant update (clienteid, oculta) on public.pc_mascota_fotos to authenticated;
drop policy if exists "fotos personal lee" on public.pc_mascota_fotos;
create policy "fotos personal lee" on public.pc_mascota_fotos for select to authenticated using ((select public.pc_es_personal()));
drop policy if exists "fotos personal actualiza" on public.pc_mascota_fotos;
create policy "fotos personal actualiza" on public.pc_mascota_fotos for update to authenticated
  using ((select public.pc_es_personal())) with check ((select public.pc_es_personal()));

-- Paso 1: pedir lugar. {ok, path} = subela; {ok, repetida} = ya estaba; {ok: false} = no entra.
create or replace function public.pc_registro_web_foto(p_envio uuid, p_foto uuid, p_mascota int, p_tipo text)
returns jsonb language plpgsql set search_path = '' as $$
declare v_cliente numeric; v_path text; v_f public.pc_mascota_fotos%rowtype;
begin
  if p_envio is null or p_foto is null or p_mascota is null or p_tipo is null or p_tipo not in ('mascota', 'carnet') then
    return jsonb_build_object('ok', false);
  end if;
  perform pg_advisory_xact_lock(hashtext('pc_registro_web_foto'));

  -- El envio tiene que ser de hace menos de una hora.
  select r.fichas[p_mascota + 1] into v_cliente from public.pc_registro_web r
   where r.envio_id = p_envio and r.creado > now() - interval '1 hour';
  if v_cliente is null then return jsonb_build_object('ok', false); end if;

  select * into v_f from public.pc_mascota_fotos f where f.id = p_foto;
  if found then
    if v_f.envio_id is distinct from p_envio then return jsonb_build_object('ok', false); end if;
    if v_f.lista then return jsonb_build_object('ok', true, 'repetida', true); end if;
    return jsonb_build_object('ok', true, 'path', v_f.path);
  end if;

  -- 1 foto de la mascota y hasta 3 del carnet por envio; 150 al dia entre todos (espacio).
  if (select count(*) from public.pc_mascota_fotos f where f.envio_id = p_envio and f.clienteid = v_cliente and f.tipo = p_tipo
        and (f.lista or f.creado > now() - interval '2 minutes')) >= (case p_tipo when 'mascota' then 1 else 3 end) then
    return jsonb_build_object('ok', false);
  end if;
  if (select count(*) from public.pc_mascota_fotos f where f.envio_id is not null and f.creado > now() - interval '1 day') >= 150 then
    if not exists (select 1 from public.pc_avisos where entidad = 'registro_web_tope' and creado > now() - interval '1 day') then
      insert into public.pc_avisos (tipo, titulo, detalle, entidad, autor)
      values ('sistema', 'El formulario web frenó fotos de más',
        'Llegaron más de 150 fotos en un día. Los registros siguen entrando, pero sin foto. Si no es un día de mucho movimiento, puede ser alguien mandando basura.',
        'registro_web_tope', 'Formulario web');
    end if;
    return jsonb_build_object('ok', false, 'tope', true);
  end if;

  v_path := v_cliente::text || '/' || p_foto::text || '.jpg';
  insert into public.pc_mascota_fotos (id, clienteid, tipo, path, envio_id) values (p_foto, v_cliente, p_tipo, v_path, p_envio);
  return jsonb_build_object('ok', true, 'path', v_path);
end $$;

-- Paso 2: el archivo quedo guardado (o no, y entonces se suelta el lugar).
create or replace function public.pc_registro_web_foto_lista(p_foto uuid, p_guardada boolean)
returns void language plpgsql set search_path = '' as $$
begin
  if p_guardada then update public.pc_mascota_fotos set lista = true where id = p_foto;
  else delete from public.pc_mascota_fotos where id = p_foto and not lista; end if;
end $$;

revoke all on function public.pc_registro_web_foto(uuid, uuid, int, text) from public, anon, authenticated;
grant execute on function public.pc_registro_web_foto(uuid, uuid, int, text) to service_role;
revoke all on function public.pc_registro_web_foto_lista(uuid, boolean) from public, anon, authenticated;
grant execute on function public.pc_registro_web_foto_lista(uuid, boolean) to service_role;
