-- M44 (20 dic 2026): nuevo uso de inventario "muestra" (producto para regalar).
-- La app sugiere en Ventas a que cliente regalarla segun lo que gasta, y la
-- lista "¿A quien regalar las muestras?" en Inventario.
alter table public.pc_inventario drop constraint if exists pc_inventario_uso_check;
alter table public.pc_inventario add constraint pc_inventario_uso_check
  check (uso = any (array['venta'::text, 'consulta'::text, 'operacion'::text, 'muestra'::text]));
