// Validacion del formulario web de ingreso. Sin dependencias: corre igual en Deno
// (Edge Function) y en Node (.github/scripts/registro-check.js). Es .mjs y no .ts para eso.
//
// Todo lo que llega aqui lo escribio alguien desde internet. Se acepta SOLO lo que esta
// en las listas y se limpia lo demas, porque despues lo abre el personal en el panel.

import { GRUPOS, PRODUCTOS, SERVICIOS, nombreProducto, sirvePara } from "./catalogo.mjs";

// Mismas listas que `registro/index.html` (registro-check.js falla si se separan). Los
// servicios y productos estan en catalogo.mjs.
export const CONDUCTA = [
  "Se pone nervioso con el secador", "Puede morder si le tocan las patas", "No se lleva bien con otros perros",
  "Necesita bozal con extraños", "Se orina cuando se emociona o se asusta", "Prefiere que lo atiendan en el suelo",
];
export const CONOCIO = ["Instagram", "Google", "TikTok", "Recomendación de un amigo/familiar", "Pasé por el local", "Ya soy cliente", "Otro"];
export const VACUNAS = ["Sí, todas al día", "Pendientes", "No", "No sé"];
// Los valores exactos que usa el CRM (TAMANO_OPTS).
export const TAMANOS = {
  pequeno: "Pequeño (< 10 kg)", mediano: "Mediano (10–25 kg)", grande: "Grande (> 25 kg)",
};
const ESPECIES = ["Perro", "Gato", "Conejo", "Otro"];
export const MAX_MASCOTAS = 10;

export class ErrorRegistro extends Error {}
const falla = (m) => { throw new ErrorRegistro(m); };

// Estas marcas mandan en la bandeja de inscripciones del panel: si un cliente las
// escribiera, su registro apareceria como ya atendido y nadie lo veria.
const MARCAS = /guardado en crm:?|notificaci[oó]n archivada|nos conoci[oó]|auto-creado desde venta/gi;

