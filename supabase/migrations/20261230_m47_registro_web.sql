-- M47 (30 dic 2026) — Formulario de ingreso propio (pagina publica `registro/`).
--
-- Reemplaza al formulario de Google. La pagina publica NO toca la base: llama a la
-- Edge Function `registro-web`, que valida todo y llama a esta funcion con la llave
-- de servicio. Ni `anon` ni `authenticated` pueden ejecutarla ni leer la tabla.
--
-- Que hace en UNA sola transaccion (o entra el registro completo o no entra nada):
--   1. Un dueño con varias mascotas -> una ficha por mascota en pc_clientes, con el
--      mismo dueño y telefono (asi el CRM las reconoce como hermanas).
--   2. Si esa mascota de ese telefono YA tiene ficha, no crea otra: llena solo los
--      campos vacios, agrega una nota y deja un aviso en pc_avisos. Nunca pisa ni
--      borra un dato que ya estaba.
--   3. Topes contra envios basura (por conexion, por telefono y por dia).
--   4. Doble toque en "Enviar" = el mismo envio_id = no se repite.

create table if not exists public.pc_registro_web (
  id          bigint generated always as identity primary key,
  envio_id    uuid not null unique,
  creado      timestamptz not null default now(),
  ip_hash     text not null,          -- huella, no la IP
  tel_hash    text not null,          -- huella, no el telefono
  nuevas      numeric[] not null default '{}',   -- ids de fichas creadas
  existentes  numeric[] not null default '{}',   -- ids de fichas que ya estaban
  fichas      numeric[] not null default '{}'    -- la ficha de cada mascota, en el orden del envio (para sus fotos, M48)
);
alter table public.pc_registro_web enable row level security;   -- sin politicas: invisible por la API
revoke all on public.pc_registro_web from anon, authenticated;
create index if not exists pc_registro_web_creado on public.pc_registro_web (creado desc);

-- Nombre comparable: sin acentos, sin mayusculas, sin espacios de sobra.
create or replace function public.pc_registro_norm(p text)
returns text language sql immutable set search_path = '' as $$
  select trim(regexp_replace(translate(lower(coalesce(p, '')),
    'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc'), '\s+', ' ', 'g'))
$$;

