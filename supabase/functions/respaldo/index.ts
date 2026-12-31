// Supabase Edge Function: respaldo
// Entrega UNA copia de lectura de toda la base y de los archivos privados a quien
// traiga la llave. La pide cada noche el worker `petcolinas-respaldo` (Cloudflare).
//
//   GET  ?que=base                 -> copia de la base, .json.gz (un solo instante)
//   GET  ?que=lista                -> lista de archivos guardados
//   GET  ?que=archivo&cubo=&ruta=  -> un archivo
//   POST ?que=aviso                -> deja en pc_avisos que la copia de anoche falló
//
// SOLO LEE: la conexion se abre "read only". Lo unico que escribe es el aviso, con texto fijo.
// No salen contrasenas, claves de Nomina/Precios, secretos, tokens ni sesiones.
// El repo es PUBLICO: aqui va solo la HUELLA (sha-256) de la llave; la llave vive en Cloudflare.
import postgres from "npm:postgres@3.4.5";
import { CONSULTA_ESTRUCTURA, CONSULTA_TABLAS } from "./consultas.mjs";

const HUELLA = "296854e324b2efbf98e65d8ae682f7ae16a3cda86816760332d6b899c41832e0";
const URL_SB = Deno.env.get("SUPABASE_URL")!;
const LLAVE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CUBOS = ["facturas-proveedores", "laboratorios", "mascotas", "webapp"];

async function autorizado(req: Request) {
  const t = req.headers.get("x-respaldo") ?? "";
  if (t.length < 40 || t.length > 200) return false;
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
  const hex = [...h].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (hex.length !== HUELLA.length) return false;
  let d = 0;
  for (let i = 0; i < hex.length; i++) d |= hex.charCodeAt(i) ^ HUELLA.charCodeAt(i);
  return d === 0;
}
const no = (s: number, m: string) => new Response(JSON.stringify({ error: m }), { status: s, headers: { "content-type": "application/json" } });
const abrir = () => postgres(Deno.env.get("SUPABASE_DB_URL")!, { max: 1, prepare: false, idle_timeout: 5, connect_timeout: 15 });

async function base() {
  const sql = abrir();
  const partes: string[] = [];
  let filas = 0, tablas = 0;
  try {
    // deno-lint-ignore no-explicit-any
    await sql.begin("isolation level repeatable read read only", async (t: any) => {
      await t.unsafe("set local timezone='UTC'; set local search_path=public,extensions; set local statement_timeout='60s'");
      const [{ m }] = await t.unsafe("select now()::text m");
      const [{ e }] = await t.unsafe(CONSULTA_ESTRUCTURA);
      partes.push(`{"version":1,"momento":${JSON.stringify(m)},"estructura":${e},"tablas":{`);
      const lista = await t.unsafe(CONSULTA_TABLAS);
      for (const x of lista) {
        // `expr` sale de CONSULTA_TABLAS (texto fijo), nunca de quien llama
        const id = `"${x.s.replaceAll('"', '""')}"."${x.t.replaceAll('"', '""')}"`;
        const [r] = await t.unsafe(`select count(*)::int n, md5(coalesce(string_agg(md5(${x.expr}::text),'' order by md5(${x.expr}::text)),'')) h, coalesce(json_agg(${x.expr})::text,'[]') d from ${id} x`);
        partes.push(`${tablas ? "," : ""}${JSON.stringify(x.s + "." + x.t)}:{"n":${r.n},"h":"${r.h}","filas":${r.d}}`);
        filas += r.n; tablas++;
      }
      partes.push("}}");
    });
  } finally { await sql.end({ timeout: 5 }); }
  const gz = new Uint8Array(await new Response(new Blob(partes).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
  return new Response(gz, { headers: { "content-type": "application/gzip", "content-length": String(gz.length), "x-tablas": String(tablas), "x-filas": String(filas), "cache-control": "no-store" } });
}

async function lista() {
  const sql = abrir();
  try {
    const r = await sql.begin("read only", (t: any) => t.unsafe("select bucket_id c, name r, coalesce((metadata->>'size')::bigint,0)::int b, extract(epoch from updated_at)::bigint::text u from storage.objects order by 1,2"));
    return new Response(JSON.stringify(r), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
  } finally { await sql.end({ timeout: 5 }); }
}

async function archivo(cubo: string, ruta: string) {
  if (!CUBOS.includes(cubo) || !ruta || ruta.includes("..")) return no(400, "archivo no valido");
  const r = await fetch(`${URL_SB}/storage/v1/object/${cubo}/${ruta.split("/").map(encodeURIComponent).join("/")}`, { headers: { authorization: `Bearer ${LLAVE}`, apikey: LLAVE } });
  if (!r.ok) { await r.body?.cancel(); return no(502, `archivo ${r.status}`); }
  return new Response(r.body, { headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "cache-control": "no-store" } });
}

async function aviso() {
  const sql = abrir();
  try {
    await sql`insert into public.pc_avisos (tipo, titulo, detalle, entidad, entidad_id, autor)
      select 'sistema', 'La copia de respaldo de anoche no se completó', 'Se intentó cuatro veces y no se pudo. Las copias anteriores siguen guardadas. Avísale a Claude para revisarlo.', 'respaldo', to_char(now() at time zone 'America/Santo_Domingo','YYYY-MM-DD'), 'Copia automatica'
      where not exists (select 1 from public.pc_avisos where entidad='respaldo' and entidad_id=to_char(now() at time zone 'America/Santo_Domingo','YYYY-MM-DD'))`;
    return new Response('{"ok":true}', { headers: { "content-type": "application/json" } });
  } finally { await sql.end({ timeout: 5 }); }
}

Deno.serve(async (req) => {
  if (!(await autorizado(req))) return no(404, "no existe");
  const q = new URL(req.url).searchParams;
  try {
    if (req.method === "GET" && q.get("que") === "base") return await base();
    if (req.method === "GET" && q.get("que") === "lista") return await lista();
    if (req.method === "GET" && q.get("que") === "archivo") return await archivo(q.get("cubo") ?? "", q.get("ruta") ?? "");
    if (req.method === "POST" && q.get("que") === "aviso") return await aviso();
  } catch (e) {
    console.error("[respaldo]", (e as Error).message);
    return no(500, "no se pudo");
  }
  return no(400, "pedido no valido");
});
