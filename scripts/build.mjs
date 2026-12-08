import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { verseCSS } from './verse-css.mjs';

const root = new URL('../', import.meta.url);
const read = (file, encoding) => readFile(new URL(file, root), encoding);
await build({
  absWorkingDir: fileURLToPath(root),
  entryPoints: ['src/main.ts'],
  outfile: 'main.js',
  bundle: true,
  format: 'cjs',
  target: 'es2020',
  external: ['obsidian', 'node:*'],
  loader: { '.md': 'text', '.jpg': 'dataurl', '.png': 'dataurl', '.mp4': 'binary' }
});
const fonts = [
  ['YHWH-Phoenician', 'assets/Phoenician.ttf', 'assets/OFL.txt', 'ttf', 'truetype'],
  ['YHWH Han', 'etc/default/fonts/yhwh-han.woff2', 'etc/default/fonts/OFL-yhwh-han.txt', 'woff2', 'woff2'],
  ['Mono for YHWH', 'etc/default/fonts/mono-for-yhwh.woff2', 'etc/default/fonts/OFL-mono-for-yhwh.txt', 'woff2', 'woff2'],
];
const declarations = await Promise.all(fonts.map(async ([name, file, license, extension, format]) => {
  const [bytes, terms] = await Promise.all([read(file), read(license, 'utf8')]);
  return `/* ${terms.replaceAll('*/', '* /')} */
@font-face{font-family:"${name}";src:url(data:font/${extension};base64,${bytes.toString('base64')}) format('${format}');font-display:swap}`;
}));
const styles = await Promise.all([
  ...['etc/styles.css', 'assets/wadi-el-hol.css', 'assets/genesis-cuneiform.css', 'lib/nhs/view.css', 'lib/nsh.css'].map(file => read(file, 'utf8')),
  verseCSS(fileURLToPath(new URL('etc/default/verse-source.css', root))),
]);
await writeFile(new URL('styles.css', root), [...declarations, ...styles].join('\n'));
