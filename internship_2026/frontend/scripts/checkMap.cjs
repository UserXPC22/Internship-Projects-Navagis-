
const fs = require('fs');
const { execSync } = require('child_process');
const src = fs.readFileSync('src/components/mapHtml.js', 'utf8');
const html = src.slice(src.indexOf('`') + 1, src.lastIndexOf('`')).replace(/\$\{apiKey\}/g, 'KEY');
let n = 0;
html.replace(/<script>([\s\S]*?)<\/script>/g, (m, code) => {
  n += 1;
  fs.writeFileSync(`/tmp/map_script_${n}.js`, code);
});
for (let i = 1; i <= n; i++) {
  try {
    execSync(`node --check /tmp/map_script_${i}.js`, { stdio: 'pipe' });
    console.log(`script ${i}: OK`);
  } catch (e) {
    console.log(`script ${i}: PROBLEM\n${e.stderr.toString()}`);
  }
}