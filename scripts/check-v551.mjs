import fs from 'node:fs'
const d=JSON.parse(fs.readFileSync(new URL('../src/data/v5_data.json',import.meta.url),'utf8'))
const required=['place:library','facility:F01','place:ainuri']
if(d.onsite_activities.length!==3)throw Error('비체육 이용정보 3개가 아닙니다')
for(const activity of d.onsite_activities){
 if(!required.includes(activity.place_id)||!d.places.some(p=>p.place_id===activity.place_id)) throw Error('장소 연결 오류 '+activity.activity_id)
 if(!activity.source_url.startsWith('https://'))throw Error('공식 출처 누락 '+activity.activity_id)
 if(!activity.status.includes('확인')&&!activity.status.includes('미확인'))throw Error('상태 설명 누락 '+activity.activity_id)
}
if(d.programs.length!==20)throw Error('10차 0건인데 행사 숫자가 늘어났습니다')
console.log('PASS V5.5.1: 기존 프로그램 20건 유지 / 장소별 비체육 상시이용정보 3건 / 출처·장소 연결 검증')
