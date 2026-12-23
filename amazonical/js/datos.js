// Cosas, armas y recetas. Solo datos: no depende de nada, así se prueba sin navegador.
const c = (uno, varios, max, mas = {}) => ({ n: [uno, varios], max, ...mas });
// max: cuántas entran · da: lo que hace · fresca: segundos hasta pudrirse · asar: en qué se convierte al fuego · mod: usa el modelo de otra cosa
// arma: d daño, tala cuánto vale cada golpe contra un tronco (1 = hacha de avión), al alcance en metros, t segundos por golpe
export const COSAS = {
  mochila: c('Mochila', 'Mochila', 1), libro: c('Libro', 'Libro', 1),
  // armas
  hacha: c('Hacha de avión', 'Hacha de avión', 1, { arma: { d: 34, tala: 1, al: 0, t: 0.62 } }),
  hachaImp: c('Hacha improvisada', 'Hacha improvisada', 1, { arma: { d: 26, tala: 0.84, al: 0, t: 0.66 } }),
  machete: c('Machete', 'Machete', 1, { arma: { d: 31, tala: 0.34, al: 0.1, t: 0.48, maleza: 1 } }),
  lanza: c('Lanza', 'Lanzas', 3, { arma: { d: 38, tala: 0, al: 0.9, t: 0.7, punta: 1, tira: { d: 74, v: 21, usa: 'lanza', queda: 1 } } }),
  arco: c('Arco', 'Arco', 1, { arma: { d: 6, tala: 0, tensa: 0.75, bala: { d: 56, v: 34, queda: 1 } } }),
  tirachinas: c('Tirachinas', 'Tirachinas', 1, { arma: { d: 4, tala: 0, tensa: 0.4, bala: { d: 15, v: 27, usa: 'piedrita' } } }),
  molotov: c('Molotov', 'Molotovs', 6, { arma: { d: 4, tala: 0, tira: { d: 20, v: 13, usa: 'molotov', fuego: 1 } } }),
  antorcha: c('Antorcha', 'Antorchas', 4, { arma: { d: 14, tala: 0, al: 0, t: 0.6, luz: 1 } }),
  hachaReal: c('Hacha real', 'Hacha real', 1, { rara: 1, arma: { d: 96, tala: 2.6, al: 0.15, t: 0.66 } }),
  katana: c('Katana', 'Katana', 1, { rara: 1, arma: { d: 82, tala: 0.4, al: 0.45, t: 0.42, maleza: 1 } }),
  arcoReal: c('Arco real', 'Arco real', 1, { rara: 1, arma: { d: 8, tala: 0, tensa: 0.5, bala: { d: 125, v: 48, queda: 1 } } }),
  motosierra: c('Motosierra', 'Motosierra', 1, { rara: 1, arma: { d: 40, tala: 0.75, al: 0.2, t: 0.18, motor: 1 } }),
  flecha: c('Flecha', 'Flechas', 30), flechaVen: c('Flecha envenenada', 'Flechas envenenadas', 20, { mod: 'flecha', tinte: [0.45, 0.85, 0.42] }),
  // recursos · los troncos van al hombro, no a la mochila
  tronco: c('Tronco', 'Troncos', 2),
  palo: c('Palo', 'Palos', 30), piedra: c('Piedra', 'Piedras', 14), piedrita: c('Piedrita', 'Piedritas', 40), hoja: c('Hoja', 'Hojas', 60), savia: c('Savia', 'Savia', 12), pluma: c('Pluma', 'Plumas', 40),
  hueso: c('Hueso', 'Huesos', 36), calavera: c('Calavera', 'Calaveras', 10), diente: c('Colmillo', 'Colmillos', 20), cuero: c('Cuero', 'Cueros', 8), cueroLagarto: c('Piel de lagarto', 'Pieles de lagarto', 6), caparazon: c('Caparazón', 'Caparazones', 3), veneno: c('Veneno', 'Veneno', 5),
  // comida
  bananas: c('Bananas', 'Bananas', 6, { usar: 'Comer', da: { hambre: 24, sed: 7 } }), coco: c('Coco', 'Cocos', 5, { usar: 'Beber', da: { hambre: 8, sed: 26 } }), cacao: c('Cacao', 'Cacaos', 5, { usar: 'Comer', da: { hambre: 14, energia: 25 } }),
  bayas: c('Bayas', 'Bayas', 8, { usar: 'Comer', da: { hambre: 9, sed: 6 } }), hongo: c('Hongos', 'Hongos', 6, { usar: 'Comer', da: { hambre: 11 } }), flor: c('Flor', 'Flores', 8, { usar: 'Usar', da: { salud: 14 } }),
  carne: c('Carne', 'Carnes', 9, { fresca: 900, asar: 'carneCocida', secar: 'carneSeca' }), carneCocida: c('Carne asada', 'Carnes asadas', 8, { fresca: 3000, mod: 'carne', tinte: [0.42, 0.24, 0.13], usar: 'Comer', da: { hambre: 42, salud: 4 } }), carneSeca: c('Carne seca', 'Carnes secas', 12, { mod: 'carne', tinte: [0.30, 0.13, 0.08], usar: 'Comer', da: { hambre: 30, sed: -6 } }),
  pescado: c('Pescado', 'Pescados', 5, { fresca: 600, asar: 'pescadoCocido', secar: 'pescadoCocido' }), pescadoCocido: c('Pescado asado', 'Pescados asados', 6, { fresca: 3000, mod: 'pescado', tinte: [0.62, 0.42, 0.24], usar: 'Comer', da: { hambre: 34, salud: 3 } }),
  lata: c('Lata', 'Latas', 6, { usar: 'Comer', da: { hambre: 38, sed: 5 } }), agua: c('Agua', 'Aguas', 5, { usar: 'Beber', da: { sed: 45 } }), mani: c('Maní', 'Maníes', 6, { usar: 'Comer', da: { hambre: 18, sed: -4, energia: 20 } }), medicamento: c('Medicamento', 'Medicamentos', 8, { usar: 'Tomar', da: { salud: 30 }, cura: true }),
  // de la gente
  tela: c('Tela', 'Telas', 24), cuerda: c('Cuerda', 'Cuerdas', 8), cinta: c('Cinta adhesiva', 'Cintas adhesivas', 5), alcohol: c('Alcohol', 'Alcohol', 8, { usar: 'Beber', da: { sed: 8, energia: 12, descanso: -14 } }), gasolina: c('Gasolina', 'Gasolina', 4), encendedor: c('Encendedor', 'Encendedor', 1), pila: c('Pilas', 'Pilas', 6), celular: c('Celular', 'Celulares', 4),
  camisa: c('Ropa', 'Ropa', 8), zapatilla: c('Zapatilla', 'Zapatillas', 6), anteojos: c('Anteojos', 'Anteojos', 4), pasaporte: c('Pasaporte', 'Pasaportes', 8), reloj: c('Reloj', 'Relojes', 6), moneda: c('Monedas', 'Monedas', 20), billete: c('Billetes', 'Billetes', 20), collar: c('Collar', 'Collares', 5), osito: c('Osito de Toñito', 'Osito de Toñito', 1), foto: c('Foto de Toñito', 'Foto de Toñito', 1),
  // armaduras: cada una llena un bloque · abs parte del golpe que frena · aguanta cuánto daño antes de romperse · sigilo por bloque
  armHueso: c('Armadura de huesos', 'Armaduras de huesos', 5, { usar: 'Ponerse', armadura: { abs: 0.62, aguanta: 34, sigilo: 0 } }), armHojas: c('Armadura de hojas', 'Armaduras de hojas', 5, { usar: 'Ponerse', armadura: { abs: 0.30, aguanta: 16, sigilo: 0.085 } }),
  // se come ahí mismo, no va a la mochila
  bandeja: { n: ['Comida', 'Comida'], comer: { hambre: 34, sed: 16 } },
};
export const CARGA = { mochila: 1, libro: 1, foto: 1 }; // con lo que arrancás
// Combinaciones que se hacen sobre el manto
export const RECETAS = [
  { id: 'hachaImp', de: { piedra: 1, palo: 2, cuerda: 1 } }, { id: 'lanza', de: { palo: 2 } }, { id: 'arco', de: { palo: 3, cuerda: 1 } }, { id: 'flecha', de: { palo: 1, pluma: 2 }, da: 3 }, { id: 'flechaVen', de: { flecha: 3, veneno: 1 }, da: 3 },
  { id: 'tirachinas', de: { palo: 2, cinta: 1 } }, { id: 'molotov', de: { alcohol: 1, tela: 1 } }, { id: 'antorcha', de: { palo: 1, tela: 1, savia: 1 } }, { id: 'cuerda', de: { tela: 7 } }, { id: 'tela', de: { camisa: 1 }, da: 2 }, { id: 'piedrita', de: { piedra: 1 }, da: 4 },
  { id: 'armHueso', de: { hueso: 6, tela: 3 } }, { id: 'armHojas', de: { cueroLagarto: 1, hoja: 8 } }, { id: 'collar', de: { diente: 5, cuerda: 1 } },
];
export const alcanza = (de, cuantos) => Object.keys(de).every((k) => cuantos(k) >= de[k]);
// Recetas posibles con lo que se puso en el centro; primero las que ya alcanzan. Sin nada puesto, solo las que alcanzan.
export function posibles(puesto, cuantos) {
  const l = RECETAS.filter((r) => puesto.every((k) => r.de[k])).map((r) => ({ r, ok: alcanza(r.de, cuantos) })); return (puesto.length ? l : l.filter((q) => q.ok)).sort((a, b) => b.ok - a.ok).map((q) => ({ ...q.r, ok: q.ok }));
}
// Lo que puede salir de cada lugar: [cosa, peso, mínimo, máximo]
export const BOTIN = {
  valija: [['tela', 9, 2, 5], ['camisa', 8, 1, 2], ['alcohol', 6, 1, 2], ['reloj', 3, 1, 1], ['moneda', 5, 2, 6], ['billete', 5, 1, 4], ['cinta', 5, 1, 1], ['mani', 5, 1, 2], ['agua', 5, 1, 2], ['medicamento', 3, 1, 1], ['celular', 3, 1, 1], ['pila', 3, 1, 2], ['anteojos', 2, 1, 1], ['pasaporte', 4, 1, 1], ['zapatilla', 3, 1, 1], ['encendedor', 2, 1, 1]],
  campamento: [['cuerda', 8, 1, 2], ['tela', 8, 2, 5], ['cinta', 5, 1, 2], ['lata', 9, 1, 3], ['agua', 6, 1, 2], ['alcohol', 6, 1, 2], ['gasolina', 4, 1, 1], ['medicamento', 5, 1, 2], ['encendedor', 3, 1, 1], ['pila', 3, 1, 2], ['camisa', 4, 1, 2]],
  aldea: [['carne', 7, 1, 3], ['carneSeca', 6, 1, 3], ['hueso', 8, 2, 5], ['calavera', 4, 1, 1], ['pluma', 6, 3, 7], ['veneno', 4, 1, 2], ['collar', 3, 1, 1], ['gasolina', 4, 1, 1], ['cuerda', 4, 1, 1], ['flecha', 5, 2, 5], ['cacao', 4, 1, 2], ['bayas', 4, 1, 3], ['cuero', 3, 1, 2]],
};
export function sortear(tabla, n, r = Math.random) {
  const t = BOTIN[tabla], tot = t.reduce((a, q) => a + q[1], 0), o = []; for (let i = 0; i < n; i++) { let u = r() * tot, q = t[0]; for (const e of t) { if ((u -= e[1]) <= 0) { q = e; break; } } o.push([q[0], q[2] + Math.floor(r() * (q[3] - q[2] + 1))]); } return o;
}
export const LEGENDARIAS = ['katana', 'hachaReal', 'arcoReal', 'motosierra'];
// Armadura: el golpe se reparte entre el último bloque y el cuerpo. Devuelve lo que llega al cuerpo.
export function amortigua(bloques, d) { while (bloques.length && d > 0) { const b = bloques[bloques.length - 1], a = COSAS[b.id].armadura, frena = d * a.abs; if (frena < b.v) { b.v -= frena; return d - frena; } d -= b.v; bloques.pop(); } return d; }
// Cuánto te ven: 1 normal, menos agachado y con hojas encima
export const visible = (j, bloques) => Math.max(0.12, (j.gacho ? 0.55 : j.ritmo > 3.6 ? 1.25 : 1) - bloques.reduce((a, b) => a + COSAS[b.id].armadura.sigilo, 0));
export const fuerza = (dia) => Math.min(2.6, 1 + 0.09 * (dia - 1)); // cada día un poco más fuertes
