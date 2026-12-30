/**
 * registro-web — recibe el formulario publico de ingreso (`registro/`) y lo guarda en el CRM.
 *
 * La pagina es publica, asi que aqui no hay secreto que valga: cualquiera puede llamar.
 * Lo que protege:
 *   - La pagina no lleva ninguna llave de Supabase. Solo conoce esta direccion.
 *   - De los clientes solo sabe AGREGAR. No los lee, no los lista, no borra, y contesta lo
 *     mismo exista o no el cliente: no sirve para averiguar quien es cliente de PetColinas.
 *   - GET devuelve el catalogo (servicios y productos con su precio de venta de hoy, lo mismo
 *     que ve cualquiera en el local). Nunca costos, cantidades ni medicamentos de receta.
 *   - `validar.mjs` acepta solo lo que esta en las listas y limpia el resto.
 *   - Topes por conexion, por telefono y por dia (en la base, `pc_registro_web_guardar`).
 *   - Fotos (la mascota y su carnet): llegan DESPUES del registro, una por una, y solo para el
 *     envio recien guardado. `foto.mjs` exige un JPEG de verdad y le quita los datos ocultos.
 *     Van a un bucket privado que solo abre el personal.
 *   - Campo trampa y tiempo minimo contra robots.
 * Desplegar SIN verificacion de JWT (los clientes no tienen sesion).
 */
import { catalogoPublico } from "./catalogo.mjs";
import { limpiarJpeg, MAX_FOTO } from "./foto.mjs";
import { ErrorRegistro, prepararRegistro } from "./validar.mjs";

const URL_BASE = Deno.env.get("SUPABASE_URL")!;
const LLAVE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

// Desde donde puede llamar un navegador. Al cambiar la direccion de la pagina, cambiarla aqui.
const ORIGENES = ["https://petcolinas-registro.pages.dev"];
const GENERICO = "No pudimos guardar tu registro. Intenta otra vez o escríbenos por WhatsApp al 809-752-6806.";
const MAX_BYTES = 40_000;

async function huella(t: string): Promise<string> {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("registro-web:" + LLAVE.slice(-24) + ":" + t));
  return [...new Uint8Array(b)].slice(0, 16).map((x) => x.toString(16).padStart(2, "0")).join("");
}

const rpc = (nombre: string, cuerpo: unknown) => fetch(URL_BASE + "/rest/v1/rpc/" + nombre, {
  method: "POST", headers: { apikey: LLAVE, Authorization: "Bearer " + LLAVE, "Content-Type": "application/json" }, body: JSON.stringify(cuerpo),
});
// Un cambio de precio en el software se ve en la pagina en 5 minutos o menos.
let catalogo: { t: number; datos: unknown } | null = null;
async function verCatalogo() {
  if (catalogo && Date.now() - catalogo.t < 300_000) return catalogo.datos;
  const r = await rpc("pc_registro_web_precios", {});
  if (!r.ok) throw new Error("precios: la base respondio " + r.status);
  catalogo = { t: Date.now(), datos: catalogoPublico(await r.json()) };
  return catalogo.datos;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** true = guardada (o ya estaba). No dice a que ficha fue ni por que no entro. */
async function guardarFoto(req: Request): Promise<boolean> {
  const q = new URL(req.url).searchParams, envio = q.get("envio") ?? "", foto = q.get("foto") ?? "";
  const mascota = q.get("mascota") ?? "", tipo = q.get("tipo") ?? "";
  if (!UUID.test(envio) || !UUID.test(foto) || !/^\d$/.test(mascota) || !["mascota", "carnet"].includes(tipo)) return false;
  if (Number(req.headers.get("content-length") ?? 0) > MAX_FOTO) return false;
  const limpia = limpiarJpeg(new Uint8Array(await req.arrayBuffer()));
  if (!limpia) return false;
  const r = await rpc("pc_registro_web_foto", { p_envio: envio, p_foto: foto, p_mascota: Number(mascota), p_tipo: tipo });
  if (!r.ok) throw new Error("foto: la base respondio " + r.status);
  const lugar = await r.json();
  if (!lugar?.ok) return false;
  if (lugar.repetida) return true;
  let guardada = false;
  try {
    const s = await fetch(URL_BASE + "/storage/v1/object/mascotas/" + lugar.path, {
      method: "POST", headers: { apikey: LLAVE, Authorization: "Bearer " + LLAVE, "Content-Type": "image/jpeg", "x-upsert": "true" }, body: limpia });
    guardada = s.ok;
    if (!s.ok) console.error("[registro-web] foto: el almacen respondio", s.status);
  } finally {
    const l = await rpc("pc_registro_web_foto_lista", { p_foto: foto, p_guardada: guardada });
    if (!l.ok) guardada = false;
  }
  return guardada;
}

Deno.serve(async (req: Request) => {
  const origen = req.headers.get("origin") ?? "";
  const permitido = ORIGENES.includes(origen);
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
    status, headers: {
      "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Vary": "Origin",
      ...(permitido ? { "Access-Control-Allow-Origin": origen, "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "GET, POST" } : {}),
    },
  });
  if (!permitido) return json({ error: "No permitido." }, 403);
  if (req.method === "OPTIONS") return json({ ok: true });
  if (req.method === "GET") {
    try { return json(await verCatalogo()); }
    catch (err) { console.error("[registro-web]", (err as Error)?.message); return json({ error: "Sin precios por ahora." }, 503); }
  }
  if (req.method !== "POST") return json({ error: "No permitido." }, 405);

  if ((req.headers.get("content-type") ?? "").startsWith("image/")) {
    try { return await guardarFoto(req) ? json({ ok: true }) : json({ error: "Esa foto no se pudo guardar." }, 422); }
    catch (err) { console.error("[registro-web]", (err as Error)?.message); return json({ error: "Esa foto no se pudo guardar." }, 500); }
  }

  try {
    const texto = await req.text();
    if (texto.length > MAX_BYTES) return json({ error: GENERICO }, 413);
    let e: any;
    try { e = JSON.parse(texto); } catch { return json({ error: GENERICO }, 400); }
    // Trampa: un campo que las personas no ven. Se contesta con error (no con un "ok"
    // falso) por si algun dia un autocompletado lo llena: ese cliente sabra que no entro.
    if (e?.referencia || !(Number(e?.ms) >= 4000)) return json({ error: GENERICO }, 400);
    const envio = String(e?.envio ?? "");
    if (!UUID.test(envio)) return json({ error: GENERICO }, 400);

    const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Santo_Domingo" });
    const { telefono, fichas } = prepararRegistro(e, hoy);
    const ip = req.headers.get("cf-connecting-ip") || (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "sin-ip";

    const r = await rpc("pc_registro_web_guardar", {
      p_envio: envio, p_ip: await huella("ip:" + ip),
      p_tel: await huella("tel:" + telefono.replace(/\D/g, "").slice(-10)), p_mascotas: fichas,
    });
    if (!r.ok) {
      console.error("[registro-web] la base respondio", r.status, (await r.text()).slice(0, 300));
      return json({ error: GENERICO }, 500);
    }
    const res = await r.json();
    if (!res?.ok) return json({ error: "Recibimos muchos registros seguidos. Escríbenos por WhatsApp al 809-752-6806 y te registramos." }, 429);
    return json({ ok: true });   // igual si la ficha es nueva o ya existia
  } catch (err) {
    if (err instanceof ErrorRegistro) return json({ error: err.message }, 422);
    console.error("[registro-web]", (err as Error)?.message);
    return json({ error: GENERICO }, 500);
  }
});
