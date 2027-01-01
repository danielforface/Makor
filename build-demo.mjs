import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const base = dirname(fileURLToPath(import.meta.url)),
  read = (name) => readFileSync(join(base, name), 'utf8');
const script = (name) =>
  read(name)
    .replace(/^import\s[^;]+;\s*/gm, '')
    .replace(/^export /gm, '');
const wrap = (file, symbols) =>
  'const {' + symbols + '}=(()=>{' + script(file) + '\nreturn {' + symbols + '};})();\n';
const client = `'use strict';
const demoBackend=(()=>{
${wrap('engine.mjs', 'analyzeLocal,DEFAULT_ROUTES')}
${wrap('policy.mjs', 'SAMPLE_DOCS,sectionsOf,retrieve,verifyEvidence')}
${script('common.mjs').replace('crypto.randomUUID()', '("sample-"+Date.now()+"-"+Math.random().toString(36).slice(2))')}
const s=initial(true);
const backend=async(act,b)=>{
 const data=act==='state'?{}:await perform(s,act,b,'admin',null);
 return {state:structuredClone(published(s,'admin')),data};
};
backend.sections=sectionsOf;
return backend;
})();
const sectionsFor=demoBackend.sections;
${script('public/app.js')}`;
const html = read('public/index.html')
  .replace(/<link rel="icon"[^>]+>/, '')
  .replace(
    '<link rel="stylesheet" href="/style.css">',
    () => '<style>' + read('public/style.css') + '</style>',
  )
  .replace(/<script .*?<\/script>/, '')
  .replace(
    '</body>',
    () => '<script>' + client.replaceAll('</script', '<\\/script') + '</script></body>',
  );
writeFileSync(process.argv[2] || join(base, 'Makor-Demo-HE.html'), html);
