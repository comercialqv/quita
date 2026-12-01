const fs=require('fs');const F='/home/claude/work/fontes/node_modules/@fontsource-variable/';
const src=fs.readFileSync(__dirname+'/Quita.src.html','utf8');
const ic=fs.readFileSync('/home/claude/work/fontes/icones.json','utf8');
const FF=fs.readFileSync('/home/claude/work/site/vendor/fflate-0.8.2.js','utf8');
const prod=src.replace('/*ICONES*/{}',ic).replace('/*FFLATE*/',()=>FF);
fs.writeFileSync('/home/claude/work/nuvem/entrega/Quita.html',prod);
const local=`<style>
@font-face{font-family:"Mona Sans";src:url(file://${F}mona-sans/files/mona-sans-latin-standard-normal.woff2) format("woff2");font-weight:200 900;font-stretch:75% 125%}
@font-face{font-family:"Geist";src:url(file://${F}geist/files/geist-latin-wght-normal.woff2) format("woff2");font-weight:100 900}
@font-face{font-family:"Geist Mono";src:url(file://${F}geist-mono/files/geist-mono-latin-wght-normal.woff2) format("woff2");font-weight:100 900}
</style>`;
fs.writeFileSync('/tmp/quita2-prev.html',prod.replace(/<!--FONTES-->[\s\S]*?<!--\/FONTES-->/,local));
console.log('ok',prod.length);
// ---- site proprio (GitHub Pages + Supabase)
const SB_URL='https://dvpuyudsemvjtzfjlfsm.supabase.co', SB_CHAVE='sb_publishable_QinWxWY9ONINn3zaJ0jAlA_fLjSKmMg';
const csp="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' "+SB_URL+" wss://dvpuyudsemvjtzfjlfsm.supabase.co https://script.google.com https://script.googleusercontent.com; base-uri 'none'; form-action 'self'; object-src 'none'";
let site=prod.replace('<base target="_top">','<meta http-equiv="Content-Security-Policy" content="'+csp+'">\n<meta name="robots" content="noindex, nofollow">\n<meta name="referrer" content="no-referrer">\n<meta name="theme-color" content="#08090A">')
  .replace('<script>\n/* ============================== ícones','<script src="vendor/supabase-2.119.2.js"></script>\n<script>window.QUITA_SITE={url:"'+SB_URL+'",chave:"'+SB_CHAVE+'"};</script>\n<script>\n/* ============================== ícones');
if(!site.includes('QUITA_SITE={')) throw new Error('site: ponto de insercao nao achado');
fs.mkdirSync('/home/claude/work/site',{recursive:true});
fs.writeFileSync('/home/claude/work/site/index.html',site);
fs.writeFileSync('/tmp/site-prev.html',site.replace(/<!--FONTES-->[\s\S]*?<!--\/FONTES-->/,local).replace('vendor/supabase-2.119.2.js','file:///home/claude/work/site/vendor/supabase-2.119.2.js'));
console.log('site',site.length);
