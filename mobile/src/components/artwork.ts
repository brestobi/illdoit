// Artwork is shared by the app and the handoff exports. Coordinates use a 64-unit grid.
const ink = '#191C21',
  gold = '#FFCE39',
  blue = '#528BFF',
  mint = '#79DFB4';
const cream = '#FFFCF1',
  orange = '#FF8964',
  lilac = '#BB9BFF';
const p = (d: string, fill = 'none') => '<path d="' + d + '" fill="' + fill + '"/>';
const dot = (x: number, y: number, r: number, fill = ink) =>
  '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"/>';
const box = (x: number, y: number, w: number, h: number, r: number, fill: string) =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" rx="' +
  r +
  '" fill="' +
  fill +
  '"/>';
const group = (transform: string, body: string) => '<g transform="' + transform + '">' + body + '</g>';
const svg = (body: string, view = '0 0 64 64', line = 2.4) =>
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' +
  view +
  '"><g stroke="' +
  ink +
  '" stroke-width="' +
  line +
  '" stroke-linecap="round" stroke-linejoin="round">' +
  body +
  '</g></svg>';
const shine = p('M0 -8 Q1 -1 7 0 Q1 1 0 8 Q-1 1 -7 0 Q-1 -1 0 -8Z', gold);
const check = p('M16 32L28 44 50 19', 'none');
const bolt = p('M8 32L16 25 27 35 49 12 57 19 27 52Z', ink);
export const mark = svg('<g stroke="none">' + box(0, 0, 64, 64, 18, gold) + bolt + '</g>');
export const stamp = svg('<g stroke="none">' + bolt + '</g>');
export const categories = {
  cleaning: svg(
    box(15, 10, 22, 8, 2, blue) +
      p('M37 11h8v6h-8M25 18v7l-9 14v14q0 4 4 4h18q4 0 4-4V39l-9-14v-7Z', cream) +
      p('M16 40q7-6 13-1t13 0v14q0 4-4 4H20q-4 0-4-4Z', mint) +
      p('M36 18l6 9M25 25h8M22 49v-4') +
      group('translate(50 34)', shine) +
      group('translate(10 22) scale(.7)', shine),
  ),
  garden: svg(
    p('M32 40Q33 13 8 12q0 23 24 21M32 29Q30 6 55 7q0 23-23 22', mint) +
      p('M32 40V28l13-12M31 32 19 22') +
      p('M15 39h34l-5 18H20Z', orange) +
      box(12, 34, 40, 8, 3, gold) +
      p('M23 47l1 5'),
  ),
  repairs: svg(
    p('M35 27Q30 9 49 7l-8 9 7 7 9-8q-1 17-18 16L18 54C10 60 4 51 10 45Z', cream) +
      p('M28 32l7 6-17 16C10 60 4 51 10 45Z', orange) +
      dot(15, 49, 1.5) +
      p('M10 10l7 7M24 6v7M6 24h8'),
  ),
  moving: svg(
    p('M8 18l24-10 24 10v28L32 57 8 46Z', gold) +
      p('M32 29l24-11v28L32 57Z', orange) +
      p('M8 18l24 11M32 29v28') +
      p('M18 14l24 11v10l7-3V21L25 11Z', cream) +
      p('M14 40l9 4M14 35l6 3'),
  ),
  delivery: svg(
    box(10, 13, 30, 32, 4, blue) +
      p('M40 23h10l9 12v10H40Z', gold) +
      p('M45 28h7l5 7H45Z', cream) +
      p('M5 23h15M3 30h13M6 37h6') +
      dot(21, 46, 7, cream) +
      dot(49, 46, 7, cream) +
      dot(21, 46, 2) +
      dot(49, 46, 2),
  ),
  design: svg(
    p('M9 9l36 9 6 21-12 12-21-6Z', lilac) +
      p('M10 10l17 17') +
      dot(30, 30, 5, cream) +
      p('M34 50l16-16 7 7-16 16Z', gold) +
      group('translate(53 12)', shine),
  ),
  writing: svg(
    group('rotate(-9 32 32)', box(12, 7, 35, 49, 4, cream) + p('M20 18h18M20 25h13M20 32h8')) +
      p('M30 46l-2 9 10-2 21-25-8-7Z', gold) +
      p('M47 26l8 7M30 46l8 7') +
      p('M51 21l4-5 8 7-4 5Z', orange),
  ),
  tech: svg(
    box(10, 12, 44, 33, 4, blue) +
      p('M10 44h44l7 8q0 4-5 4H8q-5 0-5-4Z', cream) +
      p('M25 23l-6 5 6 5M39 23l6 5-6 5M34 21l-5 14M27 50h10'),
  ),
  beauty: svg(
    p('M12 32V13q0-2 10-6 5-2 5 3v22Z', orange) +
      box(10, 25, 19, 10, 1, gold) +
      box(9, 34, 21, 22, 3, lilac) +
      dot(45, 41, 13, cream) +
      dot(45, 41, 8, '#FFB6AD') +
      group('translate(46 14)', shine),
  ),
  tutoring: svg(
    p('M5 19q14-6 27 3 13-9 27-3v32q-14-6-27 3-13-9-27-3Z', blue) +
      p('M10 13q12-4 22 3 10-7 22-3v31q-12-3-22 4-10-7-22-4Z', cream) +
      p('M32 16v32M16 22l10 2M16 30l10 2M38 24l10-2M38 32l10-2') +
      p('M40 13v17l4-5 4 3V12Z', gold),
  ),
  painting: svg(
    group(
      'rotate(14 32 32)',
      p('M46 15h9v13l-23 6v8') +
        box(6, 7, 41, 16, 4, cream) +
        p('M13 8v7q3 5 6 0v-3h9V8Z', blue) +
        box(27, 36, 10, 22, 4, orange) +
        p('M32 50v3'),
    ),
  ),
  work: svg(
    box(23, 8, 18, 12, 4, cream) +
      box(7, 16, 50, 37, 6, gold) +
      p('M7 30q25 10 50 0') +
      box(27, 30, 10, 10, 2, cream) +
      p('M16 45v-5'),
  ),
};
export const palette = {
  cleaning: '#D8F5ED',
  garden: '#DFF1CC',
  repairs: '#FFE4CF',
  moving: '#FFF1BD',
  delivery: '#DBEBFF',
  design: '#EAE2FF',
  writing: '#FFE1D9',
  tech: '#DBE6FF',
  beauty: '#FCE1F0',
  tutoring: '#E2F2D4',
  painting: '#FFEAB2',
  work: '#FFF0BA',
};
export function categoryFor(name: string): keyof typeof categories {
  for (const [re, key] of [
    [/clean|laundry|house/i, 'cleaning'],
    [/garden|landscap/i, 'garden'],
    [/repair|plumb|electr|carpen|handyman|construct|weld|roof|tiling/i, 'repairs'],
    [/mov|haul/i, 'moving'],
    [/delivery|courier/i, 'delivery'],
    [/paint/i, 'painting'],
    [/design|illustr|photo|edit/i, 'design'],
    [/writ|translat|social|market/i, 'writing'],
    [/tech|web|data|dev|software|cyber|testing/i, 'tech'],
    [/hair|makeup|beauty|massage/i, 'beauty'],
    [/tutor|coach|training/i, 'tutoring'],
  ] as const)
    if (re.test(name)) return key;
  return 'work';
}

