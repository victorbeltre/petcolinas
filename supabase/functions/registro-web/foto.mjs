// Revisa las fotos que llegan del formulario web. Sin dependencias: corre en Deno y en Node.
export const MAX_FOTO = 1_500_000;

/** Donde termina la imagen que empieza en `i`, o 0 si esta cortada. */
function finDeImagen(b, i) {
  while (i + 1 < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m === 0xd9) return i + 2;
    if (m === 0xff) { i++; continue; }
    if (m === 0x00 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
    if (![0xc4, 0xda, 0xdb, 0xdd].includes(m) || i + 3 >= b.length) return 0;   // tablas de un JPEG progresivo
    i += 2 + b[i + 2] * 256 + b[i + 3];
  }
  return 0;
}

/**
 * Devuelve el JPEG limpio, o null si no es un JPEG de verdad.
 * Quita los datos ocultos (EXIF, comentarios: ahi va la ubicacion de la casa del cliente) y
 * todo lo que venga pegado despues del final de la imagen. La foto en si no se toca.
 */
export function limpiarJpeg(b) {
  const n = b.length;
  if (n < 200 || n > MAX_FOTO || b[0] !== 0xff || b[1] !== 0xd8) return null;
  const trozos = [b.subarray(0, 2)];
  let i = 2, medida = false;
  while (i + 4 <= n) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }                                  // relleno
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd9)) return null;            // no van antes de la imagen
    const largo = b[i + 2] * 256 + b[i + 3], sig = i + 2 + largo;
    if (largo < 2 || sig > n) return null;
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      if (m > 0xc2 || largo < 11) return null;                          // solo los JPEG normales
      const alto = b[i + 5] * 256 + b[i + 6], ancho = b[i + 7] * 256 + b[i + 8];
      if (alto < 40 || ancho < 40 || alto > 6000 || ancho > 6000) return null;
      medida = true;
    }
    if (m === 0xda) {                                                   // aqui empieza la imagen
      const fin = medida ? finDeImagen(b, sig) : 0;
      if (!fin) return null;
      trozos.push(b.subarray(i, fin));
      const r = new Uint8Array(trozos.reduce((t, x) => t + x.length, 0));
      let p = 0; for (const x of trozos) { r.set(x, p); p += x.length; }
      return r;
    }
    // APP0 (JFIF) y APP14 (color de Adobe) se quedan; los demas APPn y los comentarios, fuera.
    if (!((m >= 0xe1 && m <= 0xef && m !== 0xee) || m === 0xfe)) trozos.push(b.subarray(i, sig));
    i = sig;
  }
  return null;
}
