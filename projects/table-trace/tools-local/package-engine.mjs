/** Package the MoonBit JS release for static hosting. No network access or npm installs. */
import {readFileSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
import {homedir} from 'node:os'
import assert from 'node:assert/strict'

const root=fileURLToPath(new URL('../',import.meta.url))
const compiler=createRequire(resolve(process.argv[2]||root,'package.json'))('esbuild')
assert.equal(compiler.version,'0.27.4','Use esbuild 0.27.4 for reproducible output.')
const built=readFileSync(join(root,'_build/js/release/build/table_trace.js'),'utf8')
const options={format:'esm',minifyWhitespace:true,charset:'utf8',legalComments:'inline',lineLimit:190}
const {code}=compiler.transformSync(built,options)
assert.match(code,/ as analyze\b/)
const comment='/* Compiled from csv.mbt and align.mbt. MIT project code. MoonBit core notices in third-party.html. */\n'
const installation=process.env.MOON_HOME||join(homedir(),'.moon')
function notice(file){
  return readFileSync(join(installation,'lib','core',file),'utf8').replace(/\r\n/g,'\n')
    .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
}
const credits=['<!doctype html><html lang="en"><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1">',
  '<title>Table Trace · MoonBit core notices</title>',
  '<style>body{max-width:76ch;margin:3em auto;padding:0 4%;font:100%/1.5 system-ui}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style>',
  '<h1>MoonBit core</h1><p>Table Trace bundles code compiled from the MoonBit standard library.</p>',
  '<h2>License</h2><pre>'+notice('LICENSE')+'</pre>',
  '<h2>Notices</h2><pre>'+notice('NOTICE')+'</pre></html>',''].join('\n')
writeFileSync(join(root,'engine.mjs'),comment+code)
writeFileSync(join(root,'third-party.html'),credits)
console.log('Packaged MoonBit release and standard library notices.')
