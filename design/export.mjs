import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import opentype from 'opentype.js';
import { categories, palette, scenes, symbols, mark, stamp } from '../mobile/src/components/artwork.ts';

const root = '../mobile/';
const fonts = root + 'node_modules/@expo-google-fonts/dm-sans/';
const font = opentype.loadSync(fonts + '800ExtraBold/DMSans_800ExtraBold.ttf');
mkdirSync(root + 'assets', { recursive: true });
for (const dir of ['svg', 'png', 'fonts']) mkdirSync('assets/' + dir, { recursive: true });
for (const style of ['800ExtraBold', '400Regular'])
  copyFileSync(fonts + style + '/DMSans_' + style + '.ttf', 'assets/fonts/' + style + '.ttf');
copyFileSync(fonts + 'LICENSE_FONT', 'assets/fonts/OFL.txt');
const svg = (size, body) =>
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + size + '">' + body + '</svg>';
const inner = (s) => s.slice(s.indexOf('>') + 1, s.lastIndexOf('</svg>'));
const path = font.getPath('I’ll Do It', 80, 51, 50, { kerning: true, letterSpacing: -0.035 }).toPathData(2);
const word = (textColor, mono = false) =>
  svg(
    '245 66',
    '<g transform="translate(3 3) scale(.92) rotate(-7 32 32)">' +
      (mono ? inner(stamp) : inner(mark)) +
      '</g><path fill="' +
      textColor +
      '" d="' +
      path +
      '"/>',
  );
const foreground = (scale) =>
  '<g transform="translate(32 32) scale(' + scale + ') translate(-32 -32)">' + inner(stamp) + '</g>';
const icon = svg('64 64', '<rect width="64" height="64" fill="#FFCE39"/>' + foreground(0.92));
const painter = readFileSync(root + 'src/components/Hero.tsx', 'utf8')
  .match(/<Svg [\s\S]*?<\/Svg>/)[0]
  .replace(/<Svg /, '<svg xmlns="http://www.w3.org/2000/svg" ')
  .replace('</Svg>', '</svg>')
  .replaceAll('width="100%" height="100%" ', '')
  .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
  .replace(/<(\/?)(G|Path|Circle|Rect)\b/g, (s) => s.toLowerCase())
  .replaceAll('{color.ink}', '"#191C21"')
  .replaceAll('{color.gold}', '"#FFCE39"')
  .replace(/stroke(Width|Linecap|Linejoin)/g, (_, prop) => 'stroke-' + prop.toLowerCase());
const groups = {
  brand: {
    mark,
    wordmark: word('#191C21'),
    inverse: word('#FFFFFF'),
    mono: word('#191C21', true),
    icon,
    adaptive: svg('64 64', foreground(0.63)),
  },
  category: categories,
  symbol: symbols,
  scene: { welcome: painter, ...scenes },
};
const png = (xml, width) => new Resvg(xml, { fitTo: { mode: 'width', value: width } }).render().asPng();
for (const [group, items] of Object.entries(groups))
  for (const [name, xml] of Object.entries(items)) {
    const slug = group + '-' + name;
    const width = group === 'brand' ? 1024 : group === 'scene' ? 800 : 256;
    writeFileSync('assets/svg/' + slug + '.svg', xml);
    writeFileSync('assets/png/' + slug + '.png', png(xml, width));
  }
writeFileSync(root + 'assets/market-icon.png', png(icon, 1024));
writeFileSync(root + 'assets/market-foreground.png', png(groups.brand.adaptive, 1024));
writeFileSync(root + 'assets/favicon.png', png(mark, 64));
const data = {
  groups: Object.fromEntries(Object.entries(groups).map(([group, items]) => [group, Object.keys(items)])),
  palette,
};
writeFileSync('assets/manifest.js', 'window.artwork = ' + JSON.stringify(data, null, 2) + ';\n');
