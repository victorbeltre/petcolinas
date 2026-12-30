// Lo que el cliente puede escoger en el formulario web de ingreso: servicios y productos.
//
// Aqui NO hay precios. Los precios salen vivos del software cada vez que se abre la pagina
// (pc_registro_web_precios): servicios de pc_tarifas (el mismo numero que "neto" en
// pc_precios_items) y productos de pc_inventario.precioventa. Tal cual, sin sumar ITBIS
// (regla de Victor). Lo que no tiene precio sale como "Precio al confirmar"; un producto sin
// existencia o en 0 no sale.
//
// Un producto nuevo del inventario NO aparece solo: hay que ponerlo en PRODUCTOS. Es a
// proposito: asi un medicamento de receta nunca llega a la pagina por accidente.

import { DESCRIPCIONES } from "./descripciones.mjs";

export const GRUPOS = { peluqueria: "Baño y peluquería", veterinaria: "Veterinaria", productos: "Farmacia y tienda" };

// t = tarifa(s) de pc_tarifas. Un texto: precio unico. Una lista: "desde" la mas barata.
// {perro, gato}: depende del animal. {pequeno, mediano, grande}: depende del tamaño.
// La peluqueria de GATO no tiene tarifa propia en el software: sale sin precio.
const V = (perro, gato = perro) => ({ perro, gato });
export const SERVICIOS = [
  { n: "Baño", g: "peluqueria", i: "s-bano.jpg", t: V({ pequeno: "g2", mediano: "g3", grande: "g4" }, null), nota: "Según su tamaño" },
  { n: "Corte completo", g: "peluqueria", i: "s-corte.jpg", para: ["Perro", "Gato"], t: V("g6", null), nota: "El baño va aparte" },
  { n: "Corte higiénico", g: "peluqueria", i: "s-higienico.jpg", para: ["Perro", "Gato"], t: V("g5", null) },
  { n: "Uñas y pulido", g: "peluqueria", i: "d-unas.svg", t: V("g15", null) },
  { n: "Desenrede", g: "peluqueria", i: "d-desenrede.svg", para: ["Perro", "Gato"], t: V(["g11", "g1793998264114"], null) },
  { n: "Deslanado", g: "peluqueria", i: "d-deslanado.svg", para: ["Perro", "Gato"], t: V("g1786216978895", null), nota: "Para salvar el pelaje" },
  { n: "Baño medicado", g: "peluqueria", i: "d-medicado.svg", para: ["Perro", "Gato"], t: V("g7", null) },
  { n: "Consulta veterinaria", g: "veterinaria", i: "s-consulta.jpg", t: V("v1") },
  { n: "Vacunas", g: "veterinaria", i: "s-vacunas.jpg", para: ["Perro", "Gato"], t: V(["v3", "v18", "v4", "v5", "v6"], ["v8", "v9", "v4"]), nota: "Precio de cada una" },
  { n: "Desparasitación", g: "veterinaria", i: "d-desparasitacion.svg", t: V(["v7", "v13", "v15", "v19"]), nota: "Según su peso" },
  { n: "Análisis de laboratorio", g: "veterinaria", i: "d-laboratorio.svg", t: V(["v27", "v28", "v1793997497150", "v1793997509798"]), nota: "Sangre, heces, piel u oído" },
  { n: "Ecografía", g: "veterinaria", i: "d-ecografia.svg", t: V("v1796150000000") },
  { n: "Cura de heridas", g: "veterinaria", i: "d-heridas.svg", t: V(["v1793998021261", "v1793998035445"]) },
];

