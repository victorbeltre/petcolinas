-- M46 (27 dic 2026): Plan preventivo anual de veterinaria.
-- Vive en pc_paquetes junto a los planes de banos. La columna nueva `incluye`
-- lista cada servicio del plan: [{clave, nombre, cant, usados, fechas[]}].
-- Vacia (null) = plan de banos de siempre. No toca filas existentes.
alter table public.pc_paquetes add column if not exists incluye jsonb;
-- La tabla ya tiene RLS; se reafirma por la Regla Critica 6.
alter table public.pc_paquetes enable row level security;
