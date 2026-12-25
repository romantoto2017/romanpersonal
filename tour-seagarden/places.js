// [nombre, escena, foto de llegada, fotos que recorre el modo cine]
export const GROUPS = [
  ['El departamento', [
    ['Entrada', 'apt', '082'], ['Dormitorio', 'apt', '080'], ['Cocina', 'apt', '086'], ['Mesa y TV', 'apt', '079'], ['Ventanal', 'apt', '083'], ['Balcón', 'apt', '088'],
    ['Vista', 'vista', '090'], ['Mesada', 'cocina', '046'], ['Baño', 'bano', '041'], ['Placard y caja fuerte', 'placard', '033'],
  ]],
  ['El edificio', [
    ['Fachada', 'fachada', '014'], ['Ingreso', 'entrada', '008'], ['Acceso peatonal', 'acceso', '010'], ['Torre desde la calle', 'calle', '056'], ['Lobby', 'lobby', '016'], ['Palier', 'hall', '030'],
    ['Piscina exterior', 'poolout', '065'], ['Piscina climatizada', 'poolin', '006'], ['Piscina de noche', 'noche', '057'], ['Climatizada de noche', 'poolnoche', '049'],
    ['Jacuzzi y sauna', 'spa', '019'], ['Gimnasio', 'gym', '068'], ['Sala de juegos', 'juegos', '023'], ['Cine', 'cine', '027'], ['Barbacoa', 'bbq', '025'], ['Masajes', 'masajes', '093'], ['Lavandería', 'laundry', '034'],
  ]],
];
// orden de paradas dentro de cada escena (las fotos que no estan aca igual aportan geometria)
export const STOPS = {
  apt: ['082', '079', '083', '088', '089', '080', '084', '076', '078', '086'],
  vista: ['090', '091'], cocina: ['046', '045'], bano: ['041', '043', '092', '042'], lobby: ['016', '015', '017'], poolout: ['065', '005'], poolin: ['006', '004', '007'],
  noche: ['057', '009', '012'], spa: ['019', '001', '018', '020'], gym: ['068', '022', '021', '067', '075', '072', '074', '073', '070', '071'], juegos: ['023', '024', '047', '050', '048'], cine: ['027', '028', '029'], bbq: ['025', '003', '026'],
};
export const FILM = [['fachada', '014'], ['entrada', '008'], ['lobby', '016'], ['lobby', '015'], ['hall', '030'], ['apt', '082'], ['apt', '079'], ['apt', '083'], ['apt', '080'], ['apt', '078'], ['apt', '086'], ['cocina', '046'], ['bano', '041'], ['bano', '042'], ['placard', '033'], ['apt', '088'], ['apt', '089'], ['vista', '090'], ['vista', '091'],
  ['poolout', '065'], ['poolout', '005'], ['poolin', '006'], ['poolin', '004'], ['poolin', '007'], ['spa', '019'], ['spa', '020'], ['gym', '068'], ['gym', '022'], ['gym', '067'], ['juegos', '023'], ['juegos', '047'], ['cine', '027'], ['cine', '029'], ['bbq', '025'], ['bbq', '026'], ['masajes', '093'], ['laundry', '034'], ['poolnoche', '049'], ['noche', '057'], ['noche', '009']];
// a que lugar pertenece cada vista secundaria
export const ALIAS = { '089': 'Balcón', '084': 'Dormitorio', '076': 'Dormitorio', '078': 'Cocina', '042': 'Ducha', '020': 'Sauna' };
// tamaño de cada escena en bytes, para la barra de carga
export const BYTES = {"acceso": 828785, "apt": 10287647, "bano": 2605841, "bbq": 1524008, "calle": 944464, "cine": 1613444, "cocina": 1226492, "entrada": 724326, "fachada": 754210, "gym": 7778030, "hall": 716308, "juegos": 2680560, "laundry": 585731, "lobby": 1641044, "masajes": 456758, "noche": 2160012, "placard": 527831, "poolin": 1945277, "poolnoche": 597800, "poolout": 1868862, "spa": 2335503, "vista": 2349496};
