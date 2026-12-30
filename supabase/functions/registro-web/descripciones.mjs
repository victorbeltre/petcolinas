// Que es cada servicio y producto: lo que sale al tocar "?" en el formulario web.
//
// De donde sale cada una (30 dic 2026). NO inventar propiedades de un producto de salud: lo que se diga
// tiene que estar en su etiqueta o ficha.
//   [V] lo dicto Victor          [E] etiqueta, caja o ficha del fabricante
//   [S] software, inventario o su pagina web        [C] redactada aqui; la revisa Victor
export const DESCRIPCIONES = {
  // ── Servicios ──
  "Baño": "Baño, secado y perfume. El precio depende del tamaño. Si tiene muchos nudos, se suma el desenrede.", // [S]
  "Corte completo": "Corte de pelo en todo el cuerpo. Al llegar nos dices qué tan bajito lo quieres. El baño va aparte.", // [C]
  "Corte higiénico": "Recorte del pelo en las zonas que más se ensucian, como las patas, la barriga y debajo de la cola.", // [C]
  "Uñas y pulido": "Cortamos las uñas y pulimos el borde para que no rasguñen ni se enganchen.", // [C]
  "Desenrede": "Soltamos los nudos del pelo con cuidado. El precio depende de cuántos nudos tenga.", // [C]
  "Deslanado": "Es un servicio para salvar el pelaje de tu mascota, para no tener que recortarlo muy bajito. Sacamos el pelo muerto y dejamos el sano.", // [V] + [C]
  "Baño medicado": "Baño con shampoo medicado para mascotas con problemas de piel. Si todavía no sabes qué tiene, es mejor empezar con una consulta.", // [C]
  "Consulta veterinaria": "La veterinaria revisa a tu mascota con calma, te explica lo que encuentra y te dice qué hacer.", // [S] + [C]
  "Vacunas": "Para perros hay quíntuple, séxtuple, rabia, giardia y bordetella. Para gatos, triple felina, leucemia y rabia. Te decimos cuál le toca según su edad y su carnet.", // [S]
  "Desparasitación": "Medicina contra los parásitos, como las lombrices del intestino. La veterinaria escoge el producto y la dosis según su peso.", // [C]
  "Análisis de laboratorio": "Hemograma, examen de heces y estudio de piel o de oído. La veterinaria te dice cuál necesita. El precio es por cada análisis.", // [S]
  "Ecografía": "Estudio con ultrasonido para ver los órganos por dentro, sin cortes.", // [C]
  "Cura de heridas": "Limpiamos y curamos la herida. El precio depende de su tamaño. Si es grave o sangra mucho, no esperes: llámanos al 809-752-6806.", // [S] + [C]

  // ── Antipulgas y desparasitantes ──
  nexgard: "Tableta masticable que trata las pulgas, las garrapatas, la sarna y los gusanos del intestino, y previene el gusano del corazón. Va por peso, desde 2 kg. Avísanos si ha tenido convulsiones.", // [E] ficha; FDA
  ferox: "Tableta masticable contra pulgas, garrapatas y ácaros, con 3 meses de protección. Va por peso, desde 2 kg. No saca los gusanos del intestino. Avísanos si ha tenido convulsiones.", // [E] caja; FDA
  "adams-spot": "Pipeta que se pone sobre la piel. Mata las garrapatas y las pulgas, con sus huevos y larvas. Se usa una vez al mes, desde las 12 semanas de edad. Nunca se pone en gatos: si tienes uno, mantenlo lejos del perro por 24 horas.", // [E]
  "adams-collar": "Collar que mata y repele pulgas y garrapatas hasta por 7 meses, aunque se moje. Es solo para perros.", // [E]
  garrapaticida: "Spray contra pulgas y garrapatas para perros. Pregúntanos desde qué edad se puede usar.", // [E]
  feline: "Pipeta que se pone en la nuca. Actúa contra las pulgas y contra los gusanos del intestino. Es para gatos de más de 5 kg.", // [E]

  // ── Alimento ──
  "zig-salmon": "Alimento seco con salmón como primer ingrediente, sin granos, papa, soya ni pollo. Trae probióticos.", // [E]
  "zig-canguro": "Alimento seco con canguro como primer ingrediente, sin granos, papa, soya ni pollo. Trae probióticos.", // [E]
  "zig-venado": "Alimento seco con venado como primer ingrediente, sin granos, soya ni pollo. Trae probióticos.", // [E]
  "poema-cachorro": "Alimento seco de salmón y arroz para cachorros de raza pequeña y mediana. Bolsa de 3 kg.", // [E]
  "salmon-adulto": "Alimento seco sabor salmón para perros adultos. Bolsa de 3 kg.", // [S]
  "proomega-adulto": "Alimento seco para perros adultos de raza pequeña que viven dentro de la casa. Bolsa de 3 kg.", // [E] + [S]
  "proomega-cachorro": "Alimento seco para cachorros de raza pequeña. Bolsa de 3 kg.", // [S]
  daldog: "Alimento seco para perros adultos de raza pequeña. Bolsa de 3 kg.", // [S]
  nupec: "Alimento seco para perros adultos, con omega 3 y 6 para la piel y el pelo. Bolsa de 2 kg.", // [E]
  dalcat: "Alimento seco para gatos adultos. Bolsa de 1 kg.", // [S]

  // ── Vitaminas, piel y oidos ──
  bonavit: "Suplemento líquido con calcio, fósforo, vitaminas A y D3 y complejo B. Se da por la boca.", // [E]
  hemovit: "Gotas con vitaminas, minerales y aminoácidos para perros pequeños, cachorros y gatos. Es un complemento de su comida.", // [E]
  potenza: "Gel que se da por la boca, con minerales, vitaminas y omega, para darle energía extra a tu mascota.", // [E]
  shedx: "Suplemento líquido con omega 3 y 6 que se mezcla con la comida. Ayuda a controlar la caída excesiva del pelo. Desde las 12 semanas de edad.", // [E]
  petcalm: "Masticables con teanina y triptófano que ayudan a tu perro a estar tranquilo en viajes o cambios de rutina. No es un sedante. Desde las 12 semanas de edad.", // [E]
  epiotic: "Líquido para limpiar los oídos de perros y gatos. No se usa si tiene el tímpano roto: si le duele el oído o le sale líquido, tráelo a consulta primero.", // [E]
  fitovete: "Hecho con extracto de trigo. La crema es para heridas de la piel, y el gel, para heridas de la boca y otras zonas delicadas.", // [E]
  calox: "Crema con antibiótico, antimicótico y antiinflamatorio para problemas de la piel. Úsala solo como te indique la veterinaria.", // [E]
  ciclorac: "Antiséptico en spray, con ácido hipocloroso, para limpiar la piel y las heridas de perros y gatos.", // [E]

  // ── Higiene ──
  allermyl: "Shampoo dermatológico para perros con la piel alérgica o irritada. Limpia, calma e hidrata.", // [E]
  "shampoo-medicado": "Shampoo antiséptico y contra hongos, para problemas de la piel de perros y gatos.", // [E] + [S]
  menforsan: "Shampoo con olor a talco que quita el mal olor del pelo. Frasco de 300 ml.", // [E]
  "menforsan-colonia": "Colonia para perros de la línea Baby Dog.", // [E]
  "healthypet-colonia": "Colonia para mascotas. Frasco de 4 oz.", // [S]
  lulu: "Shampoo con acondicionador para mascotas.", // [S]
  "lulu-colonia": "Colonia para mascotas. Frasco de 4 oz.", // [S]
  tropiclean: "Spray de papaya y coco que quita el mal olor y ayuda a soltar los nudos. No se enjuaga. Desde las 12 semanas de edad.", // [E]
  luminoble: "Toallitas para limpiar, refrescar y quitar el olor entre un baño y otro. Paquete de 100.", // [E]
  "dogit-ojos": "Toallitas para limpiar las lagañas y las manchas de las lágrimas. Paquete de 70.", // [E]
  patas: "Vaso para lavarle las patas cuando llega de la calle.", // [E]
  dientes: "Cepillo de dientes doble para perros, marca Ferplast.", // [S]
  peine: "Peine para sacar el pelo suelto y los nudos pequeños.", // [C]
  weewee: "Spray que atrae al perro al lugar donde quieres que orine. Se rocía ahí mismo, dentro o fuera de la casa.", // [E]
  pads: "Alfombras absorbentes para que orine siempre en el mismo lugar.", // [C]
  grama: "Baño para perros con grama artificial.", // [S]
  arenera: "Bandeja para la arena del gato. Mide 59 x 40 x 28 cm.", // [S]

  // ── Accesorios ──
  kim60: "Transportador rígido para viajar o venir a la clínica. Mide 60 x 40 x 45 cm.", // [E]
  bulto: "Bulto plegable para cargar a tu mascota. Tamaño mediano.", // [S]
  cama: "Cama para mascotas. Pregúntanos las medidas.", // [S]
  pechera: "Arnés para pasear a tu perro sin apretarle el cuello. Te ayudamos a escoger la talla.", // [C]
  collar: "Collares reforzados y reflectivos para perros, en varios colores y tallas.", // [S]
  "collar-gato": "Collar para gato. Pregúntanos los colores que hay.", // [S]
  correa: "Correas de cuerda y cadenas para pasear a tu perro, en varios colores.", // [S]
  placa: "Placa para el collar que identifica a tu mascota por si se pierde.", // [S]
  bozal: "Bozal para perros. Te ayudamos a escoger la talla.", // [S]
  abrigo: "Abrigo rosado para perros.", // [S]
  plato: "Platos para la comida y el agua: sencillos, dobles y de melamina.", // [S]
  bebedero: "Para llevar y darle agua en el paseo.", // [S]
  dispensador: "Guarda las fundas de recoger, para tenerlas a mano en el paseo.", // [S]
  fundas: "Fundas biodegradables para recoger en el paseo. El precio es por rollo.", // [S]
  isabelino: "Cono para que no se lama ni se muerda una herida o una cirugía. Te ayudamos a escoger la talla.", // [C]
  pastillero: "Ayuda a darle pastillas y cápsulas sin meterle los dedos en la boca.", // [E]
  cortaunas: "Para cortarle las uñas a tu gato en casa.", // [S]
  pala: "Pala para limpiar la arena del gato.", // [S]
  biberon: "Biberón para alimentar a cachorros y gatitos.", // [S]
};
