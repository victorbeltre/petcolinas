// Renderiza las vistas principales en un React falso para detectar llamadas a
// funciones que ya no existen. Nace de un caso real: al editar el contador de
// lealtad se borró un bloque de funciones de Facturas y la vista "Ver factura"
// quedaba en blanco; la validación de sintaxis no lo detecta porque el archivo
// es sintácticamente correcto.
const fs = require("fs"), vm = require("vm");
const html = fs.readFileSync("index.html", "utf8");
const script = html.slice(html.lastIndexOf("<script>") + 8, html.lastIndexOf("</script>"));

let hookIdx = 0, hooks = [];
const React = {
  createElement: (t, p, ...c) => ({ t: typeof t === "function" ? t.name : t, p, c }),
  useState: (init) => { const i = hookIdx++; if (!(i in hooks)) hooks[i] = typeof init === "function" ? init() : init;
    return [hooks[i], (v) => { hooks[i] = typeof v === "function" ? v(hooks[i]) : v; }]; },
  useEffect: () => {}, useLayoutEffect: () => {}, useMemo: (f) => f(), useCallback: (f) => f,
  useRef: (v) => ({ current: v }), Fragment: "Fragment", memo: (f) => f,
};
const store = {};
let impreso = "";
const sandbox = {
  console: { log() {}, warn() {}, error() {} }, React,
  ReactDOM: { createRoot: () => ({ render() {} }) },
  localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
  fetch: () => Promise.resolve({ ok: false, json: () => ({}), text: () => "" }),
  setTimeout: () => 0, setInterval: () => 0, clearInterval() {}, clearTimeout() {},
  document: { getElementById: () => ({}), createElement: () => ({ style: {}, click() {}, remove() {} }), body: { appendChild() {} }, addEventListener() {} },
  navigator: {}, alert() {}, confirm: () => true, Blob: class {}, URL: { createObjectURL: () => "", revokeObjectURL() {} },
  // Ventana de impresión falsa: guarda el HTML que se le escribe para poder
  // comprobar lo que saldría en el papel (receta, factura impresa...).
  open: () => ({ document: { write(h) { impreso = h; }, close() {} }, print() {} }),
  URLSearchParams, Intl, Date, Math, JSON, encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isNaN,
  Number, String, Object, Array, Set, Map, RegExp, Error, Promise,
};
sandbox.window = sandbox; sandbox.globalThis = sandbox;
vm.createContext(sandbox);
try { vm.runInContext(script, sandbox, { timeout: 30000 }); }
catch (e) { console.error("❌ El script no carga:", e.message); process.exit(1); }

const ventas = [{ id: 1, fecha: "2026-08-08", cliente: "Rocky", area: "grooming", servicio: "Baño pequeño",
  descripcion: "Baño pequeño", total: 799, comision: 100, formapago: "efectivo", formaPago: "efectivo",
  items: [{ nombre: "Baño pequeño", precio: 799, subtotal: 799, descPct: 0 }] }];
const clientes = [{ id: 9, nombreMascota: "Rocky", nombrePropietario: "Ana", telefono: "8095551212", banos2025: 2, notas: "" }];
const factura = { id: "venta_2026-08-08_rocky", numero: "0001", fecha: "2026-08-08", mascota: "Rocky",
  propietario: "Ana", telefono: "8095551212", items: [{ descripcion: "Baño pequeño", cantidad: 1, precio: 799 }],
  itbis: false, subtotal: 799, itbisAmt: 0, total: 799, estado: "pagada", metodoPago: "Efectivo", notas: "" };

const errores = [];
const enVM = (codigo) => vm.runInContext(codigo, sandbox);
function render(nombre, comp, props, prep, debeContener) {
  if (typeof comp !== "function") { errores.push(`${nombre}: el componente no existe`); return; }
  hookIdx = 0; hooks = [];
  let salida = null;
  try {
    comp(props);
    if (prep) prep(hooks);
    hookIdx = 0;
    salida = comp(props);
  } catch (e) {
    // OJO: los errores nacen dentro del vm, así que "instanceof ReferenceError"
    // del proceso anfitrión NO los reconoce. Se comparan por nombre y mensaje.
    const nom = (e && e.constructor && e.constructor.name) || "";
    if (nom === "ReferenceError" || /is not defined|is not a function/.test(e.message || "")) {
      errores.push(`${nombre}: ${e.message}`);
    }
    return;
  }
  // Comprobar que de verdad se renderizó la vista esperada y no otra: si la
  // preparación de estado falla, la prueba pasaría sin ejercitar nada.
  if (debeContener) {
    const txt = JSON.stringify(salida, (k, v) => (typeof v === "function" ? undefined : v));
    if (!txt || !txt.includes(debeContener)) {
      errores.push(`${nombre}: la prueba no llegó a esa vista (no apareció "${debeContener}") — revisa render-check.js`);
    }
  }
}

