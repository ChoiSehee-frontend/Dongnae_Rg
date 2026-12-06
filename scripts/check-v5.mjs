import fs from 'node:fs'
const d=JSON.parse(fs.readFileSync(new URL('../src/data/v5_data.json',import.meta.url),'utf8'))
const names=['places','benefits','programs','projects','development_changes']
const ids=[...d.places.map(p=>p.place_id),...d.benefits.map(b=>b.benefit_id),...d.programs.map(p=>p.program_id),...d.projects.map(p=>p.project_id),...d.development_changes.map(c=>c.change_id)]
const issues=[]
if (new Set(ids).size!==ids.length) issues.push('중복된 통합 ID가 있습니다')
const places=new Set(d.places.map(p=>p.place_id))
const projects=new Set(d.projects.map(p=>p.project_id))
for(const p of d.benefits){if(p.place_id&&!places.has(p.place_id))issues.push(`미연결 혜택 ${p.benefit_id} -> ${p.place_id}`)}
for(const p of d.programs){if(p.place_id&&!places.has(p.place_id))issues.push(`미연결 프로그램 ${p.program_id} -> ${p.place_id}`)}
for(const c of d.development_changes){if(!projects.has(c.project_id))issues.push(`미연결 변화 ${c.change_id} -> ${c.project_id}`)}
for(const p of d.places){
 const complete=[p.latitude,p.longitude].every(x=>typeof x==='number'&&Number.isFinite(x))
 if (p.map_pin_status==='building_centroid'&&!complete)issues.push(`확인 좌표 누락 ${p.place_id}`)
 if (p.map_pin_status==='not_located'&&complete)issues.push(`미확정 좌표가 설정됨 ${p.place_id}`)
}
for(const name of names)console.log(`${name}: ${d[name].length}건`)
console.log(`건물 대표점: ${d.places.filter(p=>p.map_pin_status==='building_centroid').length}건`)
console.log(`과거 회차/날짜 미확인 프로그램은 별도 표시되며 전체 모집으로 간주하지 않습니다.`)
if(issues.length){issues.forEach(x=>console.error('FAIL:',x));process.exitCode=1}
else console.log('PASS: ID/상호 참조/좌표 상태 검사')