export const SECCIONES = { pulgas: "Antipulgas y desparasitantes", alimento: "Alimento", salud: "Vitaminas, piel y oídos", higiene: "Higiene", accesorio: "Accesorios" };
// v = presentaciones [codigo del inventario, etiqueta, kg minimo, kg maximo]. Con rango de kg,
// el servidor y la pagina escogen la que le toca por su peso.
// para: OBLIGATORIO y estricto. Un antipulgas de perro puede matar a un gato o a un conejo.
const P = ["Perro"], G = ["Gato"], PG = ["Perro", "Gato"];
export const PRODUCTOS = [
  { id: "nexgard", n: "NexGard Spectra", s: "pulgas", i: "p-nexgard-spectra.jpg", para: P, nota: "Por dentro y por fuera, 35 días", v: [["MED-00022", "2 a 3.5 kg", 2, 3.55], ["MED-00155", "3.6 a 7.5 kg", 3.55, 7.55], ["MED-00023", "3.6 a 7.5 kg", 3.55, 7.55], ["MED-00020", "7.6 a 15 kg", 7.55, 15.05], ["MED-00019", "15.1 a 30 kg", 15.05, 30.05], ["MED-00021", "30.1 a 60 kg", 30.05, 60]] },
  { id: "ferox", n: "Ferox", s: "pulgas", i: "p-ferox.jpg", para: P, nota: "Pulgas y garrapatas, 3 meses", v: [["MED-00003", "2 a 4.5 kg", 2, 4.5], ["MED-00010", "4.5 a 10 kg", 4.5, 10], ["MED-00032", "10 a 20 kg", 10, 20], ["MED-00153", "20 a 40 kg", 20, 40]] },
  { id: "adams-spot", n: "Adams Plus pipeta", s: "pulgas", i: "p-adams-spot.jpg", para: P, nota: "Pulgas y garrapatas", v: [["APA 009", "5 a 14 lb", 2.27, 6.6], ["APA 007", "15 a 30 lb", 6.6, 13.61]] },
  { id: "adams-collar", n: "Adams Plus collar", s: "pulgas", i: "p-adams-collar.jpg", para: P, tam: ["grande"], nota: "Antipulgas, perro grande", v: [["APA 001", ""]] },
  { id: "garrapaticida", n: "Healthy Pet spray", s: "pulgas", i: "p-healthypet-garrapaticida.jpg", para: P, nota: "Garrapaticida, 6 oz", v: [["HIG-00050", ""]] },
  { id: "feline", n: "Feline Full Spot", s: "pulgas", i: "p-feline-full.jpg", para: G, nota: "Pipeta, gatos de más de 5 kg", v: [["MED-00024", "más de 5 kg", 5, 20]] },

  { id: "zig-salmon", n: "Zignature Salmón", s: "alimento", i: "p-zig-salmon.jpg", para: P, nota: "4 lb", v: [["ALI-00064", ""]] },
  { id: "zig-canguro", n: "Zignature Canguro", s: "alimento", i: "p-zig-kangaroo.jpg", para: P, nota: "4 lb", v: [["ALI-00071", ""]] },
  { id: "zig-venado", n: "Zignature Venado", s: "alimento", i: "p-zig-venado.jpg", para: P, nota: "4 lb", v: [["ALI-00072", ""]] },
  { id: "poema-cachorro", n: "Poema Cachorro salmón", s: "alimento", i: "p-poema-cachorro.jpg", para: P, nota: "3 kg", v: [["ALI-00066", ""]] },
  { id: "salmon-adulto", n: "Alimento adulto salmón", s: "alimento", i: "d-alimento.svg", para: P, nota: "3 kg", v: [["ALI-00065", ""]] },
  { id: "proomega-adulto", n: "Pro Omega Adulto", s: "alimento", i: "p-proomega-adulto.jpg", para: P, nota: "Raza pequeña, 3 kg", v: [["ALI-00127", ""]] },
  { id: "proomega-cachorro", n: "Pro Omega Cachorro", s: "alimento", i: "p-proomega-cachorro.jpg", para: P, nota: "Raza pequeña, 3 kg", v: [["ALI-00128", ""]] },
  { id: "daldog", n: "Daldog Adulto", s: "alimento", i: "p-daldog-adulto.jpg", para: P, nota: "Raza pequeña, 3 kg", v: [["ALI-00129", ""]] },
  { id: "nupec", n: "Nupec Adulto", s: "alimento", i: "p-nupec-adulto.jpg", para: P, nota: "2 kg", v: [["ALI-00075", ""]] },
  { id: "dalcat", n: "Dalcat Mix", s: "alimento", i: "p-dalcat-mix.jpg", para: G, nota: "1 kg", v: [["ALI-00109", ""]] },

  { id: "bonavit", n: "Bonavit", s: "salud", i: "p-bonavit.jpg", para: PG, nota: "Vitaminas, 250 ml", v: [["MED-00070", ""]] },
  { id: "hemovit", n: "Hemovit B-12", s: "salud", i: "p-hemovit.jpg", para: PG, nota: "Vitaminas, 60 ml", v: [["MED-00012", ""]] },
  { id: "potenza", n: "Potenza", s: "salud", i: "p-potenza.jpg", para: PG, nota: "Suplemento energético", v: [["MED-00028", ""]] },
  { id: "shedx", n: "Shed-X suplemento", s: "salud", i: "p-shedx.jpg", para: P, nota: "Para la caída del pelo", v: [["MED-00125", "8 oz"], ["MED-00027", "16 oz"]] },
  { id: "petcalm", n: "Pet Calm", s: "salud", i: "p-petcalm.jpg", para: P, nota: "Calmante, 60 masticables", v: [["MED-00130", ""]] },
  { id: "epiotic", n: "Epiotic", s: "salud", i: "p-epiotic.jpg", para: PG, nota: "Limpieza de oídos, 100 ml", v: [["MED-00033", ""]] },
  { id: "fitovete", n: "Fitovete", s: "salud", i: "p-fitovete.jpg", para: PG, nota: "Para heridas, 15 g", v: [["MED-00042", "crema"], ["MED-00041", "gel"]] },
  { id: "calox", n: "Crema cicatrizante Calox", s: "salud", i: "p-calox-crema.jpg", para: PG, nota: "15 g", v: [["MED-00069", ""]] },
  { id: "ciclorac", n: "Ciclorac", s: "salud", i: "p-ciclorac.jpg", para: PG, nota: "Piel y heridas, 120 ml", v: [["MED-00025", ""]] },

  { id: "allermyl", n: "Allermyl shampoo", s: "higiene", i: "p-allermyl.jpg", para: P, nota: "Dermatológico", v: [["HIG-00111", ""], ["HIG-00057", ""]] },
  { id: "shampoo-medicado", n: "Shampoo medicado", s: "higiene", i: "p-antiseptic-shampoo.jpg", para: PG, nota: "Antiséptico y antihongos", v: [["HIG-00058", ""]] },
  { id: "menforsan", n: "Menforsan shampoo", s: "higiene", i: "p-menforsan-shampoo.jpg", para: P, nota: "Elimina olores, 300 ml", v: [["MED-00055", ""]] },
  { id: "menforsan-colonia", n: "Colonia Baby Dog", s: "higiene", i: "p-menforsan-colonia.jpg", para: P, nota: "Menforsan", v: [["HIG-00137", ""], ["HIG-00062", ""]] },
  { id: "healthypet-colonia", n: "Colonia Healthy Pet", s: "higiene", i: "p-healthypet-colonia.jpg", para: PG, nota: "4 oz", v: [["HIG-00061", ""]] },
  { id: "lulu", n: "Lulú shampoo", s: "higiene", i: "d-botella.svg", para: PG, nota: "Con acondicionador", v: [["HIG-00168", ""]] },
  { id: "lulu-colonia", n: "Colonia Lulú", s: "higiene", i: "d-botella.svg", para: PG, nota: "4 oz", v: [["HIG-00060", ""]] },
  { id: "tropiclean", n: "TropiClean spray", s: "higiene", i: "p-tropiclean-spray.jpg", para: PG, nota: "Desodorante, 8 oz", v: [["HIG-00052", ""]] },
  { id: "luminoble", n: "Toallitas limpiadoras", s: "higiene", i: "p-luminoble.jpg", para: PG, nota: "Luminoble, 100 unidades", v: [["HIG-00063", ""]] },
  { id: "dogit-ojos", n: "Toallitas para ojos", s: "higiene", i: "p-dogit-toallitas.jpg", para: PG, nota: "Dogit, 70 unidades", v: [["HIG-00158", ""]] },
  { id: "patas", n: "Limpiador de patas", s: "higiene", i: "p-ferplast-paw.jpg", para: P, nota: "Ferplast", v: [["HIG-00118", ""]] },
  { id: "dientes", n: "Cepillo de dientes", s: "higiene", i: "p-ferplast-cepillo.jpg", para: P, nota: "Ferplast, doble", v: [["HIG-00084", ""]] },
  { id: "peine", n: "Peine", s: "higiene", i: "d-peine.svg", para: PG, v: [["HIG-00087", ""]] },
  { id: "weewee", n: "Wee-Wee", s: "higiene", i: "p-weewee.jpg", para: P, nota: "Le enseña dónde orinar", v: [["HIG-00059", ""]] },
  { id: "pads", n: "Alfombras de entrenamiento", s: "higiene", i: "d-pads.svg", para: P, v: [["HIG-00079", "30 unidades"], ["HIG-00080", "50 unidades"]] },
  { id: "grama", n: "Grama artificial", s: "higiene", i: "d-grama.svg", para: P, nota: "Baño para perro", v: [["HIG-00076", ""]] },
  { id: "arenera", n: "Bandeja sanitaria", s: "higiene", i: "d-arenera.svg", para: G, nota: "59 x 40 x 28 cm", v: [["HIG-00077", ""]] },

  { id: "kim60", n: "Transportador Kim 60", s: "accesorio", i: "p-kim60.jpg", para: PG, nota: "60 x 40 x 45 cm", v: [["ACC-00082", ""]] },
  { id: "bulto", n: "Bulto transportador", s: "accesorio", i: "d-bulto.svg", para: PG, nota: "Plegable, mediano", v: [["ACC-00108", ""]] },
  { id: "cama", n: "Cama", s: "accesorio", i: "d-cama.svg", para: PG, v: [["HIG-00083", ""]] },
  { id: "pechera", n: "Pechera", s: "accesorio", i: "d-pechera.svg", para: P, nota: "Varias tallas", v: [["ACC-00004", ""], ["ACC-00005", ""], ["ACC-00006", ""], ["ACC-00007", ""], ["ACC-00008", ""], ["ACC-00009", ""], ["ACC-00011", ""], ["ACC-00139", ""], ["ACC-00140", ""], ["ACC-00141", ""]] },
  { id: "collar", n: "Collar", s: "accesorio", i: "d-collar.svg", para: P, nota: "Varios colores", v: [["ACC-00104", ""], ["ACC-00105", ""], ["ACC-00120", ""], ["ACC-00121", ""], ["ACC-00123", ""], ["ACC-00124", ""]] },
  { id: "collar-gato", n: "Collar para gato", s: "accesorio", i: "d-collar.svg", para: G, v: [["ACC-00119", ""]] },
  { id: "correa", n: "Correa", s: "accesorio", i: "d-correa.svg", para: P, nota: "Varios colores", v: [["ACC-00100", ""], ["ACC-00101", ""], ["ACC-00102", ""], ["ACC-00122", ""], ["ACC-00147", ""], ["ACC-00148", ""]] },
  { id: "placa", n: "Placa de identificación", s: "accesorio", i: "d-placa.svg", para: PG, v: [["ACC-00138", ""]] },
  { id: "bozal", n: "Bozal Alpha", s: "accesorio", i: "p-bozal-alpha.jpg", para: P, nota: "Tallas S, M y L", v: [["ACC-00144", ""], ["ACC-00143", ""], ["ACC-00142", ""]] },
  { id: "abrigo", n: "Abrigo rosado", s: "accesorio", i: "d-abrigo.svg", para: P, v: [["ACC-00145", ""]] },
  { id: "plato", n: "Plato", s: "accesorio", i: "d-plato.svg", para: PG, nota: "Varios modelos", v: [["ACC-00132", ""], ["ACC-00133", ""], ["ACC-00134", ""], ["ACC-00135", ""]] },
  { id: "bebedero", n: "Bebedero portátil", s: "accesorio", i: "d-bebedero.svg", para: P, v: [["ACC-00097", ""], ["ACC-00098", ""]] },
  { id: "dispensador", n: "Dispensador de bolsas", s: "accesorio", i: "p-dogit-dispensador.jpg", para: P, nota: "Dogit", v: [["ACC-00086", ""]] },
  { id: "fundas", n: "Fundas biodegradables", s: "accesorio", i: "d-fundas.svg", para: P, nota: "Por rollo", v: [["HIG-00078", ""]] },
  { id: "isabelino", n: "Collar isabelino", s: "accesorio", i: "d-isabelino.svg", para: PG, nota: "Varias tallas", v: [["ACC-00115", ""], ["ACC-00117", ""], ["ACC-00116", ""]] },
  { id: "pastillero", n: "Lanzapastillas", s: "accesorio", i: "p-healthypromise-pastillero.jpg", para: PG, nota: "Healthy Promise", v: [["ACC-00096", ""]] },
  { id: "cortaunas", n: "Cortaúñas para gato", s: "accesorio", i: "d-unas.svg", para: G, v: [["ACC-00088", ""]] },
  { id: "pala", n: "Pala para arena", s: "accesorio", i: "d-arenera.svg", para: G, v: [["ACC-00099", ""]] },
  { id: "biberon", n: "Biberón", s: "accesorio", i: "d-biberon.svg", para: PG, nota: "Cachorros y gatitos", v: [["HIG-00149", ""], ["HIG-00150", ""]] },
];

