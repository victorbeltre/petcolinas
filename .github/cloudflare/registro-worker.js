// Sirve la pagina publica de ingreso en https://petcolinas-registro.pages.dev (proyecto de
// Cloudflare Pages "petcolinas-registro"). Entrega SOLO los archivos de `registro/` de UN commit
// fijo: un cambio en main no se publica solo. Los guarda en KV la primera vez que se piden.
// Para publicar una version nueva: cambiar VERSION por el commit y volver a subir este archivo.
const VERSION = "8f75cddaa732f70a5206f85eb066df2d5b003f94";
const BUENA = "petcolinas-registro.pages.dev";
const TIPOS = { html: "text/html; charset=utf-8", png: "image/png", jpg: "image/jpeg", svg: "image/svg+xml", woff2: "font/woff2" };
const FIJOS = { "X-Frame-Options": "DENY", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex",
  "Content-Security-Policy": "frame-ancestors 'none'", "Permissions-Policy": "geolocation=(), microphone=()" };
export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url);
    if (u.hostname !== BUENA) return Response.redirect("https://" + BUENA + "/", 302);
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("", { status: 405, headers: FIJOS });
    let a = u.pathname.slice(1);
    if (a.startsWith("img/")) { if (!/^img\/[a-z0-9-]+\.(jpg|svg)$/.test(a)) return new Response("", { status: 404, headers: FIJOS }); }
    else if (a !== "logo.png" && a !== "nunito.woff2") { if (a) return Response.redirect("https://" + BUENA + "/", 302); a = "index.html"; }
    const h = { ...FIJOS, "Content-Type": TIPOS[a.split(".").pop()], ETag: '"' + VERSION.slice(0, 12) + '"', "Cache-Control": a === "index.html" ? "no-cache" : "public, max-age=86400" };
    if (req.headers.get("If-None-Match") === h.ETag) return new Response(null, { status: 304, headers: h });
    const k = VERSION + "/" + a;
    let b = await env.ARCHIVOS.get(k, { type: "arrayBuffer", cacheTtl: 86400 });
    if (!b) {
      const r = await fetch("https://raw.githubusercontent.com/victorbeltre/petcolinas/" + VERSION + "/registro/" + a);
      if (!r.ok) return new Response(r.status === 404 ? "" : "Intenta otra vez en un minuto.", { status: r.status === 404 ? 404 : 503, headers: { ...FIJOS, "Content-Type": "text/plain; charset=utf-8" } });
      b = await r.arrayBuffer();
      ctx.waitUntil(env.ARCHIVOS.put(k, b));
    }
    return new Response(req.method === "HEAD" ? null : b, { headers: h });
  },
};
