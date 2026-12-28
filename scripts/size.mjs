import {gzipSync} from 'node:zlib'
import {readFileSync,appendFileSync} from 'node:fs'
let total=0
let report='### Pipstep runtime\n\n| File | Bytes | Gzip bytes |\n|---|---:|---:|\n'
for (const file of ['pipstep.mjs','pipstep.css']) {
  const bytes=readFileSync('src/'+file)
  const size=gzipSync(bytes,{level:9}).length
  total+=size
  report+='| '+file+' | '+bytes.length+' | '+size+' |\n'
}
report+='\nCombined gzip size is '+total+' bytes.\n'
console.log(report)
if(process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY,report)
