import fs from 'node:fs'
const data=JSON.parse(fs.readFileSync(new URL('../src/data/v5_data.json',import.meta.url),'utf8'))
const places=data.places
const ids=new Set(),coords=new Map(),statusCount={}
const known=new Set(['building_centroid','address_reference','public_dataset_point','previous_data_unverified','not_located'])
for(const p of places){
 if(!p.place_id||ids.has(p.place_id)) throw Error(`Duplicate/empty ID: ${p.place_id}`)
 ids.add(p.place_id)
 if(!known.has(p.map_pin_status))throw Error(`Unknown map status for ${p.place_id}`)
 const hasCoord=Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)
 if(hasCoord !== (p.map_pin_status!=='not_located'))throw Error(`Status vs coordinates mismatch: ${p.place_id}`)
 if(hasCoord){
  if(p.latitude<=35||p.latitude>=37||p.longitude<=128||p.longitude>=131)throw Error(`Out of region coordinate: ${p.place_id}`)
  if(p.map_pin_status==='address_reference'&&!p.coordinate_source_url)throw Error(`Missing geocode source: ${p.place_id}`)
  coords.set(p.place_id,[p.latitude,p.longitude])
 }
 statusCount[p.map_pin_status]=(statusCount[p.map_pin_status]||0)+1
}
if(places.length!==25||coords.size!==22)throw Error(`Expected 25 places and 22 mapped, got ${places.length} and ${coords.size}`)
for(const pg of data.programs){if(pg.place_id&&!ids.has(pg.place_id))throw Error(`Unlinked program: ${pg.program_id}`)}
for(const b of data.benefits){if(b.place_id&&!ids.has(b.place_id))throw Error(`Unlinked benefit: ${b.benefit_id}`)}
console.log('PASS V5.5.2 map:',JSON.stringify(statusCount),'[22/25 geocoded; 3 have external address search]')
