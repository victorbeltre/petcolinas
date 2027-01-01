# CLAUDE.md - PetColinas

## NEGOCIO
PetColinas - Veterinaria, Plaza Las Colinas, Santo Domingo Oeste, RD
Dueno: Victor Ballas | petcolinasrd@gmail.com
App: https://victorbeltre.github.io/petcolinas/
Supabase: https://ulrzzddovkioxeaarnjk.supabase.co

## USUARIOS
admin@petcolinas.com -> Admin
naylan@petcolinas.com -> Vet 30% (veterinaria) + 5% (farmacia/ventas)
valentina@petcolinas.com -> Vet 40% (sin usuario en Supabase Auth)
alexander@petcolinas.com -> Groomer
veterinaria@petcolinas.com -> Caja (factura y registra ventas, sin ver el negocio)

Las contrasenas NO van en este archivo: el repo es PUBLICO. Viven en el gestor
de claves de Victor.

Aylein Santiago ya NO tiene acceso (20 Ago 2026, ya no labora con nosotros). Su
historial de ventas/comisiones se conserva intacto (Regla Critica 2), pero se
quito de las listas activas de seleccion (nueva venta, nueva vacuna, etc).

## REGLA CRITICA 1 - authChecked
supaGetSession() NO es async. authChecked debe iniciar en TRUE si no hay sesion.
La sesion (pc_session) vive en sessionStorage, NO en localStorage (21 Ago 2026):
cada pestaña del navegador queda con su propia sesion independiente, para poder
tener admin y doctora abiertos en pestañas distintas sin que se pisen. A cambio,
cerrar la pestaña cierra la sesion (hay que volver a iniciar sesion la proxima).
const [authChecked, setAuthChecked] = useState(() => {
  try {
    const s = sessionStorage.getItem('pc_session');
    if (!s) return true;
    const p = JSON.parse(s);
    if (p.expires_at && Date.now()/1e3 > p.expires_at) return true;
    return false;
  } catch { return true; }
});

Sesion vencida (28 oct 2026): si el token ya no sirve (401) aunque el reloj del equipo
diga que no ha vencido, `supaFetch` lo renueva UNA vez (`renovarSesion`) y repite. Si no
se puede, `avisarSesionVencida` manda a la pantalla de entrada con un aviso. Antes la app
seguia con la llave publica y mostraba pantallas VACIAS ("sin ventas registradas",
facturas viejas del cache) sin decir por que: paso en una Mac con Safari.

## REGLA CRITICA 2 - Filtro Aylein historico
Todos los servicios vet hasta Mar 2026 = Aylein.
Valentina solo ve servicios con su nombre explicito.
recibidopor vacio en vet historico = Aylein por defecto.

## REGLA CRITICA 3 - Verificar sintaxis ANTES de deployar
const script = html.slice(html.lastIndexOf('<script>')+8, html.lastIndexOf('</script>'));
try { new Function(script); } catch(e) { throw 'SINTAXIS ERROR: ' + e.message; }

## REGLA CRITICA 4 - REPO Y VERSION CORRECTA (NO REGRESAR)
La app LIVE vive en el repo `victorbeltre/petcolinas` (este), servida por
GitHub Pages desde `main`. El codigo fuente de desarrollo esta en
`petcolinas-app`. NUNCA deployar/commitear un index.html que NO sea la app
completa. Un deploy desde petcolinas-app pisó la version buena con una vieja
de 10 pestañas (PR #33) — no repetir.
ANTES de commitear index.html, correr: node .github/scripts/validate-index.js
Debe tener 15 pestanas obligatorias: dashboard, agenda, ventas, clientes,
seguimientos, inventario, nomina, gastos, reportes, facturas, cobros, planes,
servicios, importar(Exportar Excel), notificaciones. Y los componentes Agenda,
PortalVeterinaria, PortalGroomer, MenuLateral, ExportarExcel. Peso >1 MB. El
workflow validate-app.yml bloquea el merge a main si falla.
OJO: la pestana "vozia" y el componente VozIA se ELIMINARON el 14 sep 2026
porque no se usaban (decision de Victor), no por una regresion. Si vuelven a
aparecer en la lista de obligatorias sin que nadie los haya reconstruido, es
que se revirtio algo. MenuLateral ocupa ese sitio en la guardia: si ESE
desaparece, la app queda entera pero sin forma de navegarla.

## REGLA CRITICA 5 - Laura tambien contribuye (desde 19 Ago 2026)
Laura (menos experimentada con este stack) empezo a abrir PRs directo a main
en paralelo, en sesiones de Claude separadas de esta. Por eso:

1. SIEMPRE, antes de tocar index.html, correr `git fetch origin main` y
   comparar con el ultimo commit local (`git log HEAD..origin/main`). Si hay
   commits que esta sesion no hizo, AVISARLE A VICTOR que se movio y un
   resumen de que, ANTES de seguir trabajando.
2. Hacer fast-forward (`git merge --ff-only origin/main`) para no perder ese
   trabajo ni generar un merge feo. Si el fast-forward no aplica limpio, parar
   y preguntarle a Victor como proceder — no forzar nada.
3. Punto de restauracion: la rama `respaldo-2026-08-19-antes-de-laura` en el
   repo (commit 02a5ca0) es la ultima version antes de que Laura empezara a
   contribuir. Validada: 1.54 MB, sintaxis OK, 16 pestañas completas. Si algo
   que ella suba rompe la app en produccion, se puede restaurar `main` a ese
   punto y reconstruir desde ahi lo que valga la pena conservar.

## REGLA CRITICA 6 - Toda tabla nueva nace expuesta (6 Sep 2026)
Supabase deja cualquier tabla nueva del esquema `public` legible por la API
con la llave publica (anon) hasta que alguien le activa RLS. El 30 Ago 2026
alguien creo `pc_clientes_backup_20260830` (copia completa de los 771
clientes) y `pc_merge_map_20260830` sin RLS: cualquiera con la llave que va
en index.html podia bajarse la lista entera con un GET. Se cerro el 6 Sep.
Por eso, SIEMPRE que se cree o altere una tabla (a mano, por migracion o por
script):
1. `alter table public.X enable row level security;` en la MISMA migracion.
   Sin politicas, RLS activo = invisible por la API; la service_role no se
   ve afectada, asi que los scripts de mantenimiento siguen funcionando.
2. Correr `get_advisors(type=security)` del conector de Supabase antes de
   dar el trabajo por terminado. Cualquier `rls_disabled_in_public` es un
   bloqueo, no una advertencia.
3. Un respaldo con fecha (`*_backup_*`, `*_map_*`) NUNCA se queda en
   `public`: o se borra al terminar, o se mueve a un esquema no expuesto.
4. Nada de datos de clientes dentro de index.html (M1, 6 Sep 2026): las
   semillas `*_SEED` y las listas de candidatos estan vacias a proposito.
   No volver a llenarlas; todo vive en Supabase.

## CAJA Y CUENTAS (M18/M19, oct 2026)
La pestana Caja tiene 5 modos: Dia, Semana, Mes, Rango y Cuentas.
El libro NO duplica nada: `pc_caja_libro` es una vista sobre ventas, abonos y
gastos. Un TRASLADO (pc_traslados) no es ingreso ni gasto — es la misma plata
cambiando de sitio — asi que NO toca el flujo del negocio, pero SI el efectivo
de la gaveta y el saldo de las cuentas. Si alguien lo mete como gasto, el
reporte dira que el negocio perdio esa plata.
La comision de tarjeta NO esta escrita en ningun sitio: sale de restar lo que
llego menos lo que salio en la liquidacion. No inventar un porcentaje.
El banco NO se arquea, se concilia: su diferencia se llama "partidas
pendientes", no descuadre (tarjetas a T+1/T+3 netas de comision, cargos del
banco, cheques sin cobrar). Si se presenta como descuadre, dara rojo todas las
noches y la gente dejara de mirar tambien el de la gaveta, que si sirve.
Las cuentas de banco son SOLO-ADMIN (RLS + `pc_es_admin()` en las funciones).
Pero `pc_caja_resumen` es SECURITY DEFINER y solo devuelve totales, para que
caja tenga el efectivo teorico correcto sin ver un solo traslado ni un gasto.
En los reportes el dinero se clasifica de DOS formas: por metodo de pago (lo ve
todo el personal, no nombra bancos) y por cuenta — "Donde cayo el dinero", en
cuatro bloques: caja chica / bancos / tarjetas por liquidar / sin asignar, cada
cuenta desplegable a sus categorias. `por_cuenta` y `por_cuenta_categoria`
vienen NULOS para quien no es admin.
`pc_caja_reporte` mantiene su firma de 4 argumentos A PROPOSITO: añadirle un
quinto parametro crearia una sobrecarga y una pestaña vieja del navegador
mandaria 4 claves que PostgREST no sabria resolver. Si hace falta otro dato, va
dentro del jsonb de respuesta, no como parametro nuevo.

FORMAS DE PAGO POR CUENTA (M42, 9 dic 2026, Victor): al facturar se escoge Efectivo, Transferencia
Banreservas Laura / Banreservas PetColinas / Popular Laura / Santa Cruz Victor Ballas / Banreservas
Victor Ivan / Popular Victor Ivan, Tarjeta de credito o Tarjeta de debito. Lista unica en
`METODOS_PAGO_FACTURA` / `CUENTAS_TRANSFERENCIA` y `opcionesMetodoPago(efectivo, actual)` (Facturas,
Ventas, MiVitrina, Facturar de los portales, editar venta, abonos, Cobros, Planes, Agenda, pagos
pendientes). En la base: una cuenta por titular en `pc_cuentas` (banreservas_laura, ...) y
`pc_banco` reconoce banco + titular; lo viejo sin titular sigue en "Banreservas/Popular (sin titular)".
Santa Cruz SI es de Victor (cuenta activada, "Santa Cruz Victor Ballas").

