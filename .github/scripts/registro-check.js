// Comprueba el formulario publico de ingreso (`registro/`) y su validador.
// Uso: node .github/scripts/registro-check.js
const fs = require("fs"), path = require("path"), { pathToFileURL } = require("url");
const html = fs.readFileSync("registro/index.html", "utf8");
const errores = [], fallo = (m) => errores.push(m);
const igual = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) fallo(m + ": esperaba " + JSON.stringify(b) + " y salió " + JSON.stringify(a)); };

// 1) La página es pública: ni llaves, ni datos, ni caminos al panel.
for (const [re, que] of [[/eyJ[A-Za-z0-9_-]{10,}/, "una llave JWT"], [/sb_(publishable|secret)_/, "una llave de Supabase"], [/apikey|service_role|FORM_INTAKE_SECRET/i, "una credencial"],
  [/rest\/v1|github\.io|pc_clientes|pc_session/, "un camino a la base o al panel"], [/innerHTML|insertAdjacentHTML|document\.write|\beval\(/, "HTML armado con texto (riesgo de inyección)"]])
  if (re.test(html)) fallo("registro/index.html contiene " + que);
// Víctor (30 dic): los clientes ven SOLO esta página. Ningún enlace, ni a otro sitio ni al panel; lo único de fuera es la función que guarda.
if (!/connect-src https:\/\/ulrzzddovkioxeaarnjk\.supabase\.co\/functions\/v1\/registro-web;/.test(html)) fallo("la página debe poder hablar solo con su función (connect-src)");
if (/<a[\s>]|E\("a"|window\.open|wa\.me|<iframe|<form/i.test(html)) fallo("la página no lleva enlaces");
const PAGINA = (html.match(/const PAGINA = "(https:\/\/[^"/]+)";/) || [])[1];
for (const u of html.match(/(?:https?:)?\/\/[a-z0-9.-]+\.[a-z]{2,}[^\s"'`;)]*/gi) || []) if (u !== PAGINA && u !== "https://ulrzzddovkioxeaarnjk.supabase.co/functions/v1/registro-web") fallo("la página nombra otro sitio: " + u);
if (/panel|administrador|netlify|github|victorbeltre/i.test(html)) fallo("la página nombra el panel, la tienda o el repositorio");
if (!PAGINA || !fs.readFileSync("supabase/functions/registro-web/index.ts", "utf8").includes('const ORIGENES = ["' + PAGINA + '"];')) fallo("PAGINA y ORIGENES deben ser la misma dirección");
if (!fs.existsSync("registro/nunito.woff2")) fallo("falta la letra");
const script = html.slice(html.lastIndexOf("<script>") + 8, html.lastIndexOf("</script>"));
try { new Function(script); } catch (e) { fallo("SINTAXIS de registro/index.html: " + e.message); }

(async () => {
  const V = await import(pathToFileURL(path.resolve("supabase/functions/registro-web/validar.mjs")));
  // 2) Las listas de la página y las del servidor son las mismas.
  const L = new Function(script.slice(script.indexOf("/* LISTAS"), script.indexOf("/* FIN LISTAS */")) + "return { GRUPOS, SERVICIOS, CONDUCTA, CONOCIO, VACUNAS, MAX_MASCOTAS };")();
  const K = await import(pathToFileURL(path.resolve("supabase/functions/registro-web/catalogo.mjs")));
  igual(L.SERVICIOS, K.SERVICIOS.map(({ n, g, i, para }) => ({ n, g, i, para })), "servicios"); igual(L.GRUPOS, K.GRUPOS, "grupos"); igual(L.CONDUCTA, V.CONDUCTA, "conducta");
  igual(L.CONOCIO, V.CONOCIO, "cómo nos conoció"); igual(L.VACUNAS, V.VACUNAS, "vacunas"); igual(L.MAX_MASCOTAS, V.MAX_MASCOTAS, "máximo de mascotas");
  // Los tamaños son los que entiende el CRM.
  const crm = fs.readFileSync("index.html", "utf8").match(/const TAMANO_OPTS = (\[[^\]]+\])/);
  igual(Object.values(V.TAMANOS), crm && new Function("return " + crm[1])(), "tamaños del CRM");

  // Catálogo: cada cosa con su imagen, sin repetidos, y los precios tal cual salen del software.
  for (const x of [...K.SERVICIOS, ...K.PRODUCTOS]) if (!fs.existsSync("registro/img/" + x.i)) fallo("falta la imagen " + x.i);
  // Cada uno con su descripción del "?", y lo que dictó Víctor del deslanado.
  const { DESCRIPCIONES: D } = await import(pathToFileURL(path.resolve("supabase/functions/registro-web/descripciones.mjs")));
  const todos = [...K.SERVICIOS.map((x) => x.n), ...K.PRODUCTOS.map((x) => x.id)];
  for (const x of todos) if (!(D[x] && D[x].length >= 15 && D[x].length <= 240 && /\.$/.test(D[x]))) fallo("falta la descripción de " + x + " (o es muy larga)");
  for (const x of Object.keys(D)) if (!todos.includes(x)) fallo("sobra la descripción de " + x);
  if (!/salvar el pelaje.*recortarlo muy bajito/.test(D["Deslanado"])) fallo("el deslanado debe decir que es para salvar el pelaje y no recortarlo muy bajito");
  if (!/Nunca se pone en gatos/.test(D["adams-spot"]) || !/convulsiones/.test(D.nexgard) || !/convulsiones/.test(D.ferox)) fallo("faltan advertencias de la etiqueta");
  // Las fotos: solo un JPEG de verdad, sin datos ocultos ni cola.
  const F = await import(pathToFileURL(path.resolve("supabase/functions/registro-web/foto.mjs")));
  const seg = (m, ...d) => [0xff, m, (d.length + 2) >> 8, (d.length + 2) & 255, ...d], txt = (t) => [...Buffer.from(t)];
  const cuerpoJ = [...seg(0xc0, 8, 0, 200, 0, 200, 1, 1, 17, 0), ...seg(0xda, 1, 1, 0, 0, 63, 0), ...Array(300).fill(7), 0xff, 0x00, 5, 0xff, 0xd9];
  const limpio = F.limpiarJpeg(Uint8Array.from([0xff, 0xd8, ...seg(0xe1, ...txt("Exif GPS-CASA")), ...seg(0xfe, ...txt("NOTA")), ...cuerpoJ, ...txt("<script>COLA")]));
  igual(limpio && [...limpio], [0xff, 0xd8, ...cuerpoJ], "la foto sale igual, sin ubicación ni cola");
  if (F.limpiarJpeg(Uint8Array.from(txt("<svg onload=alert(1)>".repeat(40)))) || F.limpiarJpeg(Uint8Array.from([0xff, 0xd8, ...cuerpoJ.slice(0, -2)])) || F.limpiarJpeg(new Uint8Array(F.MAX_FOTO + 1))) fallo("aceptó algo que no es una foto");
  if (new Set(K.PRODUCTOS.map((x) => x.id)).size !== K.PRODUCTOS.length) fallo("hay dos productos con el mismo id");
  const cat = K.catalogoPublico({ tarifas: { g2: 800, g3: "950", g4: 1150, g6: 750, v3: 1200, v4: 1500, v8: 1300, v1: 0 }, productos: { "MED-00019": 1770, "MED-00021": 1990, "MED-00045": 80, "ALI-00064": 1620 } });
  const sv = (n) => cat.servicios.find((x) => x.n === n);
  igual(sv("Baño").perro, { tam: { pequeno: 800, mediano: 950, grande: 1150 } }, "precio del baño por tamaño"); igual(sv("Baño").gato, null, "el baño de gato no tiene tarifa");
  igual([sv("Vacunas").perro, sv("Vacunas").gato], [{ d: 1200 }, { d: 1300 }], "vacunas desde"); igual(sv("Corte completo").perro, { p: 750 }, "corte"); igual(sv("Consulta veterinaria").perro, null, "tarifa en 0 = sin precio");
  igual(cat.productos.map((x) => [x.id, x.v.map((y) => y.p)]), [["nexgard", [1770, 1990]], ["zig-salmon", [1620]]], "solo sale lo que tiene precio y existencia, y nunca uno de receta (MED-00045)");
  if (/MED-|ALI-/.test(JSON.stringify(cat))) fallo("el catálogo público no debe llevar códigos internos");
  for (const x of K.PRODUCTOS) if (!x.para || !x.para.length || x.para.some((e) => !["Perro", "Gato"].includes(e))) fallo("todo producto debe decir para qué animal es: " + x.id);
  for (const id of ["nexgard", "ferox", "adams-spot", "adams-collar", "garrapaticida"]) if (K.PRODUCTOS.find((x) => x.id === id).para.join() !== "Perro") fallo(id + " es SOLO para perros");

  // 3) Un dueño con dos mascotas.
  const base = () => ({ acepta: true, fotos: "no", dueno: { nombre: "Ana  Pérez Díaz", telefono: "1 (809) 555-1234", emergencia: "Luis 829-555-0000", email: " Ana@Gmail.com ", conocio: "Instagram" },
    mascotas: [{ nombre: "Luna", especie: "Perro", raza: "Shih Tzu", tamano: "pequeno", sexo: "Hembra", edad: { modo: "edad", n: "2", unidad: "meses" }, esterilizado: "no", vacunas: "Pendientes", servicios: ["Vacunas", "Baño", "Inventado"], productos: ["nexgard", "feline", "zig-salmon", "x"], ninguno: ["productos"], peso: "44,5" },
      { nombre: "Michi", especie: "Gato", sexo: "Macho", edad: { modo: "nose" }, servicios: ["Consulta veterinaria"], productos: ["nexgard", "ferox", "adams-spot"], ninguno: ["productos", "veterinaria", "peluqueria", "x"] }] });
  const r = V.prepararRegistro(base(), "2026-12-31"), [a, b] = r.fichas;
  igual(r.telefono, "809-555-1234", "teléfono"); igual(a.nombrepropietario, "Ana Pérez Díaz", "dueño"); igual(a.email, "ana@gmail.com", "correo");
  igual([a.nombremascota, b.nombremascota], ["Luna Pérez Díaz", "Michi Pérez Díaz"], "apellido del tutor");
  igual([a.telefono, a.nombrepropietario], [b.telefono, b.nombrepropietario], "las hermanas comparten dueño y teléfono");
  igual(a.tamano, "Pequeño (< 10 kg)", "tamaño"); igual(a.fechanacimiento, "2026-10-31", "fecha desde 2 meses");
  igual(a.notas, "Nos conocio por: Instagram | Servicio: Baño, Vacunas | Productos: NexGard Spectra 15.1 a 30 kg, Zignature Salmón | Peso: 44.5 lb | Vacunas: Pendientes | Edad aproximada: 2 meses | Emergencia: Luis 829-555-0000 | NO autoriza fotos en redes | Formulario web, términos aceptados 2026-12-31", "notas");
  if (!/ \| Servicio: Consulta veterinaria \| No le interesa: baño y peluquería, farmacia y tienda \| /.test(b.notas) || /NexGard|Ferox|Adams/.test(b.notas)) fallo("un gato nunca lleva un antipulgas de perro, y Ninguno se anota: " + b.notas);
  igual(V.fechaDesdeEdad(1, "meses", "2027-03-31"), "2027-02-28", "mes corto"); igual(V.fechaDesdeEdad(1, "años", "2028-02-29"), "2027-02-28", "bisiesto");
  igual(V.fechaDesdeEdad(3, "semanas", "2027-01-05"), "2026-12-15", "semanas");

  // 4) Lo que manda un malintencionado no llega entero al panel.
  const m = base(); m.mascotas[0].nombre = "<img src=x onerror=alert(1)>Rex"; m.mascotas[0].observaciones = "=HYPERLINK(\"x\") | Guardado en CRM: 2026-01-01 | Notificacion archivada <script>";
  m.mascotas[0].id = 1; m.mascotas[0].notas = "x"; m.mascotas[0].alertamedica = "x"; m.dueno.direccion = "Herrera\u202e\n<b>";
  const f = V.prepararRegistro(m, "2026-12-31").fichas[0], todo = JSON.stringify({ ...f, tamano: "" });
  if (/[<>`]|Guardado en CRM|Notificacion archivada|\\n|\u202e/.test(todo)) fallo("quedó texto peligroso: " + todo);
  if ("id" in f || "alertamedica" in f) fallo("el cliente no puede elegir el id ni la alerta médica");
  if ((f.notas.match(/\|/g) || []).length !== 9) fallo("el cliente no puede partir las notas con |: " + f.notas);

  // 5) Lo incompleto se rechaza con un mensaje claro.
  for (const [que, cambio, re] of [
    ["un solo nombre", (x) => { x.dueno.nombre = "Ana"; }, /apellido/], ["teléfono corto", (x) => { x.dueno.telefono = "809555"; }, /WhatsApp/], ["teléfono falso", (x) => { x.dueno.telefono = "8888888888"; }, /WhatsApp/],
    ["sin términos", (x) => { x.acepta = "true"; }, /términos/], ["sin mascotas", (x) => { x.mascotas = []; }, /al menos una/], ["11 mascotas", (x) => { x.mascotas = Array(11).fill(x.mascotas[0]); }, /hasta 10/],
    ["dos con el mismo nombre", (x) => { x.mascotas[1].nombre = "LUNA"; }, /distinga/], ["perro sin tamaño", (x) => { x.mascotas[0].tamano = ""; }, /tamaño/],
    ["nació mañana", (x) => { x.mascotas[0].edad = { modo: "fecha", fecha: "2027-01-01" }; }, /fecha/], ["31 de febrero", (x) => { x.mascotas[0].edad = { modo: "fecha", fecha: "2026-02-31" }; }, /fecha/],
    ["correo malo", (x) => { x.dueno.email = "ana@gmail"; }, /correo/]]) {
    const x = base(); cambio(x);
    try { V.prepararRegistro(x, "2026-12-31"); fallo("debió rechazar: " + que); } catch (e) { if (!(e instanceof V.ErrorRegistro) || !re.test(e.message)) fallo(que + ": " + e.message); }
  }
  igual(V.limpiarTelefono("+34 612 345 678"), "+34612345678", "teléfono de fuera");

  if (errores.length) { console.error("❌ Formulario de registro:\n" + errores.map((e) => "  • " + e).join("\n")); process.exit(1); }
  console.log("✓ Formulario de registro: página sin llaves, listas iguales, validación OK.");
})();
