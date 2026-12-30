import {execFileSync} from 'node:child_process'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {machines,revision} from './source.mjs'
import {geometry} from './geometry.mjs'

const checkout=resolve(process.argv[2]??'../OrcaSlicer')
const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8'}).trim()
if(git('rev-parse','HEAD')!==revision||git('status','--porcelain','--','resources/profiles'))throw Error('Use a clean profile checkout at '+revision)
const skipped=[],printers=[],ids=new Set()
const slug=name=>name.toLowerCase().replace(/\+/g,' plus ').replace(/[^a-z0-9]+/g,'-').replace(/-$/,'')
const write=(path,json)=>writeFileSync('v1/'+path+'.json',JSON.stringify(json)+'\n')
const models=Object.groupBy([...machines(checkout)],d=>d.printer_model)
mkdirSync('v1/printers',{recursive:true})
for(const model of Object.keys(models).sort()){
 let variants
 try{
  if(/^Generic /i.test(model))throw Error('Generic slicer template')
  variants=models[model].map(d=>{
   if(d.error)throw Error(d.error)
   return {path:d.path,g:geometry(d)}
  })
 }catch(e){
  skipped.push([model,e.message])
  continue
 }
 // Machine modes can share the model name but change the slicer origin or
 // size. Keep distinct XY profiles. Use the lowest shared Z across nozzles.
 const groups=Object.values(Object.groupBy(variants,({g})=>JSON.stringify({...g,z:0})))
 for(const group of groups){
  const {g}=group[0]
  const z=Math.min(...group.map(v=>v.g.z))
  const name=groups.length===1?model:model+' ('+g.x+' x '+g.y+')'
  const id=slug(name)
  if(ids.has(id))throw Error('Duplicate model ID '+id)
  ids.add(id)
  const facts={schema:1,id,name,...g,z}
  const version=createHash('sha256').update(JSON.stringify(facts)).digest('hex').slice(0,16)
  // Store source references outside immutable profile files. A reference
  // update alone shouldn't invalidate all cached machine dimensions.
  write('printers/'+id+'.'+version,{...facts,version})
  printers.push({row:[id,name,version],paths:group.map(v=>v.path).sort()})
 }
}
printers.sort((a,b)=>a.row[0]<b.row[0]?-1:1)
write('sources',{repository:'https://github.com/OrcaSlicer/OrcaSlicer',revision,root:'resources/profiles/',skipped,models:Object.fromEntries(printers.map(p=>[p.row[0],p.paths]))})
write('index',{schema:1,printers:printers.map(p=>p.row)})
console.log(printers.length,'profiles from',Object.keys(models).length,'models;',skipped.length,'models skipped',skipped)
