// Builds app.js and the fonts folder for the old games.
// In this folder, run `npm install` once, then `npm run build` after changing
// any .jsx file or prompts.js, and commit the results.
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';

// The source files share one scope, so they are joined in this order
const SOURCES = [
  'prompts.js', 'tweaks-panel.jsx', 'game.jsx', 'screens.jsx', 'armory.jsx',
  'gamescreen.jsx', 'minigames.jsx', 'partygames.jsx', 'moregames.jsx', 'hub.jsx',
];

await build({
  stdin: {
    contents: [
      "import * as React from 'react';",
      "import { createRoot } from 'react-dom/client';",
      ...SOURCES.map(f => readFileSync(f, 'utf8')),
      "createRoot(document.getElementById('root')).render(<App />);",
    ].join('\n'),
    loader: 'jsx',
    resolveDir: '.',
  },
  bundle: true,
  minify: true,
  target: ['safari15'],
  define: { 'process.env.NODE_ENV': '"production"' },
  outfile: 'app.js',
});

mkdirSync('fonts', { recursive: true });
const FONTS = {
  'big-shoulders-stencil-display': [700, 800, 900],
  'space-mono': [400, 700],
};
for (const [family, weights] of Object.entries(FONTS)) {
  for (const w of weights) {
    const file = `${family}-latin-${w}-normal.woff2`;
    copyFileSync(`node_modules/@fontsource/${family}/files/${file}`, `fonts/${file}`);
  }
  copyFileSync(`node_modules/@fontsource/${family}/LICENSE`, `fonts/${family}-LICENSE.txt`);
}
console.log(`Built app.js (${Math.round(readFileSync('app.js').length / 1024)} KB)`);
