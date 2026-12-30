import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
export const revision='11cb6eadf87bcb91b16ac900852883ac2bd13bd0'
const read=path=>JSON.parse(readFileSync(path,'utf8').replace(/^\uFEFF/,''))

export function* machines(checkout){
 const root=join(checkout,'resources','profiles')
 for(const file of readdirSync(root).filter(f=>f.endsWith('.json')).sort()){
  const vendor=file.slice(0,-5)
  const manifest=read(join(root,file))
  const entries=new Map()
  for(const {sub_path} of manifest.machine_list??[]){
   const entry=read(join(root,vendor,sub_path))
   entries.set(entry.name,{entry,path:vendor+'/'+sub_path})
  }
  function inherit(name,seen=new Set()){
   if(!entries.has(name)||seen.has(name))throw Error('Missing or circular parent '+name)
   seen.add(name)
   const {entry,path}=entries.get(name)
   return {...(entry.inherits?inherit(entry.inherits,seen):{}),...entry,path}
  }
  for(const {entry} of entries.values()){
   if(String(entry.instantiation)!=='true')continue
   try{yield {vendor,...inherit(entry.name)}}
   catch(e){yield {vendor,printer_model:entry.printer_model??entry.name,error:e.message}}
  }
 }
}
