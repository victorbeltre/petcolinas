// COPIA DE PRUEBA del software de PetColinas en Cloudflare (Victor, 30 dic 2026: "clonar el software y
// pasarlo a Cloudflare para probar a ver si lo mudamos", con los datos reales).
// Proyecto de Cloudflare Pages "petcolinas-app" -> https://petcolinas-app.pages.dev
//
// - Entrega la MISMA app que GitHub Pages, sin cambiarle un byte: solo le agrega al final (LETRERO) la franja que dice
//   que es la copia. Usa la misma base de Supabase y pide el mismo usuario y clave. No abre nada nuevo.
// - Se actualiza SOLA: mira el version.txt de la app publicada (cada minuto como mucho) y, si cambio, trae la nueva.
//   Asi la copia nunca se queda con una version vieja escribiendo en los datos reales.
// - Guarda cada version en KV: si GitHub se cae, la copia sigue abriendo con la ultima buena.
// - Solo salen los archivos de TIPOS. CLAUDE.md, docs/, supabase/ y lo demas del repo NO se ven aqui.
// Para subir un cambio de este archivo hay que desplegar el worker otra vez (API de Cloudflare). No esta enlazado a GitHub.
const ORIGEN = "https://victorbeltre.github.io/petcolinas/";
const BUENA = "petcolinas-app.pages.dev";
const TIPOS = { "index.html": "text/html; charset=utf-8", "logo.png": "image/png", "portada-app.jpg": "image/jpeg", "receta-plantilla.jpg": "image/jpeg" };
// Sin Content-Security-Policy a proposito: los PDF y hojas que la app abre (blob:) la heredarian.
const FIJOS = { "X-Robots-Tag": "noindex, nofollow, noarchive", "X-Frame-Options": "DENY", "X-Content-Type-Options": "nosniff" };
const SELLO = /^\d{4}-\d\d-\d\d \d\d:\d\dZ$/;
const LETRERO = [
  "", "<style>",
  "#pc-copia { position: fixed; left: 0; right: 0; bottom: 0; height: 20px; z-index: 99990; pointer-events: none; text-align: center;",
  "  font: 600 11px/20px Inter, system-ui, sans-serif; color: #5c3d00; background: #ffe9b8; white-space: nowrap; overflow: hidden; }",
  "body { padding-bottom: 20px; } .pc-menu { bottom: 20px !important; }",
  "@media print { #pc-copia { display: none; } body { padding-bottom: 0; } }",
  "</style>",
  "<div id='pc-copia' role='note'>Copia de prueba en Cloudflare \u00b7 los datos son reales</div>",
  "<script>document.title = 'COPIA \u00b7 ' + document.title;</script>", "",
].join("\n");
let mem = { hasta: 0, v: "", archivos: {} };   // memoria de este servidor: evita releer KV en cada visita

async function traer(v, a) {
  const r = await fetch(ORIGEN + a + "?v=" + encodeURIComponent(v), { signal: AbortSignal.timeout(15000) });
  if (!r.ok) return null;
  const b = new Uint8Array(await r.arrayBuffer());
  if (a !== "index.html") return b.length > 1000 ? b : null;
  // Tiene que ser la app completa y de ESA version (GitHub puede tardar en repartir una publicacion).
  const d = new TextDecoder();
  if (b.length < 1e6 || !d.decode(b.subarray(0, 120000)).includes('const PC_BUILD = "' + v + '";') || !d.decode(b.subarray(-200)).includes("</html>")) return null;
  const l = new TextEncoder().encode(LETRERO), t = new Uint8Array(b.length + l.length);
  t.set(b); t.set(l, b.length);
  return t;
}
// La version que se esta entregando: la publicada en GitHub si ya se pudo traer entera; si no, la ultima buena.
async function vigente(env) {
  if (mem.v && Date.now() < mem.hasta) return mem.v;
  let v = "";
  try {
    const r = await fetch(ORIGEN + "version.txt?cb=" + Math.floor(Date.now() / 60000), { signal: AbortSignal.timeout(5000) });
    if (r.ok) v = (await r.text()).trim();
  } catch {}
  const ultima = await env.ARCHIVOS.get("ultima");
  if (!SELLO.test(v)) v = ultima || "";
  if (v && v !== ultima && v !== mem.v) {
    const b = await traer(v, "index.html").catch(() => null);
    if (b) {
      mem = { hasta: 0, v, archivos: { "index.html": b } };
      try { await env.ARCHIVOS.put(v + "/index.html", b); await env.ARCHIVOS.put("ultima", v); } catch {}
    } else v = ultima || "";
  }
  if (v !== mem.v) mem = { hasta: 0, v, archivos: {} };
  mem.hasta = Date.now() + 60000;
  return v;
}
async function archivo(v, a, env, ctx) {
  if (mem.v === v && mem.archivos[a]) return mem.archivos[a];
  let b = await env.ARCHIVOS.get(v + "/" + a, { type: "arrayBuffer" });
  if (!b) {
    b = await traer(v, a).catch(() => null);
    if (b) ctx.waitUntil(env.ARCHIVOS.put(v + "/" + a, b).catch(() => {}));
  }
  if (b && mem.v === v) mem.archivos[a] = b;
  return b;
}
export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url);
    if (u.hostname !== BUENA) return Response.redirect("https://" + BUENA + "/", 302);
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("", { status: 405, headers: FIJOS });
    const a = u.pathname.slice(1) || "index.html";
    const cabeza = req.method === "HEAD";
    if (a !== "version.txt" && !Object.hasOwn(TIPOS, a))
      return a.includes(".") ? new Response("", { status: 404, headers: FIJOS }) : Response.redirect("https://" + BUENA + "/", 302);
    const v = await vigente(env);
    const b = !v ? null : a === "version.txt" ? v + "\n" : await archivo(v, a, env, ctx);
    if (!b) return new Response("La copia no esta disponible en este momento. Intenta otra vez en un minuto.", { status: 503, headers: { ...FIJOS, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
    if (a === "version.txt") return new Response(cabeza ? null : b, { headers: { ...FIJOS, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
    const marca = v.replace(/\D/g, "");
    const h = { ...FIJOS, "Content-Type": TIPOS[a], ETag: '"' + marca + '"', "Cache-Control": a === "index.html" ? "no-cache" : "public, max-age=3600" };
    if ((req.headers.get("If-None-Match") || "").includes(marca)) return new Response(null, { status: 304, headers: h });
    return new Response(cabeza ? null : b, { headers: h });
  },
};
