// Slicer coordinates may be negative, offset, or stored as comma-separated lists.
function parse(value){
 if(value==null||String(value).trim()==='')return []
 return String(value).split(',').map(token=>{
  const p=token.trim().split('x').map(n=>n.trim()?Number(n):NaN)
  if(p.length!==2||!p.every(Number.isFinite))throw Error('Unreadable coordinate')
  return p
 })
}
const equal=(a,b)=>a[0]===b[0]&&a[1]===b[1]
function bounds(points){
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
 return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]
}
function rectangle(p){
 return p.length===4&&new Set(p.map(String)).size===4&&p.every(([x,y],i)=>{
  const [a,b]=p[(i+1)%4]
  return (x===a)!==(y===b)
 })
}
function restrictions(data,bed,limits,excluded){
 const p=parse(data)
 if(!p.length||p.length===1&&equal(p[0],[0,0]))return
 // Closed exterior and opposite-winding rectangular hole describe a border.
 if(p.length===10&&equal(p[0],p[4])&&equal(p[5],p[9])&&rectangle(p.slice(0,4))&&rectangle(p.slice(5,9))){
  const outer=p.slice(0,4),inner=p.slice(5,9)
  const winding=([a,b,c])=>(b[0]-a[0])*(c[1]-b[1])-(c[0]-b[0])*(b[1]-a[1])
  if(outer.every(pt=>bed.some(b=>equal(b,pt)))&&winding(outer)*winding(inner)<0){
   limits.push(inner)
   return
  }
 }
 // Orca uses four points per box. Some profiles also close paths or
 // separate boxes with zero-area padding.
 for(let i=0;i<p.length;){
  const box=p.slice(i,i+4)
  if(rectangle(box)){
   excluded.push(bounds(box))
   i+=4
  }else if(excluded.some(([l,b,r,t])=>
   (p[i][0]===l||p[i][0]===r)&&(p[i][1]===b||p[i][1]===t))||
   i>0&&p.slice(0,i).some(pt=>equal(pt,p[i]))||
   i+4<p.length&&equal(p[i],p[i+1]))i++
  else throw Error('Ambiguous keep-out path')
 }
}

const floor=n=>Math.floor(n*100+1e-7)/100
export function centered(bed,limits,excluded){
 const [l,b,r,t]=bounds(bed),cx=(l+r)/2,cy=(b+t)/2
 const span=(lo,c,hi)=>Math.max(lo-c,c-hi,0)*2
 const holes=excluded.map(([x,y,X,Y])=>[span(x,cx,X),span(y,cy,Y)])
 // Require all four corners on the inside of every convex boundary.
 const planes=[]
 for(const poly of [bed,...limits]){
  if(poly.length<3)throw Error('Incomplete boundary')
  for(const [i,[x,y]] of poly.entries()){
   const [u,v]=poly[(i+1)%poly.length],a=v-y,h=x-u
   if(a===0&&h===0)continue
   const distance=(cx-x)*a+(cy-y)*h
   if(!distance||poly.some(([s,q])=>Math.sign(distance)*((s-x)*a+(q-y)*h)<-1e-6))throw Error('Non-convex boundary or unreachable center')
   planes.push([Math.abs(a),Math.abs(h),2*Math.abs(distance)])
  }
 }
 if(planes.length<3)throw Error('Empty polygon')
 let best=[0,0]
 // Enumerate in hundredths. Once the entire remaining height cannot beat
 // the current area there is no reason to test any narrower widths.
 for(let n=Math.round(floor(r-l)*100);n>=6000;n--){
  const w=n/100
  let height=t-b
  if(w*height<=best[0]*best[1])break
  for(const [maxW,maxH] of holes)if(w>maxW+1e-9)height=Math.min(height,maxH)
  for(const [a,h,c] of planes){
   if(h)height=Math.min(height,(c-a*w)/h)
   else if(a*w>c+1e-8){height=0;break}
  }
  const H=floor(height)
  if(H>=60&&w*H>best[0]*best[1])best=[w,H]
 }
 if(!best[0])throw Error('No centered print area at least 60 mm per side')
 return best
}
export function geometry(d){
 const bed=parse(d.printable_area),limits=[],excluded=[]
 if(bed.length>1&&equal(bed[0],bed.at(-1)))bed.pop()
 const [l,b,r,t]=bounds(bed)
 const x=+(r-l).toFixed(6),y=+(t-b).toFixed(6)
 const z=Math.min(Number(d.printable_height),...(d.extruder_printable_height??[]).map(Number).filter(h=>h!==0))
 if(![x,y,z].every(v=>v>=100&&v<=1000))throw Error('Outside the 100 to 1000 mm axis range')
 if(d.parallel_printheads_bed_exclude_areas?.some(Boolean))throw Error('Parallel printhead restrictions')
 for(const area of d.extruder_printable_area??[])if(area)limits.push(parse(area))
 for(const group of [d.bed_exclude_area,d.wrapping_exclude_area,d.color_bed_exclude_area])restrictions(group,bed,limits,excluded)
 return {x,y,z,area:centered(bed,limits,excluded),bed,limits,excluded}
}