/** Texto libre: sin etiquetas, sin separadores de notas, sin formulas de Excel. */
export function limpiar(v, max) {
  return String(v ?? "").normalize("NFC")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, " ")
    .replace(/[<>`{}\\]/g, "").replace(/\|/g, "/").replace(/"/g, "'").replace(MARCAS, "")
    .replace(/\s+/g, " ").trim().replace(/^[=+\-@\s]+/, "").slice(0, max).trim();
}
/** Nombres: letras, numeros y poco mas. */
export function limpiarNombre(v, max) {
  return limpiar(v, 200).replace(/[^\p{L}\p{M}\p{N} .'’\-&]/gu, " ").replace(/\s+/g, " ").trim().slice(0, max).trim();
}
const una = (v, lista) => { const t = String(v ?? ""); return lista.includes(t) ? t : ""; };
const varias = (v, lista) => Array.isArray(v) ? lista.filter((x) => v.includes(x)) : [];

export function limpiarTelefono(v) {
  const t = String(v ?? "").trim(), d = t.replace(/\D/g, "");
  const n = d.length === 11 && d[0] === "1" ? d.slice(1) : d;
  if (n.length === 10 && /^[2-9]/.test(n) && !(t.startsWith("+") && d[0] !== "1")) {
    if (/^(\d)\1{9}$/.test(n)) falla("Revisa el número de WhatsApp.");
    return n.slice(0, 3) + "-" + n.slice(3, 6) + "-" + n.slice(6);
  }
  if (t.startsWith("+") && d.length >= 8 && d.length <= 15) return "+" + d;
  return falla("Revisa el número de WhatsApp: son 10 dígitos, por ejemplo 809-555-1234.");
}

// Apellido del tutor en el nombre de la mascota: misma regla que form-intake (20 dic
// 2026). Hay muchas "Luna": sin apellido no se distinguen en el CRM.
const PARTICULAS = new Set(["de", "del", "la", "las", "los", "y", "da", "di"]);
const sinTilde = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const capital = (w) => PARTICULAS.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
function apellidosTutor(tutor) {
  const p = tutor.split(/\s+/).filter((w) => /[a-zA-Z\u00C0-\u017F]/.test(w));
  if (p.length < 2) return [];
  let i = p.length - (p.length >= 3 ? 2 : 1);
  if (PARTICULAS.has(p[i].toLowerCase()) && p.length - i < 2) i = p.length - 1;
  while (i > 1 && PARTICULAS.has(p[i - 1].toLowerCase())) i--;
  return p.slice(i).map(capital);
}
export function mascotaConApellido(mascota, tutor) {
  const ap = apellidosTutor(tutor);
  if (!ap.length) return mascota;
  const ya = ap.some((a) => !PARTICULAS.has(a.toLowerCase()) && sinTilde(mascota).split(" ").includes(sinTilde(a)));
  return ya ? mascota : mascota + " " + ap.join(" ");
}

/** "2 meses" -> fecha aproximada. Los meses son de calendario (31 mar - 1 mes = 28 feb). */
export function fechaDesdeEdad(n, unidad, hoy) {
  const [y, m, d] = hoy.split("-").map(Number);
  const iso = (f) => f.toISOString().slice(0, 10);
  if (unidad === "semanas") return iso(new Date(Date.UTC(y, m - 1, d - n * 7)));
  const total = y * 12 + (m - 1) - (unidad === "años" ? n * 12 : n);
  const yy = Math.floor(total / 12), mm = total - yy * 12;
  return iso(new Date(Date.UTC(yy, mm, Math.min(d, new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate()))));
}
function nacimiento(e, hoy) {
  if (e?.modo === "fecha") {
    const f = String(e.fecha ?? "");
    const ok = /^\d{4}-\d{2}-\d{2}$/.test(f) && !isNaN(Date.parse(f + "T00:00:00Z")) &&
      new Date(f + "T00:00:00Z").toISOString().slice(0, 10) === f;
    if (!ok || f > hoy || f < fechaDesdeEdad(40, "años", hoy)) falla("Revisa la fecha de nacimiento.");
    return { fecha: f, nota: "" };
  }
  if (e?.modo === "edad") {
    const n = Number(e.n), u = una(e.unidad, ["semanas", "meses", "años"]);
    if (!u || !Number.isInteger(n) || n < 1 || n > (u === "años" ? 40 : 60)) falla("Revisa la edad.");
    const uno = { semanas: "semana", meses: "mes", "años": "año" };
    return { fecha: fechaDesdeEdad(n, u, hoy), nota: "Edad aproximada: " + n + " " + (n === 1 ? uno[u] : u) };
  }
  return { fecha: "", nota: "Edad: no sabe" };
}

/** Del envio de la pagina a una ficha del CRM por mascota. Lanza ErrorRegistro con el
 *  mensaje que se le muestra al cliente. */
export function prepararRegistro(entrada, hoy) {
  const d = entrada?.dueno ?? {};
  const dueno = limpiarNombre(d.nombre, 80);
  if (dueno.replace(/[^\p{L}]/gu, "").length < 3 || !dueno.includes(" ")) falla("Escribe tu nombre y apellido.");
  const telefono = limpiarTelefono(d.telefono);
  const email = String(d.email ?? "").trim().toLowerCase().slice(0, 120);
  if (email && !/^[a-z0-9._%+\-]+@[a-z0-9\-]+(\.[a-z0-9\-]+)+$/.test(email)) falla("Revisa el correo electrónico.");
  if (entrada?.acepta !== true) falla("Falta aceptar los términos de servicio.");
  const fotos = una(entrada?.fotos, ["si", "no"]) || falla("Dinos si autorizas fotos de tus mascotas.");
  const mascotas = Array.isArray(entrada?.mascotas) ? entrada.mascotas : [];
  if (!mascotas.length) falla("Agrega al menos una mascota.");
  if (mascotas.length > MAX_MASCOTAS) falla("Puedes registrar hasta " + MAX_MASCOTAS + " mascotas por envío.");

  const comunes = { nombrepropietario: dueno, telefono };
  if (email) comunes.email = email;
  const direccion = limpiar(d.direccion, 160); if (direccion) comunes.direccion = direccion;
  const conocio = una(d.conocio, CONOCIO) || "Formulario web";
  const emergencia = limpiar(d.emergencia, 100) || falla("Falta el contacto de emergencia.");

  const vistos = new Set();
  const fichas = mascotas.map((m) => {
    const corto = limpiarNombre(m?.nombre, 40);
    if (!/\p{L}/u.test(corto)) falla("Falta el nombre de una mascota.");
    if (vistos.has(sinTilde(corto))) falla("Hay dos mascotas con el nombre " + corto + ". Ponles algo que las distinga.");
    vistos.add(sinTilde(corto));
    const especie = una(m.especie, ESPECIES) || falla("Dinos qué animal es " + corto + ".");
    const sexo = una(m.sexo, ["Macho", "Hembra"]) || falla("Dinos si " + corto + " es macho o hembra.");
    const tamano = especie === "Perro" ? (TAMANOS[String(m.tamano)] || falla("Elige el tamaño de " + corto + "."))
      : especie === "Otro" ? "" : TAMANOS.pequeno;
    const nac = nacimiento(m.edad, hoy);
    const peso = Number(String(m.peso ?? "").replace(",", ".")), libras = peso > 0 && peso < 400 ? peso : 0;
    // Solo lo que sirve para ESE animal: un antipulgas de perro nunca queda en la ficha de un gato.
    const para = (x) => sirvePara(x, especie, especie === "Perro" ? String(m.tamano) : "");
    const servicios = SERVICIOS.filter((s) => para(s) && Array.isArray(m.servicios) && m.servicios.includes(s.n));
    const productos = PRODUCTOS.filter((x) => para(x) && Array.isArray(m.productos) && m.productos.includes(x.id));
    const ninguno = Object.keys(GRUPOS).filter((g) => Array.isArray(m.ninguno) && m.ninguno.includes(g) &&
      !(g === "productos" ? productos.length : servicios.some((s) => s.g === g)));
    const conducta = varias(m.conducta, CONDUCTA);
    const raza = limpiarNombre(m.raza, 60);
    const ester = una(m.esterilizado, ["si", "no", "nose"]);
    const vacunas = una(m.vacunas, VACUNAS);
    const obs = [conducta.join(", "), limpiar(m.observaciones, 300)].filter(Boolean).join(". ");

    const f = { ...comunes, nombre_corto: corto, nombremascota: mascotaConApellido(corto, dueno), especie, sexo };
    if (raza) f.raza = raza;
    if (tamano) f.tamano = tamano;
    if (nac.fecha) f.fechanacimiento = nac.fecha;
    if (ester === "si") f.esterilizado = true;
    for (const [k, max] of [["color", 80], ["alergias", 200], ["medicamentos", 200], ["condiciones", 200], ["veterinarioexterno", 120]]) {
      const t = limpiar(m[k], max); if (t) f[k] = t;
    }
    // Lo que no tiene columna propia va a notas, con el formato que ya lee la bandeja de
    // inscripciones ("Nos conocio por:", "Servicio:").
    const partes = [
      servicios.length && "Servicio: " + servicios.map((s) => s.n).join(", "),
      productos.length && "Productos: " + productos.map((x) => nombreProducto(x, libras)).join(", "),
      ninguno.length && "No le interesa: " + ninguno.map((g) => GRUPOS[g].toLowerCase()).join(", "),
      libras && "Peso: " + Math.round(libras * 10) / 10 + " lb",
      vacunas && "Vacunas: " + vacunas,
      nac.nota, ester === "nose" && "Esterilizado: no sabe",
      "Emergencia: " + emergencia,
      obs && "Obs: " + obs,
      fotos === "no" && "NO autoriza fotos en redes",
    ].filter(Boolean);
    f.notas = ["Nos conocio por: " + conocio, ...partes, "Formulario web, términos aceptados " + hoy].join(" | ");
    f.resumen = partes.join(" / ").slice(0, 1200);
    return f;
  });
  return { telefono, fichas };
}
