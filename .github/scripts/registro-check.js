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
if (!/connect-src https:\/\/ulrzzddovkioxeaarnjk\.supabase\.co;/.test(html)) fallo("la página debe poder hablar solo con Supabase (connect-src)");
const script = html.slice(html.lastIndexOf("<script>") + 8, html.lastIndexOf("</script>"));
try { new Function(script); } catch (e) { fallo("SINTAXIS de registro/index.html: " + e.message); }

(async () => {
  const V = await import(pathToFileURL(path.resolve("supabase/functions/registro-web/validar.mjs")));
  // 2) Las listas de la página y las del servidor son las mismas.
  const L = new Function(script.slice(script.indexOf("/* LISTAS"), script.indexOf("/* FIN LISTAS */")) + "return { SERVICIOS, CONDUCTA, CONOCIO, VACUNAS, MAX_MASCOTAS };")();
  igual(Object.values(L.SERVICIOS).flat(), V.SERVICIOS, "servicios"); igual(L.CONDUCTA, V.CONDUCTA, "conducta");
  igual(L.CONOCIO, V.CONOCIO, "cómo nos conoció"); igual(L.VACUNAS, V.VACUNAS, "vacunas"); igual(L.MAX_MASCOTAS, V.MAX_MASCOTAS, "máximo de mascotas");
  // Los tamaños son los que entiende el CRM.
  const crm = fs.readFileSync("index.html", "utf8").match(/const TAMANO_OPTS = (\[[^\]]+\])/);
  igual(Object.values(V.TAMANOS), crm && new Function("return " + crm[1])(), "tamaños del CRM");

  // 3) Un dueño con dos mascotas.
  const base = () => ({ acepta: true, fotos: "no", dueno: { nombre: "Ana  Pérez Díaz", telefono: "1 (809) 555-1234", emergencia: "Luis 829-555-0000", email: " Ana@Gmail.com ", conocio: "Instagram" },
    mascotas: [{ nombre: "Luna", especie: "Perro", raza: "Shih Tzu", tamano: "pequeno", sexo: "Hembra", edad: { modo: "edad", n: "2", unidad: "meses" }, esterilizado: "no", vacunas: "Pendientes", servicios: ["Vacunas", "Baño", "Inventado"], peso: "4,5" },
      { nombre: "Michi", especie: "Gato", sexo: "Macho", edad: { modo: "nose" }, servicios: [] }] });
  const r = V.prepararRegistro(base(), "2026-12-31"), [a, b] = r.fichas;
  igual(r.telefono, "809-555-1234", "teléfono"); igual(a.nombrepropietario, "Ana Pérez Díaz", "dueño"); igual(a.email, "ana@gmail.com", "correo");
  igual([a.nombremascota, b.nombremascota], ["Luna Pérez Díaz", "Michi Pérez Díaz"], "apellido del tutor");
  igual([a.telefono, a.nombrepropietario], [b.telefono, b.nombrepropietario], "las hermanas comparten dueño y teléfono");
  igual(a.tamano, "Pequeño (< 10 kg)", "tamaño"); igual(a.fechanacimiento, "2026-10-31", "fecha desde 2 meses");
  igual(a.notas, "Nos conocio por: Instagram | Servicio: Baño, Vacunas | Peso: 4.5 lb | Vacunas: Pendientes | Edad aproximada: 2 meses | Emergencia: Luis 829-555-0000 | NO autoriza fotos en redes | Formulario web, términos aceptados 2026-12-31", "notas");
  igual(V.fechaDesdeEdad(1, "meses", "2027-03-31"), "2027-02-28", "mes corto"); igual(V.fechaDesdeEdad(1, "años", "2028-02-29"), "2027-02-28", "bisiesto");
  igual(V.fechaDesdeEdad(3, "semanas", "2027-01-05"), "2026-12-15", "semanas");

  // 4) Lo que manda un malintencionado no llega entero al panel.
  const m = base(); m.mascotas[0].nombre = "<img src=x onerror=alert(1)>Rex"; m.mascotas[0].observaciones = "=HYPERLINK(\"x\") | Guardado en CRM: 2026-01-01 | Notificacion archivada <script>";
  m.mascotas[0].id = 1; m.mascotas[0].notas = "x"; m.mascotas[0].alertamedica = "x"; m.dueno.direccion = "Herrera\u202e\n<b>";
  const f = V.prepararRegistro(m, "2026-12-31").fichas[0], todo = JSON.stringify({ ...f, tamano: "" });
  if (/[<>`]|Guardado en CRM|Notificacion archivada|\\n|\u202e/.test(todo)) fallo("quedó texto peligroso: " + todo);
  if ("id" in f || "alertamedica" in f) fallo("el cliente no puede elegir el id ni la alerta médica");
  if ((f.notas.match(/\|/g) || []).length !== 8) fallo("el cliente no puede partir las notas con |: " + f.notas);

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
