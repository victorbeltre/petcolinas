// Worker `petcolinas-respaldo` (Cloudflare, plan gratis).
// Cada madrugada (3:30 AM de Santo Domingo) pide una copia a la funcion `respaldo` de Supabase y la
// guarda en KV. No usa un disparador de hora (los 5 gratis de la cuenta ya estan ocupados): usa la
// alarma de un Durable Object, que se vuelve a poner sola. No tiene ninguna direccion que entregue datos.
//
// KV:  base/AAAA-MM-DD.json.gz   35 dias   |  mes/AAAA-MM.json.gz  13 meses
//      archivo/<cubo>/<ruta>@<version>     no se borran solos  |  estado  (ultima copia y ultimo fallo)
import { DurableObject } from "cloudflare:workers";

const DIA = 86400, HORA_UTC = 7, MINUTO = 30, LOTE = 20;
const proxima = (ahora) => {
  const d = new Date(ahora); d.setUTCHours(HORA_UTC, MINUTO, 0, 0);
  if (d.getTime() <= ahora + 60000) d.setUTCDate(d.getUTCDate() + 1);
  return d.getTime();
};
const fechaRD = (ms) => new Date(ms - 4 * 3600000).toISOString().slice(0, 10);

export class Reloj extends DurableObject {
  async encender() {
    const a = await this.ctx.storage.getAlarm();
    if (a === null) { await this.ctx.storage.put("fase", "base"); await this.ctx.storage.setAlarm(Date.now() + 1000); }
    return a === null ? "encendido" : "ya estaba";
  }
  pedir(q, op = {}) {
    return fetch(`${this.env.ORIGEN}/functions/v1/respaldo?${q}`, { ...op, headers: { "x-respaldo": this.env.LLAVE_RESPALDO }, signal: AbortSignal.timeout(140000) });
  }
  async anotar(cambio) {
    const e = (await this.env.COPIAS.get("estado", "json")) ?? {};
    await this.env.COPIAS.put("estado", JSON.stringify({ ...e, ...cambio }));
  }
  async alarm() {
    const s = this.ctx.storage, ahora = Date.now();
    // Primero se asegura la noche siguiente: si algo revienta, el reloj no se apaga.
    await s.setAlarm(proxima(ahora));
    const fase = (await s.get("fase")) ?? "base", intento = (await s.get("intento")) ?? 0;
    try {
      if (fase === "base") {
        const r = await this.pedir("que=base");
        const filas = Number(r.headers.get("x-filas")), tablas = Number(r.headers.get("x-tablas"));
        if (!r.ok || !(filas > 0) || !(tablas > 50)) { await r.body?.cancel(); throw new Error(`base ${r.status} filas ${filas}`); }
        const cuerpo = await r.arrayBuffer();
        const b = new Uint8Array(cuerpo, 0, 2);
        if (cuerpo.byteLength < 100000 || b[0] !== 0x1f || b[1] !== 0x8b) throw new Error("copia incompleta");
        const f = fechaRD(ahora), meta = { metadata: { filas, tablas, bytes: cuerpo.byteLength, hecha: new Date(ahora).toISOString() } };
        await this.env.COPIAS.put(`base/${f}.json.gz`, cuerpo, { ...meta, expirationTtl: 35 * DIA });
        if ((await s.get("mes")) !== f.slice(0, 7)) {
          await this.env.COPIAS.put(`mes/${f.slice(0, 7)}.json.gz`, cuerpo, { ...meta, expirationTtl: 400 * DIA });
          await s.put("mes", f.slice(0, 7));
        }
        await s.put({ fase: "archivos", intento: 0 });
        await this.anotar({ ultima: new Date(ahora).toISOString(), filas, tablas, bytes: cuerpo.byteLength });
        await s.setAlarm(Date.now() + 2000);
        return;
      }
      const l = await this.pedir("que=lista");
      if (!l.ok) throw new Error(`lista ${l.status}`);
      const todos = await l.json(), hechos = await s.list({ prefix: "a:" });
      const faltan = todos.filter((x) => hechos.get(`a:${x.c}/${x.r}`) !== x.u);
      for (const x of faltan.slice(0, LOTE)) {
        const r = await this.pedir(`que=archivo&cubo=${encodeURIComponent(x.c)}&ruta=${encodeURIComponent(x.r)}`);
        if (!r.ok) { await r.body?.cancel(); throw new Error(`archivo ${r.status}`); }
        const c = await r.arrayBuffer();
        if (x.b && c.byteLength !== x.b) throw new Error("archivo incompleto");
        await this.env.COPIAS.put(`archivo/${x.c}/${x.r}@${x.u}`, c, { metadata: { bytes: c.byteLength, tipo: r.headers.get("content-type") } });
        await s.put(`a:${x.c}/${x.r}`, x.u);
      }
      const quedan = Math.max(0, faltan.length - LOTE);
      if (quedan) { await s.put("intento", 0); await s.setAlarm(Date.now() + 5000); return; }
      await s.put({ fase: "base", intento: 0 });
      await this.anotar({ archivos: todos.length, completa: new Date().toISOString(), fallo: null });
    } catch (e) {
      const n = intento + 1;
      await this.anotar({ fallo: { cuando: new Date(ahora).toISOString(), que: String(e.message).slice(0, 120), intento: n } }).catch(() => {});
      if (n < 4) { await s.put("intento", n); await s.setAlarm(Date.now() + 30 * 60000); return; }
      await s.put({ fase: "base", intento: 0 });
      await this.pedir("que=aviso", { method: "POST" }).then((r) => r.body?.cancel()).catch(() => {});
    }
  }
}

export default {
  // Visitar la direccion solo asegura que el reloj este encendido. Nunca entrega datos.
  async fetch(req, env) {
    if (new URL(req.url).pathname !== "/encender") return new Response("", { status: 404 });
    return new Response(await env.RELOJ.get(env.RELOJ.idFromName("unico")).encender());
  },
};