// Registro de facturas por fechas (Victor, 28 dic 2026): numero, fecha, mascota, total,
// detalle (servicio o producto), forma de pago con su cuenta o credito/debito, y estado.
(() => {
  const mal = (m) => errores.push("Registro de facturas: " + m);
  const fp = enVM("formaPagoRegistro"), reg = enVM("registroFacturas"), tipo = enVM("tipoLineaFactura");
  const dice = (forma, banco, esperado) => { const r = fp(forma, banco), t = r.metodo + (r.detalle ? " / " + r.detalle : "");
    if (t !== esperado) mal(`"${forma}" + "${banco}" debe leerse "${esperado}" y sale "${t}"`); };
  dice("Transferencia Banreservas PetColinas", "Banreservas PetColinas", "Transferencia / Banreservas PetColinas");
  dice("Transferencia", "Reservas", "Transferencia / Banreservas");
  dice("Transferencia Reservas", "Banreservas PetColinas", "Transferencia / Banreservas PetColinas");
  dice("popular", "", "Transferencia / Popular");
  dice("Transferencia", "", "Transferencia / cuenta no anotada");
  dice("Tarjeta de cr\u00E9dito", "", "Tarjeta de cr\u00E9dito");
  dice("Tarjeta de d\u00E9bito", "", "Tarjeta de d\u00E9bito");
  dice("tarjeta", "", "Tarjeta / no se anot\u00F3 si cr\u00E9dito o d\u00E9bito");
  dice("efectivo", "", "Efectivo");
  dice(null, "", "No anotada");
  const opts = { tarifas: [{ nombre: "Ivermectina" }], inventario: [{ id: 7, nombre: "Aciflux" }] };
  [["Ba\u00F1o peque\u00F1o", "Servicio"], ["2x Corte completo", "Servicio"], ["Ivermectina", "Servicio"], ["Aplicaci\u00F3n Panacob", "Servicio"],
   ["Aciflux", "Producto"], ["Nexgard Spectra 2-3.5 kg", "Producto"], ["Peine para mascotas", "Producto"], ["Diferencia de pago", "Otro"]]
    .forEach(([n, t]) => { if (tipo(n, opts) !== t) mal(`"${n}" debe salir como ${t} y sale ${tipo(n, opts)}`); });
  const vs = [
    // Factura vieja: el abono de TODA la factura quedo en la primera venta (no puede contar doble).
    { id: 1, fecha: "2026-12-01", cliente: "Toby", total: 800, formaPago: "efectivo", abonado: 1550, abonos: [{ monto: 1550, forma: "Tarjeta de cr\u00E9dito" }], items: [{ nombre: "Ba\u00F1o peque\u00F1o", subtotal: 800 }] },
    { id: 2, fecha: "2026-12-01", cliente: "Toby", total: 750, formaPago: "efectivo", abonos: [], items: [{ nombre: "Corte completo", subtotal: 750 }] },
    // Abono parcial: pago 200 de 1000.
    { id: 3, fecha: "2026-12-02", cliente: "Kira", total: 1000, formaPago: "Pago pendiente", abonado: 200, abonos: [{ monto: 200, forma: "efectivo" }], items: [{ nombre: "Nexgard", qty: 2, subtotal: 1000 }] },
    // La misma venta anotada dos veces; y una venta sin nombre cuya factura guardada si lo tiene.
    { id: 4, fecha: "2026-12-03", cliente: "Coco", total: 800, formaPago: "Transferencia", banco: "Popular Laura", abonos: [], descripcion: "Ba\u00F1o peque\u00F1o", items: [] },
    { id: 5, fecha: "2026-12-03", cliente: "Coco", total: 800, formaPago: "Transferencia", banco: "Popular Laura", abonos: [], descripcion: "Ba\u00F1o peque\u00F1o", items: [] },
    { id: 6, fecha: "2026-12-04", cliente: "", total: 1500, formaPago: "Tarjeta de d\u00E9bito", abonos: [], items: [{ nombre: "Consulta", subtotal: 1500 }] }
  ];
  const fac = (numero, fecha, mascota, total, ventaIds, estado, items) => ({ id: numero, numero, fecha, mascota, propietario: "", total, ventaIds, estado: estado || "pagada", items: items || [] });
  const r = reg([fac("10", "2026-12-01", "Toby", 1550, ["1", "2"]), fac("11", "2026-12-02", "Kira", 1000, ["3"], "pendiente"),
    fac("12", "2026-12-03", "Coco", 1600, ["4", "5"]), fac("13", "2026-12-04", "", 1500, ["6"], "pagada", [{ descripcion: "Consulta" }]),
    fac("9", "2026-12-04", "Luna", 1500, undefined, "pagada", [{ descripcion: "Consulta" }])], vs, opts);
  const f = (n) => r.filas.find((x) => x.numero === n);
  if (r.filas.length !== 4 || r.total !== 5650 || r.pagado !== 4850 || r.debe !== 800) mal(`totales mal: ${r.filas.length} facturas, ${r.total} / ${r.pagado} / ${r.debe}`);
  if (f("10").pagos.length !== 1 || f("10").pagos[0].monto !== 1550) mal("el abono de toda la factura se cuenta doble");
  if (f("11").debe !== 800 || f("11").pagado !== 200) mal("abono parcial: debe 800, pago 200");
  if (f("13").mascota !== "Luna" || r.copias.length !== 1) mal("la factura vieja repetida debe salir una sola vez, con el nombre de la mascota");
  if (r.repetidas.length !== 1 || r.repetidas[0].monto !== 800) mal("no avisa de la venta anotada dos veces");
  const h = enVM("htmlRegistroFacturas")(r, "2026-12-01", "2026-12-04");
  ["#10", "01/12/2026", "Toby", "RD$ 1,550", "Servicio", "Producto", "2 x Nexgard", "Tarjeta de cr\u00E9dito", "Popular Laura", "Pagada", "Pendiente", "Debe RD$ 800"]
    .forEach((t) => { if (!h.includes(t)) mal(`falta "${t}" en lo impreso`); });
  if (/undefined|NaN|\[object/.test(h)) mal("sale undefined/NaN en lo impreso");
})();

// Quien vendio cada renglon (Victor, 30 dic 2026): en una factura mixta el servicio sale
// solo y cada producto lo pregunta; el 5% va a quien vendio ESE renglon. Lo viejo no cambia.
(() => {
  const mal = (m) => errores.push("Vendedor por renglon: " + m);
  const js = (x) => JSON.stringify(x);
  const opts = { tarifasGrooming: [{ nombre: "Baño pequeño" }], tarifasVet: [{ nombre: "Consulta" }, { nombre: "Ivermectina" }], inventario: [{ id: 7, nombre: "Collar rojo" }] };
  const regla = enVM("reglaVendedor");
  [[{ nombre: "Baño pequeño", area: "grooming" }, { fijo: "Alexander" }], [{ nombre: "Consulta", area: "veterinaria" }, { fijo: "Naylan" }],
   [{ nombre: "2x Ivermectina" }, { fijo: "Naylan" }], [{ nombre: "Collar rojo", area: "farmacia", prodId: 7 }, { pide: true }],
   [{ nombre: "Collar rojo", area: "grooming" }, { pide: true }], [{ nombre: "Peine escrito a mano" }, { pide: true }],
   [{ nombre: "Procedimiento raro", area: "veterinaria" }, { sugerido: "Naylan" }], [{ nombre: "Pro Omega (muestra de regalo)", area: "farmacia" }, {}],
   [{ nombre: "Envio", area: "farmacia" }, {}], [{ nombre: "Diferencia de pago" }, {}], [{ nombre: "" }, {}]]
    .forEach(([l, r]) => { if (js(regla(l, opts)) !== js(r)) mal(`"${l.nombre}" (${l.area || "sin area"}) debe dar ${js(r)} y da ${js(regla(l, opts))}`); });
  const falta = enVM("sinVendedor");
  if (falta([{ nombre: "Baño pequeño", area: "grooming" }, { nombre: "Collar rojo", area: "farmacia" }, { nombre: "Peine", area: "farmacia", vendidoPor: "Laura" }], opts).length !== 1) mal("solo debe faltar el producto sin vendedor");
  if (falta([{ nombre: "Collar rojo", area: "farmacia", vendidoAntes: "" }], opts).length) mal("un producto que ya estaba guardado no se exige");
  // Ventas guardadas: sin nadie anotado manda la venta entera; con renglones anotados, cada uno lo suyo.
  const de = enVM("vendedorDeRenglon"), vieja = { recibidopor: "Aylein", items: [{ nombre: "Consulta" }, { nombre: "Collar rojo" }] };
  if (de(vieja.items[1], vieja) !== "Aylein") mal("una venta vieja debe leerse con su vendedor de siempre");
  const mixta = { recibidopor: "Alexander + Laura", items: [{ nombre: "Baño pequeño", vendidoPor: "Alexander" }, { nombre: "Collar rojo", vendidoPor: "Laura" }, { nombre: "Pro Omega (muestra de regalo)" }] };
  if (de(mixta.items[1], mixta) !== "Laura" || de(mixta.items[2], mixta) !== "") mal("en una venta mixta cada renglon lleva el suyo y el regalo ninguno");
  // Editar: sin tocar vendedores la venta queda igual; al cambiar uno, los demas conservan el suyo.
  const editar = enVM("itemsParaEditar"), anotar = enVM("anotarVendedores");
  const igual = anotar(editar(vieja), vieja.recibidopor);
  if (js(igual) !== js({ items: vieja.items, recibidopor: "Aylein" })) mal("editar una venta vieja sin tocar vendedores la cambia: " + js(igual));
  const uno = anotar(editar(vieja).map((it, i) => (i === 1 ? { ...it, vendidoPor: "Victor" } : it)), vieja.recibidopor);
  if (uno.recibidopor !== "Aylein + Victor" || uno.items.map((i) => i.vendidoPor).join() !== "Aylein,Victor" || uno.items.some((i) => "vendidoAntes" in i)) mal("cambiar un vendedor movio los demas: " + js(uno));
  if (js(anotar(editar(mixta), mixta.recibidopor)) !== js({ items: mixta.items, recibidopor: mixta.recibidopor })) mal("editar una venta mixta sin tocar vendedores la cambia");
  // Nomina: cada producto al suyo, el servicio a quien tiene la tarifa. Cifras inventadas.
  const tar = [{ empleado_id: "alexander", servicio: "Baño pequeño", comision: 10 }, { empleado_id: "naylan", servicio: "Consulta", comision: 20 }];
  const inv = [{ id: 1, nombre: "Producto A", costo: 100 }, { id: 2, nombre: "Producto B", costo: 100 }, { id: 3, nombre: "Producto C", costo: 100 }];
  const venta = { fecha: "2026-10-20", area: "grooming", recibidopor: "Alexander + Naylan + Laura", items: [
    { nombre: "Baño pequeño", area: "grooming", precio: 500, subtotal: 500, vendidoPor: "Alexander" }, { nombre: "Consulta", area: "veterinaria", precio: 500, subtotal: 500, vendidoPor: "Naylan" },
    { nombre: "Producto A", area: "farmacia", prodId: 1, precio: 200, subtotal: 200, vendidoPor: "Naylan" }, { nombre: "Producto B", area: "farmacia", prodId: 2, precio: 300, subtotal: 300, vendidoPor: "Alexander" },
    { nombre: "Producto C", area: "farmacia", prodId: 3, precio: 900, subtotal: 900, vendidoPor: "Laura" }] };
  const pagar = (v) => { const r = enVM("comisionesNominaPorTarifa")([v], tar, "2026-10-16", "2026-10-31", { inventario: inv, vendedores: [{ id: "alexander", clave: "alexander" }, { id: "naylan", clave: "naylan" }] }).porEmpleado; return ["alexander", "naylan", "laura"].map((k) => (r[k] ? r[k].total : 0)).join(); };
  if (pagar(venta) !== "20,25,0") mal("comisiones de la factura mixta: esperaba 20,25,0 y da " + pagar(venta));
  const deUno = { ...venta, recibidopor: "Naylan", items: venta.items.map(({ vendidoPor, ...it }) => it) };
  if (pagar(deUno) !== "10,75,0") mal("una venta vieja debe pagar igual que antes (10,75,0) y da " + pagar(deUno));
  // Pantallas de cada quien: solo su parte.
  const parte = enVM("parteDeVendedor")({ ...venta, total: 2400 }, "Naylan Perez");
  if (parte.total !== 700 || parte.items.length !== 2) mal("la parte de Naylan debe ser 700 y es " + parte.total);
  if (enVM("parteDeVendedor")(vieja, "Aylein") !== vieja) mal("una venta de un solo vendedor no se parte");
  // Leydeli (Victor, 30 dic 2026): no sale en ninguna lista para escoger, pero lo suyo se conserva.
  const lista = enVM("VENDEDORES_PC").map(([n]) => n).join();
  if (lista !== "Alexander,Naylan,Laura,Victor") mal("la lista de vendedores debe ser Alexander, Naylan, Laura y Victor, y es " + lista);
  if (/value:\s*"(Leydeli|e3)"/.test(html)) mal("Leydeli volvio a una lista desplegable");
  const pinta = (linea) => JSON.stringify(enVM("VendedorRenglon")({ linea, opts, onCambiar() {} }));
  if (/Leydeli/.test(pinta({ nombre: "Collar rojo", area: "farmacia" }))) mal("un renglon nuevo no debe ofrecer a Leydeli");
  const suya = { recibidopor: "Leydeli Aybar", items: [{ nombre: "Collar rojo", area: "farmacia" }, { nombre: "Consulta", area: "veterinaria" }] };
  const abierta = editar(suya);
  if (!/Leydeli Aybar/.test(pinta(abierta[0])) || !/Leydeli Aybar/.test(pinta({ ...abierta[0], vendidoPor: "Laura" }))) mal("una venta vieja de Leydeli debe seguir mostrando su nombre al corregirla");
  if (js(anotar(abierta, suya.recibidopor)) !== js({ items: suya.items, recibidopor: "Leydeli Aybar" })) mal("abrir y guardar una venta de Leydeli la cambia");
})();

const propsFact = { ventas, setVentas() {}, deleteVenta() {}, clientes,
  tarifasGrooming: sandbox.TARIFAS_GROOMING, tarifasVet: sandbox.TARIFAS_VET, inventario: [] };

render("Facturas (lista)", sandbox.Facturas, propsFact);
// Avisos del sistema (M45): panel del Dashboard, pestaña y cada fila.
const avisoPrueba = { id: 1, creado: "2026-12-20T18:00:00Z", tipo: "inventario", titulo: "Anicedan: stock de 2 a 1",
  detalle: "Conteo fisico", autor: "Claude", leido_por: [] };
const avPrueba = { avisos: [avisoPrueba], sinVer: [avisoPrueba], cargado: true, correo: "admin@petcolinas.com",
  marcarVistos() {}, recargar() {} };
// Factura de Lucky (22 dic 2026): baño 800 pendiente + desenrede 690 agregado en el
// formulario. El panel de cobro debe pedir 1,490 y no dejar registrar sin guardar.
(() => {
  const vLucky = [{ id: 5, fecha: "2026-12-22", cliente: "Lucky", total: 800, formapago: "Pago pendiente", formaPago: "Pago pendiente",
    items: [{ nombre: "Ba\u00F1o peque\u00F1o", precio: 800, subtotal: 800, descPct: 0 }], abonos: [] }];
  const antes = [{ descripcion: "Ba\u00F1o peque\u00F1o", cantidad: 1, precio: 800, descuento: 0 }];
  const props = { factura: { id: "venta_2026-12-22_lucky", ventaIds: ["5"], items: antes }, ventas: vLucky, setVentas() {},
    lineasForm: antes.concat([{ descripcion: "Desenrede", cantidad: 1, precio: 690, descuento: 0 }]) };
  render("Cobro de factura editada", sandbox.PagoDeFactura, props, null, "primero guarda la factura");
  hookIdx = 0; hooks = [];
  const txt = JSON.stringify(sandbox.PagoDeFactura(props), (k, v) => (typeof v === "function" ? undefined : v));
  if (!/"aCobrar":1490/.test(txt)) errores.push("Cobro de factura editada: la devuelta no se calcula con 1,490");
})();
render("Avisos (panel del Dashboard)", sandbox.PanelAvisosNuevos, { av: avPrueba, setTab() {} }, null, "cambio nuevo en el sistema");
render("Avisos (pestaña)", sandbox.TabAvisos, { av: avPrueba }, null, "FilaAviso");
render("Avisos (fila)", sandbox.FilaAviso, { a: avisoPrueba, visto: false, onVisto() {} }, null, "Anicedan: stock de 2 a 1");
// facturaActual es el useState declarado justo después de "vista", así que se
// localiza por posición relativa en vez de buscar "el primer null", que caía en
// un hook interno de useSupabase y dejaba la prueba sin ejercitar la vista.
render("Facturas (ver factura)", sandbox.Facturas, propsFact, (h) => {
  const i = h.indexOf("lista");
  if (i < 0) throw new Error("no se encontró el estado 'vista'");
  h[i] = "ver";
  h[i + 1] = factura;
}, "Pasar al fondo");
render("Facturas (nueva factura)", sandbox.Facturas, propsFact, (h) => {
  const i = h.indexOf("lista"); if (i >= 0) h[i] = "nueva";
}, "Servicios / Productos");
// Caja (M18). CierreCaja ya solo reparte entre el dia a dia y los reportes; el
// React falso NO baja a los hijos, asi que cada uno se renderiza aparte.
render("CierreCaja (reparte al día)", sandbox.CierreCaja, {}, null, "CajaDia");
render("CierreCaja (reparte al reporte)", sandbox.CierreCaja, {}, (h) => {
  const i = h.indexOf("dia");
  if (i < 0) throw new Error("no se encontró el estado 'modo'");
  h[i] = "mes";
}, "CajaReporte");
// El libro se lee de la base, asi que sin datos sale "sin movimientos"; se le
// inyecta una fila para ejercitar la tabla de verdad.
render("CajaDia (dia sin abrir)", sandbox.CajaDia, {}, (h) => {
  const i = h.findIndex((x) => x === true);   // cargando
  if (i >= 0) h[i] = false;
}, "Abrir el d");
render("CajaDia (con movimientos)", sandbox.CajaDia, {}, (h) => {
  const iCarg = h.findIndex((x) => x === true); if (iCarg >= 0) h[iCarg] = false;
  const iLibro = h.findIndex((x) => Array.isArray(x) && x.length === 0);
  if (iLibro < 0) throw new Error("no se encontro el estado 'libro'");
  h[iLibro] = [{ id: "venta:1", fecha: "2026-10-07", fecha_hora: "2026-10-07T10:30:00Z",
    referencia: "1", concepto: "Bano pequeno - Rocky", categoria: "grooming",
    metodo_pago: "EFECTIVO", banco: null, entrada: 799.50, salida: 0, origen: "venta" }];
  h[iLibro + 1] = { fecha: "2026-10-07", estado: "abierta", saldo_inicial: 1000.25 };
  h[iLibro + 2] = { saldo_inicial: 1000.25, entradas_efectivo: 799.50, salidas_efectivo: 0,
    teorico_efectivo: 1799.75, entradas_total: 799.50, salidas_total: 0 };
}, "Bano pequeno - Rocky");
// El reporte de periodo. Todo lo suma Postgres y baja en un solo jsonb, asi que
// la prueba inyecta esa respuesta tal cual la devuelve pc_caja_reporte: si
// alguien le cambia la forma al jsonb, aqui revienta antes de llegar a pantalla.
const repEjemplo = (ent, sal) => ({
  desde: "2026-08-01", hasta: "2026-08-31", dias_rango: 31,
  totales: { entradas: ent, salidas: sal, neto: ent - sal, movimientos: 130,
    dias_con_movimiento: 24, promedio_dia_entradas: ent / 24, promedio_dia_neto: (ent - sal) / 24 },
  por_metodo: [{ metodo: "EFECTIVO", entradas: ent, salidas: sal, neto: ent - sal, movimientos: 120 },
    { metodo: "SIN ANOTAR", entradas: 0, salidas: 0, neto: 0, movimientos: 10 }],
  por_categoria: [{ categoria: "grooming", entradas: ent, salidas: 0, neto: ent, movimientos: 118 }],
  por_dia: [{ fecha: "2026-08-04", entradas: ent, salidas: sal, neto: ent - sal, movimientos: 7 }],
  arqueos: { cerrados: 2, abiertos: 1, con_descuadre: 1, descuadre_neto: -25.50, descuadre_abs: 25.50 }
});
render("CajaReporte", sandbox.CajaReporte, { modo: "mes" }, (h) => {
  const i = h.findIndex((x) => x === null);   // rep
  if (i < 0) throw new Error("no se encontró el estado 'rep'");
  h[i] = repEjemplo(195380.00, 1550.00);
  h[i + 1] = repEjemplo(150000.00, 1000.00);
  const j = h.findIndex((x) => x === true);   // cargando
  if (j >= 0) h[j] = false;
}, "Por método de pago");
// Y que las cifras salgan con centavos: el reporte es lo que Victor mira para
// decidir, y RD() redondeando esconde justo lo que no cuadra.
render("CajaReporte (centavos)", sandbox.CajaReporte, { modo: "rango" }, (h) => {
  const i = h.findIndex((x) => x === null);
  if (i < 0) throw new Error("no se encontró el estado 'rep'");
  h[i] = repEjemplo(1799.75, 0.25);
  h[i + 1] = null;
  const j = h.findIndex((x) => x === true);
  if (j >= 0) h[j] = false;
}, "1,799.75");
// M19 · Cuentas. Se inyecta la respuesta de pc_cuentas_estado tal cual la
// devuelve el jsonb: si alguien le cambia la forma, revienta aqui y no delante
// de Victor. Incluye una cuenta sin ancla y otra con partidas pendientes.
const cuentaEj = (id, nombre, tipo, extra) => Object.assign({
  cuenta_id: id, nombre, tipo, se_cuenta: tipo === "EFECTIVO",
  ancla_fecha: "2026-10-06", ancla_saldo: 5000.25, ancla_origen: "declarado",
  sin_ancla: false, saldo_inicial: 5000.25, entradas: 1799.75, salidas: 250.00,
  saldo_final_teorico: 6550.00, declarado_hoy: null, declarado_origen: null,
  diferencia: null, movimientos: 4
}, extra || {});
render("CajaCuentas", sandbox.CajaCuentas, {}, (h) => {
  const i = h.findIndex((x) => x === null);   // estado
  if (i < 0) throw new Error("no se encontró el estado 'estado'");
  h[i] = { fecha: "2026-10-07", cuentas: [
    cuentaEj("gaveta", "Caja chica (gaveta)", "EFECTIVO", { declarado_hoy: 6550.00, declarado_origen: "arqueo", diferencia: 0 }),
    cuentaEj("banreservas", "Banreservas", "BANCO", { declarado_hoy: 6200.00, diferencia: -350.00 }),
    cuentaEj("tarjetas", "Tarjetas por liquidar", "PUENTE", { sin_ancla: true, ancla_fecha: null, ancla_saldo: null }),
    cuentaEj("sin_asignar", "Sin asignar", "SIN_ASIGNAR", { saldo_final_teorico: -85117.00 })
  ] };
  h[i + 1] = [{ id: 1, fecha: "2026-10-07", cuenta_origen: "tarjetas", cuenta_destino: "banreservas",
    monto: 10000.00, monto_recibido: 9650.00, concepto: "Liquidacion POS" }];
  h[i + 2] = [{ id: "gaveta", nombre: "Caja chica (gaveta)" }, { id: "banreservas", nombre: "Banreservas" }];
  const j = h.findIndex((x) => x === true);  // cargando
  if (j >= 0) h[j] = false;
}, "Partidas pendientes");
// Y que el aviso de "sin punto de partida" salga: sin el, un teorico que es la
// suma de todo desde 2025 pasaria por un saldo real.
render("CajaCuentas (sin ancla)", sandbox.CajaCuentas, {}, (h) => {
  const i = h.findIndex((x) => x === null);
  if (i < 0) throw new Error("no se encontró el estado 'estado'");
  h[i] = { fecha: "2026-10-07", cuentas: [
    cuentaEj("popular", "Popular", "BANCO", { sin_ancla: true, ancla_fecha: null, ancla_saldo: null })] };
  h[i + 1] = []; h[i + 2] = [];
  const j = h.findIndex((x) => x === true);
  if (j >= 0) h[j] = false;
}, "no tiene punto de partida");
// Cuando el servidor dice que no, la pantalla lo dice y no enseña numeros.
render("CajaCuentas (sin permiso)", sandbox.CajaCuentas, {}, (h) => {
  const i = h.findIndex((x) => x === "");    // error
  if (i >= 0) h[i] = "Las cuentas de banco solo las ve el administrador.";
  const j = h.findIndex((x) => x === true);
  if (j >= 0) h[j] = false;
}, "solo las ve el administrador");
render("ModalTraslado", sandbox.ModalTraslado, {
  fecha: "2026-10-07", ocupado: false, onCerrar: () => {}, onGuardar: () => {},
  cuentas: [{ id: "gaveta", nombre: "Caja chica (gaveta)" }, { id: "banreservas", nombre: "Banreservas" }]
}, null, "Mover dinero entre cuentas");
render("ModalSaldoBanco", sandbox.ModalSaldoBanco, {
  fecha: "2026-10-07", ocupado: false, onCerrar: () => {}, onGuardar: () => {},
  cuenta: { cuenta_id: "banreservas", nombre: "Banreservas", saldo_final_teorico: 6550.00 }
}, null, "Saldo real de ");
// M19b · El dinero clasificado por cuenta. Se renderiza aparte porque el React
// falso no baja a los hijos: dentro de CajaReporte solo saldria el nodo.
const CC = { verde: "#1a6b3a", azul: "#1a4fa0", grisd: "#5a6472", rojo: "#c0392b", borde: "#e0e4e8" };
const repCuentas = {
  por_cuenta: [
    { cuenta_id: "gaveta", nombre: "Caja chica (gaveta)", tipo: "EFECTIVO", orden: 10, entradas: 61867.10, salidas: 0, neto: 61867.10, movimientos: 49 },
    { cuenta_id: "banreservas", nombre: "Banreservas", tipo: "BANCO", orden: 20, entradas: 30053.00, salidas: 0, neto: 30053.00, movimientos: 14 },
    { cuenta_id: "popular", nombre: "Popular", tipo: "BANCO", orden: 30, entradas: 11337.00, salidas: 0, neto: 11337.00, movimientos: 9 },
    { cuenta_id: "tarjetas", nombre: "Tarjetas por liquidar", tipo: "PUENTE", orden: 50, entradas: 83736.00, salidas: 0, neto: 83736.00, movimientos: 56 },
    { cuenta_id: "sin_asignar", nombre: "Sin asignar", tipo: "SIN_ASIGNAR", orden: 90, entradas: 36810.00, salidas: 0, neto: 36810.00, movimientos: 23 }
  ],
  por_cuenta_categoria: [
    { cuenta_id: "gaveta", categoria: "grooming", entradas: 38240.10, salidas: 0, neto: 38240.10, total: 38240.10, movimientos: 32 },
    { cuenta_id: "gaveta", categoria: "Abonos", entradas: 8597.00, salidas: 0, neto: 8597.00, total: 8597.00, movimientos: 9 }
  ]
};
render("TarjetaPorCuenta", sandbox.TarjetaPorCuenta, { rep: repCuentas, C: CC, n: (x) => Number(x) || 0 },
  null, "Caja chica");
// Desplegada: tienen que salir las categorias de esa cuenta.
render("TarjetaPorCuenta (desplegada)", sandbox.TarjetaPorCuenta,
  { rep: repCuentas, C: CC, n: (x) => Number(x) || 0 },
  (h) => { const i = h.indexOf(""); if (i < 0) throw new Error("no se encontró 'abierta'"); h[i] = "gaveta"; },
  "38,240.10");
// Y que los cuatro bloques esten, sobre todo el de "sin asignar": si ese se
// pierde de vista, nadie arregla nunca los datos que caen ahi.
(() => {
  const salida = sandbox.TarjetaPorCuenta({ rep: repCuentas, C: CC, n: (x) => Number(x) || 0 });
  const txt = JSON.stringify(salida, (k, v) => (typeof v === "function" ? undefined : v));
  ["Caja chica", "Bancos", "Tarjetas por liquidar", "Sin asignar"].forEach((b) => {
    if (!txt.includes(b)) errores.push(`TarjetaPorCuenta: falta el bloque "${b}"`);
  });
})();
// Para caja el servidor manda por_cuenta en nulo. La tarjeta no debe aparecer
// ni a medias: si se renderizara vacia, pareceria que no entro nada.
render("CajaReporte (caja, sin por_cuenta)", sandbox.CajaReporte, { modo: "mes" }, (h) => {
  const i = h.findIndex((x) => x === null);
  if (i < 0) throw new Error("no se encontró el estado 'rep'");
  h[i] = Object.assign(repEjemplo(195380.00, 1550.00), { por_cuenta: null, por_cuenta_categoria: null });
  h[i + 1] = null;
  const j = h.findIndex((x) => x === true);
  if (j >= 0) h[j] = false;
}, "Por método de pago");
// Gastos: "Pagado por" y "Metodo" se elegian en pantalla pero NO se guardaban
// (la base solo escribia formapago desde formaPago y la app usa metodo/pagadoPor),
// asi que se perdian al recargar: 55 de 68 gastos sin metodo. Ida y vuelta:
(() => {
  const g = { id: "9", fecha: "2026-10-16", categoria: "insumo", descripcion: "Shampoo", monto: 1250.25,
    proveedor: "X", metodo: "tarjeta empresarial Banreservas", pagadoPor: "Petcolinas" };
  const db = enVM('denormalizeRow("pc_gastos", ' + JSON.stringify(g) + ')');
  if (db.formapago !== "tarjeta empresarial Banreservas") errores.push("Gastos: el metodo no llega a formapago (" + db.formapago + ")");
  if (db.pagadopor !== "Petcolinas") errores.push("Gastos: pagadoPor no llega a pagadopor (" + db.pagadopor + ")");
  const back = enVM('normalizeRow("pc_gastos", ' + JSON.stringify(db) + ')');
  if (back.metodo !== g.metodo || back.pagadoPor !== g.pagadoPor) errores.push("Gastos: metodo/pagadoPor no sobreviven a recargar");
  // Un gasto viejo sin nada no debe inventarse metodo ni pagador.
  const viejo = enVM('normalizeRow("pc_gastos", { id: "1", fecha: "2026-01-01", monto: 5, formapago: null, pagadopor: null })');
  if (viejo.metodo || viejo.pagadoPor) errores.push("Gastos: un gasto viejo no deberia traer metodo ni pagador inventados");
})();
render("Gastos", sandbox.Gastos, {
  gastos: [{ id: "9", fecha: new Date().toISOString().slice(0, 7) + "-05", categoria: "insumo", descripcion: "Shampoo",
    monto: 1250.25, metodo: "tarjeta empresarial Banreservas", pagadoPor: "Petcolinas" }],
  setGastos: () => {}
}, null, "Petcolinas");
(() => {
  const salida = sandbox.TarjetaPorCuenta({ rep: { por_cuenta: [
    { cuenta_id: "tarjeta_empresa", nombre: "Tarjeta empresarial Banreservas", tipo: "CREDITO", orden: 60,
      entradas: 0, salidas: 1250.25, neto: -1250.25, movimientos: 1 }], por_cuenta_categoria: [] },
    C: CC, n: (x) => Number(x) || 0 });
  const txt = JSON.stringify(salida, (k, v) => (typeof v === "function" ? undefined : v));
  if (!txt.includes("Tarjeta empresarial")) errores.push("TarjetaPorCuenta: la tarjeta empresarial no aparece en ningun bloque");
})();
// M21 · Resultados de laboratorio (regla de Victor del 24 dic 2026). La hoja que
// recibe el cliente es 100% PetColinas, con RANGOS DE PERRO y sin nada del
// laboratorio. Los valores salen SOLO de la capa de texto de un PDF, copiados
// como cadena tal cual; NUNCA OCR ni IA (en oct 2026 una lectura de foto cambio
// resultados). Una foto se escribe a mano mirando el original.
(() => {
  const f = (n) => errores.push("Laboratorio: " + n);
  if (/tesseract/i.test(html)) f("aparece tesseract (OCR) en index.html: los resultados no se leen de imagenes");
  if (/functions\/v1\/lab-extraer|["']lab-extraer["']/.test(html)) f("index.html llama a lab-extraer (IA): los resultados no se leen con IA");
  ["paginasDeArchivo", "lineasDeTextoPDF", "agruparRenglonesPDF", "valoresDeTextoLab", "estadoLab", "filasHemograma", "generarHemogramaPDFDoc"].forEach((n) => {
    if (typeof sandbox[n] !== "function") f("falta " + n);
  });
  if (typeof sandbox.valoresDeTextoLab !== "function") return;
  // Renglones reales del PDF de Luna (Referencia, 22 dic 2026), como los arma
  // agruparRenglonesPDF. Cada valor debe salir IDENTICO, como cadena.
  const lineas = ["Informe de Resultado(s)", "LUNA OVIEDO(CANINO) 26114091906", "Fec. Nac.: 12/10/2026 Edad: 2 MESES Sexo:F",
    "COLECCIÓN: 22/12/2026 14:08", "HEMOGLOBINA 10.1 9.5 - 13.5 g/dL", "HEMATOCRITO 29.7 29.0 - 41.0 %",
    "G. ROJOS 4.83 ^ | 3.00 - 4.60 10^6/μL", "VCM 61.5 V | 75.0 - 108.0 fL", "HCM 20.9 V | 25.0 - 35.0 pg",
    "CHCM 34.0 31.0 - 36.0 g/dL", "RDW-CV 16.0 ^ | 11.0 - 14.5 %", "G. BLANCOS 6.96 6.00 - 17.00 10^3/μL",
    "RECUENTO DIFERENCIAL:", "NEUTROFILOS 77.90 ^ | 28.00 - 30.00 %", "LINFOCITOS 7.40 V | 59.00 - 63.00 %",
    "MONOCITOS 14.70 ^ | 0.00 - 9.00 %", "EOSINOFILOS 0.00 0.00 - 7.00 %", "BASOFILOS 0.10 0.00 - 2.00 %",
    "NORMOBLASTOS 0.80 %", "PLAQUETAS 63 V | 150 - 400 10^3/μL", "MICROCITOSIS LIGERA",
    "Observaciones: RESULTADOS CHEQUEADOS", "INTERVALOS DE REFERENCIA PARA HUMANOS",
    // Akira: el diferencial en absoluto
    "NEUTROFILOS(#) 5.34 1.8 a 8.5 10^3/μL"];
  const r = sandbox.valoresDeTextoLab(lineas);
  const esp = { hb: "10.1", hto: "29.7", gr: "4.83", vcm: "61.5", hcm: "20.9", chcm: "34.0", rdw: "16.0", gb: "6.96",
    neut_pct: "77.90", linf_pct: "7.40", mono_pct: "14.70", eos_pct: "0.00", baso_pct: "0.10", normo: "0.80", plaq: "63",
    morf_microcitosis: "LIGERA", neut_abs: "5.34" };
  Object.keys(esp).forEach((k) => {
    const v = r.valores[k] && r.valores[k].valor;
    if (v !== esp[k]) f(`del texto del PDF, ${k} salio "${v}" y el PDF dice "${esp[k]}" (los valores se copian tal cual)`);
  });
  const sobran = Object.keys(r.valores).filter((k) => !(k in esp));
  if (sobran.length) f("valoresDeTextoLab saco valores que el PDF no tiene como prueba: " + sobran.join(", "));
  if (r.fecha !== "22/12/2026" || r.especie !== "perro" || !/2 MESES/.test(r.edad)) f("no tomo fecha/especie/edad del encabezado del PDF");
  // Nada se pierde sin avisar: un renglon con forma de resultado que no se paso a la
  // hoja sale en sinUsar (el informe completo de Nieves traia MPV y no salia).
  const r2 = sandbox.valoresDeTextoLab(["NIEVES RAMIREZ(CANINO) 26114091907", "MPV 11.1 9.0 a 12.8 fL", "RETICULOCITOS 1.2 0.5 a 1.5 %", "Muestra tomada: PROLONGACION 27"]);
  if (!r2.valores.vpm || r2.valores.vpm.valor !== "11.1") f("el VPM (MPV) del PDF no se paso a la hoja");
  if (JSON.stringify(r2.sinUsar) !== JSON.stringify(["RETICULOCITOS 1.2 0.5 a 1.5 %"])) f("sinUsar debe listar solo los renglones de resultado que no se pasaron: " + JSON.stringify(r2.sinUsar));
  if ((r.sinUsar || []).length) f("en el PDF de Luna quedaron renglones sin usar: " + JSON.stringify(r.sinUsar));
  // Rango de perro, no el del laboratorio: plaquetas 63 = Bajo; hematocrito 29.7 = Bajo
  // (el lab, con rango de humano, lo daba normal).
  const filas = sandbox.filasHemograma({ plaq: "63", hto: "29.7", hb: "15", vcm: "61,5" }, true);
  const est = {}; filas.forEach((x) => { est[x.clave] = x.estado; });
  if (est.plaq !== "Bajo" || est.hto !== "Bajo" || est.hb !== "Normal" || est.vcm !== "Bajo") f("estado con rango de perro mal calculado: " + JSON.stringify(est));
  if (filas.find((x) => x.clave === "vcm").valor !== "61,5") f("filasHemograma cambio el valor escrito (debe salir tal cual)");
  if (sandbox.filasHemograma({ plaq: "63" }, false)[0].estado !== "") f("sin rangos (no es perro) no debe decir Alto/Bajo");
  // Nada del laboratorio ni la palabra "referencia" en la hoja.
  const src = String(sandbox.generarHemogramaPDFDoc) + String(sandbox.LAB_RANGOS_FUENTE || "");
  if (/referencia|labreferencia/i.test(src)) f("la hoja PetColinas no puede decir \"referencia\" (Victor: nada que diga Referencia)");
})();
render("LabResultados", sandbox.LabResultados, { clienteId: "9", cliente: { nombreMascota: "Rocky" } }, null, "Resultados de laboratorio");
const paginaLab = { url: "data:image/jpeg;base64,AAAA", w: 1000, h: 1400 };
render("ModalHemograma (PDF con texto)", sandbox.ModalHemograma, {
  paginas: [paginaLab, paginaLab], lectura: { conTexto: true, valores: { hb: { valor: "10.1", linea: "HEMOGLOBINA 10.1" } }, fecha: "22/12/2026", edad: "2 MESES", especie: "perro" },
  ocupado: false, cliente: { nombreMascota: "Rocky", especie: "Perro" }, onCerrar: () => {}, onGuardar: () => {}
}, null, "Convertir a formato PetColinas");
render("ModalHemograma (foto)", sandbox.ModalHemograma, {
  paginas: [paginaLab], lectura: { conTexto: false, valores: {} }, ocupado: false, cliente: { nombreMascota: "Michi", especie: "Gato" },
  onCerrar: () => {}, onGuardar: () => {}
}, null, "Escribe cada valor mirando el original");
// No se genera sin marcar "Compare cada valor": el boton Generar empieza apagado.
(() => {
  hookIdx = 0; hooks = [];
  const todos = (n, ff, acc = []) => { if (!n || typeof n !== "object") return acc; if (Array.isArray(n)) { n.forEach((x) => todos(x, ff, acc)); return acc; } if (ff(n)) acc.push(n); [].concat(n.c || []).forEach((c) => todos(c, ff, acc)); return acc; };
  const arbol = sandbox.ModalHemograma({ paginas: [paginaLab], lectura: { conTexto: true, valores: { hb: { valor: "10.1", linea: "HEMOGLOBINA 10.1" } } }, ocupado: false, cliente: { especie: "Perro" }, onCerrar() {}, onGuardar() {} });
  const gen = todos(arbol, (n) => n.t === "button" && JSON.stringify(n.c || []).includes("Generar PDF PetColinas"));
  if (!gen.length || !gen[0].p.disabled) errores.push("ModalHemograma: \"Generar PDF PetColinas\" debe estar apagado hasta marcar que se comparo cada valor");
})();
// Desparasitacion: el PRODUCTO manda (que cubre y cuanto dura) y de ahi salen el
// recordatorio, la fecha y el mensaje de WhatsApp.
//   NexGard Spectra: desparasita por dentro y por fuera, efecto 35 dias.
//   Ferox: protege solo por fuera (pulgas y garrapatas), efecto 3 meses.
(() => {
  const ev = (c) => enVM(c);
  const fallo = (m) => errores.push(m);
  // Meses de CALENDARIO, no bloques de 30 dias.
  [["2026-10-15", 1, "2026-11-15"], ["2026-10-15", 3, "2027-01-15"], ["2026-01-31", 1, "2026-02-28"],
   ["2026-11-30", 3, "2027-02-28"], ["2028-01-31", 1, "2028-02-29"], ["2026-12-20", 1, "2027-01-20"]].forEach(([f, n, esp]) => {
    const r = ev(`sumarMeses("${f}", ${n})`);
    if (r !== esp) fallo(`sumarMeses(${f}, ${n}) dio ${r}, se esperaba ${esp}`);
  });
  [[30, "1 mes"], [35, "35 d\u00EDas"], [84, "3 meses"], [90, "3 meses"], [45, "45 d\u00EDas"]].forEach(([n, esp]) => {
    const r = ev(`duracionTexto(${n})`); if (r !== esp) fallo(`duracionTexto(${n}) dio "${r}", se esperaba "${esp}" (35 dias NO es "1 mes")`);
  });
  // ---- el catalogo ----
  const sp = ev('detectarAntiparasitario("NexGard Spectra 15-30kg")'), fe = ev('detectarAntiparasitario("Ferox 2.5kg")'), ng = ev('detectarAntiparasitario("NexGard")');
  if (!sp || sp.nombre !== "NexGard Spectra" || sp.dias !== 35 || sp.cobertura !== "interna_externa" || sp.tipo !== "desparasitacion") fallo("NexGard Spectra mal clasificado: " + JSON.stringify(sp));
  if (!fe || fe.dias !== 90 || fe.meses !== 3 || fe.cobertura !== "externa" || fe.tipo !== "antipulgas") fallo("Ferox debe durar 3 meses y cubrir solo por fuera: " + JSON.stringify(fe));
  if (!ng || ng.nombre !== "NexGard" || ng.cobertura !== "externa") fallo("NexGard comun no debe confundirse con Spectra: " + JSON.stringify(ng));
  if (ev('proximaFechaProducto(infoProducto("Ferox"), "2026-10-23")') !== "2027-01-23") fallo("Ferox: +3 meses desde el 23 oct debe ser el 23 ene");
  if (ev('proximaFechaProducto(infoProducto("NexGard Spectra"), "2026-10-23")') !== "2026-11-27") fallo("Spectra: +35 dias desde el 23 oct debe ser el 27 nov");
  const sg = ev('seguimientoAntiparasitario("Rocky", "2026-10-23", detectarAntiparasitario("Ferox"), "")');
  if (sg.proximaFecha !== "2027-01-23" || sg.tipo !== "antipulgas") fallo("recordatorio automatico de Ferox mal armado: " + JSON.stringify(sg));
  const sg2 = ev('seguimientoAntiparasitario("Rocky", "2026-10-23", detectarAntiparasitario("NexGard Spectra"), "")');
  if (sg2.proximaFecha !== "2026-11-27" || sg2.tipo !== "desparasitacion") fallo("recordatorio automatico de Spectra mal armado: " + JSON.stringify(sg2));
  // La cadencia de citas: el producto con plazo propio gana sobre el generico.
  [["Bravecto antipulgas", 84], ["Ferox antipulgas", 90], ["NexGard Spectra", 35], ["NexGard", 30]].forEach(([txt, d]) => {
    const r = ev(`proximaCitaSugerida(${JSON.stringify(txt)}, "2026-10-23")`);
    if (!r || r.dias !== d) fallo(`proximaCitaSugerida("${txt}") sugiere ${r && r.dias} dias, se esperaban ${d}`);
  });
  // Un desparasitante SIN plazo conocido ya no se asume antipulgas de 35 dias.
  if (ev('detectarAntiparasitario("Desparasitante generico")') !== null) fallo("'desparasit' no debe asumirse antipulgas de 35 dias");
  if (!ev('detectarDesparasitante("Pastilla desparasitante")')) fallo("detectarDesparasitante no reconoce un desparasitante");
  // El Dashboard avisa de los dos tipos.
  if (!ev('tocaReforzar({ tipo: "desparasitacion", proximaFecha: "2026-10-25", completado: false, activo: true }, "2026-10-23")')) fallo("tocaReforzar no cubre desparasitacion");
  // ---- el recordatorio manual ----
  const a1 = ev('armarRecordatorioParasitos({ mascota: "Rocky", fecha: "2026-10-23", opcion: "1" })');
  const a3 = ev('armarRecordatorioParasitos({ mascota: "Rocky", fecha: "2026-10-23", opcion: "3", tipo: "antipulgas", producto: "Ferox" })');
  const a35 = ev('armarRecordatorioParasitos({ mascota: "Rocky", fecha: "2026-10-23", opcion: "otro", diasOtro: 35, producto: "NexGard Spectra" })');
  if (a1.proximaFecha !== "2026-11-23" || a1.frecuencia !== 30 || a1.tipo !== "desparasitacion") fallo("recordatorio de 1 mes mal calculado: " + JSON.stringify(a1));
  if (a3.proximaFecha !== "2027-01-23" || a3.frecuencia !== 90) fallo("recordatorio de 3 meses mal calculado: " + JSON.stringify(a3));
  if (a35.proximaFecha !== "2026-11-27" || a35.frecuencia !== 35 || !a35.notas.includes("35 d\u00EDas")) fallo("recordatorio de 35 dias mal calculado: " + JSON.stringify(a35));
  // Sin duplicados, pero POR TIPO: dos Ferox no se acumulan; un Ferox y un Spectra si conviven.
  const f1 = ev('fusionarRecordatorio([{ id: 7, mascota: "Rocky", tipo: "antipulgas", completado: false, activo: true, proximaFecha: "2026-10-01" }], armarRecordatorioParasitos({ mascota: "rocky ", fecha: "2026-10-23", opcion: "3", tipo: "antipulgas" }))');
  if (f1.lista.length !== 1 || !f1.actualizo || f1.seg.id !== 7 || f1.seg.proximaFecha !== "2027-01-23") fallo("fusionarRecordatorio duplico o no actualizo: " + JSON.stringify(f1));
  const f2 = ev('fusionarRecordatorio([{ id: 7, mascota: "Rocky", tipo: "antipulgas", completado: false, activo: true, proximaFecha: "2026-12-01" }], armarRecordatorioParasitos({ mascota: "Rocky", fecha: "2026-10-23", tipo: "desparasitacion" }))');
  if (f2.lista.length !== 2 || f2.actualizo) fallo("un Ferox (solo por fuera) y un Spectra (por dentro) NO deben pisarse: " + JSON.stringify(f2));
  const f3 = ev('fusionarRecordatorio([{ id: 7, mascota: "Rocky", tipo: "antipulgas", completado: true }], armarRecordatorioParasitos({ mascota: "Rocky", fecha: "2026-10-23", tipo: "antipulgas" }))');
  if (f3.lista.length !== 2) fallo("un recordatorio YA completado no debe fusionarse con el nuevo");
  // ---- el mensaje: depende del producto ----
  const m = (o, h) => ev(`mensajeRecordatorioParasitos(${JSON.stringify(o)}, "${h}")`);
  const SPEC = { propietario: "Ana Diaz", mascota: "Rocky", producto: "NexGard Spectra", tipo: "desparasitacion", frecuencia: 35, ultimaFecha: "2026-10-23", proximaFecha: "2026-11-27" };
  const FER = { propietario: "Ana Diaz", mascota: "Rocky", producto: "Ferox", tipo: "antipulgas", frecuencia: 90, ultimaFecha: "2026-10-23", proximaFecha: "2027-01-23" };
  const ms = m(SPEC, "2026-11-24"), mf = m(FER, "2027-01-20");
  // El mensaje dice el ano solo si no es el actual: lo esperado depende de cuando corre la prueba.
  const delAno = (y) => y === new Date().getFullYear() ? "" : " de " + y;
  ["Hola Ana!", "Rocky", "NexGard Spectra", "23 de octubre", "desparasita por dentro y por fuera", "efecto de 35 d\u00EDas", "es el 27 de noviembre" + delAno(2026) + " (en 3 d\u00EDas)", "PetColinas"].forEach((x) => { if (!ms.includes(x)) fallo('mensaje de Spectra: falta "' + x + '" en: ' + ms); });
  ["Hola Ana!", "Ferox", "pulgas y garrapatas", "dura 3 meses", "protege por fuera", "desparasitaci\u00F3n interna es aparte", "es el 23 de enero" + delAno(2027)].forEach((x) => { if (!mf.includes(x)) fallo('mensaje de Ferox: falta "' + x + '" en: ' + mf); });
  if (/por dentro y por fuera/.test(mf)) fallo("Ferox solo protege por fuera: su mensaje NO debe decir que desparasita por dentro: " + mf);
  if (/pulgas|garrapatas/.test(ms)) fallo("Spectra desparasita por dentro y por fuera: su mensaje no debe presentarse como solo antipulgas: " + ms);
  if (!m(SPEC, "2026-11-27").includes("es hoy") || !m(SPEC, "2026-11-26").includes("es ma\u00F1ana")) fallo("el mensaje debe decir 'es hoy' / 'es ma\u00F1ana'");
  if (!m(SPEC, "2026-11-28").includes("se venci\u00F3 hace 1 d\u00EDa") || !m(SPEC, "2026-12-04").includes("hace 7 d\u00EDas")) fallo("vencido: singular y plural");
  const gen = m({ propietario: "Ana", mascota: "Rocky", producto: "Desparasitante", tipo: "desparasitacion", frecuencia: 30, ultimaFecha: "2026-10-23", proximaFecha: "2026-11-23" }, "2026-11-20");
  if (/con Desparasitante/.test(gen) || !gen.includes("se desparasit\u00F3 el 23 de octubre" + delAno(2026) + " (el tratamiento dura 1 mes)")) fallo("sin producto el mensaje no debe decir 'con Desparasitante': " + gen);
  const sinDueno = m({ propietario: "", mascota: "Luna", producto: "Frontline", tipo: "antipulgas", frecuencia: 35, ultimaFecha: "2026-10-23", proximaFecha: "2026-11-27" }, "2026-11-25");
  if (!sinDueno.startsWith("Hola! ") || !sinDueno.includes("35 d\u00EDas")) fallo("mensaje sin due\u00F1o mal armado: " + sinDueno);
  // El WhatsApp de Seguimientos usa el mensaje nuevo, y los otros tipos siguen igual.
  const wa = decodeURIComponent(ev('whatsappMsg({ tipo: "antipulgas", mascota: "Rocky", propietario: "Ana Diaz", notas: "Ferox \u2014 dura 3 meses", frecuencia: 90, ultimaFecha: "2026-10-23", proximaFecha: "2027-01-23" })'));
  if (!wa.includes("Hola Ana!") || !wa.includes("Ferox") || !wa.includes("protege por fuera")) fallo("whatsappMsg no usa el mensaje del producto: " + wa);
  if (!decodeURIComponent(ev('whatsappMsg({ tipo: "bano_regular", mascota: "Rocky", frecuencia: 21 })')).includes("ba\u00F1o")) fallo("whatsappMsg: los otros tipos deben seguir igual");
})();
// Campa\u00F1a de rese\u00F1as (M22): uno por due\u00F1o, nombres reales, ultima visita solo
// cuando la venta es inequivoca, tres redacciones y siempre el enlace directo.
(() => {
  const fallo = (m) => errores.push(m);
  const cli = [
    { id: 1, nombreMascota: "toby", nombrePropietario: "mar\u00EDa p\u00E9rez", telefono: "(809) 555-0101" },
    { id: 2, nombreMascota: "Luna", nombrePropietario: "Mar\u00EDa P\u00E9rez", telefono: "1-809-555-0101" },
    { id: 3, nombreMascota: "Coco", nombrePropietario: "Jos\u00E9 G\u00F3mez", telefono: "8095550202" },
    { id: 4, nombreMascota: "Coco", nombrePropietario: "Laura Ruiz", telefono: "8095550303" },
    { id: 5, nombreMascota: "Max", nombrePropietario: "Sin Tel", telefono: "" }];
  const ven = [{ fecha: "2026-09-12", cliente: "Toby Perez" }, { fecha: "2026-03-01", cliente: "Toby" }, { fecha: "2026-10-01", cliente: "Coco Gomez" }];
  const g = enVM("gruposResenas")(cli, ven);
  const toby = g.find((x) => x.tel === "8095550101"), coco = g.find((x) => x.tel === "8095550202");
  if (g.length !== 3) fallo("rese\u00F1as: debe haber un grupo por tel\u00E9fono y omitir los sin tel\u00E9fono: " + JSON.stringify(g));
  if (!toby || toby.mascotas.length !== 2 || toby.ultimaVisita !== "2026-09-12") fallo("rese\u00F1as: Toby y Luna son del mismo due\u00F1o y su \u00FAltima visita es la m\u00E1s reciente: " + JSON.stringify(toby));
  if (!coco || coco.ultimaVisita) fallo("rese\u00F1as: con dos \"Coco\" en el CRM no se puede saber de qui\u00E9n es la venta; no debe inventar visita: " + JSON.stringify(coco));
  const msg = (o) => enVM("mensajeResenaGoogle")(Object.assign({ duenio: "mar\u00EDa p\u00E9rez", mascotas: ["toby", "Luna"], ultimaVisita: "2026-09-12", firma: "Victor" }, o), "2026-10-24");
  const url = enVM("GOOGLE_RESENA_URL");
  [0, 1, 2].forEach((v) => {
    const m = msg({ variante: v });
    ["Mar\u00EDa", "Toby y Luna", "Victor", "septiembre", url].forEach((x) => { if (!m.includes(x)) fallo("rese\u00F1as variante " + v + ': falta "' + x + '" en: ' + m); });
    if (/Mar\u00EDa P\u00E9rez|undefined|null/.test(m)) fallo("rese\u00F1as variante " + v + ": nombre completo o valores vac\u00EDos en: " + m);
  });
  if (msg({ variante: 0 }) === msg({ variante: 1 }) || msg({ variante: 1 }) === msg({ variante: 2 })) fallo("rese\u00F1as: las tres redacciones deben ser distintas");
  const sinVisita = msg({ ultimaVisita: "", variante: 0 });
  if (/visit/.test(sinVisita)) fallo("rese\u00F1as: sin venta segura no se menciona la visita: " + sinVisita);
  const anioPasado = msg({ ultimaVisita: "2025-12-03", variante: 2 });
  if (!anioPasado.includes("diciembre de 2025")) fallo("rese\u00F1as: una visita de otro a\u00F1o debe decir el a\u00F1o: " + anioPasado);
  const sinDuenio = msg({ duenio: "", mascotas: ["Rocky"], variante: 2 });
  if (!sinDuenio.includes("familia de Rocky")) fallo("rese\u00F1as: sin nombre del due\u00F1o se saluda a la familia de la mascota: " + sinDuenio);
})();
render("CampanaResenas", sandbox.CampanaResenas, { clientes, ventas, firmaPorDefecto: "Victor" }, null, "Rese\u00F1as en Google");
// Inventario desde la factura del proveedor (M23): coincidencia solo exacta,
// la compra se SUMA al stock existente, lo nuevo entra sin codigo (lo pone la
// base) y el inventario existente no se toca.
(() => {
  const fallo = (m) => errores.push(m);
  const inv = [{ id: "7", nombre: "NexGard Spectra L", categoria: "farmaco", stock: 2, costo: 900, pventa: 1500, codigo: "MED-00007", notas: "" }];
  const ls = enVM("lineasDesdeFactura")({ items: [
    { nombre: "Nexgard  spectra l", descripcion: "Antiparasitario", categoria: "farmaco", cantidad: 6, costo_unitario: 950, dudoso: false },
    { nombre: "NexGard Spectra M", descripcion: "Antiparasitario", categoria: "farmaco", cantidad: 3, costo_unitario: null, dudoso: true },
    { nombre: "Collar rojo", descripcion: "Collar", categoria: "inventada", cantidad: "2", dudoso: false }] }, inv);
  if (ls[0].destino !== "7") fallo("factura: mismo nombre (sin importar mayusculas/espacios) debe sumarse al producto existente: " + JSON.stringify(ls[0]));
  if (ls[1].destino !== "nuevo") fallo("factura: otra talla NO es el mismo producto: " + JSON.stringify(ls[1]));
  if (ls[1].costo !== "") fallo("factura: costo ilegible queda vacio, no en 0: " + JSON.stringify(ls[1]));
  if (ls[2].categoria !== "otro" || ls[2].cantidad !== 2) fallo("factura: categoria desconocida cae en otro y la cantidad es numero: " + JSON.stringify(ls[2]));
  const cab = { proveedor: "Agrovet", numero: "F-123", fecha: "2026-10-26" };
  const sum = enVM("filaInventarioDesdeLinea")(ls[0], cab, inv[0], "999");
  if (sum.id !== "7" || sum.stock !== 8 || sum.costo !== 950 || sum.pventa !== 1500 || sum.codigo !== "MED-00007") fallo("factura: sumar a existente debe conservar id/codigo/precio y sumar stock: " + JSON.stringify(sum));
  const nuevo = enVM("filaInventarioDesdeLinea")(ls[1], cab, null, "999");
  if (nuevo.id !== "999" || nuevo.stock !== 3 || nuevo.stockInicial !== 3 || nuevo.codigo || !/F-123/.test(nuevo.notas)) fallo("factura: producto nuevo entra con su cantidad, sin codigo y con el origen anotado: " + JSON.stringify(nuevo));
  const db = enVM('denormalizeRow("pc_inventario", { id: "1", nombre: "x", codigo: "ALI-00001", descripcion: "d" })');
  if (db.codigo !== "ALI-00001" || db.descripcion !== "d") fallo("pc_inventario: codigo y descripcion deben guardarse: " + JSON.stringify(db));
  const back = enVM('normalizeRow("pc_inventario", { id: "1", nombre: "x", codigo: "ALI-00001", descripcion: "d" })');
  if (back.codigo !== "ALI-00001" || back.descripcion !== "d") fallo("pc_inventario: codigo y descripcion deben leerse: " + JSON.stringify(back));
})();
// % de ganancia sobre el costo (Victor, 26 oct): costo 962, venta 1.462 -> 52%, no 34%.
(() => {
  const m = enVM("margenSobreCosto");
  if (m(1462, 962) !== 52) errores.push("margen: costo 962 y venta 1462 debe dar 52% (sobre el costo), dio " + m(1462, 962));
  if (m(100, 100) !== 0 || m(150, 100) !== 50 || m(80, 100) !== -20) errores.push("margen: 100->100=0%, 100->150=50%, 100->80=-20%");
  if (m(100, 0) !== null || m(0, 50) !== null) errores.push("margen: sin costo o sin precio no hay porcentaje");
})();
// Proxima cita (22 dic 2026): "vacunas" contiene "unas" y proponia "Baño y corte";
// el refuerzo anual con consulta va al año; la primera vacuna a 3 semanas.
(() => {
  const sug = enVM("proximaCitaSugerida");
  const lbl = (t) => { const r = sug(t, "2026-12-22"); return r ? r.label + "/" + r.dias : "null"; };
  const casos = [
    ["Refuerzo anual ( consulta + muestra + vacunas: quintuple, bordetella y rabia)", "Refuerzo anual de vacunas/365"],
    ["Mi primera vacuna canina", "Siguiente dosis de vacuna/21"],
    ["Vacuna rabia", "Refuerzo de rabia/365"],
    ["Vacuna quíntuple", "Refuerzo de vacuna/365"],
    ["Consulta", "Control de la consulta/14"],
    ["Consulta + Vacuna rabia", "Refuerzo de rabia/365"],
    ["Hemograma", "Control con resultados/14"],
    ["Limpieza de heridas pequeña", "Curación de la herida/3"],
    ["Aplicación Doxiciclina", "Control al terminar la doxiciclina/28"],
    ["Aplicación albendazol", "Desparasitación/90"],
    ["Bravecto 10-20 kg", "Refuerzo de Bravecto/84"],
    ["Baño pequeño", "Baño y corte (cada 4 semanas)/28"],
    ["Baño medicado", "Baño medicado/7"],
    ["Corte de uñas mas pulido", "Baño y corte (cada 4 semanas)/28"],
    ["Sedación consciente", "null"],
  ];
  // Baños segun raza y tamaño (27 dic 2026).
  const banoRaza = (raza, tamano) => { const r = sug("Baño pequeño", "2026-12-22", NaN, { nombreMascota: "Toby", raza, tamano }); return r ? r.dias : null; };
  [["Shitzu", "", 21], ["shih-poo", "", 21], ["Yorkie", "", 21], ["Husky siberiano", "", 35], ["Pomerania", "", 35],
   ["Chihuahua", "", 42], ["Pitbull american blue", "", 42], ["Mestizo", "Grande (> 25 kg)", 42], ["Mestizo", "Mediano (10-25 kg)", 35],
   ["", "Pequeño (< 10 kg)", 28], ["", "", 28]].forEach(([r, t, d]) => { if (banoRaza(r, t) !== d) errores.push("proxima cita: baño de \"" + r + "\"/\"" + t + "\" debe dar " + d + " dias, dio " + banoRaza(r, t)); });
  const conMotivo = sug("Baño pequeño", "2026-12-22", NaN, { nombreMascota: "Toby", raza: "Shih tzu" });
  if (!conMotivo || !/raza de Toby/.test(conMotivo.motivo)) errores.push("proxima cita: el mensaje debe explicar que la fecha sale de la raza");
  // Cachorro de 10 semanas: la quintuple pide la siguiente dosis a las 3 semanas.
  const cach = sug("Vacuna quíntuple", "2026-12-22", 10);
  if (!cach || cach.dias !== 21) errores.push("proxima cita: quintuple a un cachorro de 10 semanas debe dar 21 dias, dio " + (cach && cach.dias));
  const adulto = sug("Vacuna quíntuple", "2026-12-22", 60);
  if (!adulto || adulto.dias !== 365) errores.push("proxima cita: quintuple a un adulto debe dar 365 dias");
  for (const [t, esperado] of casos) if (lbl(t) !== esperado) errores.push("proxima cita: \"" + t + "\" debe dar " + esperado + ", dio " + lbl(t));
  const b = enVM("bloqueProximaCitaWA")({ fecha: "2027-01-10", hora: "15:30", label: "Control" }, "Rocky");
  if (!/calendar\.google\.com\/calendar\/render\?/.test(b) || !/20270110T193000Z/.test(b)) errores.push("proxima cita: el enlace de Google Calendar no sale o no esta a la hora de RD");
  if (!enVM("msgMascotaLista")({ nombreMascota: "Rocky" }, b).includes("calendar.google.com")) errores.push("proxima cita: el aviso de mascota lista no lleva el enlace");
  if (enVM("bloqueProximaCitaWA")(null, "Rocky") !== "") errores.push("proxima cita: sin fecha no debe agregar nada");
})();
// Recetarios (M24): edad desde el nacimiento, fecha dd/mm/aaaa, y las
// indicaciones bajan de letra para caber en la hoja (y avisan si no caben).
(() => {
  const fallo = (m) => errores.push("recetario: " + m);
  const edad = enVM("edadDesdeNacimiento");
  if (edad("2023-05-10", "2026-10-28") !== "3 a\u00F1os") fallo("3 a\u00F1os y 5 meses se dice 3 a\u00F1os: " + edad("2023-05-10", "2026-10-28"));
  if (edad("2025-08-01", "2026-10-28") !== "1 a\u00F1o y 2 meses") fallo("cachorro de 14 meses: " + edad("2025-08-01", "2026-10-28"));
  if (edad("2026-06-20", "2026-10-28") !== "4 meses") fallo("4 meses: " + edad("2026-06-20", "2026-10-28"));
  if (edad("", "2026-10-28") !== "") fallo("sin fecha de nacimiento no se inventa edad");
  const iso = enVM("fechaRecetaISO");
  if (iso("28/10/2026") !== "2026-10-28" || iso("5-3-2026") !== "2026-03-05" || iso("ayer") !== null) fallo("fecha dd/mm/aaaa a ISO");
  const aj = enVM("ajustarIndicaciones");
  const medir = (t, tam) => t.length * tam * 0.5;   // letra de ancho fijo para la prueba
  const corto = aj("Apoquel 1/2 tableta cada 12 horas", medir);
  if (!corto.cabe || corto.tam !== 11) fallo("un texto corto va con la letra grande: " + JSON.stringify(corto));
  const largo = aj(Array(14).fill("Linea de indicacion numero tal con dosis").join("\n"), medir);
  if (!largo.cabe || largo.tam >= 11) fallo("un texto largo baja la letra para caber: " + JSON.stringify({ tam: largo.tam, n: largo.lineas.length }));
  const enorme = aj(Array(40).fill("Linea").join("\n"), medir);
  if (enorme.cabe) fallo("40 lineas no caben en la hoja y debe avisarse");
  if (aj("uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno", medir).lineas.some((l) => medir(l, 11) > 352 + 0.01 && l.includes(" "))) fallo("ninguna linea pasa del ancho del area");
})();
render("Recetario", sandbox.Recetario, { clientes, historias: [], medicoPorDefecto: "Dra. Naylan", usuarioNombre: "Naylan" }, null, "Recetarios");
// Busqueda de productos al facturar (28 oct 2026): palabras clave en cualquier
// orden, sin acentos, por codigo o descripcion, y solo lo que tiene stock.
(() => {
  const fallo = (m) => errores.push("buscar producto: " + m);
  const inv = [
    { id: "1", nombre: "NexGard Spectra L 15-30 kg", categoria: "farmaco", stock: 4, codigo: "MED-00003", descripcion: "Antiparasitario masticable" },
    { id: "2", nombre: "NexGard Spectra M", categoria: "farmaco", stock: 0, codigo: "MED-00004" },
    { id: "3", nombre: "Champ\u00FA de avena", categoria: "higiene", stock: 7, descripcion: "Piel sensible" },
    { id: "4", nombre: "Royal Canin Mini", categoria: "alimento", stock: 2 }];
  const b = (q, o) => enVM("buscarEnInventario")(inv, q, o).map((p) => p.id).join(",");
  if (b("spectra l") !== "1") fallo("'spectra l' encuentra la talla L con stock: " + b("spectra l"));
  if (b("spectra") !== "1") fallo("la talla M sin stock no aparece: " + b("spectra"));
  if (b("spectra", { soloConStock: false }) !== "1,2") fallo("sin filtro de stock aparecen las dos: " + b("spectra", { soloConStock: false }));
  if (b("CHAMPU avena") !== "3" || b("piel") !== "3") fallo("sin acentos ni mayusculas, y por descripcion");
  if (b("med-00003") !== "1") fallo("por codigo");
  if (b("alimento") !== "4") fallo("por categoria");
  if (b("") !== "3,1,4") fallo("sin texto: todo lo que tiene stock, en orden alfabetico: " + b(""));
})();
// Cobro al EDITAR una factura (22 dic 2026): a un baño de 800 se le agrega un
// desenrede de 690 en la factura; la devuelta tiene que calcularse con 1,490.
(() => {
  const fallo = (m) => errores.push("cobro de factura editada: " + m);
  const f = enVM("cobroFacturaEditada");
  const antes = [{ descripcion: "Ba\u00F1o peque\u00F1o", cantidad: 1, precio: 800, descuento: 0 }];
  const ahora = antes.concat([{ descripcion: "Desenrede", cantidad: 1, precio: 690, descuento: 0 }]);
  let r = f({ totalGuardado: 800, saldoGuardado: 800, lineasAntes: antes, lineasAhora: ahora });
  if (!r.editada || r.total !== 1490 || r.saldo !== 1490) fallo("baño + desenrede pendiente debe cobrar 1,490: " + JSON.stringify(r));
  r = f({ totalGuardado: 800, saldoGuardado: 0, lineasAntes: antes, lineasAhora: ahora });
  if (r.saldo !== 690) fallo("si el baño ya estaba pagado, falta solo el desenrede: " + JSON.stringify(r));
  r = f({ totalGuardado: 800, saldoGuardado: 800, lineasAntes: antes,
    lineasAhora: antes.map((it) => ({ ...it, cantidad: "1", precio: "800" })).concat([{ descripcion: "", cantidad: 1, precio: 0, descuento: 0 }]) });
  if (r.editada || r.saldo !== 800) fallo("sin cambios reales (texto vs numero, linea vacia) no cambia nada: " + JSON.stringify(r));
  r = f({ totalGuardado: 1490, saldoGuardado: 1490, lineasAntes: ahora, lineasAhora: antes });
  if (!r.editada || r.saldo !== 800) fallo("quitar el desenrede baja a 800: " + JSON.stringify(r));
  r = f({ totalGuardado: 800, saldoGuardado: 800, lineasAntes: antes, lineasAhora: null });
  if (r.editada || r.saldo !== 800) fallo("sin formulario se usa lo guardado: " + JSON.stringify(r));
})();
// Cobro doble (22 dic 2026): al partir una factura en una venta por servicio,
// el pago se reparte entre ellas; y la alerta de Caja detecta lo que sobra.
(() => {
  const fallo = (m) => errores.push("cobro doble: " + m);
  const rep = enVM("repartirAbonosEnVentas");
  const ab = [{ fecha: "2026-12-22", forma: "Tarjeta de cr\u00E9dito", monto: 1490 }];
  let r = rep(ab, [800, 690]);
  if (r[0].length !== 1 || r[0][0].monto !== 800 || r[1][0].monto !== 690 || r[1][0].fecha !== "2026-12-22") fallo("Coco: 1,490 se reparte 800 + 690: " + JSON.stringify(r));
  r = rep([{ fecha: "2026-12-22", forma: "Efectivo", monto: 6000 }], [0, 6000]);
  if (r[0].length !== 0 || r[1][0].monto !== 6000) fallo("Ruthy: el ba\u00F1o gratis no se queda con el pago del refuerzo: " + JSON.stringify(r));
  r = rep([{ fecha: "2026-12-01", monto: 500 }, { fecha: "2026-12-05", monto: 500 }], [800, 200]);
  if (r[0].length !== 2 || r[0][1].monto !== 300 || r[1][0].monto !== 200 || r[1][0].fecha !== "2026-12-05") fallo("dos abonos se parten respetando fecha: " + JSON.stringify(r));
  r = rep([{ fecha: "2026-12-01", monto: 1000 }], [500, 0]);
  if (r[0].reduce((n, a) => n + a.monto, 0) !== 1000) fallo("si sobra, se queda en la ultima venta con total: " + JSON.stringify(r));
  r = rep([{ fecha: "2026-12-01", monto: 300 }], [800, 690]);
  if (r[0][0].monto !== 300 || r[1].length !== 0) fallo("abono parcial cubre la primera: " + JSON.stringify(r));

  const det = enVM("cobrosDeMasPorVisita");
  const antes = [
    { id: 1, fecha: "2026-12-22", cliente: "Coco Plasencia", total: 800, formapago: "Tarjeta de cr\u00E9dito", abonos: [{ fecha: "2026-12-22", monto: 1490 }] },
    { id: 2, fecha: "2026-12-22", cliente: "Coco Plasencia", total: 690, formapago: "Tarjeta de cr\u00E9dito", abonos: [] }];
  let d = det(antes);
  if (d.length !== 1 || d[0].deMas !== 690 || d[0].facturado !== 1490 || d[0].entrada !== 2180) fallo("detecta el desenrede contado dos veces: " + JSON.stringify(d));
  const bien = [
    { id: 1, fecha: "2026-12-22", cliente: "Coco Plasencia", total: 800, formapago: "Tarjeta", abonos: [{ fecha: "2026-12-22", monto: 800 }] },
    { id: 2, fecha: "2026-12-22", cliente: "coco plasencia ", total: 690, formapago: "Tarjeta", abonos: [{ fecha: "2026-12-22", monto: 690 }] },
    { id: 3, fecha: "2026-12-22", cliente: "Lucky", total: 1490, formapago: "Pago pendiente", abonos: [] },
    { id: 4, fecha: "2026-12-22", cliente: "Kira", total: 800, formapago: "Efectivo" }];
  if (det(bien).length !== 0) fallo("sin cobro doble no avisa: " + JSON.stringify(det(bien)));
  if (det(antes, "2026-12-23").length !== 0) fallo("respeta la fecha desde");

  const otro = enVM("cobrosDeOtroDia")([
    { id: 5, fecha: "2026-12-03", cliente: "Shadow", total: 1150, abonos: [{ fecha: "2026-12-22", monto: 1150, forma: "Tarjeta de d\u00E9bito" }] },
    { id: 6, fecha: "2026-12-22", cliente: "Kira", total: 800, abonos: [{ fecha: "2026-12-22", monto: 800 }] }], "2026-12-22");
  if (otro.length !== 1 || otro[0].fechaVenta !== "2026-12-03" || otro[0].monto !== 1150) fallo("pago de factura vieja fechado hoy: " + JSON.stringify(otro));
})();
// La misma forma de pago en todas las pantallas (Victor, 1 ene 2027): la lista decia efectivo y la
// factura por dentro tarjeta, porque al editar cambiaba la venta y no su abono.
(() => {
  const fallo = (m) => errores.push("forma de pago: " + m);
  const js = (x) => JSON.stringify(x), TD = "Tarjeta de d\u00E9bito", TC = "Tarjeta de cr\u00E9dito";
  const pagos = enVM("pagosDeVentas"), guardar = enVM("pagosAlGuardarFactura"), texto = enVM("formaPagoDeVenta"), unaVenta = enVM("ventaConPago");
  const ab = (monto, forma, fecha = "2026-12-23") => ({ fecha, monto, forma, banco: "", por: "x" });
  const v = (id, total, forma, abonos = []) => ({ id, fecha: "2026-12-22", cliente: "Prueba", total, formapago: forma, formaPago: forma, abonos });
  // Un cobro repartido en tres servicios es UN pago, y al cambiarlo cambian los tres abonos.
  const tres = [v(1, 800, "efectivo", [ab(800, "efectivo")]), v(2, 750, "efectivo", [ab(750, "Efectivo")]), v(3, 690, "efectivo", [ab(690, "efectivo")])];
  const p3 = pagos(tres);
  if (p3.length !== 1 || p3[0].monto !== 2240) fallo("tres servicios cobrados juntos son un pago: " + js(p3));
  const lin = (vs) => vs.map((x) => ({ total: x.total, ventaId: String(x.id) }));
  let r = guardar({ grupo: tres, lineas: lin(tres), cambios: { [p3[0].clave]: TD }, formaNueva: TD, estado: "pagada" });
  if (r.some((x) => x.formaPago !== TD || x.abonos.length !== 1 || x.abonos[0].forma !== TD || x.abonos[0].fecha !== "2026-12-23") || js(r.map((x) => x.abonado)) !== "[800,750,690]") fallo("el cambio debe llegar al abono sin tocar fecha ni monto: " + js(r));
  // Pagada en dos partes: guardar sin tocar no cambia nada; corregir una parte deja la otra.
  const mixta = [v(1, 800, TD, [ab(300, "efectivo", "2026-12-22"), ab(500, TD)])], pm = pagos(mixta);
  if (pm.length !== 2 || texto(mixta[0]) !== "Efectivo + " + TD) fallo("pago en dos partes: " + js(pm));
  r = guardar({ grupo: mixta, lineas: lin(mixta), cambios: {}, formaNueva: "efectivo", estado: "pagada" });
  if (js(r[0].abonos) !== js(mixta[0].abonos) || r[0].formaPago !== TD) fallo("guardar sin cambios altera un pago en dos partes: " + js(r));
  r = guardar({ grupo: mixta, lineas: lin(mixta), cambios: { [pm[0].clave]: "Transferencia Popular Laura" }, formaNueva: "efectivo", estado: "pagada" });
  if (js(r[0].abonos.map((x) => [x.forma, x.monto])) !== js([["Transferencia Popular Laura", 300], [TD, 500]])) fallo("corregir una parte no debe tocar la otra: " + js(r));
  // Dos ventas del mismo dia con formas distintas, sin abonos: cada una conserva la suya, tambien si se quita un renglon.
  const dos = [v(1, 800, "efectivo"), v(2, 750, TC)];
  if (js(guardar({ grupo: dos, lineas: lin(dos), formaNueva: "efectivo", estado: "pagada" }).map((x) => x.formaPago)) !== js(["efectivo", TC])) fallo("guardar la factura volvio efectivo un pago con tarjeta");
  if (guardar({ grupo: dos, lineas: lin([dos[1]]), formaNueva: "efectivo", estado: "pagada" })[0].formaPago !== TC) fallo("al quitar un renglon, el que queda toma la forma del otro");
  // Lo pendiente no se vuelve pagado, lo pagado no se vuelve pendiente, y lo nuevo toma la forma escogida.
  const media = [v(1, 800, TD), v(2, 750, "Pago pendiente")];
  if (js(guardar({ grupo: media, lineas: lin(media), formaNueva: "Efectivo", estado: "pendiente" }).map((x) => x.formaPago)) !== js([TD, "Pago pendiente"])) fallo("una factura a medias pierde lo que ya se pago");
  r = guardar({ grupo: [v(1, 800, TD)], lineas: [{ total: 800, ventaId: "1" }, { total: 690 }], formaNueva: TD, estado: "pagada" });
  if (js(r.map((x) => x.formaPago)) !== js([TD, TD])) fallo("el servicio agregado debe tomar la forma de la factura: " + js(r));
  r = guardar({ grupo: [v(1, 800, "Pago pendiente", [ab(300, "efectivo")])], lineas: [{ total: 800, ventaId: "1" }], formaNueva: TD, estado: "pagada" });
  if (r[0].formaPago !== "Pago pendiente" || r[0].abonado !== 300) fallo("con abono parcial sigue pendiente: " + js(r));
  // Ventas > Editar y el portal: lo mismo para una sola venta.
  const u = unaVenta({ ...v(1, 800, "efectivo", [ab(800, "efectivo")]) }, "", { [pagos([v(1, 800, "", [ab(800, "efectivo")])])[0].clave]: TD });
  if (u.formapago !== TD || u.formaPago !== TD || u.abonos[0].forma !== TD) fallo("Ventas > Editar no cambia el abono: " + js(u));
  const s = unaVenta({ ...v(1, 800, "Transferencia"), banco: "Popular" }, TD);
  if (s.formaPago !== TD || s.formapago !== TD || s.banco !== "") fallo("una venta sin abonos debe cambiar las dos copias de la forma: " + js(s));
  // La lista, la factura por dentro y el recibo leen la misma funcion.
  const lee = enVM("formaPagoDeFactura");
  if (lee({ estado: "pendiente", metodoPago: "Efectivo", abonos: [] }) !== "Pendiente") fallo("una factura sin pagar no debe decir efectivo");
  if (lee({ estado: "pagada", metodoPago: TD, abonos: [ab(800, "efectivo")] }) !== "Efectivo") fallo("con abonos mandan los abonos");
  if (/f\.metodoPago\)|\$\{f\.metodoPago/.test(html.slice(html.indexOf("function Facturas("), html.indexOf("function ModalPagosPendientes(")).replace(/factura\.metodoPago/g, ""))) fallo("una pantalla de Facturas volvio a leer metodoPago en vez de formaPagoDeFactura");
  // El panel de cobro usa la forma escogida arriba: antes venia siempre en efectivo.
  const vp = [v(5, 800, "Pago pendiente")];
  hookIdx = 0; hooks = [];
  const panel = JSON.stringify(sandbox.PagoDeFactura({ factura: { id: "venta_x", ventaIds: ["5"], items: [] }, ventas: vp, setVentas() {}, formaLigada: TD }), (k, x) => (typeof x === "function" ? undefined : x));
  if (!panel.includes('"value":"' + TD + '","style"')) fallo("el panel de cobro no toma la forma escogida en la factura");
})();
// Cotizaciones (M25): totales al estilo Alegra, retenciones y estado vencida.
(() => {
  const fallo = (m) => errores.push("cotizacion: " + m);
  const calc = enVM("calcularCotizacion");
  const items = [{ nombre: "Consulta", cantidad: 1, precio: 1500, descPct: 0, itbis: false },
                 { nombre: "NexGard Spectra L", cantidad: 2, precio: 1000, descPct: 10, itbis: true }];
  const r = calc(items, []);
  // bruto 3500, desc 200, neto 3300, ITBIS 18% de 1800 = 324, total 3624
  if (r.subtotal !== 3500 || r.descuento !== 200 || r.neto !== 3300 || r.impuestos !== 324 || r.total !== 3624) fallo("totales: " + JSON.stringify(r));
  const rr = calc(items, ["isr10", "itbis30"]);
  // ISR 10% de 3300 = 330; ITBIS retenido 30% de 324 = 97.2 -> total 3624 - 427.2 = 3196.8
  if (rr.retenido !== 427.2 || rr.total !== 3196.8) fallo("retenciones: " + JSON.stringify({ ret: rr.retenido, total: rr.total }));
  const est = enVM("estadoCotizacion");
  if (est({ estado: "enviada", vence: "2026-10-01" }, "2026-10-29") !== "vencida") fallo("una enviada con fecha pasada esta vencida");
  if (est({ estado: "aceptada", vence: "2026-10-01" }, "2026-10-29") !== "aceptada") fallo("una aceptada no se marca vencida");
  const msg = enVM("mensajeCotizacionWA")({ numero: 7, cliente_nombre: "Mar\u00EDa P\u00E9rez", mascota: "Toby", vence: "2026-11-13" }, r);
  if (!/COT-0007/.test(msg) || !/Mar\u00EDa/.test(msg) || !/Toby/.test(msg) || !/3,624/.test(msg) || !/13\/11\/2026/.test(msg) || /P\u00E9rez/.test(msg)) fallo("mensaje WhatsApp: " + msg);
})();
render("Cotizaciones", sandbox.Cotizaciones, { clientes, tarifasGrooming: [], tarifasVet: [], inventario: [], setVentas: () => {} }, null, "Cotizaciones");
// Ordenes de compra (M26): recepcion al inventario, estado atrasada y mensaje al proveedor.
(() => {
  const fallo = (m) => errores.push("orden de compra: " + m);
  const inv = [{ id: "1", nombre: "NexGard Spectra L", stock: 2 }, { id: "2", nombre: "Shampoo avena", stock: 0 }];
  const plan = enVM("planRecepcionOC")([
    { nombre: "NexGard Spectra L", prodId: "1", cantidad: 6, precio: 1000, descPct: 10 },
    { nombre: "shampoo  AVENA", cantidad: "3", precio: 280, descPct: 0 },
    { nombre: "Collar nuevo", cantidad: 4, precio: 150 },
    { nombre: "", cantidad: 9, precio: 1 }], inv);
  if (plan.length !== 3) fallo("las lineas vacias no se reciben: " + plan.length);
  if (!plan[0].prod || plan[0].prod.id !== "1" || plan[0].cantidad !== 6 || plan[0].costo !== 900) fallo("producto elegido: suma 6 al costo con descuento (900): " + JSON.stringify(plan[0]));
  if (!plan[1].prod || plan[1].prod.id !== "2" || plan[1].cantidad !== 3) fallo("mismo nombre escrito a mano se suma al existente: " + JSON.stringify(plan[1]));
  if (plan[2].prod) fallo("un producto que no existe entra como nuevo");
  const est = enVM("estadoOrdenCompra");
  if (est({ estado: "enviada", entrega: "2026-10-20" }, "2026-10-29") !== "atrasada") fallo("enviada con entrega pasada = atrasada");
  if (est({ estado: "recibida", entrega: "2026-10-20" }, "2026-10-29") !== "recibida") fallo("recibida no se marca atrasada");
  const msg = enVM("mensajeOrdenCompraWA")({ numero: 3, proveedor: "Agrovet", entrega: "2026-11-02" }, enVM("calcularCotizacion")([{ nombre: "NexGard", cantidad: 6, precio: 1000, obs: "talla L" }], []));
  if (!/OC-0003/.test(msg) || !/6 x NexGard \(talla L\)/.test(msg) || !/02\/11\/2026/.test(msg)) fallo("mensaje: " + msg);
})();
render("OrdenesCompra", sandbox.OrdenesCompra, { inventario: [], gastos: [], refetchInventario: () => {} }, null, "rdenes de compra");
// Cuentas por pagar (M27): antiguedad como Alegra, saldo y estado.
(() => {
  const fallo = (m) => errores.push("cuentas por pagar: " + m);
  const hoy = "2026-10-29";
  const cs = [
    { total: 1000, pagado: 0, vence: "2026-11-10" },           // no vencida
    { total: 500, pagado: 200, vence: "2026-10-20" },          // vencida 9 dias, saldo 300
    { total: 800, pagado: 0, vence: "2026-09-10" },            // 49 dias
    { total: 400, pagado: 0, vence: "2026-08-10" },            // 80 dias
    { total: 900, pagado: 0, vence: "2026-06-01" },            // 150 dias
    { total: 700, pagado: 700, vence: "2026-06-01" },          // pagada: no cuenta
    { total: 999, pagado: 0, vence: "2026-06-01", anulada: true }];
  const r = enVM("antiguedadCxP")(cs, hoy);
  if (r.noVencidas !== 1000 || r.d30 !== 300 || r.d60 !== 800 || r.d90 !== 400 || r.d91 !== 900 || r.total !== 3400) fallo("tramos: " + JSON.stringify(r));
  const est = enVM("estadoCxP");
  if (est(cs[0], hoy) !== "pendiente" || est(cs[1], hoy) !== "vencida" || est(cs[5], hoy) !== "pagada" || est(cs[6], hoy) !== "anulada") fallo("estados");
  if (est({ total: 500, pagado: 100, vence: "2026-12-01" }, hoy) !== "parcial") fallo("abonada sin vencer = parcial");
  if (enVM("saldoCxP")({ total: 100.1, pagado: 100.2 }) !== 0) fallo("el saldo nunca es negativo");
  // M28: vencimiento de la factura subida. Leido > plazo de credito > se pide (nunca se inventa).
  const v = enVM("venceDesdeFactura");
  if (v({ vence: "2026-11-28" }, "2026-10-29").vence !== "2026-11-28") fallo("el vencimiento leido de la factura manda");
  const p = v({ vence: null, dias_credito: 30 }, "2026-10-29");
  if (p.vence !== "2026-11-28" || p.origen !== "plazo") fallo("credito 30 dias = fecha + 30: " + JSON.stringify(p));
  if (v({ dias_credito: 0 }, "2026-10-29").vence !== "2026-10-29") fallo("contado vence el mismo dia");
  if (v({ vence: "2026-10-01" }, "2026-10-29").origen !== "falta") fallo("un vencimiento antes de la fecha es mala lectura: se pide");
  if (v({}, "2026-10-29").vence !== "") fallo("sin vencimiento ni plazo NO se inventa uno");
  const t = enVM("textoVenceCxP");
  if (t("2026-10-29", hoy) !== "Vence hoy" || t("2026-11-03", hoy) !== "Vence en 5 días" || t("2026-10-27", hoy) !== "Venció hace 2 días") fallo("textoVenceCxP");
})();
// M29: nomina con clave. Quincenas, cuentas y que los sueldos NO esten en el codigo publico.
(() => {
  const fallo = (m) => errores.push("nomina: " + m);
  const pq = enVM("periodoQuincena");
  if (pq("2026-10-15") !== "2026-10-Q1" || pq("2026-10-16") !== "2026-10-Q2") fallo("1-15 = Q1, 16-fin = Q2");
  const rg = enVM("rangoPeriodoNomina");
  if (rg("2026-02-Q2").hasta !== "2026-02-28" || rg("2026-10-Q1").desde !== "2026-10-01") fallo("rango de la quincena");
  const mv = enVM("moverPeriodoNomina");
  if (mv("2026-12-Q2", 1) !== "2027-01-Q1" || mv("2026-01-Q1", -1) !== "2025-12-Q2") fallo("mover de quincena cruza meses y anos");
  const q = enVM("calcularQuincenaNomina")({ base: 15000, comisiones: 2500, incentivos: 1000, adelantos: 3000, descuentos: 500 });
  if (q.bruto !== 18500 || q.neto !== 15000) fallo("adelantos y descuentos restan, incentivos suman: " + JSON.stringify(q));
  // M30: tarifario por servicio (montos de mentira: el repo es publico).
  const tar = [{ id: 1, empleado_id: 7, servicio: "Baños pequeños", alias: ["Baño raza pequeña"], comision: 10 },
    { id: 2, empleado_id: 7, servicio: "Baño pequeño con línea", alias: [], comision: 20 },
    { id: 3, empleado_id: 7, servicio: "Corte de uñas + pulido canino", alias: ["Corte de uñas"], comision: 4 },
    { id: 4, empleado_id: 7, servicio: "Corte de uñas + pulido felino", alias: ["Corte de uñas felino"], comision: 5 },
    { id: 5, empleado_id: 9, servicio: "Muestra / Diagnóstico", alias: [], comision: 30 }];
  const td = (n) => (enVM("tarifaDeServicioNomina")(n, tar) || {}).id;
  if (td("baño pequeño") !== 1 || td("Baño pequeño c/línea") !== 2 || td("Corte de uñas felino") !== 4 || td("Corte de uñas") !== 3
      || td("Muestra/diagnóstico") !== 5 || td("Coprológico") !== undefined) fallo("tarifaDeServicioNomina: plurales, c/línea, la tarifa más larga gana, sin inventar");
  // A igual largo gana la que se nombra primero: el refuerzo anual que lista sus vacunas no es "Vacuna quintuple".
  const tarV = [{ id: 1, servicio: "Vacuna qu\u00EDntuple" }, { id: 2, servicio: "Vacuna rabia" }, { id: 3, servicio: "Consulta" }, { id: 4, servicio: "Refuerzo anual" }];
  const refuerzo = "Refuerzo anual ( consulta + muestra + vacunas: quintuple, bordetella y rabia)";
  [tarV, [...tarV].reverse()].forEach((lista) => {
    const q1 = (n) => (enVM("tarifaDeServicioNomina")(n, lista) || {}).id;
    if (q1(refuerzo) !== 4 || q1("Vacuna quintuple") !== 1 || q1("Refuerzo anual canino") !== 4 || q1("Consulta") !== 3) fallo("el refuerzo anual que lista sus vacunas se paga como refuerzo anual");
  });
  // Reporte de comisiones del mes (1 ene 2027): cliente, servicio y comision; jamas precio, costo ni sueldo.
  const lin = [
    { tipo: "farmacia", fecha: "2026-12-10", cliente: "Luna", servicio: "NexGard", cant: 1, venta: 7771, costo: 6661, ganancia: 1110, comision: 55.5 },
    { tipo: "servicio", fecha: "2026-12-20", cliente: "", servicio: "Ba\u00F1o peque\u00F1o", tarifa: "Ba\u00F1os peque\u00F1os", cant: 2, comision: 20 },
    { tipo: "servicio", fecha: "2026-12-02", cliente: "Coco  Ruiz", servicio: "Ba\u00F1o peque\u00F1o", tarifa: "Ba\u00F1os peque\u00F1os", cant: 1, comision: 10, cubre: true }];
  const rp = enVM("reporteComisionesNomina")({ nombre: "Ana P\u00E9rez", cargo: "Groomer", sueldo_mensual: 99123 }, lin, "2026-12");
  if (rp.total !== 85.5 || rp.totalServicios !== 30 || rp.totalProductos !== 55.5 || rp.nServicios !== 3 || rp.hasta !== "2026-12-31") fallo("reporte de comisiones: totales " + JSON.stringify(rp));
  if (rp.servicios[0].cliente !== "Coco Ruiz" || rp.resumen.length !== 1 || rp.resumen[0].cant !== 3 || rp.resumen[0].cada !== 10) fallo("reporte de comisiones: orden por fecha y resumen por servicio");
  if (/7771|6661|1110|99123/.test(JSON.stringify(rp))) fallo("el reporte de comisiones NO lleva precio, costo, ganancia ni sueldo");
  if (enVM("nombreArchivoComisiones")(rp) !== "Comisiones Ana Perez diciembre 2026.pdf") fallo("nombre del PDF de comisiones: " + enVM("nombreArchivoComisiones")(rp));
  const textos = [];
  sandbox.jspdf = { jsPDF: function () { return new Proxy({}, { get: (_, k) => k === "text" ? (t) => textos.push([].concat(t).join(" ")) : k === "splitTextToSize" ? (t) => [String(t)]
    : k === "getTextWidth" ? () => 10 : k === "getNumberOfPages" ? () => 1 : () => {} }); } };
  enVM("pdfComisionesNomina")(rp, null);
  delete sandbox.jspdf;
  const hoja = textos.join("\n");
  ["Ana P\u00E9rez", "Coco Ruiz", "Sin nombre", "2 x Ba\u00F1o peque\u00F1o", "(cubri\u00F3 el servicio)", "55.50", "RD$ 85.50", "Del 01/12/2026 al 31/12/2026"].forEach((t) => { if (!hoja.includes(t)) fallo("PDF de comisiones: falta " + t); });
  if (/7,?771|6,?661|1,?110|99,?123|undefined|NaN/.test(hoja)) fallo("PDF de comisiones: sale un precio, un costo, el sueldo o un dato vacio");
  const cn = enVM("comisionesNominaPorTarifa")([
    { fecha: "2026-10-20", area: "grooming", recibidopor: "Naylan Perez", items: [{ nombre: "3x Baño pequeño" }, { nombre: "(2) Baño pequeño" }, { nombre: "Baño pequeño c/línea", qty: 1 }] },
    { fecha: "2026-10-21", area: "veterinaria", items: [{ nombre: "Muestra/diagnóstico", qty: 2 }, { nombre: "Coprológico" }, { nombre: "NexGard", area: "farmacia" }] },
    { fecha: "2026-10-05", area: "grooming", items: [{ nombre: "Baño pequeño" }] }], tar, "2026-10-16", "2026-10-31");
  if (cn.porEmpleado[7].total !== 70 || cn.porEmpleado[9].total !== 60) fallo("comisiones por tarifa (la de Alexander aunque la registre Naylan; cantidades; solo el periodo): " + JSON.stringify(cn.porEmpleado));
  if (cn.sinTarifa.length !== 1 || cn.sinTarifa[0][0] !== "Coprológico") fallo("sin tarifa: solo servicios de vet/grooming, no farmacia: " + JSON.stringify(cn.sinTarifa));
  // Farmacia: 5% de (venta - costo) para quien VENDE (Naylan/Alexander); cortesias sin comision.
  const inv = [{ id: 50, nombre: "Nexgard Spectra 2-3.5 kg", costo: 924 }];
  const vend = [{ id: 9, clave: "naylan" }, { id: 7, clave: "alexander" }];
  const fa = enVM("comisionesNominaPorTarifa")([
    { fecha: "2026-10-20", area: "farmacia", recibidopor: "Naylan Perez", items: [{ nombre: "Nexgard Spectra 2-3.5 KG ", area: "farmacia", subtotal: 1416 }] },
    { fecha: "2026-10-20", area: "farmacia", recibidopor: "Laura", items: [{ nombre: "Nexgard Spectra 2-3.5 kg", area: "farmacia", subtotal: 1585 }] },
    { fecha: "2026-10-21", area: "farmacia", recibidopor: "Alexander", items: [{ nombre: "Cephalexin 250mg", area: "farmacia", subtotal: 270 }, { nombre: "Rimadyl", area: "farmacia", subtotal: 80 }] },
    { fecha: "2026-10-22", area: "grooming", recibidopor: "Alexander", items: [{ nombre: "Baño pequeño (cortesía casa)", subtotal: 0 }] }],
    tar, "2026-10-16", "2026-10-31", { inventario: inv, vendedores: vend, costosManual: { "cephalexin 250mg": "200" } });
  if (!fa.porEmpleado[9] || fa.porEmpleado[9].total !== 24.6) fallo("5% farmacia: (1416 - 924) x 5% = 24.60: " + JSON.stringify(fa.porEmpleado[9]));
  if (!fa.porEmpleado[7] || fa.porEmpleado[7].total !== 3.5 || fa.porEmpleado[7].sinCosto.length !== 1) fallo("costo a mano (270-200)x5% = 3.50 y Rimadyl sin costo queda pendiente, no inventado: " + JSON.stringify(fa.porEmpleado[7]));
  if (fa.cortesias !== 1) fallo("la cortesia no genera comision y se cuenta aparte");
  const pv = enVM("comisionesNominaPorTarifa")([{ fecha: "2026-10-20", area: "veterinaria", recibidopor: "Naylan Perez", items: [{ nombre: "Easotic Suspencion Otica", subtotal: 950 }] }],
    tar, "2026-10-16", "2026-10-31", { inventario: [], vendedores: vend, costosManual: {} });
  if (!pv.porEmpleado[9] || pv.porEmpleado[9].sinCosto.length !== 1 || pv.porEmpleado[9].total !== 0) fallo("un producto vendido en una venta de vet (sin tarifa) es producto: queda sin costo, no se paga a ciegas");
  // Cuando otro colaborador cubre el servicio (realizadoPor), la comision es de quien lo hizo.
  const cub = enVM("comisionesNominaPorTarifa")([{ id: 1, fecha: "2026-10-20", area: "grooming", recibidopor: "Alexander", items: [{ nombre: "Baño pequeño", realizadoPor: "Naylan" }, { nombre: "Baño pequeño" }] }],
    tar, "2026-10-16", "2026-10-31", { inventario: [], vendedores: vend, costosManual: {} });
  if (!cub.porEmpleado[9] || cub.porEmpleado[9].total !== 10 || !cub.porEmpleado[9].lineas[0].cubre || cub.porEmpleado[7].total !== 10) fallo("realizadoPor: el baño que hizo Naylan le paga a ella y el otro a Alexander: " + JSON.stringify(cub.porEmpleado));
  // Pagos de nomina anotados a mano en Gastos: se proponen para pasarlos a nomina.
  const emps = [{ id: 1, nombre: "Laura De Los Santos", activo: true }, { id: 4, nombre: "Rissy", activo: true }];
  const det = enVM("detectarPagoNomina");
  const d1 = det({ fecha: "2026-10-16", monto: 15000, proveedor: "LAURA DE LOS SANTOS", descripcion: "PRIMERA QUINCENA OCTUBRE 2026", categoria: "varios" }, emps);
  if (!d1 || d1.emp.id !== 1 || d1.tipo !== "quincena" || d1.periodo !== "2026-10-Q1") fallo("quincena pagada el 16 se lee del texto (1ra de octubre), no de la fecha: " + JSON.stringify(d1));
  const d2 = det({ fecha: "2026-10-10", monto: 800, proveedor: "RISSY ACEVEDO", descripcion: "CUBRIR SABADO 10 DE OCTUBRE" }, emps);
  if (!d2 || d2.emp.id !== 4 || d2.tipo !== "incentivo") fallo("cubrir un dia = pago extra: " + JSON.stringify(d2));
  const d3 = det({ fecha: "2026-11-02", monto: 9158, proveedor: "Rissy", descripcion: "Comisiones Octubre" }, emps);
  if (!d3 || d3.tipo !== "comision" || d3.periodo !== "2026-10-Q2") fallo("comisiones de octubre pagadas el 2 nov = comision de octubre: " + JSON.stringify(d3));
  const d4 = det({ fecha: "2026-12-03", monto: 5000, proveedor: "Rissy", descripcion: "Pago comisiones" }, emps);
  if (!d4 || d4.tipo !== "comision" || d4.periodo !== "2026-11-Q2") fallo("comisiones sin mes = las del mes anterior: " + JSON.stringify(d4));
  if (det({ fecha: "2025-10-07", monto: 2139, descripcion: "TARJETA LAURA" }, emps)) fallo("gastos de antes de la nomina nueva no se proponen");
  if (det({ fecha: "2026-10-02", monto: 601, proveedor: "LA SIRENA", descripcion: "PRODUCTOS DE LIMPIEZA" }, emps)) fallo("un gasto sin colaborador ni categoria nomina no es nomina");
  // Un adelanto se descuenta de la quincena en que se dio o de una posterior, nunca de una anterior.
  const pn = enVM("pendientesNomina");
  const movsA = [{ id: 1, empleado_id: 2, tipo: "adelanto", fecha: "2026-10-20", periodo: "2026-10-Q2", monto: 3000, pagado_ahora: true }];
  if (pn(movsA, 2, "adelanto", "2026-10-Q1").length !== 0) fallo("un adelanto del 20 oct NO se descuenta de la 1ra quincena de octubre");
  if (pn(movsA, 2, "adelanto", "2026-10-Q2").length !== 1 || pn(movsA, 2, "adelanto", "2026-11-Q1").length !== 1) fallo("se descuenta en la 2da de octubre (o la siguiente si esa no se pago)");
  const g = enVM("esGastoNomina");
  if (!g({ categoria: "nomina" }) || !g({ categoria: "Nómina" }) || g({ categoria: "insumo" })) fallo("esGastoNomina");
  const html = require("fs").readFileSync(require("path").join(__dirname, "..", "..", "index.html"), "utf8");
  const ini = html.slice(html.indexOf("const EMPLEADOS_INIT"), html.indexOf("];", html.indexOf("const EMPLEADOS_INIT")));
  if (/mensualidad:\s*[1-9]/.test(ini)) fallo("EMPLEADOS_INIT no puede llevar sueldos: el repo es publico");
})();
// El secreto del formulario NUNCA va en el repo (es publico). Se encontro escrito
// en form-to-crm.gs el 31 oct 2026 y hubo que rotarlo.
(() => {
  const fs = require("fs"), path = require("path");
  const gs = fs.readFileSync(path.join(__dirname, "..", "..", "form-to-crm.gs"), "utf8");
  const m = gs.match(/var FORM_SECRET = "([^"]*)"/);
  if (!m || m[1] !== "PEGAR_AQUI_EL_SECRETO_DE_pc_secretos") errores.push("form-to-crm.gs: FORM_SECRET debe quedar como marcador, no el secreto real (repo publico)");
})();
// Gastos fijos (30 oct 2026): un mes esta anotado si hay gasto de ese mes con la marca o la palabra clave.
(() => {
  const fallo = (m) => errores.push("gastos fijos: " + m);
  const gf = enVM("gastoFijoAnotado");
  const fijo = { id: "m", nombre: "Claro Multiplan (internet y teléfono)", buscar: "multiplan" };
  const gs = [{ fecha: "2026-01-10", descripcion: "Servicio multiplan", monto: 1499 }, { fecha: "2026-03-10", descripcion: "otra cosa", notas: "Gasto fijo: Claro Multiplan (internet y teléfono)", monto: 1542.98 }];
  if (!gf(fijo, gs, "2026-01") || !gf(fijo, gs, "2026-03") || gf(fijo, gs, "2026-02")) fallo("anotado por palabra clave (registros viejos) o por la marca; febrero sin registro = pendiente");
})();
render("GastosFijos", sandbox.GastosFijos, { gastos: [], setGastos: () => {}, mes: "2026-10" }, null, "Gastos fijos");
render("NominaSegura", sandbox.NominaSegura, { ventas: [], gastos: [], setGastos: () => {}, pagosNom: [], ventasMes: [], mesActual: "2026-10" }, null, "Nómina");
render("CuentasPorPagar", sandbox.CuentasPorPagar, { gastos: [], setGastos: () => {}, inventario: [] }, null, "Cuentas por pagar");
render("ModalFacturaProveedor", sandbox.ModalFacturaProveedor, { inventario: [], onCerrar: () => {}, onGuardado: () => {} }, null, "Cargar factura de proveedor");
render("Inventario", sandbox.Inventario, { inventario: [{ id: "1", nombre: "Royal Canin Mini", categoria: "alimento", stock: 3, codigo: "ALI-00001", descripcion: "Alimento seco" }], setInventario: () => {}, ventas: [], deleteInv: () => {}, refetchInventario: () => {} }, null, "ALI-00001");
// "Mascota lista" pide la rese\u00F1a en Google con el enlace que abre DIRECTO la
// ventana de escribirla (lo usan el CRM del admin y el portal de la doctora).
(() => {
  const fallo = (m) => errores.push(m);
  const url = enVM("GOOGLE_RESENA_URL");
  if (!/^https:\/\/search\.google\.com\/local\/writereview\?placeid=ChIJ[\w-]+$/.test(url)) fallo("GOOGLE_RESENA_URL debe abrir directo la rese\u00F1a de Google: " + url);
  const msg = enVM('msgMascotaLista({ nombrePropietario: "Ana Diaz", nombreMascota: "Rocky" })');
  if (!msg.includes(url) || !msg.includes("Rocky") || !msg.includes("RD$400")) fallo("el aviso de mascota lista debe conservar su texto y llevar el enlace de la rese\u00F1a: " + msg);
})();
render("ProgramarDesparasitacion", sandbox.ProgramarDesparasitacion, {
  inicial: { mascota: "Rocky", producto: "Bravecto", opcion: "3", fecha: "2026-10-23", tipo: "antipulgas" },
  clientes: [{ id: 1, nombreMascota: "Rocky", nombrePropietario: "Ana Diaz", telefono: "8095551234" }],
  seguimientos: [], setSeguimientos: () => {}, onCerrar: () => {}
}, null, "Programar pr\u00F3xima desparasitaci\u00F3n");
render("ModalArqueo", sandbox.ModalArqueo, {
  fecha: "2026-10-07", ocupado: false, onCerrar: () => {}, onCerrarCaja: () => {},
  resumen: { saldo_inicial: 1000.25, entradas_efectivo: 799.50, salidas_efectivo: 0, teorico_efectivo: 1799.75 }
}, null, "Debe haber en la gaveta");
render("ModalMovimientoCaja", sandbox.ModalMovimientoCaja, {
  fecha: "2026-10-07", metodos: ["EFECTIVO","TRANSFERENCIA"], ocupado: false,
  onCerrar: () => {}, onGuardar: () => {}
}, null, "Retiro al banco");
// El formateador con centavos: si alguien lo cambia por RD() se pierden los
// centavos y el arqueo deja de cuadrar.
// RDc se declara con `const`, que en un contexto de vm NO queda como propiedad
// del objeto global: hay que evaluarlo desde dentro.
(() => {
  const r = vm.runInContext('RDc(1799.75)', sandbox);
  if (!/1,799\.75/.test(r)) errores.push('RDc(1799.75) dio "' + r + '", deberia mostrar los centavos');
  const cero = vm.runInContext('RDc(0)', sandbox);
  if (!/0\.00/.test(cero)) errores.push('RDc(0) dio "' + cero + '", deberia ser 0.00');
  // Y que NO redondee como RD(), que es lo que esconderia los centavos.
  const viejo = vm.runInContext('RD(1799.75)', sandbox);
  if (/\.75/.test(viejo)) errores.push('RD() ya no redondea: alguien lo cambio, revisa que no rompa el resto de la app');
})();
render("Cobros", sandbox.Cobros, {
  ventas: ventas.concat([{ id: 99991, fecha: "2026-01-05", cliente: "Doky Diaz",
    servicio: "Baño pequeño", total: 1289, formapago: "Pago pendiente" }]),
  setVentas: () => {},
  clientes: [{ id: 1, nombreMascota: "Doky Diaz", nombrePropietario: "Ana Diaz", telefono: "8095551234" }]
}, null, "Total por cobrar");
render("AvisoCitasProximas", sandbox.AvisoCitasProximas, {
  citas: [{ id: 5001, fecha: new Date(Date.now() + 864e5).toISOString().slice(0, 10),
    hora: "10:00", nombreMascota: "Doky Diaz", nombreCliente: "Ana Diaz",
    telefono: "8095551234", servicio: "Baño y corte", estado: "pendiente" }],
  setCitas: () => {}, clientes: []
}, null, "sin recordatorio enviado");
render("EstadoSync", sandbox.EstadoSync, {});
render("Planes", sandbox.Planes, {
  paquetes: [{ id: 1, mascota: "Doky Diaz", nombre: "Plan 6 baños", banostotal: 6,
    banosusados: 2, precio: 3995, fecha: "2026-08-01", vence: "2027-04-01", estado: "activo" }],
  setPaquetes: () => {}, clientes: [{ id: 1, nombreMascota: "Doky Diaz" }],
  ventas: [], setVentas: () => {}
}, null, "Planes prepagados");
// Plan preventivo anual (27 dic 2026, idea del reel de Victor).
const planPrevPrueba = { id: 2, mascota: "Luna Oviedo", nombre: "Plan preventivo anual (perro)", banostotal: 9,
  banosusados: 1, precio: 8500, fecha: "2026-12-27", vence: "2027-12-27", estado: "activo",
  incluye: [{ clave: "vacunas", nombre: "Refuerzo anual de vacunas", cant: 1, usados: 1, fechas: ["2026-12-27"] },
            { clave: "control", nombre: "Consulta de control", cant: 2, usados: 0, fechas: [] },
            { clave: "desparasitacion", nombre: "Desparasitaci\u00F3n interna", cant: 4, usados: 0, fechas: [] },
            { clave: "hemograma", nombre: "Hemograma", cant: 1, usados: 0, fechas: [] },
            { clave: "coprologico", nombre: "Coprol\u00F3gico", cant: 1, usados: 0, fechas: [] }] };
render("PlanPreventivoSeccion", sandbox.PlanPreventivoSeccion, {
  paquetes: [planPrevPrueba], setPaquetes: () => {}, clientes: [{ id: 1, nombreMascota: "Luna Oviedo" }],
  setVentas: () => {}, tarifasVet: []
}, null, "Plan preventivo anual");
// Fuera de venta (Victor 27 dic): sin planes vendidos la seccion no sale; con uno vendido se ve sin vender.
if (enVM("PLAN_PREVENTIVO_A_LA_VENTA") === false) {
  hookIdx = 0; hooks = [];
  const vacio = sandbox.PlanPreventivoSeccion({ paquetes: [], setPaquetes: () => {}, clientes: [], setVentas: () => {}, tarifasVet: [] });
  if (vacio !== null) errores.push("plan preventivo fuera de venta: la seccion no debe salir sin planes vendidos");
}
(() => {
  const fallo = (m) => errores.push("plan preventivo: " + m);
  const cat = enVM("PLANES_PREVENTIVOS");
  const perro = cat.find((p) => p.id === "prev_perro");
  const tar = [{ nombre: "Consulta", precio: 1500 }, { nombre: "Refuerzo anual (qu\u00EDntuple+giardia+bordetella+rabia)", precio: 4400 },
    { nombre: "Aplicaci\u00F3n albendazol", precio: 300 }, { nombre: "Hemograma", precio: 800 }, { nombre: "Coprol\u00F3gico", precio: 600 }];
  const v = enVM("valorPlanPreventivo")(perro, tar);
  if (v.total !== 10000) fallo("perro por separado = 10,000 con las tarifas de hoy: " + v.total);
  if (v.lineas.some((l) => l.deRespaldo)) fallo("con todas las tarifas no se usa respaldo");
  const caro = enVM("valorPlanPreventivo")(perro, tar.map((t) => t.nombre === "Consulta" ? { ...t, precio: 1700 } : t));
  if (caro.total !== 10400) fallo("el precio sale de la tarifa VIVA (consulta 1,700 x 2): " + caro.total);
  if (enVM("valorPlanPreventivo")(perro, []).lineas.filter((l) => l.deRespaldo).length !== 5) fallo("sin tarifas marca respaldo");
  const pp = enVM("precioPlanPreventivo");
  if (pp(10000, 15) !== 8500 || pp(10700, 15) !== 9100 || pp(10000, 0) !== 10000) fallo("precio con descuento redondeado a 50");
  const usar = enVM("usarServicioPlan");
  let r = usar(planPrevPrueba, "control", "2027-01-10");
  if (!r || r.incluye[1].usados !== 1 || r.banosusados !== 2 || r.incluye[1].fechas[0] !== "2027-01-10") fallo("usar un control: " + JSON.stringify(r && r.incluye[1]));
  if (usar(planPrevPrueba, "vacunas") !== null) fallo("no se usa lo que ya se agoto");
  r = enVM("deshacerServicioPlan")(r, "control");
  if (!r || r.incluye[1].usados !== 0 || r.banosusados !== 1) fallo("deshacer devuelve el uso");
  if (enVM("paqueteDe")("Luna Oviedo", [planPrevPrueba]) !== null) fallo("el plan preventivo NO cuenta como plan de banos");
  if (!enVM("planPreventivoDe")("luna oviedo", [planPrevPrueba])) fallo("se encuentra por mascota sin importar mayusculas");
  const quedan = enVM("restantesPlanPreventivo")(planPrevPrueba).map((x) => x.clave + ":" + x.quedan).join(",");
  if (quedan !== "control:2,desparasitacion:4,hemograma:1,coprologico:1") fallo("restantes: " + quedan);
  const fila = enVM("filaPlanPreventivo")(perro, "Rocky", "9", 8500, "2026-12-27");
  if (fila.banostotal !== 9 || fila.vence !== "2027-12-27" || fila.incluye.length !== 5) fallo("fila nueva: " + JSON.stringify(fila));
  if (enVM("incluyeDe")({ incluye: JSON.stringify(fila.incluye) }).length !== 5) fallo("incluye que llega como texto");
  // "¿Como siguio?" a los 2 dias de la consulta, una sola vez.
  const s = enVM("seguimientoComoSiguio")("Luna", "2026-12-27", { nombrePropietario: "Caroline Barett", telefono: "8095551234" });
  if (s.proximaFecha !== "2026-12-29" || s.frecuencia !== 0 || s.telefono !== "8095551234") fallo("como siguio: " + JSON.stringify(s));
  const m = enVM("mensajeComoSiguio")(s);
  if (!/^Hola Caroline!/.test(m) || !/Luna/.test(m) || !/27\/12/.test(m)) fallo("mensaje como siguio: " + m);
  if (/Aylein/.test(m)) fallo("el mensaje no nombra a una doctora que ya no trabaja aqui");
  // Comision de la doctora por un servicio del plan (Victor 27 dic): su tarifa normal
  // sobre el precio con el descuento del plan (15% -> 85% de la comision).
  const filaD = enVM("filaPlanPreventivo")(perro, "Rocky", "9", 8500, "2026-12-27", 15);
  if (filaD.incluye[1].desc !== 15 || filaD.incluye[1].tarifa !== "Consulta") fallo("la fila guarda tarifa y descuento");
  const vU = enVM("ventaUsoPlan")(filaD, "control", "2027-01-10", 777);
  if (vU.total !== 0 || vU.area !== "veterinaria" || vU.items[0].planPreventivo.desc !== 15 || !/^Consulta/.test(vU.items[0].nombre)) fallo("venta de uso: " + JSON.stringify(vU));
  const usadoD = enVM("usarServicioPlan")(filaD, "control", "2027-01-10", 777);
  if (usadoD.incluye[1].ventas[0] !== "777") fallo("el uso guarda el id de su venta");
  const tarN = [{ servicio: "Consulta", comision: 300, empleado_id: "naylan" }];
  const com = enVM("comisionesNominaPorTarifa")([vU], tarN, "2027-01-01", "2027-01-31", {});
  if (!com.porEmpleado.naylan || com.porEmpleado.naylan.total !== 255) fallo("consulta del plan: 300 x 85% = 255: " + JSON.stringify(com.porEmpleado));
  const anul = { ...vU, items: [{ ...vU.items[0], planPreventivo: { ...vU.items[0].planPreventivo, anulado: true } }] };
  const com2 = enVM("comisionesNominaPorTarifa")([anul], tarN, "2027-01-01", "2027-01-31", {});
  if (com2.porEmpleado.naylan && com2.porEmpleado.naylan.total !== 0) fallo("un uso deshecho no paga comision");
  const normal = { ...vU, items: [{ nombre: "Consulta", qty: 1 }] };
  if (enVM("comisionesNominaPorTarifa")([normal], tarN, "2027-01-01", "2027-01-31", {}).porEmpleado.naylan.total !== 300) fallo("una consulta normal sigue pagando 300");
})();
render("ModalChequeo", sandbox.ModalChequeo, {
  mascota: "Doky Diaz", fecha: "2026-08-17",
  clientes: [{ id: 1, nombreMascota: "Doky Diaz" }],
  veterinario: "Doctora", onCerrar: () => {}, onGuardado: () => {}
}, null, "Chequeo de 5 puntos");
render("Reactivacion", sandbox.Reactivacion, {
  clientes: [{ id: 1, nombreMascota: "Doky Diaz", nombrePropietario: "Ana Diaz",
    telefono: "8095551234", ultimaVisita2025: "2026-06-01" }],
  ventas: [{ id: 1, fecha: "2026-06-01", cliente: "Doky Diaz", total: 1289, area: "grooming" }]
}, null, "Reactivaci");
render("AvisoReactivacion", sandbox.AvisoReactivacion, {
  clientes: [{ id: 1, nombreMascota: "Doky Diaz", telefono: "8095551234" }],
  ventas: [{ id: 1, fecha: new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10),
    cliente: "Doky Diaz", total: 1289 }],
  setTab: () => {}
});
// OJO: la fecha va relativa a hoy, no fija. El aviso solo muestra lo que cae
// dentro de su ventana (unos días por delante y 45 hacia atrás), así que una
// fecha escrita a mano caduca sola con el tiempo y la prueba deja de llegar a
// la vista aunque el componente esté perfecto.
render("AvisoAntiparasitarios", sandbox.AvisoAntiparasitarios, {
  seguimientos: [{ id: 9001, mascota: "Gucci Brito", propietario: "", telefono: "",
    tipo: "antipulgas", proximaFecha: new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10),
    completado: false, activo: true,
    notas: "NexGard — toca reforzar la protección (35 días)" }],
  clientes: [{ id: 1, nombreMascota: "Gucci Brito", nombrePropietario: "Dianny Brito", telefono: "" }],
  ventas: [], setTab: () => {}
}, null, "sin tel");
render("Candidatos", sandbox.Candidatos, {});
render("WhatsAppInbox", sandbox.WhatsAppInbox, {});
render("PantallaWhatsApp", sandbox.PantallaWhatsApp, {}, null, "Seguimientos");
// El menu lateral: si esto se rompe no se pierde una vista, se pierde la
// navegacion entera y la app queda inservible.
render("MenuLateral", sandbox.MenuLateral, {
  tab: "dashboard", setTab: () => {}, badges: { ventas: 3 },
  abierto: false, setAbierto: () => {}, mini: false, setMini: () => {}
}, null, "Inventario");
render("MenuLateral (encogido)", sandbox.MenuLateral, {
  tab: "ventas", setTab: () => {}, badges: {},
  abierto: true, setAbierto: () => {}, mini: true, setMini: () => {}
}, null, "pc-menu-abierto");
// Toda pestaña tiene que caer en un grupo del menu, o desaparece de la
// navegacion sin que nada falle: seguiria existiendo pero sin forma de llegar.
(() => {
  const sinGrupo = (sandbox.TABS || []).filter((t) => !sandbox.GRUPOS_MENU.includes(t.grupo));
  if (sinGrupo.length) {
    errores.push("Pestañas que no salen en el menú: " + sinGrupo.map((t) => t.id).join(", "));
  }
})();
// La cola de seguimientos: se prepara el estado con una fila para que se
// ejercite la tarjeta de verdad y no solo el "no hay nada pendiente".
render("SeguimientosWA", sandbox.SeguimientosWA, {}, (h) => {
  const i = h.findIndex((x) => Array.isArray(x) && x.length === 0);
  if (i < 0) throw new Error("no se encontró el estado 'filas'");
  h[i] = [{ id: 1, telefono: "18095551212", propietario: "Viannesa", mascota: "Shayna",
    tipo: "vacuna", estado: "pendiente", motivo: "Toca su baño medicado el 2026-09-09",
    texto: "Hola Viannesa 👋 A Shayna le toca su baño medicado (09/09)." }];
  const j = h.findIndex((x) => x === true);   // cargando
  if (j >= 0) h[j] = false;
}, "le toca su baño medicado");
render("Llamadas", sandbox.Llamadas, {});
// Reportes no estaba cubierto y es donde se leen las cifras del mes: si algo
// aqui revienta, Victor ve una pantalla en blanco justo cuando va a decidir.
// Las ventas van con la fecha del mes en curso para que la comparativa y el
// ritmo diario se ejerciten de verdad (en un mes cerrado no se calcula ritmo).
const mesActual = new Date().toISOString().slice(0, 7);
render("Reportes", sandbox.Reportes, {
  ventas: ventas.map((v) => ({ ...v, fecha: mesActual + "-08" })),
  gastos: [{ id: "g1", fecha: mesActual + "-03", monto: 5000, categoria: "Alquiler" }],
  pagosNom: [{ id: "p1", mes: mesActual, totalPagado: 20000, comisiones: 3000 }],
  empleados: []
}, null, "punto de equilibrio");
render("ConfigFiscal", sandbox.ConfigFiscal, {}, null, "Datos del negocio");
// ResumenMes se renderiza dentro de Reportes, pero el React falso no baja a los
// hijos: createElement(ResumenMes, ...) devuelve el nodo sin ejecutar el
// componente. Hay que llamarlo aparte o la prueba de arriba no lo tocaria.
const mesTotales = (m, ing) => ({ mes: m, ingresos: ing, egresos: 25e3, utilidad: ing - 25e3, servicios: 3 });
render("ResumenMes", sandbox.ResumenMes, {
  comparativa: {
    actual: mesTotales(mesActual, 18e4),
    anterior: mesTotales("2026-08", 15e4),
    anioPasado: mesTotales("2025-09", 0),
    vsAnterior: 20, vsAnioPasado: null
  },
  PE: 203739,
  ritmoPE: { falta: 23739, diasQuedan: 5, porDia: 4748 },
  nombreMes: (m) => m
}, null, "punto de equilibrio");