GUARDIA DE CAJA (10 dic 2026, Victor): para ADMIN y NAYLAN (no caja ni groomer; `PC_CONTROL_CAJA`).
1) Al entrar con la caja de HOY sin abrir sale un bloqueo de pantalla completa ("Abre la caja para
   empezar el dia") que solo deja ir a Caja (`GuardiaCaja`). Los martes no sale (no se abre).
2) No se factura una venta de HOY con la caja sin abrir (`exigirCajaAbierta`: Facturas nueva,
   Ventas, Mi Vitrina, Facturar del portal). Ventas con fecha pasada no se bloquean.
3) Salir/Cerrar sesion con la caja abierta no deja (`salirConCaja`) y manda a Caja; cerrar la
   pestaña con la caja abierta muestra el aviso del navegador (beforeunload). En el telefono el
   navegador puede no mostrarlo: impedir cerrar una pestaña del todo no es posible.
Sin respuesta de la base no se bloquea nada (no frenar la clinica por la red).

PENDIENTE DE VICTOR en este modulo:
- Anotar una vez el saldo real de cada banco: sin ese punto de partida el
  teorico es la suma de todo desde 2025 y no significa nada (la app lo avisa).
- Registro de gastos (verificado 25 oct 2026): pc_gastos tiene 6 filas en junio,
  1 en agosto, 0 en septiembre y 26 en octubre. Ya se esta anotando; sostenerlo.
  El flujo de caja solo puede ser tan cierto como lo que se anote.

## FORMULARIO WEB DE INGRESO (M47, 30 dic 2026, Victor)
Reemplaza al formulario de Google. Pagina publica APARTE del panel (`registro/index.html`, sin llaves
ni enlaces al panel), en https://petcolinas-registro.pages.dev (Cloudflare Pages, otra
direccion a proposito: quien recorte el enlace no cae en la pantalla de entrada del panel).
- COMO SE PUBLICA (30 dic 2026, ~5:20 PM): proyecto `petcolinas-registro` de Cloudflare Pages con un worker
  (`.github/cloudflare/registro-worker.js`) que sirve SOLO `registro/` de UN commit fijo (`VERSION`) y lo guarda en KV.
  Subir a main NO cambia la pagina: para publicar un cambio hay que poner el commit nuevo en `VERSION` y desplegar el
  worker otra vez (API de Cloudflare). Cualquier otra ruta vuelve al formulario. No esta enlazado a GitHub.
- SIN ENLACES (Victor, 30 dic, voz: "que no tenga enlace a ningun otro sitio, que no puedan ver nada que tenga que ver
  con el administrador"): la pagina no lleva ni WhatsApp; el numero va como texto. `registro-check.js` lo vigila.
- Camino: pagina -> Edge Function `registro-web` (publica, sin JWT) -> `pc_registro_web_guardar`
  (solo service_role). La funcion solo AGREGA y contesta lo mismo exista o no el cliente. Si cambia
  la direccion de la pagina hay que cambiar `ORIGENES` en la funcion.
- Hasta 10 mascotas por envio, todo o nada, cada una con su ficha. Mascota que ya tiene ficha (mismo
  telefono y nombre): se llena SOLO lo vacio, se agrega una nota y sale un aviso en pc_avisos.
- Servicios de interes van en notas como "Servicio: ..." (lo lee la bandeja Inscripciones). Las listas
  estan en la pagina Y en `validar.mjs`: `registro-check.js` falla si se separan.
- CATALOGO (Victor, 30 dic, voz: precio e imagen en lo que se escoge, y opcion "Ninguno"): `catalogo.mjs`
  dice que servicios y productos salen, su imagen (`registro/img`) y PARA QUE ANIMAL son. Los precios NO
  estan escritos: GET a la funcion -> `pc_registro_web_precios` (pc_tarifas = "neto", e inventario con
  existencia), maximo 5 minutos de atraso. Nunca salen costos, cantidades, codigos ni recetados: un producto
  nuevo del inventario no aparece hasta ponerlo en `catalogo.mjs`. `para` es estricto en la pagina y en el
  servidor: un antipulgas de perro JAMAS se le ofrece ni se le anota a un gato o conejo.
  Peluqueria de gato: sin tarifa en el software -> "Precio al confirmar". Cada grupo pide escoger o "Ninguno".
  En la ficha: "Servicio: ...", "Productos: ..." y "No le interesa: ...".
  Imagenes: s- y p- son fotos (petcolinas.netlify.app y la tienda en prueba), d- son dibujos hechos aqui.
- DESCRIPCIONES (Victor, 30 dic, voz: un "?" en cada servicio y producto): `descripciones.mjs`, con la fuente de cada
  una. De un producto de salud solo se dice lo que esta en su etiqueta o ficha. El deslanado lo dicto Victor.
- FOTOS (M48, 30 dic, voz: foto de la mascota y del carnet de vacunas): 1 de la mascota y hasta 3 paginas del carnet.
  La pagina las achica; llegan DESPUES del registro, una por una, a la misma funcion (`foto.mjs` exige un JPEG de
  verdad y le quita la ubicacion). Van al bucket PRIVADO `mascotas` y a `pc_mascota_fotos` (clienteid = la ficha).
  Nadie sube con la llave publica ni con sesion: solo la funcion. Se ven en la ficha del CRM, en Evolucion y en
  Inscripciones (`FotosDelCliente`). "Quitar" las oculta, no borra. Al unir fichas a mano, pasar tambien sus fotos.
  Tope 150 fotos al dia (el plan gratis de Supabase trae 1 GB).
- AGREGAR OTRA MASCOTA (Victor, 30 dic, voz): la nueva sale SIEMPRE vacia y con su espacio para la foto, aunque la
  anterior este a medias; esa queda cerrada arriba con "Falta: ..." y "Completar". No se envia hasta completarlas todas;
  la que quedo en blanco no cuenta. (Antes el boton rebotaba al mismo formulario lleno y parecia que copiaba los datos.)
- Topes: 20 envios por hora por conexion, 5 al dia por telefono, 150 al dia en total.
- `validar.mjs` quita < > | y las marcas "Guardado en CRM"/"Notificacion archivada": un cliente que las
  escribiera esconderia su registro o meteria HTML en el panel. No aflojarlo.
HERMANOS: `mapaHermanos`/`hermanosDe` = fichas con el mismo telefono (10 digitos). Se calcula, no se
guarda; sale en la ficha, la lista de Clientes, la vista del propietario e Inscripciones.
PENDIENTE: "Fotos de la mascota" del formulario de editar del CRM (`fotosMascota`) NO se guarda: pc_clientes no tiene
esa columna y la foto se pierde al recargar. Decirle a Victor si se pasa al bucket `mascotas`.
FICHAS QUE SE DUPLICABAN AL EDITAR: el CRM creia "virtual" toda ficha con id >= 90000 (todas las del
formulario): al ponerle el dueño creaba otra. Ahora manda la marca `_deVenta`. La fusion de repetidas
sigue usando el id (pendiente: hoy no borra ni pasa datos de las del formulario).
GOOGLE: cada envio entraba DOS veces (dos Apps Script a la vez, milisegundos de diferencia). Al apagarlo,
quitar la politica anon `"pc_clientes insert formulario web"` (cierra M4).

## HEMOGRAMAS (M21, cambiado el 24 dic 2026)
Evolucion del paciente -> "Resultados de laboratorio" -> "Convertir a formato PetColinas".
REGLA NUEVA DE VICTOR (24 dic 2026, reemplaza la de oct): "como el cliente no maneja tan bien esa
informacion", la hoja que se entrega va SIEMPRE 100% PetColinas (logo, colores, paciente y dueño del
SISTEMA) y con RANGOS DE PERRO, no los del laboratorio (Referencia imprime rangos de HUMANO: el PDF de
Luna Oviedo decia "INTERVALOS DE REFERENCIA PARA HUMANOS"). NADA del laboratorio sale: ni nombre, ni
logo, ni sus rangos, ni sus notas, ni la palabra "referencia" (render-check lo vigila).
Como se evita cambiar un valor (en oct 2026 una lectura por IA/OCR de una FOTO cambio resultados):
- De un PDF solo se usa su CAPA DE TEXTO (`lineasDeTextoPDF` -> `agruparRenglonesPDF` ->
  `valoresDeTextoLab`): cada numero se copia como CADENA, tal cual ("0.10" sigue "0.10").
- NUNCA OCR ni IA. Foto o PDF escaneado = sin texto = el personal escribe los valores.
- `ModalHemograma` muestra el original al lado de cada valor, con el renglon del PDF de donde salio
  ("Cambiado a mano" si alguien lo edita). "Generar" queda apagado hasta marcar "Compare cada valor".
- render-check falla si vuelve tesseract, si se llama a `lab-extraer` (IA) o si un valor deja de
  copiarse tal cual (prueba con los renglones reales del PDF de Luna).
