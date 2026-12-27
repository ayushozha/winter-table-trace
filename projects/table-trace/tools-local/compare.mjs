#!/usr/bin/env node
import {readFileSync,statSync} from 'node:fs'
import {analyze} from '../engine.mjs'

const usage='Usage: node tools-local/compare.mjs source.csv target.csv'
const names=process.argv.slice(2)

function read(name){
  const file=statSync(name)
  if(!file.isFile()||file.size>2*1024*1024)throw new Error('Choose a regular CSV file up to 2 MiB.')
  return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(readFileSync(name))
}

if(names.length===1&&names[0]==='--help')console.log(usage)
else if(names.length!==2){
  console.error(usage)
  process.exitCode=1
}else{
  try{
    const report=JSON.parse(analyze(read(names[0]),read(names[1])))
    console.log(JSON.stringify(report,null,2))
    if(report.status==='invalid')process.exitCode=2
  }catch(error){
    console.error(error.code==='ENOENT'?'CSV file not found. Check the input paths.':
      error.code==='ERR_ENCODING_INVALID_ENCODED_DATA'?'Save both snapshots as UTF-8.':
      'Could not read two regular UTF-8 CSV files under 2 MiB each.')
    process.exitCode=1
  }
}
