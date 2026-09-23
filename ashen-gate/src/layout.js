// Mapa de Barcelona-em-cinzas: posições (x leste, z sul; norte = -z).
export const SPAWN = { x: 0, z: 100, facing: Math.PI };

export const BOUNDS = { x0: -162, x1: 148, z0: -198, z1: 110 };

export const FOUNTAINS = [
  { id: 'portao', name: 'Fonte do Portão', x: 0, z: 84 },
  { id: 'salamandra', name: 'Fonte da Salamandra', x: -68, z: 0 },
  { id: 'passeig', name: 'Fonte do Passeig', x: 55, z: 8 },
  { id: 'natividade', name: 'Fonte da Natividade', x: 0, z: -72 },
];

export const SOILS = [
  [9, 96], [-16, 30], [18, 32], [-44, 11], [-75, -13], [-80, 16], [-104, -27],
  [60, -22], [60, 32], [84, 8], [10, -48], [-22, -114], [22, -114],
];

export const SHARDS = [
  [25, -6], [-40, -12], [-80, -22], [-66, 22], [-100, -32], [58, -56], [118, -6], [116, 66], [-10, -44],
];

export const SEEDS = [
  [-24, 36], [14, 48], [-56, -10], [-112, -38], [50, -40], [58, 60], [8, -22], [-76, -6],
];

export const MESSAGES = [
  { x: -3, z: 92, text: 'Quando o golpe vier, role (Espaço). A cinza não perdoa quem hesita.' },
  { x: 3, z: 74, text: 'O Portão do Dragão guarda o pátio. Uma fonte purificada guarda você: descanse nela para voltar a ela ao cair.' },
  { x: 4, z: 40, text: '"A originalidade consiste em voltar à origem." — A. G.' },
  { x: -30, z: -3, text: 'A salamandra guardava o parque. Agora a fumaça a guarda. Atravesse a névoa apenas com o frasco cheio.' },
  { x: -92, z: 9, text: '"O grande livro, sempre aberto, que devemos nos esforçar para ler, é o da Natureza." — A. G.' },
  { x: 40, z: 4, text: 'Cinco fragmentos de trencadís devolvem a cor a uma casa. Os guerreiros-chaminé guardam alguns deles.' },
  { x: 70, z: 20, text: 'Plante sementes em terra fértil. À sombra de uma árvore viva, as feridas fecham.' },
  { x: 6, z: -30, text: 'O Portal da Natividade só se abre quando a salamandra cair e as casas do Passeig voltarem a brilhar.' },
  { x: 4, z: -80, text: '"Meu cliente não tem pressa." Mas a cidade tem. Role através das ondas de choque.' },
  { x: 72, z: -40, text: '"A linha reta pertence aos homens; a curva pertence a Deus." — A. G.' },
];

// type: husk | wisp | chimney ; shard: solta um fragmento na primeira derrota
export const SPAWNS = [
  ['husk', 0, 34], ['husk', -9, 12], ['husk', 11, 6],
  ['husk', -34, 4], ['wisp', -46, -8], ['husk', -50, 6],
  ['wisp', -76, 12], ['husk', -86, -2], ['husk', -90, 4], ['wisp', -96, -14],
  ['husk', 44, 14], ['husk', 70, -10], ['wisp', 74, -30], ['chimney', 80, -46, true],
  ['husk', 72, 24], ['wisp', 78, 56], ['chimney', 96, 62, true], ['chimney', 112, 22, true], ['chimney', 76, 40, true],
  ['wisp', -5, -30], ['husk', 5, -40], ['husk', -4, -54],
  ['chimney', -14, -82], ['husk', 14, -84],
].map(([type, x, z, shard], i) => ({ id: `${type}${i}`, type, x, z, shard: !!shard }));

export const ARENAS = {
  drac: { cx: -125, cz: 0, R: 24, fog: { x: -101, z: 0, w: 11, rot: Math.PI / 2 }, enter: { x: -106, z: 0 }, spawn: { x: -140, z: 0 } },
  colosso: { fog: { x: 0, z: -92, w: 12, rot: 0 }, enter: { x: 0, z: -97.5 }, spawn: { x: 0, z: -132 } },
};

export const ALTARS = {
  batllo: { x: 79, z: -25, name: 'Casa Batlló', need: 5 },
  pedrera: { x: 78, z: 42, name: 'La Pedrera', need: 5 },
};

// Áreas livres de quarteirões do Eixample (retângulos [x0,z0,x1,z1] e círculos [x,z,r]).
export const CLEAR_RECTS = [
  [-46, 60, 46, 118], [-72, -20, -8, 20], [36, -74, 126, 78], [-16, -66, 16, 4], [-50, -204, 50, -56], [-30, -8, 30, 58],
];
export const CLEAR_CIRCLES = [[0, 22, 36], [-112, 0, 48]];
