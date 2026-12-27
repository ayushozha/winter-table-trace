import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtempSync,writeFileSync,readFileSync,unlinkSync,rmdirSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {analyze} from './engine.mjs'

const root=fileURLToPath(new URL('./',import.meta.url))
const compare=(a,b)=>JSON.parse(analyze(a,b))
const cli=(...args)=>spawnSync(process.execPath,['tools-local/compare.mjs',...args],{cwd:root,encoding:'utf8'})
function permutations(items){
  return !items.length?[[]]:items.flatMap((first,i)=>permutations(items.filter((_,j)=>j!==i)).map(t=>[first,...t]))
}
test('all 120 orders map each target to exactly one source',()=>{
  const a=['identifier','city','owner','item','units']
  for(const b of permutations(a)){
    const p=compare(a.join(),b.join())
    assert.equal(p.status,'ready')
    assert.equal(p.format,'table-trace/v1')
    assert.deepEqual(p.columns.map(c=>c.origin),b.map(s=>a.indexOf(s)+1))
    assert.deepEqual(p.columns.map(c=>c.moved),b.map((s,i)=>a[i]!==s))
  }
})

test('a normalized collision stays unresolved even with an exact candidate',()=>{
  const p=compare('Item Id,item-id,x','Item Id,y,x')
  assert.equal(p.status,'review')
  assert.deepEqual(p.conflicts,[{kind:'collision',source:[1,2],target:[1]}])
  assert.equal(p.columns[0].kind,'resolve')
  assert.equal(p.columns[0].origin??null,null)
  assert.equal(p.columns[1].kind,'add')
  assert.deepEqual(p.removed,[])
})

test('a multiline field is one header and a decomposed accent suggests a rename',()=>{
  const p=compare('"City,\nCountry",Cafe\u0301','Café,"City,\nCountry"')
  assert.equal(p.columns[0].kind,'rename')
  assert.deepEqual(p.columns.map(c=>c.origin),[2,1])
  assert.equal(p.source.headers[0],'City,\nCountry')
})

test('invalid rows block suggestions and report locations without cell values',()=>{
  const p=compare('a,b\nLANTERN_DEMO','a,b\n1,2,3')
  assert.equal(p.status,'invalid')
  assert.deepEqual(p.columns,[])
  assert.equal(p.source.issues[0].column,2)
  assert.equal(p.target.issues[0].column,3)
  assert.doesNotMatch(JSON.stringify(p),/LANTERN_DEMO/)
})

test('CLI and browser entry point produce the same manifest for the examples',()=>{
  const paths=['samples/december.csv','samples/january.csv']
  const expected=compare(...paths.map(f=>readFileSync(join(root,f),'utf8')))
  const run=cli(...paths)
  assert.equal(run.status,0,run.stderr)
  assert.deepEqual(JSON.parse(run.stdout),expected)
  assert.deepEqual(expected.columns.map(c=>c.kind),['rename','keep','rename','keep','add'])
  assert.deepEqual(expected.removed,[5])
})

test('CLI distinguishes invalid CSV from unreadable input and handles help',()=>{
  const folder=mkdtempSync(join(tmpdir(),'tabletrace-'))
  const path=join(folder,'bad.csv')
  try{
    const sample='samples/december.csv'
    writeFileSync(path,'a,b\none\n')
    const bad=cli(path,sample)
    assert.equal(bad.status,2)
    assert.equal(JSON.parse(bad.stdout).status,'invalid')
    writeFileSync(path,Buffer.from([0xff,0x80]))
    assert.equal(cli(path,sample).status,1)
    assert.equal(cli('not-a-file.csv',sample).status,1)
    assert.match(cli('--help').stdout,/Usage/)
  }finally{
    if(existsSync(path))unlinkSync(path)
    rmdirSync(folder)
  }
})

test('two different bodies of equal structure yield identical bytes',()=>{
  const a=analyze('name,city\nFox,Hull','city,name\nYork,Jay')
  const b=analyze('name,city\nCat,Leeds','city,name\nBath,Tern')
  assert.equal(a,b)
})