Rangos (`LAB_ANALITOS`, perro adulto): Manual Merck de Veterinaria; RDW (Merck no lo trae) de
Cornell 10.6-14.3. Hb 11.9-18.9, Hto 35-57, GR 4.95-7.87, VCM 66-77, HCM 21-26.2, CHCM 32-36.3,
GB 5-14.1, Neut 58-85% / 2.9-12, Bandas 0-3% / 0-0.45, Linf 8-21% / 0.4-2.9, Mono 2-10% / 0.1-1.4,
Eos 0-9% / 0-1.3, Baso 0-1% / 0-0.14, Plaq 211-621. Menor de 6 meses: nota de cachorro (serie roja
mas baja). GATOS u otra especie: NO hay rangos cargados (lo decide Victor); la hoja sale sin rango y
lo dice. El % o absoluto del diferencial se decide por el renglon ("(#)" o 10^3 = absoluto).
VPM/MPV sale sin rango (Merck no lo trae). Todo renglon del PDF con forma de resultado que no
entra en la hoja (`sinUsar`) se le muestra en naranja al personal antes de generar (27 dic 2026:
el informe completo de Nieves traia MPV y eosinofilos/basofilos que la primera version no mostraba).
OJO: Referencia publica primero un informe PARCIAL (22 dic: Akira y Nieves sin diferencial ni
plaquetas) y despues el completo en su portal: subir siempre el informe final.
Se guardan 2 archivos en el bucket privado `laboratorios`: original y PDF ya generado; la fila de
`pc_lab_resultados` guarda en `datos` los valores, su estado y de donde salieron (texto_pdf o
escrito_a_mano). Los hemogramas viejos (formato imagen) siguen abriendose igual. La Edge Function
`lab-extraer` (IA) sigue desplegada pero huerfana: borrarla del panel. Logo: `logo.png` en la raiz.

## DESPARASITACION: RECORDATORIOS POR PRODUCTO (oct 2026)
Seguimientos -> "Programar desparasitacion", y al vender un desparasitante la app
pregunta "Dura 1 mes / 3 meses". EL PRODUCTO MANDA: del catalogo `ANTIPARASITARIOS`
salen el tipo de recordatorio, el plazo y lo que dice el WhatsApp.
- NexGard Spectra: desparasita por DENTRO Y POR FUERA, efecto 35 dias -> tipo
  `desparasitacion`. Ferox: protege SOLO POR FUERA (pulgas y garrapatas), efecto 3
  MESES -> tipo `antipulgas`. (Ferox estaba como mensual/35 dias: error de catalogo.)
  Spectra va ANTES que NexGard en el catalogo ("NexGard Spectra" contiene "nexgard").
- Cada entrada lleva `cobertura` ("interna_externa" | "externa"); un producto nuevo se
  agrega ahi. El mensaje de Ferox NO puede decir que desparasita por dentro, y el de
  Spectra no se presenta como solo antipulgas (hay pruebas que lo fijan).
- Los meses son de CALENDARIO (`sumarMeses`: 31 ene + 1 mes = 28 feb). 35 dias se dice
  "35 dias", no "1 mes". La fecha se puede ajustar a mano.
- El mensaje de WhatsApp se arma al enviar (`mensajeRecordatorioParasitos`): dueño,
  mascota, producto, que cubre, cuanto dura y la fecha; dice "es hoy"/"es mañana"/"se
  vencio hace N dias". Lo usan el Dashboard y el boton de WhatsApp de Seguimientos.
- Sin duplicados POR TIPO (`fusionarRecordatorio`): dos Ferox no se acumulan, pero un
  Ferox (por fuera) y un Spectra (por dentro) conviven. Uno ya completado no se toca.
- "desparasit" suelto NO cae en "antipulgas a 35 dias": un desparasitante sin producto
  conocido se pregunta (1 mes / 3 meses). Las ventas VIEJAS de ese tipo ya no avisan.
- `CADENCIA_SERVICIO` (cita sugerida al facturar) elige el plazo MAS CORTO que coincida;
  por eso "Bravecto antipulgas" sugeria 30 dias en vez de 90. Ahora las entradas
  genericas llevan `no:` para no aplicar si hay un producto con plazo propio.
Los productos que no son Spectra/Ferox (NexGard, Bravecto, Simparica, Frontline...)
estan clasificados como "solo por fuera" por el catalogo previo de la app: confirmar
con Victor si alguno cubre tambien por dentro.
Pendiente: el WhatsApp sale por wa.me (se abre el chat y se manda a mano); el envio
automatico depende de conectar WhatsApp Business (M17).

## RESEÑAS GOOGLE (M22, 24 oct 2026)
Enlace directo: `GOOGLE_RESENA_URL` (writereview?placeid=ChIJ2-vO-zFhpY4RKsqBAr6TjEU).
Va al final del mensaje "mascota lista" (admin, Naylan y Agenda) y en la pestaña
"⭐ Reseñas Google" (admin y portal de la doctora): campaña a TODOS los clientes,
un mensaje por DUEÑO (agrupado por telefono), personalizado con nombre, mascotas y
mes de la ultima visita, en 3 variantes. Uno por clic via wa.me; se marca enviado al
pulsar Enviar. Estado compartido en `pc_resenas` (no localStorage) para que admin y
doctora no le escriban dos veces al mismo cliente. Ritmo sugerido 20-30 al dia (avisa
al pasar de 30) para que WhatsApp no marque el numero como spam.

## INVENTARIO DESDE FACTURA DE PROVEEDOR (M23, 26 oct 2026)
Inventario -> "Cargar factura de proveedor": foto o PDF -> Edge Function
`factura-proveedor` (IA, solo-admin, secret ANTHROPIC_API_KEY) propone las lineas
(nombre, descripcion, cantidad, costo, categoria) -> el admin las REVISA y corrige ->
se guardan. La funcion solo lee; no escribe nada. (Esto NO contradice la regla de
hemogramas: alli los resultados no se leen; una factura de compra si.)
- Codigo unico por producto (MED/ALI/ACC/HIG/INS/PAP/OTR-00001): lo pone la BASE
  (trigger `pc_inventario_codigo`), un solo contador, y no cambia nunca.
- Mismo nombre normalizado = se SUMA al producto existente; otra talla/presentacion
  entra como nuevo (el admin puede elegir a mano "Anadir a").
- Cada factura queda en `pc_compras` (solo-admin).
- Victor pidio NO borrar el inventario existente: los 101 productos viejos siguen,
  sin codigo hasta que se editan o se les suma una compra. Copia previa en
  `respaldos.pc_inventario_20261026` (esquema no expuesto).
- Categoria nueva `higiene`. "farmaco" sigue siendo la clave (se muestra Medicamento).

## STOCK AL FACTURAR (26 oct 2026)
Decision de Victor: facturar un producto DESCUENTA del inventario, y SIN STOCK NO SE
FACTURA. Aplica en Ventas (admin/caja), Facturas (nueva o editada), Facturar de los
portales y Mi Vitrina/Farmacia de la doctora. Todo pasa por `lineasStockVenta` +
`descontarStockVenta` (global, antes de `function Ventas`):
- Producto = elegido de la lista del inventario (prodId) o, escrito a mano en
  farmacia, con nombre IDENTICO normalizado. Antes se comparaban 8 caracteres y
  "NexGard Spectra M" descontaba de la L. Servicios y productos inexistentes no cuentan.
- Se comprueba contra la BASE, no contra la memoria de la pestaña. El descuento es
  condicional (`stock=eq.<leido>`): si otra caja vendio a la vez, se relee; no se
  vende dos veces la ultima unidad. Si algo falla a mitad, se devuelve lo descontado.
- Si falta UN producto, no se factura NADA de esa venta (mensajeSinStock dice cuantas quedan).
- Facturas editadas: solo la diferencia (`diferenciaStockFactura`): subir cantidad
  descuenta, bajar devuelve, guardar sin cambios no mueve nada.
- Excepcion: "Alta rapida" de Facturar (`sinControlStock`): entra con stock 0 y
  bloquearla impediria vender lo que esta en la mano.
- Productos viejos con stock 0 que SI estan en el estante: hay que ponerles stock en
  Inventario antes de poder venderlos.
- Borrar o editar una venta o factura ya registrada SI devuelve el stock: ver "CANCELAR UNA
  FACTURA Y EL STOCK".
- Buscar producto al facturar (28 oct): `buscarEnInventario(inv, q)` = palabras clave en
  cualquier orden, sin acentos, en nombre/codigo/descripcion/categoria/proveedor, y SOLO lo
  que tiene stock (`{soloConStock:false}` para ver todo). La usan Ventas (catalogo y entrada
  libre), Facturas (autocompletado), Facturar de los portales (buscador en vez de la lista
  desplegable) y Mi Vitrina. Se dice cuantos sin stock quedaron fuera.

## DISEÑO "MODERNO Y LIMPIO" (etapa 1, 28 oct 2026)
Decision de Victor: nuevo look de la app interna, estilo moderno y limpio, por etapas
y SIN tocar como funciona nada. Etapa 1 (hecha):
- Letra Inter (Google Fonts; si no carga, cae a la del sistema). Constante `FUENTE`.
  Los titulos que estaban en Georgia (serif) usan `FUENTE`.
