import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {geometry,centered} from './geometry.mjs'
import {revision} from './source.mjs'
const read=key=>JSON.parse(readFileSync('v1/'+key+'.json'))
const {schema,printers}=read('index'),sources=read('sources')
assert.equal(schema,1)
assert.equal(sources.revision,revision)
assert.ok(printers.length>=450)
const seen=new Map()
for(const [id,name,version] of printers){
 assert.match(id,/^[a-z0-9][a-z0-9-]{0,99}$/)
 assert.match(name,/^[A-Za-z0-9][A-Za-z0-9 ._+()/,-]{0,79}$/)
 assert(!seen.has(id))
 assert(sources.models[id].length)
 const data=read('printers/'+id+'.'+version)
 const {version:v,...facts}=data
 assert.equal(v,createHash('sha256').update(JSON.stringify(facts)).digest('hex').slice(0,16))
 assert.deepEqual([data.schema,data.id,data.name,v],[1,id,name,version])
 const {x,y,z,area:[w,h],bed,limits,excluded}=data
 assert([x,y,z].every(n=>Number.isFinite(n)&&n>=100&&n<=1000))
 assert(w>=60&&h>=60&&w<=x&&h<=y)
 const X=Math.min(...bed.map(p=>p[0]))+x/2,Y=Math.min(...bed.map(p=>p[1]))+y/2
 // Independently check edge orientation at every corner and rectangle overlap.
 for(const poly of [bed,...limits])for(const u of [X-w/2,X+w/2])for(const v of [Y-h/2,Y+h/2]){
  const signs=poly.map(([a,b],i)=>{
   const [c,d]=poly[(i+1)%poly.length]
   return (c-a)*(v-b)-(d-b)*(u-a)
  })
  assert(signs.every(s=>s>=-1e-6)||signs.every(s=>s<=1e-6),id)
 }
 for(const [l,b,r,t] of excluded)assert(X+w/2<=l||X-w/2>=r||Y+h/2<=b||Y-h/2>=t,id)
 assert.deepEqual(data.area,centered(bed,limits,excluded))
 seen.set(id,data)
}
for(const [id,expected] of Object.entries({
 'bambu-lab-a1':[256,256],'bambu-lab-a1-mini':[180,180],'bambu-lab-p1s':[220,256],
 'bambu-lab-h2d':[300,300],'anycubic-kobra-3':[251,251],'anycubic-kobra-3-max':[420,420],
 'qidi-q1-pro':[245,235],'qidi-x-plus-4':[281,299]
}))assert.deepEqual(seen.get(id).area,expected,id)
assert.equal(seen.get('bambu-lab-h2d').z,320)
assert(Math.hypot(...seen.get('flsun-q5').area)<=200)
const sample={printable_area:'-100x-100,100x-100,100x100,-100x100',printable_height:200}
assert.throws(()=>geometry({...sample,bed_exclude_area:'0x0,10x0,10x10'}))
assert.throws(()=>geometry({...sample,bed_exclude_area:'-3x-3,3x-3,3x3,-3x3'}))
console.log(seen.size,'versioned profiles checked')
