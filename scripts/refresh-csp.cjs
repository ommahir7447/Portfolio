// After editing inline JavaScript run: node scripts/refresh-csp.cjs
// Commit vercel.json together with index.html.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const file = path.join(root, 'vercel.json');
const config = JSON.parse(fs.readFileSync(file, 'utf8'));
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/\r\n?/g, '\n');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)];
if (!scripts.length || scripts.length !== html.match(/<script\b/gi).length)
  throw Error('Review changed script tags before updating the policy.');
const hashes = scripts.map(([,source]) => {
  new vm.Script(source);
  return "'sha256-" + crypto.createHash('sha256').update(source).digest('base64') + "'";
});
const header = config.headers.find(h => h.source === '/(.*)').headers.find(h => h.key === 'Content-Security-Policy');
if (!/\bscript-src [^;]+;/.test(header.value)) throw Error('Missing script-src');
header.value = header.value.replace(/\bscript-src [^;]+;/, 'script-src ' + hashes.join(' ') + ';');
const updated = JSON.stringify(config, null, 2) + '\n';
if (process.argv.includes('--check')) {
  if (updated.trim() !== fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n').trim()) throw Error('Refresh CSP hashes');
} else fs.writeFileSync(file, updated);
console.log('Validated ' + hashes.length + ' inline scripts.');