- Tokens nuevos en `C`: `borde`, `texto`, `suave`, `fondo` (#f5f7f6). El verde de marca
  sigue siendo `C.verde` (#1a6b3a): se reserva para lo que se toca o esta activo.
- Card/Btn/Badge/Input/Select: borde fino en vez de sombra pesada, radio 10-14, etiquetas
  sin MAYUSCULAS. Anillo verde al enfocar un campo (CSS global).
- Menu lateral blanco con el activo en verde suave; logo real (`logo.png`).
- `CabeceraAdmin`: franja blanca fija de 62 px (antes bloque verde de ~170 px con seis
  renglones de estado). Mantiene: seccion, fecha, por cobrar, EstadoSync (prop `claro`),
  sincronizar, usuario y Salir.
- `LoginScreen`: portada de Victor (`portada-app.jpg`, de su PDF de Canva, recortada a 2480x968)
  en el 45% izquierdo (lo fijo Victor) + formulario a la derecha; en tablet/telefono
  la portada arriba (29 oct 2026).
- Entrada en TELEFONO (<=640 px, 29 oct 2026, inspirada en Alegra): fondo blanco, sin la
  portada ancha ni la tarjeta; logo.png centrado, "Ingresa a tu cuenta", "Correo
  electronico", "¿Olvidaste tu contraseña?" (aviso: la restablece el admin), ojo para ver
  la clave y boton redondo "Ingresar". Clases `.pc-solo-movil` / `.pc-solo-pc`. La PC y la
  tablet NO cambian (decision de Victor). `<meta name="color-scheme" content="light">`
  para que el modo oscuro del telefono no la pinte gris.
- Avisos de pantalla: los bordes de 1.5-2 px se afinan a 1 px por CSS (`.pc-app`).
Pendiente (etapa 2+): portales de la doctora (rosado) y del groomer, tarjetas del Dashboard,
cambiar los emojis del menu por iconos SVG, tablas.

## RECETARIOS (M24, 28 oct 2026)
Pestaña "Recetarios" (admin, grupo Clientes) y "recetarios_vet" (portal de la doctora).
Se escribe ENCIMA de la plantilla de Victor (Canva, A5): `receta-plantilla.jpg` en la
raiz del repo = la plantilla a 216 ppp SIN la fecha "28/10/2026" que traia impresa.
- Medidas en puntos de la hoja A5 (419.25 x 595.5): `RECETA_CAMPOS`, `RECETA_TX`,
  `RECETA_FIRMA`. Las usan la vista (inputs sobre la imagen) y el PDF (canvas -> jsPDF),
  asi lo que se ve es lo que sale. Si cambia la plantilla, hay que remedir.
- La plantilla no tenia SEXO: se rotula "SEXO:" junto a la edad (mismo color #0c1e31).
- Indicaciones: la letra baja sola de 11 a 7.5 pt (`ajustarIndicaciones`); si ni asi
  caben, no se genera y se pide resumir (no se invade el sello de abajo a la derecha).
- Buscar paciente en el CRM llena nombre, especie·raza, sexo, edad (de fechaNacimiento)
  y el ultimo peso de pc_historias. Todo editable.
- Historial en `pc_recetas` (Abrir / Duplicar). Si la tabla no existe, la receta se
  genera igual y solo avisa que no se guardo.
- Distinto de "imprimir receta" del historial clinico (`imprimirReceta`), que sigue igual.

## COTIZACIONES (M25, 29 oct 2026)
Pestaña "Cotizaciones" (admin, grupo Operacion), modelada sobre Alegra (captura de Victor).
- Tabla `pc_cotizaciones`; numero COT-0001 por secuencia de la BASE (no en el navegador).
- Lineas: producto/servicio con buscador (tarifas grooming/vet + inventario con stock y
  codigo; en una cotizacion SI se puede incluir algo sin stock), cantidad, precio, descuento %,
  impuesto Ninguno/ITBIS 18%. Retenciones: ISR 10%, ISR 2% (sobre el neto), ITBIS retenido
  30%/100% (sobre el ITBIS). Totales en `calcularCotizacion` (hay pruebas en render-check).
- Vence a 15 dias por defecto; "vencida" se calcula (borrador/enviada con fecha pasada).
- PDF A4 con texto real y logo (`pdfCotizacion`), WhatsApp (`mensajeCotizacionWA`), Compartir
  PDF, Duplicar. Los terminos se recuerdan en localStorage (`pc_cot_terminos`).
- "Convertir en venta": pide quien atendio, pasa por `descontarStockVenta` (sin stock no se
  convierte) y crea una venta "Pago pendiente" (se cobra en Cobros), comision 0 -> la nomina
  la calcula por area. La cotizacion queda "facturada" y de solo lectura.

## ORDENES DE COMPRA (M26, 29 oct 2026)
Pestaña "Ordenes de compra" (admin, grupo Negocio), modelada sobre Alegra. Tabla
`pc_ordenes_compra`, SOLO-ADMIN (costos). Numero OC-0001 por secuencia de la base.
- Proveedor con sugerencias (ordenes anteriores traen identificacion y telefono; tambien
  los proveedores del inventario y de los gastos). Uno nuevo se escribe y queda.
- Lineas: concepto (buscador del inventario, precio = COSTO) o libre, precio, desc %,
  ITBIS, cantidad, observaciones. Mismos calculos que cotizaciones (`calcularCotizacion`).
- Terminos y notas salen en el PDF; comentarios internos NO.
- Estados: borrador, enviada, recibida, cancelada; "entrega atrasada" se calcula.
- "Recibir mercancia" (`planRecepcionOC`): producto existente (prodId o nombre identico)
  -> stock + cantidad (leido fresco de la base) y costo actualizado; nuevo -> se crea con
  categoria "otro" y precio de venta 0 (hay que completarlo). Anota en `pc_compras`.
  Una orden recibida o cancelada queda de solo lectura.
- No hay "bodega" ni "centro de costo" (Alegra los trae; PetColinas tiene un solo local).

## CUENTAS POR PAGAR (M27, 29 oct 2026)
Pestaña "Cuentas por pagar" (admin, grupo Negocio), como el reporte de Alegra: periodo,
antiguedad del saldo (vencidas 1-30, 31-60, 61-90, 91+ y no vencidas: `antiguedadCxP`),
total por pagar y detalle (tipo, numero/NCF, proveedor, creacion, vencimiento, total,
pagado, por pagar). Tabla `pc_cuentas_pagar`, SOLO-ADMIN.
- Entradas: a mano (factura de proveedor, servicio, prestamo, otro), "Traer de compras"
  (pc_compras: facturas cargadas en Inventario y ordenes recibidas) o "A credito" al
  recibir una orden de compra. `origen` unico evita registrar dos veces la misma compra.
- Pagos y abonos en `pagos` (jsonb). Opcion (marcada) de anotar el pago como GASTO categoria
  "Proveedores" para que salga del flujo de caja. NUNCA categoria "Inventario": esa crea
  productos fantasma (inventarioDeGastos). Si el pago ya esta en Gastos, desmarcarla.
- Anular solo sin pagos. Exportar a Excel (XLSX si cargo SheetJS; si no, CSV).
- SUBIR FACTURA (M28, 29 oct 2026): boton "Subir factura del proveedor" (foto o PDF) -> la
  misma Edge Function `factura-proveedor` lee proveedor, RNC, numero, NCF, fecha,
  VENCIMIENTO (limite de pago), plazo de credito, condicion, subtotal, ITBIS, total y
  conceptos -> el admin revisa y guarda. El original queda en el bucket privado
  `facturas-proveedores` (solo-admin; "Ver factura" = enlace firmado de 5 min).
  VENCIMIENTO OBLIGATORIO: leido de la factura > fecha + plazo de credito > se pide a mano
  (`venceDesdeFactura`; nunca se inventa). Un proveedor ya conocido se escribe igual que
  antes; NCF o numero+proveedor repetido pide confirmacion. Si la IA falla, el archivo
  queda adjunto y se escribe a mano. "Vence en N d" en naranja a 7 dias o menos.
  Las columnas nuevas solo se mandan si tienen valor: el registro a mano sirve sin M28.

## GASTOS FIJOS (30 oct 2026)
Gastos -> "Gastos fijos de <mes>": lo que se paga TODOS los meses. Lista en `pc_config`
clave `gastos_fijos` (JSON: id, nombre, proveedor, categoria, monto usual, dia, palabra clave),
editable desde la app (+ Gasto fijo / Editar / Quitar). Cada mes sale "Pendiente" hasta
anotarlo; "Anotar" crea el gasto con notas "Gasto fijo: <nombre>" y el monto (ajustable si la
factura cambio). `gastoFijoAnotado`: anotado si hay gasto del mes con esa marca o con la
palabra clave (los registros viejos no tienen la marca).
Categoria nueva `servicios` (luz, agua, internet, telefono); lista unica `CATEGORIAS_GASTO`.
Claro (Victor, 30 oct): Flota (~1,760.01) y Multiplan internet+telefono (~1,499), dia 10.
Se cargaron con el monto EXACTO de cada factura: Flota ene-oct 2026 (abr 3,571.65, may 1,811.64,
jul 1,744.39) y Multiplan mar-oct (mar/abr 1,542.98). Ene y feb de Multiplan ya estaban (1,499
cada uno; las facturas dicen 1,536.78 y 3,079.76) y NO se tocaron.

FACTURA DE COMPRA AL CONTADO (M33, 4 nov 2026): Gastos -> "Subir factura de compra al contado"
(desechables, servilletas, papel, limpieza). Lee la factura con la misma Edge Function
`factura-proveedor`, se revisa en un modal y se guarda como gasto (`FacturaGasto`). NO toca el
inventario (son compras de la empresa, no productos que se venden). El archivo va al bucket
privado `facturas-proveedores` y el gasto guarda `archivo_path`/`archivo_mime` (se abre con
"📎 Factura" en el historial). Aviso si la factura dice credito: sugiere Pendiente de pago o
Cuentas por pagar. Posible doble gasto: pide confirmacion si ya hay uno del mismo proveedor,
fecha y monto.

CORRESPONDE A (M34, 4 nov 2026): un gasto tiene fecha de PAGO y mes al que CORRESPONDE
(`pc_gastos.mes_correspondiente`, YYYY-MM; vacio = mes de la fecha). El alquiler de octubre
pagado el 1 de nov va a OCTUBRE; la nomina de la 2da quincena de octubre (pagada el 1 de nov)
tambien (`anotarGasto` toma el mes del periodo). Todos los reportes de resultado, Dashboard,
PE, gastos fijos y el historial filtran con `mesDeGasto(g)`. CAJA (flujo de efectivo, vista
pc_caja_libro) sigue por fecha de pago: el dinero sale cuando sale, no cuando corresponde.

PRECIOS DE VENTA CON CLAVE PROPIA (M35, 4 nov 2026): pestaña "Precios" (admin, grupo Negocio),
con clave propia como Nomina (tablas pc_precios_* con RLS y sin politicas; funciones SECURITY DEFINER
con pase de pc_precios_abrir). Costo de tarjeta = comision Cardnet 4.00% + retencion de ITBIS 1.69%
(NO reembolsable hasta que el contador confirme; pc_precios_config.retencion_recuperable). Precio sin
ITBIS = neto / (1 - costo); total = sin ITBIS x 1.18 si lleva ITBIS. Un solo precio para efectivo y
tarjeta. Los centavos se muestran siempre. PENDIENTE: que la factura del cliente use estos precios y
desglose el ITBIS por linea (hoy Facturas aplica ITBIS a todo el documento).

## REVISION DEL 10 NOV 2026 (lo que se construyo)
- CLIENTES POR RECUPERAR: NO hay pestaña nueva. Se decidio unir con la reactivacion que ya existia
  (Seguimientos -> inactivos). `gruposRecuperar`/`esPorRecuperar` (dueño, recurrentes 45-365 dias) solo
  alimentan el contador "Por recuperar" del tablero semanal. Migracion M40 (pc_recuperar) NO aplicada:
  Supabase pidio confirmacion y no hubo respuesta; no hace falta si no se usa la pestaña.
- EDITAR una venta (FacturarEmpleado/abrirEdicion) ajusta stock por la diferencia (`diferenciaStockFactura`).
- STOCK AL BORRAR: borrar una venta (Ventas) o una factura (Facturas) devuelve sus productos al inventario
  (`lineasDevolucionVenta`, `textoDevolucionStock`; el confirm dice que se devuelve). Solo ventas desde
  `FECHA_INICIO_STOCK` (26 oct 2026): antes facturar no descontaba.
- CAJA: `cerrarDia` vuelve a leer la fila y avisa si el cierre no quedo guardado (el 7 nov no se guardo y
  el 8 abrio con el saldo del 6). Aviso en Caja -> Dia si hay dias ANTERIORES abiertos, con boton para ir.
- LISTA DE COMPRAS (Inventario): productos con stock <= minimo, por proveedor (`listaDeCompras`); sugerido =
  hasta el doble del minimo; "Copiar pedido". Los productos sin stock minimo no aparecen (lo avisa).
- PRECIOS VIVOS EN PORTALES: doctora y groomer leen `pc_tarifas` (`useSupaTarifas`), no las constantes
  TARIFAS_* del codigo. La doctora tiene Ventas, Facturas (sin borrar) e Inventario (`InventarioVenta`:
  solo stock y precio de venta, sin costos).
- CATALOGO DE SERVICIOS: buscador, Excel/PDF y SIN comisiones (Victor: las comisiones viven en Nomina).
- TABLERO SEMANAL (Dashboard, arriba): venta de la semana (lunes a domingo) contra la meta semanal
  (`resumenSemana`: punto de equilibrio del mes repartido entre los dias que se abre, sin martes), clientes
  atendidos, nuevos, recuperados (volvieron tras 45+ dias) y por recuperar.
- Los MARTES no se abre: no proponer promociones ni leer como "dia flojo" las ventas bajas del martes.
- Cuentas por cobrar de jul-ago 2026 (~RD$ 107 mil): Victor dice que SI se cobraron, falto anotarlo.

## DASHBOARD: VETERINARIA DEL MES (24 dic 2026, Victor)
"Comisiones del mes" ya no muestra a Aylein ni a Valentina (no trabajan aqui): una sola
tarjeta "Dra. Naylan Perez — Veterinaria" con sus servicios del mes y lo vendido en
veterinaria (lineas de veterinaria, tambien dentro de facturas mixtas). NO muestra un monto
de comision: la suya es tarifa fija por servicio + 5% de la ganancia de productos (M30) y esa
tarifa vive tras la clave de Nomina; el 30% del total que se mostraba antes no era lo que se
le paga. El detalle lleva un boton a Nomina.
BUG arreglado: en Ventas, al tocar "Veterinaria" el selector quedaba en "e2" (Aylein) aunque
la lista solo muestra a Naylan, y la venta se guardaba como "Aylein" (67 ventas desde el
29 ago 2026). En Nomina las comisiones de SERVICIOS no cambian (van por tarifa), pero el 5%
de farmacia de esos productos no le contaba a nadie. Esas ventas NO se reetiquetaron
(pendiente del si de Victor).
VENDIDO POR (24 dic 2026, Victor): en Ventas, con Veterinaria o Farmacia, "Vendido por" empieza
vacio y es OBLIGATORIO (Naylan, Alexander, Laura, Leydeli, Victor): a veces vende la doctora y a
veces quien esta en caja. Se guarda en recibidopor; el 5% de los productos va a quien vendio (solo
Naylan y Alexander ganan); los servicios siguen yendo a quien tiene la tarifa. "Cobrado por" es aparte.
(Desde el 30 dic 2026 ese dato es por RENGLON: ver la seccion siguiente.)

## QUIEN VENDIO CADA RENGLON (30 dic 2026, Victor)
En una factura mixta cada renglon lleva su vendedor. Regla de Victor: grooming = Alexander,
veterinaria = Dra. Naylan (los dos salen solos); pet shop = SE PREGUNTA (Alexander, Naylan, Laura,
Victor: `VENDEDORES_PC`). Sin migracion: `items` es jsonb y la clave nueva es `items[i].vendidoPor`.
- LEYDELI FUERA (Victor, 30 dic 2026): se quito de Vendido por, Cobrado por (Ventas) y Pagado por
  (Gastos). Lo suyo NO se toca: sus ventas viejas se ven y calculan igual, y
  al corregir una, su nombre sigue en ese renglon (`deAntes` en `VendedorRenglon`). render-check falla
  si vuelve a una lista. Quien salga del equipo se quita igual: de las listas, nunca del historial.
- `reglaVendedor` decide: servicio conocido = fijo; producto (farmacia o del inventario) = se
  pregunta y sin respuesta NO se guarda (`sinVendedor`); renglon escrito a mano cobrado como
  grooming/vet = sale puesto y se puede cambiar; muestra de regalo, envio y diferencia de pago = nadie.
- `recibidopor` queda como RESUMEN ("Alexander + Naylan + Laura"). Leer el vendedor de un renglon
  SIEMPRE con `vendedorDeRenglon(it, v)`, nunca con recibidopor a secas; las pantallas de una sola
  persona usan `parteDeVendedor` (Mis servicios, Mi Vitrina, ranking, Mis comisiones).
- Nomina: el 5% de cada producto va a quien vendio ESE renglon. Tarifas, porcentajes y
  `realizadoPor` (quien cubrio) no cambian. Venta vieja sin `vendidoPor` = se lee y paga como antes.
- Editar: los renglones guardados traen `vendidoAntes` (temporal, no se guarda) y no se exige
  recordar quien vendio lo viejo; si se cambia uno, `anotarVendedores` conserva el de los demas.
- Donde se pregunta: Ventas (nueva y editar), Facturas (nueva y editar), Facturar de los portales
  (nueva y corregir) y "Convertir en venta" de Cotizaciones. Se quito el "Vendido por" / "Atendido
  por" unico de esas pantallas. La factura del cliente no muestra vendedores.
- Arreglado de paso: abrir "Editar venta" desde la alerta del Dashboard cargaba la venta sin
  renglones y al guardar los borraba.

## PLAN PREVENTIVO ANUAL Y "¿COMO SIGUIO?" (M46, 27 dic 2026, idea de un reel que mando Victor)
En 2026, 75 de 96 mascotas de veterinaria vinieron UNA sola vez. Dos piezas para que vuelvan:
- Planes -> "Plan preventivo anual" (perro y gato): vacunas del ano, 2 consultas de control, 4
  desparasitaciones, hemograma (+ coprologico el perro), pagado por adelantado. `PLANES_PREVENTIVOS`.
  Precio = suma de las TARIFAS VIVAS (pc_tarifas, sin ITBIS; respaldo fijo solo si falta la tarifa)
  menos `PLAN_PREVENTIVO_DESCUENTO` (15% sugerido, editable al vender; lo decide Victor).
  Se guarda en pc_paquetes con la columna jsonb `incluye` [{clave, nombre, cant, usados, fechas}];
  banostotal/banosusados = total de servicios (asi paqActivo sirve igual). `paqueteDe` (banos) IGNORA
  los preventivos. Venderlo crea una venta de veterinaria por el total (entra en Caja). "Usar hoy"
  marca un servicio (con fecha) y crea una venta de RD$ 0 de veterinaria ("<tarifa> (plan preventivo)",
  forma "Plan preventivo", `ventaUsoPlan`) para que la visita quede en el historial. COMISION (Victor,
  27 dic, voz): la doctora cobra su tarifa normal x (1 - descuento del plan): el item lleva
  `planPreventivo.desc` y `factorComisionPlan` lo aplica en `comisionesNominaPorTarifa` (consulta de
  300 con plan al 15% = 255). "Deshacer" NO borra la venta: la marca `planPreventivo.anulado` (comision 0).
  En Ventas sale un aviso verde si la mascota tiene plan, para no cobrar lo ya pagado.
  Migracion M46 APLICADA el 27 dic 2026.
  FUERA DE VENTA (Victor, 27 dic 12:49 PM, voz: "Quita el plan del software hasta asegurarnos de que
  estamos vendiendo con los precios correctos"): `PLAN_PREVENTIVO_A_LA_VENTA = false`. Sin planes
  vendidos la seccion no sale; los vendidos se siguen usando. Ninguno se habia vendido. Volver a
  true solo con su si a precios revisados (costos de vacunas, comision, margen).
- Seguimientos: tras facturar una CONSULTA, ademas del control a 30 dias, se crea "¿Como siguio?" a
  los 2 dias (`seguimientoComoSiguio`, `mensajeComoSiguio`), con el telefono del CRM. Frecuencia 0 =
  una sola vez: "Hecho" lo cierra (no lo reprograma). control_post_consulta ya tiene tipo y mensaje
  propio (antes caia en "otro" y le mandaba al cliente "Control post-consulta generado automaticamente").

## NUMEROS DE FACTURA (M41, 3 dic 2026)
Antes cada navegador repartia los numeros de las facturas armadas desde ventas con su propio
contador (localStorage `pc_fact_nums`): una factura sin guardar tenia numeros distintos en cada
equipo y quedaban saltos (Victor: "de la 2012 a la 2017"). Habia 287 facturas sin numero en la
base desde marzo. Ahora el numero lo da la BASE: tabla `pc_factura_numeros` (id de la factura ->
numero, RLS sin politicas) y secuencia `pc_factura_numero_seq`, via `pc_numeros_factura(p_ids,
p_sugeridos)` (SECURITY DEFINER). Al abrir Facturas la app pide los numeros que faltan; el ADMIN
manda los que su navegador ya mostraba para conservarlos (si estan libres). Facturas nuevas a mano
reservan su numero en la base al crearse. Si cambia fecha/mascota (cambia el id), el numero se
mueve con `pc_mover_numero_factura`. Sin respuesta de la base cae al contador local de antes.
Numeros viejos repetidos (antes del 2018) se dejan como estan; los nuevos son unicos (indice).

## REGISTRO DE FACTURAS POR FECHAS (28 dic 2026, Victor)
Facturas -> "Imprimir registro" (desde/hasta): numero, fecha, mascota (y dueño), detalle con la
etiqueta Servicio o Producto y su monto, total, forma de pago (con la CUENTA de la transferencia, o
credito/debito) y estado (Pagada, o Pendiente con lo que debe y lo que ya pago). Hoja carta
horizontal. SOLO LEE. `registroFacturas` arma los datos y `htmlRegistroFacturas` la hoja.
- La fuente son las VENTAS (`ventaIds`), no la factura guardada: ahi estan la cuenta (`banco`), los
  abonos y el producto. Mandan los abonos; nunca se paga mas que el total de la factura.
- Servicio/Producto (`tipoLineaFactura`): tarifa o palabra de servicio = Servicio; lo demas = Producto
  (la misma regla de Nomina). El area de la venta NO sirve: hay productos cobrados como grooming.
- Lo que no se anoto se dice, no se adivina: "cuenta no anotada", "no se anoto si credito o debito".
  Credito/debito solo existe desde dic 2026 (M42); antes decia "Tarjeta" a secas.
- Facturas guardadas cuya venta cambio de nombre salian dos veces: la copia vieja no se cuenta y se
  dice al pie. Ventas iguales repetidas en una factura SI se cuentan y se avisan al pie "Por revisar"
  (ene-jun 2026: el historico se importo dos veces, ids 10xxx/30xxx y 70xxx).

## PROXIMA CITA EN EL WHATSAPP DEL PORTAL VETERINARIO (22 dic 2026)
Victor: lo mismo que la factura del admin, en "Facturar" de la doctora. Los botones 💬 y ✅
("mascota lista") de "Servicios del dia" agregan "Su proxima cita" + enlace de Google Calendar
(`bloqueProximaCitaWA`, el mismo que usa `enviarPDFWhatsApp`). Fecha: cita futura ya agendada
de esa mascota; si no, `CADENCIA_SERVICIO`; si el servicio no tiene ritmo, se le pregunta a la
doctora en cuantos dias vuelve y la cita queda en la Agenda (vacio = sin proxima cita).
Solo con `conProximaCita: true` (portal vet); el groomer no lo tiene.
Cadencia corregida ese dia (afecta tambien al admin): "vacunas" contenia "unas" y proponia
"Baño y corte" a 28 dias (ahora la regla de grooming va con limites de palabra); el
"Refuerzo anual (consulta + ...)" ya no cae en control a 30 dias; "Mi primera vacuna" = 21 dias.

## NINGUNA MASCOTA SE VA SIN SU PROXIMA CITA (27 dic 2026, Victor) — EN PRUEBA hasta su si
Tabla `CADENCIA_SERVICIO` rehecha con la fuente de cada plazo (WSAVA 2024, AAHA 2022, AAFP 2020,
ESCCAP, ISCAID 2020, ACVIM 2002, fichas tecnicas; "practica clinica" donde no hay guia). Con la
fecha de nacimiento de la ficha (`edadSemanasMascota`), quintuple/sextuple/triple/leucemia y
bordetella/giardia a menores de 16 semanas = 21 dias; desparasitacion a menores de 26 semanas = 30.
Todos los WhatsApp de "mascota lista" y de factura llevan la proxima cita + Google Calendar
(`proximaCitaParaWA` + `bloqueProximaCitaWA`): Facturas (admin), Ventas "Venta registrada" (admin y
doctora), CRM "Mascota Lista", Agenda "lista" (admin y doctora) y Facturar de la doctora. Sin plazo
en la tabla se pregunta y, si lo dejan vacio, se recuerda la regla una vez (`pedirDiasProximaCita`);
la cita queda en la Agenda a nombre de Naylan/Alexander (`empleadoDeCita`; antes "Valentina", que
no salia en la Agenda de la doctora).
BAÑOS POR RAZA Y TAMAÑO (Victor, mismo dia): `intervaloGrooming(ficha)`: pelo que crece (poodle,
shih tzu, yorkie, maltes, mezclas -poo, cocker, schnauzer...) 21 dias; doble capa (husky, golden,
pomerania, chow...) 35; pelo corto (chihuahua, pug, bulldog, pitbull...) 42; sin raza o mestizo, por
tamaño (pequeño 28, mediano 35, grande 42); sin nada, 28. El WhatsApp le explica al dueño que la
fecha sale de la raza/tamaño (`motivo`). Costumbre de peluqueria, no guia veterinaria.

## CANCELAR UNA FACTURA Y EL STOCK (30 dic 2026, Victor)
Victor: se factura una pastilla, el cliente no paga, se cancela, al otro dia paga y se le cobra otra
vez, y el stock baja al doble. Causas comprobadas en los datos (cancelar SI devolvia desde el 10 nov):
- Se facturaba de nuevo lo que ya estaba facturado sin pagar (dos facturas, una entrega). Ahora
  `confirmarSiYaEstaPendiente` avisa antes (misma mascota aproximada, mismo producto, 60 dias).
- "2x": en `items` de una venta el `precio` es el TOTAL de la linea; la factura lo leia por unidad
  (2 pastillas = 80 -> 160 con abrir y guardar, 320 al cobrar) y para cuadrar se subia la cantidad:
  otro descuento. `lineaFacturaDeVenta` / `precioUnitarioLinea` pasan a precio por unidad.
REGLAS:
- El stock vuelve SOLO por lo que se borro de verdad: `deleteRow` contesta `{borradas}` (1, 0 = otro
  equipo ya la habia borrado, null = no se pudo y la venta se vuelve a mostrar). Todo borrado pasa por
  `borrarVentasYDevolver`. Una factura `venta_...` sin ventas detras no devuelve nada.
- `sumarAlStock` es condicional (`stock=eq.<leido>`): nunca pisa la venta de otra caja.
- Notificacion "Confirma lo que hay en stock" (`ConfirmarStock`, montada en la raiz): producto, lo que
  se movio, lo que dice el sistema y "¿Cuantos hay?". Sale al cancelar y al editar si algo volvio, subio
  la cantidad de un producto ya facturado o la factura es de otro dia. Corregir o "Contar despues" deja
  un aviso en pc_avisos.
- El producto exacto (`prodId`) se conserva en las lineas de factura; Mi Vitrina guarda `items`.
- Una factura SEPARADA (`___s<id>`) borra o edita solo su venta, no todas las del dia.
- `pc_ventas_local` guarda solo lo que falta por subir; lo borrado en otro equipo (ultima accion
  "borrar" en pc_auditoria) no se vuelve a subir (`idsBorradosEnOtroEquipo`): asi volvian ventas canceladas.
- pc_auditoria se inserta sin "merge-duplicates": desde el 6 sep fallaba para todo el que no es admin.

## DEVUELTA AL EDITAR UNA FACTURA (22 dic 2026)
Facturas -> editar -> panel "Registrar el pago del cliente" (`PagoDeFactura`). Antes leia solo las
ventas GUARDADAS: al agregarle un desenrede (690) a un baño (800) en el formulario, la devuelta se
calculaba con 800 (Lucky Gonzalez, 22 dic; casi se le devuelve dinero de mas). Ahora recibe
`lineasForm` (las lineas de ahora) y `cobroFacturaEditada` suma la diferencia contra las lineas que
tenia la factura al abrirla: total, "falta por pagar" y la calculadora usan el monto nuevo. Mientras
haya cambios sin guardar NO deja registrar el pago (el servicio nuevo aun no es una venta y quedaria
fuera del cobro): "primero guarda la factura". render-check tiene el caso 800 + 690 = 1,490.

## LA MISMA FORMA DE PAGO EN TODAS LAS PANTALLAS (1 ene 2027, Victor)
"No quiero que se vean diferentes metodos de pago": la lista de Facturas decia efectivo y la factura por
dentro, tarjeta. Una venta guarda la forma en `formapago` Y en cada abono (lo que cuenta Caja). Causas:
- Editar factura tenia DOS casillas: "Metodo de pago" arriba y "¿Como pago?" en el panel de cobro, que venia
  siempre en efectivo. Se escogia tarjeta arriba, se registraba el pago abajo y el abono quedaba en efectivo.
  Ahora son la misma (`formaLigada`/`onForma` de `PagoDeFactura`).
- Guardar cambiaba `formapago` y no el abono. Ahora el cambio llega al abono (nunca a su fecha ni su monto).
- Guardar una factura con dos ventas de formas distintas las dejaba TODAS con la de la primera.
- Portal -> corregir factura: `formaPago` viejo ganaba al subir y el cambio se perdia en la base.
REGLAS: si hay abonos MANDAN los abonos. Para LEER: `formaPagoDeFactura(f)` (lista, factura, recibo, PDF) y
`formaPagoDeVenta(v)` (Ventas, Reportes, Excel); nunca `metodoPago` ni `formapago` a secas. Para GUARDAR:
`pagosAlGuardarFactura` (factura) y `ventaConPago` (una venta). Un pago se reconoce por su dia y su forma
(`claveDePago`); pagada en varias partes = una casilla por pago (`FormasDePago`). Cada linea de factura lleva
`ventaId` (de que venta salio; no se guarda) para conservar su forma.
Venta vieja sin forma: dice "No anotada" (antes la lista decia Efectivo). Con saldo, marcar PAGADA no basta:
la pantalla avisa que falta registrar el pago.

## COBRO DOBLE EN CAJA (22 dic 2026)
Caja (`pc_caja_libro`) cuenta una venta SIN abonos por su total y una CON abonos por cada abono
en SU fecha. Dos fallos descuadraron la caja del 22 dic:
1) Al guardar una factura de Ventas, `volcarFacturaEnVentas` parte la factura en una venta por
   servicio. El pago (abonos) se quedaba entero en la primera y las ventas nuevas salian pagadas
   sin abonos: el servicio agregado contaba dos veces (Coco desenrede 690, Ruthy refuerzo 6,000).
   Ahora `repartirAbonosEnVentas` reparte los abonos entre las ventas segun su total (respeta
   fecha y forma; si sobra, queda en la ultima venta con total).
2) Al cobrar una factura de OTRO dia en `PagoDeFactura`, el abono iba con fecha de hoy. Ahora se
   pregunta "¿Cuando pago?" (hoy / dia de la factura / otra fecha) y `repartirCobro` recibe
   `fechaPago`. Sin elegir no deja guardar.
ALERTA (pedido de Victor): `cobrosDeMasPorVisita` (mismo cliente y dia: lo que Caja cuenta vs lo
facturado) sale en rojo en Caja -> Dia (ventas de los ultimos 60 dias, "Ya lo revise" lo oculta en
ese equipo) y deja un aviso `entidad=doble_cobro` en pc_avisos (uno por caso; solo admin escribe).
Tambien sale al guardar una factura si la visita queda con dinero de mas. `cobrosDeOtroDia` lista
en ambar los pagos de facturas de otros dias que entran en la caja del dia mirado.
Al publicarlo, la alerta mostro 4 casos viejos (Rocco/Sky 3 nov, Lummy 20 nov, Cielo 4 dic, Wimmy
19 dic) que NO se tocaron: los revisa Victor.

## AVISOS DEL SISTEMA (M45, 20 dic 2026)
Victor: "Siempre pon esos avisos en el panel de admin de Laura, para que cuando ella entre ya
vea esas notificaciones de todo lo que ha pasado". Laura entra con la cuenta de ADMIN.
- Tabla `pc_avisos` (SOLO-ADMIN por RLS): creado, tipo (inventario|precio|venta|cliente|sistema),
  titulo, detalle, entidad, entidad_id, autor, leido_por (correos que lo marcaron visto).
  `pc_avisos_marcar_vistos(p_ids)` agrega el correo de la sesion sin pisar a los demas.
- En la app: panel azul arriba del Dashboard con lo no visto, campana con el numero en la
  cabecera y pestaña "Avisos del sistema" (grupo Operacion) con el historial por dia.
- REGLA PARA CLAUDE: todo cambio que se haga en la base FUERA de la pantalla de Laura
  (conteo fisico por voz, stock, precio, venta o ficha anotada a pedido de Victor) deja
  un aviso en `pc_avisos` en el mismo trabajo. Sin numeros de tarjeta ni claves.
- "Visto" es por correo: si Victor y Laura usaran el mismo usuario, compartirian lo visto.

## NOMINA CON CLAVE (M29, 29 oct 2026)
Decision de Victor: Nomina se abre SIEMPRE con una clave propia (distinta a la del admin),
aunque la sesion de admin este abierta. "Necesito mucha confidencialidad".
- La clave la revisa SUPABASE, no la pantalla: `pc_nomina_*` tienen RLS y NINGUNA politica
  (ni el admin las lee por la API). Solo entran funciones SECURITY DEFINER que exigen admin +
  un pase de `pc_nomina_abrir(clave)` (hash bcrypt, pase de 20 min que se renueva con el uso;
  5 fallos en 15 min = bloqueo de 15 min). El pase vive en la memoria de `NominaSegura`: al
  salir de la pestaña se cierra y al volver se pide la clave otra vez.
- Clave olvidada: SQL Editor -> `delete from public.pc_nomina_clave;` y la app pide crear otra.
  No se pierde nada.
- Sueldos en `pc_nomina_empleados` (mensual; quincena = la mitad). NUNCA en index.html ni en
  migraciones (repo publico): render-check falla si EMPLEADOS_INIT lleva mensualidad. La
  columna vieja `pc_empleados.mensualidad` quedo en 0 (copia en `respaldos.pc_empleados_20261029`).
- Movimientos (`pc_nomina_movimientos`): quincena, adelanto (se paga ya y se RESTA de la
  quincena EN QUE se dio o una posterior, nunca de una anterior: `pendientesNomina`; Victor 29 oct:
  adelanto despues de pagar la 1ra quincena -> se descuenta en la 2da), incentivo (pagar ya, o
  sumar a una quincena: misma regla). Anular devuelve a
  "pendiente" lo que esa quincena habia liquidado y borra su gasto.
- Cada pago se anota en Gastos categoria "nomina" SIN el nombre ("Pago de nomina — 2da
  quincena de octubre de 2026", "Adelanto de nomina"). `esGastoNomina`: Dashboard y Reportes
  los cuentan como NOMINA, no como gasto operativo (si no, se sumarian dos veces).
- Comisiones (M30, 29 oct): TARIFARIO por servicio, monto fijo (`pc_nomina_comisiones`, tras la
  clave; 37 servicios de Naylan (con Aplicacion Cerenia, 90), 16 de Alexander, de la tabla de Victor; el 29 oct sumo
  Hemograma, Coprologico, Mi primera vacuna, Completo esquema, Refuerzo anual, Gotas oticas y
  Aplicacion Meloxipet; "Meloxipet" solo, sin "Aplicacion", sigue siendo producto -> 5% farmacia). La comision es de quien
  tiene ESE servicio en su tabla, NO de `recibidopor` (es quien registro la venta; Naylan
  registra muchos baños). `tarifaDeServicioNomina` compara por palabras (sin acentos, plural ->
  singular, "c/" -> "con"); gana la tarifa mas larga que encaje ("Baño pequeño con linea" a
  "Baño pequeño"). Cantidad: qty o "3x"/"(2)" en el nombre. "Otros nombres" (alias) para las
  formas raras. Lo de vet/grooming sin tarifa se lista en amarillo y NO suma a nadie.
  Sin tarifario para alguien, cae a `ventas.comision` (sistema anterior).
  CORTESIAS NO generan comision (Victor, 29 oct), ni servicio ni producto; se cuentan aparte.
- 5% FARMACIA (Victor, 29 oct): quien VENDE un producto (Naylan o Alexander, por `recibidopor`;
  aqui SI es quien vendio) gana el 5% de la GANANCIA = (precio de venta - costo) x 5%.
  Ej.: NexGard 2-3 kg costo 924, venta 1,416 -> 492 x 5% = 24.60. Costo del inventario
  (prodId o nombre identico); si no se encuentra NO se inventa: queda "sin costo" en el
  Historial con un campo para escribirlo (no se guarda; entra en esa quincena). Laura no.
  Alias que pidio Victor: "Cani V-4" = Test Ehrlichia; "Desparasitacion con Albendazol" =
  Aplicacion Albendazol. Lo que NO esta en ningun tarifario de servicios es PRODUCTO (Victor:
  Easotic, Enzy-pro, colonia), aunque venga en una venta de vet/grooming: 5% a quien lo vendio.
- PAGOS ANOTADOS EN GASTOS (Victor, 29 oct): `detectarPagoNomina` propone en Nomina los gastos
  desde oct 2026 que nombran a un colaborador activo (o ya en categoria nomina) y que ninguna
  linea de nomina tiene enlazados (gasto_id). Tipo por el texto (adelanto / quincena|sueldo /
  si no, pago extra) y quincena por el texto ("primera quincena octubre" pagada el 16 = Q1).
  "Pasar a nomina" enlaza el MISMO gasto (no crea otro) y lo deja como "Nomina" sin nombre;
  "No es nomina" lo oculta en ese equipo (localStorage `pc_nomina_ignorados`).
  El 29 oct se pasaron los 6 de octubre (1ra quincena de Laura, Alexander, Naylan y Rissy +
  2 coberturas de Rissy); copia previa en `respaldos.pc_gastos_nomina_20261029`.
- TARIFARIO FIJO DE COSTOS (M31, 31 oct): `pc_nomina_costos` guarda el costo unitario de los
  productos que no tienen costo en el inventario (Tropiclean, Epiotic, NexGard, Easotic...). Orden
  del 5%: inventario > tarifario fijo > costo escrito a mano en el historial. No toca el inventario.
  Los montos solo estan en la base (repo publico): se editan en Nomina -> Tarifas de comision.
  Test Parvovirus/Coronavirus/Giardia (canino) = servicio de 295 (alias agregado el 31 oct).
- VISTA POR MES (26 nov 2026, Victor: "me confundo" con las quincenas separadas): Nomina navega por
  MES y cada colaborador tiene UN cuadro con 1ra quincena, 2da quincena (cada una con su Pagar o
  "Pagada"), total de comisiones del mes y adelantos/incentivos del mes. Las COMISIONES se calculan
  con todo el mes y se pagan con la 2DA quincena; la 1ra es solo medio sueldo (+/- pendientes). Si
  una quincena vieja ya incluyo comisiones (detalle.comisiones) no se repiten; si la 2da se pago sin
  ellas, sale "Comisiones sin pagar" con boton que registra un movimiento tipo `comision`.
- QUIEN LO HIZO (26 nov 2026): si un colaborador cubre a otro (Alexander falto y Naylan hizo el
  baño), la linea de la venta lleva `items[i].realizadoPor` y la comision de la tarifa va a quien lo
  hizo (`comisionesNominaPorTarifa`, linea `cubre`). Se cambia en Nomina -> Historial con el selector
  "Lo hizo ..." de cada servicio (guarda la venta). El 26 nov: Baño grande de "Oso jorge" -> Naylan.
- REGALIA PASCUAL (M43, 16 dic 2026): tipo `regalia` en pc_nomina_movimientos (boton "Regalia" en el
  cuadro de cada colaborador, solo en DICIEMBRE). Se paga aparte: no entra en ninguna quincena, si en el
  total y lo pagado del mes. Gasto "Regalia pascual <año>" categoria nomina, sin nombre. La de 2026 se
  pago el martes 8 dic (Naylan 13,125; Rissy 4,750; Alexander 25,000; Laura 30,000) del BOLSILLO DE UN
  SOCIO, no de PetColinas: metodo `socio`, SIN gasto (no toca Caja ni Gastos). En la ventana de pago,
  "Lo pago un socio" apaga "Anotar en Gastos" para cualquier tipo de pago.
- REPORTE DE COMISIONES (1 ene 2027, Victor): boton "📄 Reporte de comisiones" en el cuadro de Alexander y
  de Naylan, para el MES que se este viendo. PDF carta (`pdfComisionesNomina`) con fecha, cliente, servicio y
  comision, los productos (su 5%) aparte, resumen por servicio y total. Es para mandarselo al colaborador:
  NUNCA lleva precio, venta, costo, ganancia ni sueldo (render-check falla si sale). Las lineas son las
  mismas de `resumen(emp).vts`, asi que el total es el de Nomina. El PDF se arma en el equipo y se comparte
  como archivo: no se sube a ningun sitio ni se guarda. Solo LEE; no registra pagos.
- TARIFA QUE SE NOMBRA PRIMERO (1 ene 2027): "Refuerzo anual ( consulta + muestra + vacunas: quintuple,
  bordetella y rabia)" se pagaba como "Vacuna quintuple" (las dos tarifas tienen dos palabras y ganaba la
  primera de la lista). Ahora, a igual largo, `tarifaDeServicioNomina` escoge la que se nombra primero.
- Aylein, Leydeli y Valentina se quitaron de la lista (29 oct, Victor). Sus ventas no cambian.
- Pagos viejos (`pc_pagos`, 20 filas hasta mar 2026) siguen como historial dentro de Nomina.

## FINANZAS
PE real: RD$203,739/mes
Publicidad: $600 USD/mes (Google Ads + Instagram desde Mar 2026)
Ventas (corte 19 mar 2026, NO actualizado desde entonces):
Ene RD$111,479 | Feb RD$120,753 | Mar al 19 ~RD$146,863
Para la cifra de hoy, usar la pestana Caja (M18/M19), que la calcula en vivo.

## BOOST ENGINE
Lunes=2X, Mierc=3X, Viernes=Lucky, Sabado=1.5X
Victor activa boosts manuales desde Nomina (hasta 5X)

## FLUJO VENTA EMPLEADOS
1. Empleado: busca mascota CRM + producto + cantidad -> pendiente
2. Admin: agrega datos dueno (nombre/tel/dir/email) + forma de pago -> aprueba
3. Al aprobar: venta registrada + CRM actualizado automaticamente

## PENDIENTES QUE SOLO VICTOR PUEDE HACER (act. 8 Sep 2026)
1. (M6) "Leaked password protection" de Supabase Auth (compara contra
   HaveIBeenPwned). BLOQUEADO POR PLAN: es funcion de Pro en adelante y la
   organizacion esta en free (verificado 25 oct 2026), asi que el interruptor
   no aparece. Opciones: subir a Pro y activarlo en Authentication →
   Providers → Email, o aceptar el riesgo y dejar de listarlo como pendiente.
   Lo que SI se puede hoy en free, en esa misma pantalla: subir la longitud
   minima de contrasena y exigir mayusculas, digitos y simbolos.
   El advisor lo seguira reportando mientras este apagado.
1b. (M4) URGENTE (31 oct 2026): el Apps Script VIEJO sigue corriendo y guarda la respuesta
   "¿Autorizas fotos de tu mascota?" como NOMBRE de la mascota ("✅ Sí, autorizo") y el
   telefono del contacto de emergencia como telefono del dueño. El 31 oct se repararon 40
   fichas (9 sep - 29 oct) desde la hoja "Ficha de Ingreso — PetColinas (respuestas)",
   emparejando dueño + hora de envio; copia previa en `respaldos.pc_clientes_autorizo_20261031`.
   Quedaron repetidas: Dionis Molina (2 fichas de mas, ya existia "Kiara molina") y Jisell De
   Jesus ("Blue y Tacha" + "Blue Jesús"): fusionar en el CRM.
   El FORM_SECRET estaba escrito en `form-to-crm.gs` (repo PUBLICO): se roto el 31 oct en
   pc_secretos; en el repo queda un marcador (render-check lo exige) y Victor recibio la copia
   con el valor real. Hasta que la pegue, las fichas nuevas seguiran entrando mal.
   Pegar el nuevo `form-to-crm.gs` en Apps Script (Extensiones → Apps
   Script del formulario) y correr `diagnostico()`. Solo DESPUES de eso se
   puede quitar la politica `"pc_clientes insert formulario web"`, que hoy
   deja a `anon` insertar en pc_clientes con la llave publica. Es lo unico
   que queda abierto de M4: la Edge Function `form-intake` ya esta
   desplegada y probada, pero mientras el Apps Script viejo siga corriendo,
   quitar la politica dejaria de entrar las inscripciones.
1a. (M17) WhatsApp con IA. TODO el codigo esta listo y probado; falta conectar
   el numero, y eso son pasos en Meta que solo puedes hacer tu. El orden exacto
   esta en `docs/whatsapp-puesta-en-marcha.md`.
   EL NUMERO NO SE PIERDE (act. 11 sep 2026): con "Coexistencia" de Meta el
   809-752-6806 sigue funcionando en el telefono Y a la vez en la Cloud API,
   con hasta 6 meses de historial sincronizado. Se activa por el flujo
   Embedded Signup (app propia como Tech Provider, o un BSP que lo soporte).
   Lo que si se pierde: las listas de difusion quedan de solo lectura, y se
   apagan mensajes temporales, "ver una vez", ubicacion en vivo y editar/
   eliminar. Si PetColinas usa difusion para promociones, mirarlo antes.
   Hay que suscribirse a `message_echoes` ademas de `messages`: sin eso, la
   doctora contesta desde el telefono, el bot no se entera y contesta tambien,
   y el cliente recibe dos respuestas. La funcion ya trata el eco apagando el
   bot en ese chat.
   NO usar Baileys/whatsapp-web.js ni nodos de n8n no oficiales: funcionan,
   pero van contra los terminos de WhatsApp y el riesgo es que baneen el
   numero del negocio, que es justo lo que se quiere evitar.
   Nada sale a clientes sin aprobar: `wa_auto` esta en `no` y la reactivacion
   tiene tope de 15 al dia (`wa_max_reactivacion_dia`).
1c. (M16) Cargar el rango REAL de NCF autorizado por la DGII desde la
   Oficina Virtual, en Dashboard → Datos del negocio → "Registrar un rango
   nuevo". Sin eso las facturas se emiten pero salen sin comprobante fiscal.
   No se puede inventar: seria emitir numeros que la DGII no reconoce.
2. (M5) El esquema `hogar` (app personal de presupuesto del hogar: 13 tablas,
   politicas `allow_all` para anon) vive en el MISMO proyecto de Supabase que
   el negocio. Hoy NO es alcanzable por la API (`pgrst.db_schemas` no esta
   fijado, solo se expone `public`), asi que no hay fuga. Pero mezcla datos
   personales con datos de clientes y estorba si algun dia se alquila la app.
   Procedimiento cuando se decida: crear un proyecto nuevo, `pg_dump -n hogar`
   desde este y restaurar alla, apuntar la app del hogar al proyecto nuevo,
   y despues `drop schema hogar cascade` aqui. NUNCA agregar `hogar` a los
   esquemas expuestos de la API sin antes arreglar esas politicas.
3. Los datos personales que se sacaron de index.html (M1) siguen en el
   HISTORIAL de git (cualquier commit anterior al 6 Sep 2026). Purgarlos de
   verdad requiere `git filter-repo` + force push, que reescribe todo el
   historial y afecta a Laura: decision de Victor.

## PENDIENTES MENORES (rev. 25 oct 2026)
1. Boton rojo de ventas pendientes en el header del admin (sin verificar).
2. Crear el usuario de Supabase Auth de Valentina. Alexander ya lo tiene
   (verificado 25 oct 2026).

Ultima revision: 25 oct 2026.