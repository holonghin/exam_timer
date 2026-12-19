/* Both distributables are self-contained, identical HTML. */
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const readSource = file => fs.readFileSync(path.join(root, 'src', file), 'utf8').replace(/\r\n/g, '\n');

function render() {
  let html = readSource('index.template.html');
  const sources = {
    STYLE: 'style.css', CORE: 'core.js', SESSION: 'session.js', LOCALE: 'localization.js',
    BROADCAST: 'broadcast.js', KATEX: 'vendor/katex.js', ANNOUNCEMENTS: 'announcements.js',
    PRESETS: 'presets.js', MASCOT: 'mascot.js', SEASONAL: 'seasonal.js', APP: 'app.js'
  };
  for (const [token, file] of Object.entries(sources)) {
    let source = readSource(file);
    if (token === 'APP') {
      const media = require('./audio').load();
      source = source.replace('/* INLINE_OFFICIAL_AUDIO */ {}', () => JSON.stringify(media));
    }
    if (token === 'KATEX') source = '/*\n' + readSource('vendor/katex.LICENSE.txt') + '*/\n' + source;
    html = html.replace('/* INLINE_' + token + ' */', () => source);
  }
  return require('./inline-assets')(html, root);
}

module.exports = render;
if (require.main === module) {
  const html = render();
  for (const file of ['index.html', 'offline.html']) fs.writeFileSync(path.join(root, file), html, 'utf8');
  fs.writeFileSync(path.join(root, '.nojekyll'), '');
  console.log('Built index.html and offline.html (' + Buffer.byteLength(html) + ' bytes each).');
}