const monto = (x) => { const n = Number(x); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null; };
/** {p} precio unico, {p, h} de p a h, {d} desde. null = sin precio en el software. */
function precioDe(t, tarifas) {
  if (!t) return null;
  if (typeof t === "string") { const p = monto(tarifas[t]); return p && { p }; }
  if (Array.isArray(t)) { const l = t.map((x) => monto(tarifas[x])).filter(Boolean); return l.length ? { d: Math.min(...l) } : null; }
  const r = Object.fromEntries(Object.entries(t).map(([k, x]) => [k, monto(tarifas[x])]));
  return Object.values(r).every(Boolean) ? { tam: r } : null;
}
/** Lo que recibe la pagina. `precios` = {tarifas: {id: precio}, productos: {codigo: precio}}.
 *  De todo lo que venga de la base solo sale lo que esta en estas listas. */
export function catalogoPublico(precios) {
  const T = precios?.tarifas ?? {}, I = precios?.productos ?? {};
  return {
    servicios: SERVICIOS.map((s) => ({ n: s.n, g: s.g, i: s.i, para: s.para, nota: s.nota, d: DESCRIPCIONES[s.n], perro: precioDe(s.t.perro, T), gato: precioDe(s.t.gato, T) })),
    secciones: SECCIONES,
    productos: PRODUCTOS.map((x) => ({ id: x.id, n: x.n, s: x.s, i: x.i, para: x.para, tam: x.tam, nota: x.nota, d: DESCRIPCIONES[x.id],
      v: x.v.map(([c, e, a, b]) => ({ p: monto(I[c]), e: e || undefined, a, b })).filter((y) => y.p) })).filter((x) => x.v.length),
  };
}
/** ¿Se le puede ofrecer este servicio o producto a este animal? */
export const sirvePara = (x, especie, tamano) => (!x.para || x.para.includes(especie)) && (!x.tam || x.tam.includes(tamano));
/** Como queda escrito en la ficha: "NexGard Spectra 15.1 a 30 kg". */
export function nombreProducto(x, libras) {
  const kg = libras > 0 ? libras * 0.45359237 : 0, conPeso = x.v.some((y) => y[2]);
  if (!conPeso) return x.n;
  const v = kg && x.v.find((y) => kg >= y[2] && kg <= y[3]);
  return x.n + (v ? " " + v[1] : kg ? " (revisar su peso)" : " (falta su peso)");
}
