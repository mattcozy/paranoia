// Move the site's code into a folder named after this version and point index.html at it.
// Browsers may keep files for 10 minutes; a new folder name means a new version is always fetched fresh.
const fs = require('fs'), path = require('path'), [, , dir, v] = process.argv;
if (!dir || !/^[\w-]+$/.test(v || '')) { console.error('usage: node scripts/version-site.js <site> <version>'); process.exit(1); }
const to = path.join(dir, 'v-' + v), idx = path.join(dir, 'index.html'); fs.mkdirSync(to);
let h = fs.readFileSync(idx, 'utf8'); const put = (a, b) => { if (h.split(a).length !== 2) { console.error('index.html changed, cannot find once: ' + a); process.exit(1); } h = h.replace(a, b); };
put('src="js/main.js"', `src="v-${v}/js/main.js"`); put('href="style.css"', `href="v-${v}/style.css"`); fs.writeFileSync(idx, h);
// the old addresses stay too, for pages that are already open
fs.cpSync(path.join(dir, 'js'), path.join(to, 'js'), { recursive: true }); fs.copyFileSync(path.join(dir, 'style.css'), path.join(to, 'style.css'));
if (fs.existsSync(path.join(dir, 'fonts'))) fs.writeFileSync(path.join(to, 'style.css'), fs.readFileSync(path.join(to, 'style.css'), 'utf8').replace(/url\((['"]?)(\.\/)?fonts\//g, 'url($1../fonts/'));
// one folder deeper now, so shared libraries are one more step up
for (const f of fs.readdirSync(path.join(to, 'js'))) { const p = path.join(to, 'js', f), t = fs.readFileSync(p, 'utf8'), n = t.replace(/from '\.\.\/vendor\//g, "from '../../vendor/"); if (n !== t) fs.writeFileSync(p, n); }
console.log('site version', v);