const historiaEjemplo = { id: "h1", clienteid: "9", fecha: "2026-09-01", tipo: "Consulta",
  descripcion: "Otitis externa", veterinario: "Dra. Valentina", diagnostico: "Otitis",
  tratamiento: "Limpieza diaria del oído", medicamentos: "Otomax 1 gota c/12h, Amoxicilina 250mg c/12h x 7 días",
  proximacita: "2026-09-15", notas: "" };
render("ModalHistoriaDesdeFactura", sandbox.ModalHistoriaDesdeFactura, {
  factura, cliente: { ...clientes[0], nombre: "Rocky" }, historias: [historiaEjemplo], onCerrar: () => {}
}, null, "Receta");
// La receta no es un componente: se comprueba el papel que produce. Sin esto,
// un error ahi no sale hasta que alguien le da a imprimir con el cliente
// delante.
(() => {
  impreso = "";
  try { sandbox.imprimirReceta(historiaEjemplo, { ...clientes[0], nombre: "Rocky" }); }
  catch (e) { errores.push("imprimirReceta: " + e.message); return; }
  ["Otomax", "Amoxicilina", "Rocky", "Dra. Valentina", "Otitis"].forEach((t) => {
    if (!impreso.includes(t)) errores.push(`imprimirReceta: falta "${t}" en la receta impresa`);
  });
  // Los medicamentos van uno por renglon: si se pierde la separacion, el dueño
  // recibe un parrafo en vez de una lista.
  if ((impreso.match(/<li>/g) || []).length !== 2) {
    errores.push("imprimirReceta: los medicamentos no quedaron en renglones separados");
  }
})();