const head =
  dot(30, 25, 10, '#B9663B') +
  p('M20 25q-5-16 10-15 14 0 10 15l-7-6q-5 6-13 6Z', ink) +
  p('M12 52q1-16 18-16t18 16Z', blue);
const card =
  box(4, 10, 56, 44, 6, cream) +
  group('translate(4 17) scale(.58)', head) +
  p('M36 23h16M36 30h12M36 37h8M13 45h26');
const pin = p('M32 57Q10 36 12 24a20 20 0 0 1 40 0Q54 36 32 57Z', orange) + dot(32, 24, 8, cream);
const bubble = box(4, 8, 52, 35, 10, blue) + p('M16 43v11l12-11', blue) + p('M16 21h28M16 30h18');
const coin = dot(32, 32, 23, gold) + dot(32, 32, 17, '#FFE991') + p('M26 42V22h7a6 6 0 0 1 0 12h-7m7 0 6 8');
const shield =
  p('M32 4Q21 13 9 13v14q0 20 23 31 23-11 23-31V13Q43 13 32 4Z', mint) +
  '<g stroke-width="5">' +
  group('translate(7 6) scale(.78)', check) +
  '</g>';
const glass = p('M38 41l16 16q5 2 5-6L43 36Z', gold) + dot(26, 25, 19, '#B8DEFF') + p('M16 23q1-7 9-9');
const lock =
  box(17, 6, 30, 40, 15, cream) +
  box(24, 13, 16, 29, 8, '#FFDF82') +
  box(9, 25, 46, 32, 6, gold) +
  dot(32, 39, 4) +
  p('M32 40v8');
const wallet =
  p('M7 20L49 6v20Z', mint) + box(5, 17, 52, 38, 7, blue) + box(34, 29, 26, 14, 5, cream) + dot(42, 36, 2.5);
const medal = dot(32, 32, 25, mint) + '<g stroke-width="6">' + check + '</g>';
const corners = p('M5 20V8h12M47 8h12v12M59 44v12H47M17 56H5V44');
export const symbols = {
  avatar: svg(head),
  verified: svg(shield),
  pin: svg(pin),
  secure: svg(lock),
  coin: svg(coin),
  front: svg(card),
  back: svg(box(4, 10, 56, 44, 6, cream) + box(4, 19, 56, 9, 0, ink) + p('M13 36h37M13 43h18M39 43h8')),
  selfie: svg(corners + group('translate(2 2)', head)),
  success: svg(medal),
  rating: svg(p('M32 5l8 17 19 3-14 13 4 19-17-9-17 9 4-19L5 25l19-3Z', gold)),
};
function scene(main: string, accent: string, bg: string) {
  return svg(
    '<g stroke="none">' +
      dot(80, 54, 47, bg) +
      '<ellipse cx="80" cy="99" rx="58" ry="4" fill="#191C21" opacity=".09"/></g>' +
      group('translate(18 35) scale(.85)', shine) +
      group('translate(137 67) scale(.6)', shine) +
      p('M115 12l3-6m3 12 8-5M32 75l-6 2') +
      group('translate(31 12) scale(1.47) rotate(-9 32 32)', main) +
      group('translate(82 47) scale(.88) rotate(9 32 32)', accent),
    '0 0 160 108',
    2.2,
  );
}
export const scenes = {
  search: scene(card, glass, '#FFE6A4'),
  messages: scene(bubble, medal, '#E2DEFF'),
  orders: scene(wallet, coin, '#FFE8B3'),
  activity: scene(coin, wallet, '#D7F4E9'),
  verified: scene(card, shield, '#CFF0FF'),
  review: scene(card, glass, '#E4DBFF'),
  complete: scene(wallet, medal, '#DDF2CA'),
  location: scene(pin, glass, '#D9EBFF'),
  access: scene(lock, shield, '#FFEABE'),
  inbox: scene(bubble, coin, '#FFE8B3'),
  offline: scene(glass, bubble, '#FFE2D3'),
};