create or replace function public.pc_registro_web_guardar(
  p_envio uuid, p_ip text, p_tel text, p_mascotas jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare
  v_m jsonb; v_tel text; v_id numeric; v_prev public.pc_clientes%rowtype;
  v_nuevas numeric[] := '{}'; v_exist numeric[] := '{}'; v_fichas numeric[] := '{}';
  v_corto text; v_largo text; v_dueno text[];
  v_hoy text := to_char(now() at time zone 'America/Santo_Domingo', 'YYYY-MM-DD');
begin
  if p_envio is null or jsonb_typeof(p_mascotas) is distinct from 'array'
     or jsonb_array_length(p_mascotas) not between 1 and 10 then
    raise exception 'registro invalido';
  end if;

  -- De uno en uno: dos envios a la vez no pueden crear la misma ficha dos veces
  -- (paso con el formulario de Google: dos copias con milesimas de diferencia).
  perform pg_advisory_xact_lock(hashtext('pc_registro_web'));

  if exists (select 1 from public.pc_registro_web where envio_id = p_envio) then
    return jsonb_build_object('ok', true, 'repetido', true);
  end if;

  if (select count(*) from public.pc_registro_web where ip_hash = p_ip and creado > now() - interval '1 hour') >= 20
     or (select count(*) from public.pc_registro_web where tel_hash = p_tel and creado > now() - interval '1 day') >= 5
     or (select count(*) from public.pc_registro_web where creado > now() - interval '1 day') >= 150 then
    if not exists (select 1 from public.pc_avisos where entidad = 'registro_web_tope' and creado > now() - interval '1 day') then
      insert into public.pc_avisos (tipo, titulo, detalle, entidad, autor)
      values ('sistema', 'El formulario web frenó envíos de más',
        'Llegaron más registros de lo normal desde la misma conexión, el mismo teléfono o en el mismo día. Los que ya entraron están en el CRM. Si no fueron ustedes, puede ser alguien mandando basura.',
        'registro_web_tope', 'Formulario web');
    end if;
    return jsonb_build_object('ok', false, 'tope', true);
  end if;

  for v_m in select * from jsonb_array_elements(p_mascotas) loop
    v_tel   := right(regexp_replace(coalesce(v_m->>'telefono', ''), '\D', '', 'g'), 10);
    v_corto := public.pc_registro_norm(v_m->>'nombre_corto');
    v_largo := public.pc_registro_norm(v_m->>'nombremascota');
    v_dueno := string_to_array(public.pc_registro_norm(v_m->>'nombrepropietario'), ' ');
    if length(v_tel) < 8 or v_corto = '' or v_largo = '' then raise exception 'registro invalido'; end if;

    -- ¿Ya tiene ficha? Mismo telefono y mismo nombre: "Luna", "Luna Perez", o "Luna"
    -- seguida solo de palabras del nombre del dueño. "Luna" y "Lunita" son otras.
    select c.* into v_prev from public.pc_clientes c
     where right(regexp_replace(coalesce(c.telefono, ''), '\D', '', 'g'), 10) = v_tel
       and not (c.id = any(v_nuevas))
       and ( public.pc_registro_norm(c.nombremascota) in (v_corto, v_largo)
             or ( starts_with(public.pc_registro_norm(c.nombremascota), v_corto || ' ')
                  and string_to_array(substr(public.pc_registro_norm(c.nombremascota), length(v_corto) + 2), ' ') <@ v_dueno ) )
     order by c.id limit 1;

    if found then
      update public.pc_clientes c set
        especie            = case when coalesce(trim(c.especie), '')            in ('', '-') then coalesce(v_m->>'especie', c.especie)                       else c.especie end,
        raza               = case when coalesce(trim(c.raza), '')               in ('', '-') then coalesce(v_m->>'raza', c.raza)                             else c.raza end,
        sexo               = case when coalesce(trim(c.sexo), '')               in ('', '-') then coalesce(v_m->>'sexo', c.sexo)                             else c.sexo end,
        fechanacimiento    = case when coalesce(trim(c.fechanacimiento), '')    in ('', '-') then coalesce(v_m->>'fechanacimiento', c.fechanacimiento)       else c.fechanacimiento end,
        color              = case when coalesce(trim(c.color), '')              in ('', '-') then coalesce(v_m->>'color', c.color)                           else c.color end,
        tamano             = case when coalesce(trim(c.tamano), '')             in ('', '-') then coalesce(v_m->>'tamano', c.tamano)                         else c.tamano end,
        nombrepropietario  = case when coalesce(trim(c.nombrepropietario), '')  in ('', '-') then coalesce(v_m->>'nombrepropietario', c.nombrepropietario)   else c.nombrepropietario end,
        email              = case when coalesce(trim(c.email), '')              in ('', '-') then coalesce(v_m->>'email', c.email)                           else c.email end,
        direccion          = case when coalesce(trim(c.direccion), '')          in ('', '-') then coalesce(v_m->>'direccion', c.direccion)                   else c.direccion end,
        alergias           = case when coalesce(trim(c.alergias), '')           in ('', '-') then coalesce(v_m->>'alergias', c.alergias)                     else c.alergias end,
        medicamentos       = case when coalesce(trim(c.medicamentos), '')       in ('', '-') then coalesce(v_m->>'medicamentos', c.medicamentos)             else c.medicamentos end,
        condiciones        = case when coalesce(trim(c.condiciones), '')        in ('', '-') then coalesce(v_m->>'condiciones', c.condiciones)               else c.condiciones end,
        veterinarioexterno = case when coalesce(trim(c.veterinarioexterno), '') in ('', '-') then coalesce(v_m->>'veterinarioexterno', c.veterinarioexterno) else c.veterinarioexterno end,
        notas = concat_ws(' | ', nullif(trim(coalesce(c.notas, '')), ''),
                          'Formulario web ' || v_hoy || ': ' || coalesce(nullif(v_m->>'resumen', ''), 'sin cambios'))
      where c.id = v_prev.id;
      v_exist := v_exist || v_prev.id; v_fichas := v_fichas || v_prev.id;
      insert into public.pc_avisos (tipo, titulo, detalle, entidad, entidad_id, autor)
      values ('cliente', coalesce(v_prev.nombremascota, v_m->>'nombre_corto') || ' volvió a llenar el formulario web',
        coalesce(nullif(v_m->>'resumen', ''), 'Sin datos nuevos') || '. Ya tenía ficha: se llenó solo lo que estaba vacío y no se cambió nada de lo que ya tenía.',
        'pc_clientes', v_prev.id::text, 'Formulario web');
    else
      -- El id es numerico tipo Date.now(). Varias mascotas en el mismo instante
      -- chocarian: se busca el siguiente libre.
      v_id := floor(extract(epoch from clock_timestamp()) * 1000);
      while v_id = any(v_nuevas) or exists (select 1 from public.pc_clientes where id = v_id) loop v_id := v_id + 1; end loop;
      insert into public.pc_clientes (id, nombremascota, especie, raza, sexo, fechanacimiento, color, tamano,
        esterilizado, nombrepropietario, telefono, email, direccion, alergias, medicamentos, condiciones,
        veterinarioexterno, notas, fecharegistro)
      values (v_id, v_m->>'nombremascota', v_m->>'especie', v_m->>'raza', v_m->>'sexo', v_m->>'fechanacimiento',
        v_m->>'color', v_m->>'tamano', coalesce((v_m->>'esterilizado')::boolean, false), v_m->>'nombrepropietario',
        v_m->>'telefono', v_m->>'email', v_m->>'direccion', v_m->>'alergias', v_m->>'medicamentos',
        v_m->>'condiciones', v_m->>'veterinarioexterno', v_m->>'notas', v_hoy);
      v_nuevas := v_nuevas || v_id; v_fichas := v_fichas || v_id;
    end if;
  end loop;

  insert into public.pc_registro_web (envio_id, ip_hash, tel_hash, nuevas, existentes, fichas)
  values (p_envio, p_ip, p_tel, v_nuevas, v_exist, v_fichas);
  return jsonb_build_object('ok', true, 'nuevas', cardinality(v_nuevas), 'existentes', cardinality(v_exist));
end $$;

-- Supabase le da EXECUTE a anon/authenticated en toda funcion nueva: se quita.
revoke all on function public.pc_registro_web_guardar(uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.pc_registro_web_guardar(uuid, text, text, jsonb) to service_role;
revoke all on function public.pc_registro_norm(text) from public, anon, authenticated;
grant execute on function public.pc_registro_norm(text) to service_role;

-- Precios vivos para la pagina. Solo precio de venta: ni costo, ni cuanta existencia hay, ni
-- comisiones. La Edge Function saca de aqui unicamente lo que esta en catalogo.mjs.
create or replace function public.pc_registro_web_precios()
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'tarifas', (select coalesce(jsonb_object_agg(t.id, t.precio), '{}'::jsonb) from public.pc_tarifas t where t.precio > 0),
    'productos', (select coalesce(jsonb_object_agg(i.codigo, i.precioventa), '{}'::jsonb) from public.pc_inventario i
                   where i.codigo is not null and i.stock > 0 and i.precioventa > 0
                     and coalesce(i.uso, '') not in ('muestra', 'operacion')))
$$;
revoke all on function public.pc_registro_web_precios() from public, anon, authenticated;
grant execute on function public.pc_registro_web_precios() to service_role;

-- ── DESPUES, no en esta migracion ───────────────────────────────────────────
-- Cuando el formulario de Google se apague, quitar la puerta que quedo abierta para el
-- Apps Script viejo (cualquiera con la llave publica puede meter fichas; M4):
--   drop policy "pc_clientes insert formulario web" on public.pc_clientes;