// Las comisiones estaban escritas a mano en quince sitios y ahora salen de una
// sola funcion. Esto fija los valores vigentes: si alguien los cambia sin
// querer, se paga mal a alguien y no se nota hasta que reclame.
[["grooming", 0.12], ["vet", 0.30], ["vet_valentina", 0.40], ["farmacia", 0.05]].forEach(([k, v]) => {
  const r = sandbox.comisionPct(k);
  if (r !== v) errores.push(`comisionPct("${k}") devolvió ${r}, se esperaba ${v}`);
});
// Y que acepte las dos formas de escribirlo: "30" y "0.30" son el mismo 30%.
// PC_CONFIG se declara con `let`, y eso en un contexto de vm NO queda como
// propiedad del objeto global: hay que tocarlo desde dentro.
[["35", 0.35], ["0.35", 0.35], ["", 0.30]].forEach(([valor, esperado]) => {
  const r = enVM(`PC_CONFIG.comision_vet = ${JSON.stringify(valor)}; comisionPct("vet");`);
  if (r !== esperado) errores.push(`comisionPct con "${valor}" devolvió ${r}, se esperaba ${esperado}`);
});
enVM('delete PC_CONFIG.comision_vet;');

// Stock al facturar (26 oct 2026): sin stock no se factura, se descuenta lo
// vendido, la comprobacion es contra la BASE y dos ventas simultaneas no se
// llevan la misma ultima unidad. Base falsa en memoria.
async function pruebaStock() {
  const fallo = (m) => errores.push("stock: " + m);
  const inv = [{ id: "1", nombre: "NexGard Spectra L", stock: 5 }, { id: "2", nombre: "Ferox", stock: 0 }, { id: "3", nombre: "NexGard Spectra M", stock: 9 }];
  const ls = enVM("lineasStockVenta")([
    { prodId: "1", qty: 2, area: "farmacia", nombre: "2x NexGard Spectra L" },
    { area: "farmacia", nombre: "1x nexgard spectra l", qty: 1 },
    { area: "grooming", nombre: "Ba\u00F1o", qty: 1 },
    { categoria: "farmacia", nombre: "Producto nuevo", qty: 1 },
    { categoria: "farmacia", prodId: "3", qty: 1, sinControlStock: true }], inv);
  if (ls.length !== 1 || ls[0].prod.id !== "1" || ls[0].qty !== 3) fallo("se suman las lineas del mismo producto, y no cuentan servicios, productos que no existen ni altas rapidas: " + JSON.stringify(ls));
  const dif = enVM("diferenciaStockFactura");
  const d1 = dif([{ descripcion: "NexGard Spectra L", cantidad: 1 }], [{ descripcion: "NexGard Spectra L", cantidad: 3 }, { descripcion: "Ba\u00F1o", cantidad: 1 }], inv);
  if (d1.descontar.length !== 1 || d1.descontar[0].qty !== 2 || d1.devolver.length) fallo("editar factura de 1 a 3 descuenta solo 2: " + JSON.stringify(d1));
  const d2 = dif([{ descripcion: "NexGard Spectra L", cantidad: 3 }], [{ descripcion: "NexGard Spectra L", cantidad: 1 }], inv);
  if (d2.devolver.length !== 1 || d2.devolver[0].qty !== 2 || d2.descontar.length) fallo("bajar de 3 a 1 devuelve 2: " + JSON.stringify(d2));
  const d3 = dif([{ descripcion: "Ferox", cantidad: 1 }], [{ descripcion: "Ferox", cantidad: 1 }], inv);
  if (d3.descontar.length || d3.devolver.length) fallo("guardar sin cambiar productos no mueve el stock: " + JSON.stringify(d3));
  let db = {};
  const orig = { supaFetch: sandbox.supaFetch, fetch: sandbox.fetch, supaAccessToken: sandbox.supaAccessToken, auditar: sandbox.auditar };
  let alPatch = null;
  sandbox.supaAccessToken = async () => "t";
  sandbox.auditar = () => {};
  sandbox.supaFetch = async (t, m, body, q) => {
    if (m === "GET") {
      const ids = /id=in\.\((.*)\)/.test(q) ? decodeURIComponent(q.match(/id=in\.\((.*)\)/)[1]).split(",").map((x) => x.replace(/"/g, "")) : [q.match(/id=eq\.([^&]+)/)[1]];
      return ids.filter((i) => i in db).map((i) => ({ id: i, stock: db[i] }));
    }
    if (m === "PATCH") { db[q.match(/id=eq\.([^&]+)/)[1]] = body.stock; return true; }
  };
  sandbox.fetch = async (url, o) => {
    const id = decodeURIComponent(url.match(/id=eq\.([^&]+)/)[1]), esperado = Number(url.match(/stock=eq\.(-?\d+)/)[1]);
    if (alPatch) { const f = alPatch; alPatch = null; f(); }
    if (db[id] !== esperado) return { ok: true, json: async () => [] };
    db[id] = JSON.parse(o.body).stock;
    return { ok: true, json: async () => [{ id, stock: db[id] }] };
  };
  try {
    const desc = enVM("descontarStockVenta");
    db = { "1": 5, "2": 0 };
    let r = await desc([{ prod: inv[0], qty: 2 }]);
    if (!r.ok || db["1"] !== 3) fallo("vender 2 de 5 debe dejar 3: " + JSON.stringify(r) + " " + JSON.stringify(db));
    db = { "1": 5, "2": 0 };
    r = await desc([{ prod: inv[0], qty: 1 }, { prod: inv[1], qty: 1 }]);
    if (r.ok || !r.faltantes.length || r.faltantes[0].nombre !== "Ferox" || db["1"] !== 5) fallo("sin stock de Ferox no se factura NADA de la venta: " + JSON.stringify(r) + " " + JSON.stringify(db));
    db = { "1": 1 };
    r = await desc([{ prod: { ...inv[0], stock: 50 }, qty: 2 }]);
    if (r.ok || db["1"] !== 1) fallo("manda lo que dice la base, no lo que hay en pantalla: " + JSON.stringify(r));
    db = { "1": 5 };
    alPatch = () => { db["1"] = 1; };   // otra caja vende 4 en el mismo instante
    r = await desc([{ prod: inv[0], qty: 2 }]);
    if (r.ok || db["1"] !== 1) fallo("dos ventas simultaneas no pueden llevarse la misma ultima unidad: " + JSON.stringify(r) + " " + JSON.stringify(db));
    if (!/quedan 0 unidades/.test(enVM("mensajeSinStock")([{ nombre: "Ferox", disponible: 0, pedido: 1 }]))) fallo("el aviso debe decir cuantas quedan");
  } finally { Object.assign(sandbox, orig); }
}

// ── Hermanos y fichas del formulario (30 dic 2026) ──
{
  const fallo = (m) => errores.push("Hermanos: " + m);
  const cs = [
    { id: 1798654893510, nombreMascota: "Luna P\u00e9rez", especie: "Perro", nombrePropietario: "Ana P\u00e9rez", telefono: "809-555-1234", notas: "Nos conocio por: Instagram | Servicio: Ba\u00f1o" },
    { id: 1798654893511, nombreMascota: "Iris P\u00e9rez", especie: "Gato", nombrePropietario: "Ana P\u00e9rez", telefono: "1 (809) 555-1234", notas: "Nos conocio por: Instagram" },
    { id: 7, nombreMascota: "luna perez", nombrePropietario: "", telefono: "8095551234", notas: "" },
    { id: 8, nombreMascota: "Toby", nombrePropietario: "Ana P\u00e9rez", telefono: "829-555-0000", notas: "" },
    { id: 9, nombreMascota: "Sin tel", nombrePropietario: "Ana P\u00e9rez", telefono: "", notas: "" }, { id: 10, nombreMascota: "Sin tel 2", nombrePropietario: "", telefono: "", notas: "" }];
  const mapa = enVM("mapaHermanos")(cs), h = (c) => enVM("hermanosDe")(c, mapa).map((x) => x.nombreMascota).join("|");
  if (h(cs[0]) !== "Iris P\u00e9rez") fallo("mismo tel\u00e9fono = hermanas, sin contar la ficha repetida: " + h(cs[0]));
  if (h(cs[3]) !== "" || h(cs[4]) !== "") fallo("un tocayo o una ficha sin tel\u00e9fono no son hermanos: " + h(cs[3]) + "/" + h(cs[4]));
  const props = { clientes: cs, setClientes() {}, ventas: [], setVentas() {}, historias: [], citas: [], setTab() {}, setCrmClienteInicial() {} };
  render("CRM > ficha con hermanos", sandbox.CRM || enVM("CRM"), props, (hk) => { hk[1] = "detalle"; hk[2] = cs[0]; }, "TarjetaHermanos");
  render("Inscripciones con hermanos", enVM("TabNotificaciones"), { clientes: cs, setClientes() {}, notifLeidas: new Set() }, null, "Hermanos: Iris P\u00e9rez");
  // Editar una ficha del formulario NO crea otra; una "de venta" si se crea.
  const editar = (sel) => {
    const orig = sandbox.fetch, out = { subidas: [], lista: cs.slice() };
    sandbox.fetch = async (u, o) => { if (o && o.method === "POST") out.subidas.push(JSON.parse(o.body)); return { ok: true, status: 201, json: async () => [], text: async () => "" }; };
    const comp = enVM("CRM"), pr = { ...props, setClientes: (f) => { out.lista = typeof f === "function" ? f(cs) : f; } };
    hookIdx = 0; hooks = []; comp(pr);
    hooks[0] = { ...sel, nombrePropietario: "Ana P\u00e9rez D\u00edaz" }; hooks[1] = "nuevo"; hooks[2] = sel; hooks[7] = true; hookIdx = 0;
    const busca = (n) => { if (!n || typeof n !== "object") return null; if (Array.isArray(n)) { for (const x of n) { const y = busca(x); if (y) return y; } return null; }
      if (n.p && typeof n.p.onClick === "function" && /Guardar/i.test(JSON.stringify(n.c || ""))) return n.p.onClick; return busca(n.c); };
    const guardar = busca(comp(pr)); if (!guardar) fallo("no encontr\u00e9 el bot\u00f3n Guardar de la ficha"); else guardar();
    sandbox.fetch = orig; return out;
  };
  let e = editar(cs[0]);
  if (e.lista.length !== cs.length || e.lista[0].id !== cs[0].id || e.lista[0].nombrePropietario !== "Ana P\u00e9rez D\u00edaz") fallo("editar una ficha del formulario cre\u00f3 otra: " + e.lista.length);
  e = editar({ id: 90003, _deVenta: true, nombreMascota: "De venta", telefono: "8095550000" });
  if (e.lista.length !== cs.length + 1 || "_deVenta" in e.lista[cs.length]) fallo("guardar una ficha que solo ven\u00eda de ventas debe crearla (sin la marca interna)");
}

// ── Fotos que manda el cliente (M48): se abren con enlace firmado y solo si hay ──
async function pruebaFotos() {
  const fallo = (m) => errores.push("Fotos del cliente: " + m), orig = sandbox.fetch, pedidos = [];
  const filas = [{ id: "a", clienteid: 7, tipo: "carnet", path: "7/a.jpg", creado: "2026-12-30T15:00:00Z" }, { id: "b", clienteid: 7, tipo: "mascota", path: "7/b.jpg", creado: "2026-12-30T15:00:00Z" }];
  try {
    sandbox.fetch = async (u, o) => { pedidos.push(String(u)); return { ok: true, status: 200, text: async () => "", json: async () => /object\/sign\/mascotas$/.test(u) ? JSON.parse(o.body).paths.map((path) => ({ path, signedURL: "/object/sign/mascotas/" + path + "?token=t" })) : filas }; };
    const f = await enVM("cargarFotosCliente")(7);
    if (f.length !== 2 || !/\/storage\/v1\/object\/sign\/mascotas\/7\/a\.jpg\?token=t$/.test(f[0].url)) fallo("no arma el enlace firmado: " + JSON.stringify(f));
    if (!/clienteid=eq\.7&lista=eq\.true&oculta=eq\.false/.test(pedidos[0]) || pedidos.some((u) => /object\/public/.test(u))) fallo("debe pedir solo las de esa ficha, listas y sin ocultar: " + pedidos);
    pedidos.length = 0; if ((await enVM("cargarFotosCliente")("venta_x")).length || pedidos.length) fallo("una ficha que solo viene de ventas no se consulta");
    render("Ficha con foto y carnet", enVM("FotosDelCliente"), { clienteId: 7, nombre: "Luna" }, (hk) => { hk[0] = f; }, "Carnet de vacunas");
    hookIdx = 0; hooks = []; if (enVM("FotosDelCliente")({ clienteId: 7 }) !== null) fallo("sin fotos no debe salir ningún cuadro");
    render("Inscripción con foto", enVM("TabNotificaciones"), { clientes: [{ id: 7, nombreMascota: "Luna", telefono: "8095551234", notas: "Nos conocio por: Instagram" }], setClientes() {}, notifLeidas: new Set() }, (hk) => { hk[2] = { 7: { mascota: true, carnet: true } }; }, "foto y su carnet de vacunas");
    if (!/pc_mascota_fotos", "PATCH", \{ clienteid: winner\.id \}/.test(script)) fallo("al unir fichas, las fotos deben pasar a la que se queda");
  } finally { sandbox.fetch = orig; }
}

// Cancelar una factura y volver a cobrarla (Victor, 30 dic 2026): el stock bajaba dos veces.
async function pruebaCancelarFactura() {
  const fallo = (m) => errores.push("cancelar factura: " + m);
  const inv = [{ id: "10", nombre: "PetCalm pastilla", stock: 8 }, { id: "11", nombre: "Nexgard Spectra 3.6-7kg", stock: 0 }];
  // 1) "2x": dos pastillas de 40 son 80, no 160, aunque la factura se abra y se guarde.
  const lf = enVM("lineaFacturaDeVenta");
  const de = (it) => { const r = lf(it); return [r.descripcion, r.cantidad, r.precio].join("|"); };
  if (de({ nombre: "2x PetCalm pastilla", precio: 80, subtotal: 80, qty: 2, prodId: "10" }) !== "PetCalm pastilla|2|40") fallo("2 pastillas por 80 son 40 cada una: " + de({ nombre: "2x PetCalm pastilla", precio: 80, subtotal: 80, qty: 2 }));
  if (de({ nombre: "PetCalm", precioUnit: 40, subtotal: 80, qty: 2 }) !== "PetCalm|2|40") fallo("la linea del portal ya trae precio por unidad");
  const conDesc = lf({ nombre: "3x Champu", precio: 1000, subtotal: 900, descPct: 10, qty: 3 });
  if (Math.round(conDesc.precio * 3 * 0.9) !== 900) fallo("con descuento el total no puede cambiar: " + JSON.stringify(conDesc));
  if (de({ nombre: "Baño", precio: 800, subtotal: 720, descPct: 10 }) !== "Baño|1|800") fallo("una sola unidad conserva su precio y su descuento");
  if (lf({ nombre: "2x PetCalm", precio: 80, qty: 2, prodId: "10" }).prodId !== "10") fallo("la linea debe conservar el producto exacto");
  // 2) Cuanto se devuelve al cancelar.
  const dev = enVM("lineasDevolucionVenta"), n = (v) => dev(v, inv).map((l) => l.prod.id + "x" + l.qty).join(",");
  if (n({ fecha: "2026-12-24", items: [{ nombre: "2x PetCalm pastilla", area: "farmacia" }] }) !== "10x2") fallo("la cantidad escrita en el nombre tambien vuelve");
  if (n({ fecha: "2026-12-24", area: "farmacia", servicio: "3x PetCalm pastilla" }) !== "10x3") fallo("una venta sin desglose (Mi Vitrina) tambien devuelve");
  if (n({ fecha: "2026-10-01", items: [{ nombre: "PetCalm pastilla", qty: 1 }] }) !== "") fallo("antes del 26 oct facturar no descontaba: no se devuelve");
  // 3) Lo que ya esta facturado y sin pagar.
  const pend = enVM("pendientesConProducto"), v17 = { id: 1, fecha: "2026-12-17", cliente: "Luna Perez", formapago: "Pago pendiente", total: 1462, items: [{ nombre: "Nexgard Spectra 3.6-7kg", prodId: "11", qty: 1 }] };
  const lin = [{ prod: inv[1], qty: 1 }];
  if (pend("Luna", lin, [v17], "2026-12-01").length !== 1) fallo("debe reconocer que Luna es Luna Perez, con lo mismo sin pagar");
  if (pend("Luna", lin, [{ ...v17, formapago: "Efectivo", formaPago: "Efectivo" }], "2026-12-01").length) fallo("si ya esta pagada no se avisa");
  if (pend("Rocky", lin, [v17], "2026-12-01").length || pend("Luna", [{ prod: inv[0], qty: 1 }], [v17], "2026-12-01").length) fallo("otra mascota u otro producto no se avisa");
  // 4) El stock solo vuelve por lo que se borro de verdad, y nunca pisa lo que otra caja movio.
  let db = { "10": 8 }, enMedio = null, sinRed = false;
  const orig = { supaFetch: sandbox.supaFetch, auditar: sandbox.auditar };
  sandbox.auditar = () => {};
  sandbox.supaFetch = async (t, m, body, q) => {
    if (sinRed) return m === "GET" ? null : { error: 500 };
    const id = decodeURIComponent(q.match(/id=eq\.([^&]+)/)[1]);
    if (m === "GET") return id in db ? [{ id, stock: db[id] }] : [];
    if (enMedio) { const f = enMedio; enMedio = null; f(); }
    if (db[id] !== Number(q.match(/stock=eq\.(-?\d+)/)[1])) return [];
    db[id] = body.stock; return [{ id }];
  };
  try {
    const borrar = enVM("borrarVentasYDevolver"), v = { id: 5, fecha: "2026-12-24", items: [{ nombre: "2x PetCalm pastilla", prodId: "10", qty: 2 }] };
    let r = await borrar([v], inv, async () => ({ borradas: 1 }));
    if (db["10"] !== 10 || r.movs.length !== 1) fallo("cancelar devuelve 2: " + JSON.stringify(db));
    r = await borrar([v], inv, async () => ({ borradas: 0 }));
    if (db["10"] !== 10 || r.sinMover.length !== 1) fallo("cancelarla otra vez desde otro equipo no devuelve de mas: " + JSON.stringify(db));
    r = await borrar([v], inv, async () => ({ borradas: null }));
    if (db["10"] !== 10 || r.fallidas !== 1) fallo("si no se pudo borrar, el stock no se mueve");
    r = await borrar([v], inv, () => undefined);
    if (db["10"] !== 10 || !r.noPermitido) fallo("en el portal de la doctora no se borra ni se devuelve");
    db = { "10": 8 }; enMedio = () => { db["10"] = 5; };   // otra caja vende 3 en el mismo instante
    r = await enVM("devolverStockVenta")([{ prod: inv[0], qty: 2 }]);
    if (db["10"] !== 7) fallo("devolver no puede borrar la venta de otra caja (8 - 3 + 2 = 7): " + db["10"]);
    sinRed = true; r = await enVM("devolverStockVenta")([{ prod: inv[0], qty: 2 }]); sinRed = false;
    if (r.movs.length || r.fallos.length !== 1) fallo("sin internet debe DECIR que no se devolvio");
    db = { "10": 9 };
    r = await enVM("guardarConteoStock")("10", 8, 6);
    if (r.ok || r.ahora !== 9 || db["10"] !== 9) fallo("si el stock cambio mientras se contaba, no se pisa: " + JSON.stringify(r));
  } finally { Object.assign(sandbox, orig); }
  // 5) El aviso en pantalla: producto, lo que dice el sistema y cuantos hay.
  render("ConfirmarStock", enVM("ConfirmarStock"), {}, (h) => {
    h[0] = [{ motivo: "Se canceló la factura #1.", lineas: [{ id: "10", nombre: "PetCalm pastilla", texto: "Se devolvieron 2 unidades al inventario." }] }]; h[1] = { "10": 10 };
  }, "El sistema dice: ");
}

(async () => {
await pruebaStock();
await pruebaFotos();
await pruebaCancelarFactura();
if (errores.length) {
  console.error("❌ Vistas que se romperían en pantalla:\n");
  errores.forEach((e) => console.error("  • " + e));
  console.error("\nNormalmente es una función que se llama pero ya no existe.");
  process.exit(1);
}
console.log(`✓ Vistas principales renderizan sin errores (42 comprobadas + la receta impresa, las comisiones, el menú y la caja).`);
})();
