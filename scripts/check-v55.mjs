import fs from 'node:fs'
const d = JSON.parse(fs.readFileSync(new URL('../src/data/v5_data.json', import.meta.url),'utf-8'))
const check=(condition,msg)=>{if(!condition)throw new Error('V5.4: '+msg)}
check(d.places.length===25,'장소 건수가 25와 다릅니다')
check(d.programs.length===20,'프로그램 건수가 20과 다릅니다')
check(d.benefits.length===13,'혜택 건수가 13과 다릅니다')
check(d.development_changes.length===14,'계획/변경 건수가 14와 다릅니다')
check(d.places.filter(p=>p.map_pin_status==='building_centroid').length===3,'검증된 건물 좌표 3개 조건 실패')
check(d.programs.some(p=>p.program_id==='program:W07-B01'&&p.application_end==='2026-12-07'&&!p.start_date),'행사일 미확인 캠프 처리 실패')
check(d.programs.some(p=>p.program_id==='program:W07-B02'&&p.start_date==='2026-12-17'),'창업특강 날짜 누락')
check(!d.benefits.some(b=>b.benefit_id==='benefit:W07-B01'||b.benefit_id==='benefit:W07-B02'),'단기 프로그램을 혜택으로 중복 집계')
check(d.benefits.some(b=>b.resident_group==='senior'),'어르신 혜택 누락')
check(d.benefits.some(b=>b.resident_group==='accessible'),'장애인 감면 혜택 누락')
check(d.benefits.some(b=>b.resident_group==='employment'),'취업 지원 누락')
const health=d.places.find(p=>p.place_id==='place:health')
check(health.map_pin_status==='building_centroid'&&Math.abs(health.latitude-36.1119822)<1e-7&&Math.abs(health.longitude-129.3419917)<1e-7,'보건소 좌표 검증 실패')
for(const p of d.programs){
  check(p.source_url?.startsWith('http'),'프로그램 공식 출처 누락: '+p.program_id)
  if(p.start_date&&p.end_date) check(p.end_date>=p.start_date,'시작/종료 역전 '+p.program_id)
  if(p.application_end) check(/^\d{4}-\d{2}-\d{2}$/.test(p.application_end),'신청 마감일 형식 오류 '+p.program_id)
}
for(const p of d.places){
  if(p.map_pin_status==='building_centroid') check(Number.isFinite(p.latitude)&&Number.isFinite(p.longitude),'건물 좌표 누락: '+p.place_id)
  if(p.map_pin_status==='not_located') check(p.latitude===null&&p.longitude===null,'미검증 좌표 노출: '+p.place_id)
}
const local=d.programs.filter(p=>p.course_group_id==='notice:heunghae-2027-01-classes')
check(local.length===6,'9차 흥해읍 강좌는 6개여야 합니다')
check(new Set(local.map(p=>p.source_url)).size===1,'9차 강좌는 하나의 공식 공고로 연결되어야 합니다')
check(local.every(p=>p.place_id==='facility:F01'&&p.application_start==='2026-12-16'&&p.application_end==='2026-12-21'&&p.start_date==='2027-01-01'&&p.end_date==='2027-01-31'&&p.event_date_kind==='monthly_course_period'), '9차 접수기간·이용 월·장소 연결 오류')
check(local.every(p=>!p.application_url && p.course_schedule),'9차 직접 폼 링크를 추측하거나 요일 정보가 빠졌습니다')
check(d.programs.some(p=>p.program_id==='program:P05'&&!p.start_date),'기존 정기 수영 안내 누락')
console.log('PASS V5.5 통합 검증: 25 장소 / 20 프로그램 (9차 6개 강좌·공고 1건) / 13 혜택 / 3 건물 좌표')
