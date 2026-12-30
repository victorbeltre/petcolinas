/**
 * registro-web — recibe el formulario publico de ingreso (`registro/`) y lo guarda en el CRM.
 *
 * La pagina es publica, asi que aqui no hay secreto que valga: cualquiera puede llamar.
 * Lo que protege:
 *   - La pagina no lleva ninguna llave de Supabase. Solo conoce esta direccion.
 *   - Esta funcion solo sabe AGREGAR. No lee, no lista, no borra, y contesta lo mismo
 *     exista o no el cliente: no sirve para averiguar quien es cliente de PetColinas.
 *   - `validar.mjs` acepta solo lo que esta en las listas y limpia el resto.
 *   - Topes por conexion, por telefono y por dia (en la base, `pc_registro_web_guardar`).
 *   - Campo trampa y tiempo minimo contra robots.
 * Desplegar SIN verificacion de JWT (los clientes no tienen sesion).
 */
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

Deno.serve(async (req: Request) => {
  const origen = req.headers.get("origin") ?? "";
  const permitido = ORIGENES.includes(origen);
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
    status, headers: {
      "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Vary": "Origin",
      ...(permitido ? { "Access-Control-Allow-Origin": origen, "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST" } : {}),
    },
  });
  if (!permitido) return json({ error: "No permitido." }, 403);
  if (req.method === "OPTIONS") return json({ ok: true });
  if (req.method !== "POST") return json({ error: "No permitido." }, 405);

  try {
    const texto = await req.text();
    if (texto.length > MAX_BYTES) return json({ error: GENERICO }, 413);
    let e: any;
    try { e = JSON.parse(texto); } catch { return json({ error: GENERICO }, 400); }
    // Trampa: un campo que las personas no ven. Se contesta con error (no con un "ok"
    // falso) por si algun dia un autocompletado lo llena: ese cliente sabra que no entro.
    if (e?.referencia || !(Number(e?.ms) >= 4000)) return json({ error: GENERICO }, 400);
    const envio = String(e?.envio ?? "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(envio)) return json({ error: GENERICO }, 400);

    const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Santo_Domingo" });
    const { telefono, fichas } = prepararRegistro(e, hoy);
    const ip = req.headers.get("cf-connecting-ip") || (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "sin-ip";

    const r = await fetch(URL_BASE + "/rest/v1/rpc/pc_registro_web_guardar", {
      method: "POST",
      headers: { apikey: LLAVE, Authorization: "Bearer " + LLAVE, "Content-Type": "application/json" },
      body: JSON.stringify({
        p_envio: envio, p_ip: await huella("ip:" + ip),
        p_tel: await huella("tel:" + telefono.replace(/\D/g, "").slice(-10)), p_mascotas: fichas,
      }),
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
