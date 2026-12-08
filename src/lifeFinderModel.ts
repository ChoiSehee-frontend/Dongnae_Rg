/** Resident decision support. Times are documented regular hours, not live availability. */
export type LifePurpose = 'all'|'walk'|'kids'|'culture'|'sport'|'experience'|'services'|'benefits'
export type Point = [number,number]
export type Interval = [number,number]
export type Schedule = {placeId:string; name:string; purposes:LifePurpose[]; days:number[]; intervals:Interval[]; note:string; source?:string; unknownDays?:number[]}
export const DAY_LABELS = ['일','월','화','수','목','금','토']
const weekdays=[1,2,3,4,5], monSat=[1,2,3,4,5,6], tueSat=[2,3,4,5,6], tueSun=[2,3,4,5,6,0], allDays=[0,1,2,3,4,5,6]
const m=(h:number,min=0)=>h*60+min
// Transcribed from matching place records' hours; external hours explicitly sourced below.
export const schedules:Schedule[]=[
 {placeId:'place:library',name:'도서관 일반 운영 안내',purposes:['culture'],days:[2,3,4,5],intervals:[[m(9),m(22)]],unknownDays:[0,1],note:'표준데이터 재게시본; 월·일 휴관 정보 상충, 자료실별 시간·공휴일 별도 확인',source:'https://library.kbizin.com/library/b03120'},
 {placeId:'place:library',name:'도서관 일반 운영 안내',purposes:['culture'],days:[6],intervals:[[m(9),m(18)]],unknownDays:[0,1],note:'표준데이터 재게시본; 자료실별 시간·공휴일 별도 확인',source:'https://library.kbizin.com/library/b03120'},
 {placeId:'facility:F01',name:'수영장',purposes:['sport'],days:weekdays,intervals:[[m(5,50),m(20,50)]],note:'강습·자유수영 시간 및 이용 조건 별도 확인'},
 {placeId:'facility:F01',name:'수영장',purposes:['sport'],days:[6],intervals:[[m(9),m(17,30)]],note:'토요일 기준; 공휴일은 별도 확인'},
 {placeId:'facility:F01',name:'헬스장',purposes:['sport'],days:weekdays,intervals:[[m(9),m(21,50)]],note:'주말 헬스장 시간 미확인'},
 {placeId:'facility:F01',name:'체육관',purposes:['sport'],days:weekdays,intervals:[[m(9),m(21,50)]],note:'종목·대관에 따른 제한 확인'},
 {placeId:'facility:F01',name:'체육관',purposes:['sport'],days:[6],intervals:[[m(9),m(17,50)]],note:'일요일 대관 운영; 일반 이용 확인 필요'},
 {placeId:'facility:F01',name:'작은도서관',purposes:['culture'],days:monSat,intervals:[[m(9),m(17,50)]],note:'별도 회원등록; 휴관일 확인'},
 {placeId:'facility:F02',name:'종합·어린이자료실',purposes:['culture','kids'],days:[2,3,4,5],intervals:[[m(9),m(18)]],note:'월요일·공휴일 휴관'},
 {placeId:'facility:F02',name:'종합·어린이자료실',purposes:['culture','kids'],days:[6,0],intervals:[[m(9),m(17)]],note:'공휴일 휴관'},
 {placeId:'facility:F02',name:'자유열람실',purposes:['culture'],days:tueSun,intervals:[[m(9),m(22)]],note:'월요일·공휴일 휴관'},
 {placeId:'facility:F05',name:'체육관 주간 자유이용',purposes:['sport'],days:monSat,intervals:[[m(9),m(18)]],note:'대관 시 제한 가능'},
 {placeId:'facility:F05',name:'체육관 저녁 종목별 이용',purposes:['sport'],days:weekdays,intervals:[[m(18),m(21,50)]],note:'요일별 종목이 다름; 대관·휴무 확인'},
 {placeId:'facility:F06',name:'민속박물관 관람',purposes:['culture'],days:tueSun,intervals:[[m(9),m(18)]],note:'월요일·명절·공휴일 다음 날 등 휴관'},
 {placeId:'place:ainuri',name:'장난감도서관 대출·반납',purposes:['kids'],days:tueSat,intervals:[[m(10),m(12)],[m(13),m(17)]],note:'12~13시 대출·반납 불가; 휴관·재고 확인'},
 {placeId:'place:ainuri',name:'키즈카페 개인 회차',purposes:['kids'],days:[2,3,4,5],intervals:[[m(13,10),m(14,50)],[m(15,20),m(17)]],note:'회차제·예약 확인; 표시된 개인 회차만'},
 {placeId:'place:ainuri',name:'키즈카페 개인 회차',purposes:['kids'],days:[6],intervals:[[m(10,10),m(11,50)]],note:'회차제·예약 확인; 표시된 개인 회차만'},
 {placeId:'place:office',name:'무인민원발급기',purposes:['services'],days:allDays,intervals:[[0,1440]],note:'행정 창구 운영시간과 다름'},
 {placeId:'facility:C01',name:'공영주차장',purposes:['services'],days:allDays,intervals:[[0,1440]],note:'주차 가능 대수·요금은 별도 확인'},
 {placeId:'facility:chungchun',name:'청춘센터 공간',purposes:['culture','services'],days:tueSat,intervals:[[m(10),m(21)]],note:'월·일·공휴일 휴무; 청년 대상·예약 확인',source:'https://pohang.go.kr/youthph/center/location3'},
]
// Exact source wording sometimes gives generic or different service hours: never reinterpret as opening hours.
export function relevantSchedules(id:string,purpose:LifePurpose) {
 return schedules.filter(s=>s.placeId===id&&(purpose==='all'||s.purposes.includes(purpose)))
}
export type TimeStatus='any'|'match'|'outside'|'unknown'
export function timeStatus(id:string,purpose:LifePurpose,day:number,minute:number|null):TimeStatus {
 if(minute===null)return 'any'
 const rows=relevantSchedules(id,purpose)
 if(!rows.length)return 'unknown'
 if(rows.some(s=>s.days.includes(day)&&s.intervals.some(([a,b])=>minute>=a&&minute<b)))return 'match'
 if(rows.some(s=>s.unknownDays?.includes(day)))return 'unknown'
 // Records list only some service windows; no general facility closure implication.
 return 'outside'
}
export const timeLabel:Record<TimeStatus,string>={any:'시간 선택 전',match:'안내 시간에 포함',outside:'확인된 시간대 외',unknown:'운영시간 미확인'}
export function distanceMeters(a:Point,b:Point) {
 const rad=Math.PI/180, dLat=(b[0]-a[0])*rad,dLng=(b[1]-a[1])*rad
 const x=Math.sin(dLat/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin(dLng/2)**2
 return 6371000*2*Math.asin(Math.min(1,Math.sqrt(Math.max(0,x))))
}
export function formatDistance(meters:number){return meters<1000?`약 ${Math.round(meters/10)*10} m`:`약 ${(meters/1000).toFixed(1)} km`}
export function formatTime(minute:number){return `${String(Math.floor(minute/60)).padStart(2,'0')}:${String(minute%60).padStart(2,'0')}`}
