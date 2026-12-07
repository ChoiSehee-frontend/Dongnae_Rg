import fs from 'node:fs'
import assert from 'node:assert/strict'
const json=(name)=>JSON.parse(fs.readFileSync(new URL('../src/data/'+name,import.meta.url),'utf8'))
const {locations}=json('project-map-locations.json')
const districts=json('heunghae-plan-v13.json').projects
const v5projects=json('v5_data.json').projects
const ids=new Set(districts.map(p=>p.id))
assert.equal(ids.size,5)
assert.equal(locations.length,ids.size)
assert.equal(new Set(locations.map(l=>l.id)).size,ids.size)
for(const loc of locations){
 assert(ids.has(loc.id), 'Unknown district ID: '+loc.id)
 assert(v5projects.some(p=>p.project_id==='project:'+loc.id), 'Missing data link: '+loc.id)
 const [lat,lng]=loc.position
 assert(Number.isFinite(lat)&&lat>35&&lat<37&&Number.isFinite(lng)&&lng>128&&lng<131, 'Invalid coordinate: '+loc.id)
 assert(loc.label&&loc.basis&&loc.address&&/^https:\/\//.test(loc.projectSource), 'Missing evidence: '+loc.id)
 if(loc.kind!=='legacy_reference')assert(/^https:\/\//.test(loc.coordinateSource), 'Missing coordinate source: '+loc.id)
}
assert.equal(locations.filter(l=>l.kind==='related_site').length,3)
assert.equal(locations.filter(l=>l.kind==='legacy_reference').length,1)
assert.equal(locations.filter(l=>l.kind==='regional_reference').length,1)
assert.equal(locations.find(l=>l.kind==='regional_reference').id,'seonggok')
assert.match(locations.find(l=>l.id==='seonggok').label,/사업구역 미확인/)
assert.deepEqual(locations.find(l=>l.id==='gokgang').position,json('projects.json').projects.find(p=>p.id==='gokgang').position)
console.log('PASS development map: 5 directory-linked reference markers (3 district-linked sites, 1 legacy point, 1 region-only reference); evidence URLs and IDs checked.')
