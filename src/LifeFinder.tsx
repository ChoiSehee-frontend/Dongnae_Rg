import { useEffect } from 'react'
import { Circle, CircleMarker, Tooltip, useMap, useMapEvents } from 'react-leaflet'
import type { LifePurpose, Point, Schedule, TimeStatus } from './lifeFinderModel'
import { DAY_LABELS, formatDistance, formatTime, timeLabel } from './lifeFinderModel'
import './life-finder.css'

export const lifePurposes:{id:LifePurpose;label:string;icon:string}[]=[
 {id:'all',label:'전체',icon:'compass'},{id:'walk',label:'산책·휴식',icon:'leaf'},
 {id:'kids',label:'아이와 함께',icon:'smile'},{id:'culture',label:'배움·문화',icon:'book'},
 {id:'sport',label:'운동',icon:'heart'},{id:'experience',label:'행사·체험',icon:'calendar'},
 {id:'services',label:'생활시설',icon:'building'},{id:'benefits',label:'지원·혜택',icon:'gift'}
]
export type Origin={position:Point;name:string;id?:string}
export type Candidate={id:string;name:string;distance:number|null;status:TimeStatus;position:Point|null;inRange:boolean;scope:string;quality:string}
export function FinderControls({purpose,choosePurpose,day,setDay,minute,setMinute,origin,chooseOrigin,anchors,picking,setPicking,radius,setRadius,reset,icon}:{purpose:LifePurpose;choosePurpose:(p:LifePurpose)=>void;day:number;setDay:(d:number)=>void;minute:number|null;setMinute:(m:number|null)=>void;origin:Origin|null;chooseOrigin:(o:Origin|null)=>void;anchors:Origin[];picking:boolean;setPicking:(v:boolean)=>void;radius:number;setRadius:(v:number)=>void;reset:()=>void;icon:(name:string)=>React.ReactNode}){
 return <section className="lf-controls" aria-label="생활조건으로 장소 탐색">
  <div className="lf-header"><div><span className="lf-eyebrow">나의 생활에 맞는 동네 · 생활 탐색</span><h2>무엇을 하고, 언제, 어디로 갈까요?</h2><p>목적과 방문할 시간을 고르고, 기준 위치에서 가까운 장소를 비교해 보세요.</p></div><button className="lf-reset" onClick={reset}>조건 초기화</button></div>
  <div className="lf-steps">
   <div className="lf-step"><div className="lf-step-title"><span>01</span><strong>무엇을 하고 싶나요?</strong></div><div className="lf-purposes" role="group" aria-label="장소 탐색 목적">{lifePurposes.map(p=><button key={p.id} type="button" aria-pressed={purpose===p.id} onClick={()=>choosePurpose(p.id)}>{icon(p.icon)}{p.label}</button>)}</div></div>
   <div className="lf-step"><div className="lf-step-title"><span>02</span><strong>언제 방문할까요?</strong></div><div className="lf-time-controls"><label>요일<select aria-label="방문 요일" value={day} onChange={e=>setDay(Number(e.target.value))}>{[1,2,3,4,5,6,0].map(d=><option key={d} value={d}>{DAY_LABELS[d]}요일</option>)}</select></label><label>방문 시간<select aria-label="방문 시간" value={minute??''} onChange={e=>setMinute(e.target.value===''?null:Number(e.target.value))}><option value="">시간 상관없음</option>{Array.from({length:48},(_,i)=>i*30).map(m=><option key={m} value={m}>{formatTime(m)}</option>)}</select></label></div><small>정규 운영시간을 기준으로 비교해요.<br/>예약·공휴일·실시간 상황은 별도 확인.</small></div>
   <div className="lf-step"><div className="lf-step-title"><span>03</span><strong>어디서 출발하나요?</strong></div><div className="lf-origin-row"><select aria-label="출발 기준 장소" value={origin?.id??(origin?'__map':'')} onChange={e=>{const a=anchors.find(x=>x.id===e.target.value);if(a)chooseOrigin(a);else if(e.target.value==='')chooseOrigin(null)}}><option value="">기준 장소 선택</option>{origin&&!origin.id&&<option value="__map">지도에서 선택한 위치</option>}{anchors.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select><button className={'lf-map-pick'+(picking?' active':'')} type="button" aria-pressed={picking} onClick={()=>setPicking(!picking)}>{icon('pin')}{picking?'지도 선택 취소':'지도에서 선택'}</button></div><div className="lf-radius" role="group" aria-label="직선거리 검색 범위">{[500,1000,2000,5000].map(n=><button key={n} type="button" disabled={!origin} aria-pressed={radius===n} onClick={()=>setRadius(n)}>{n===500?'500m':`${n/1000}km`}</button>)}</div><small>{picking?'지도 빈 곳을 눌러 기준점을 지정하세요.':origin?'직선거리 기준 · 실제 이동거리는 달라요.':'기준점을 선택하면 거리 비교가 시작돼요.'}</small></div>
  </div>
 </section>
}
export function OriginMap({origin,picking,onPick,radius}:{origin:Origin|null;picking:boolean;onPick:(o:Origin)=>void;radius:number}){
 const map=useMap()
 useMapEvents({click:e=>{if(picking)onPick({position:[e.latlng.lat,e.latlng.lng],name:'지도에서 선택한 위치'})}})
 useEffect(()=>{const el=map.getContainer();el.classList.toggle('lf-picking',picking);return()=>el.classList.remove('lf-picking')},[map,picking])
 useEffect(()=>{if(origin){const bounds=CircleBounds(origin.position,radius);map.fitBounds(bounds,{padding:[28,28],maxZoom:15,animate:false})}},[map,origin,radius])
 if(!origin)return null
 return <><Circle center={origin.position} radius={radius} pathOptions={{color:'#227d70',weight:2,dashArray:'6 6',fillColor:'#72c4b5',fillOpacity:.13}} interactive={false}/><CircleMarker center={origin.position} radius={10} pathOptions={{color:'#fff',weight:3,fillColor:'#2167ba',fillOpacity:1}} interactive={false}><Tooltip permanent direction="bottom" offset={[0,12]}>출발 기준 · {origin.name}</Tooltip></CircleMarker></>
}
function CircleBounds(p:Point,r:number):[Point,Point]{const lat=r/111195,lng=lat/Math.cos(p[0]*Math.PI/180);return [[p[0]-lat,p[1]-lng],[p[0]+lat,p[1]+lng]]}
export function TimeBadge({status}:{status:TimeStatus}){return status==='any'?null:<span className={`lf-badge lf-badge--${status}`}>{timeLabel[status]}</span>}
export function DistanceMark({candidate,radius}:{candidate:Candidate;radius:number}){
 if(candidate.distance===null)return <span className="lf-distance lf-unknown">좌표 미확인 · 거리 계산 불가</span>
 return <span className="lf-distance"><span aria-label={`직선거리 ${formatDistance(candidate.distance)}`}>{formatDistance(candidate.distance)}{!candidate.inRange?' · 범위 밖':''}</span><span className="lf-distance-track"><i style={{width:`${Math.min(100,candidate.distance/radius*100)}%`}}/></span></span>
}
export function ComparePanel({candidates,rows,day,minute,origin,radius,selected,choose,onFocus}:{candidates:Candidate[];rows:Schedule[];day:number;minute:number|null;origin:Origin|null;radius:number;selected:string[];choose:(id:string)=>void;onFocus:(id:string)=>void}){
 const shortlist=candidates.filter(c=>selected.includes(c.id));const rowsFor=rows.filter(r=>shortlist.some(c=>c.id===r.placeId));
 const selectedRows=rowsFor.filter(r=>r.days.includes(day));
 const min=0,max=1440;
 return <section className="lf-compare" aria-label="장소 시간 및 거리 비교"><div className="lf-compare-head"><div><div className="lf-step-title"><span>04</span><strong>어디로 갈까요? 후보 비교</strong></div><p>목록의 비교 버튼으로 최대 3곳을 선택하면 같은 시간축과 거리 기준으로 비교해요.</p></div><span className="lf-counter">{shortlist.length}/3 선택</span></div>
 {shortlist.length===0?<div className="lf-empty-compare">지도 옆 장소 목록에서 <b>비교 추가</b>를 눌러 보세요.</div>:<><div className="lf-compare-grid">{shortlist.map(c=><article className="lf-compare-item" key={c.id}><div><button type="button" className="lf-focus" onClick={()=>onFocus(c.id)}>{c.name} ↗</button><button type="button" className="lf-remove" onClick={()=>choose(c.id)} aria-label={`${c.name} 비교 제외`}>×</button></div><small>{c.scope}{!c.inRange?' · 거리 범위 밖':''}</small><TimeBadge status={c.status}/>{origin&&<DistanceMark candidate={c} radius={radius}/>}</article>)}</div>
 <div className="lf-timeline-title"><strong>{DAY_LABELS[day]}요일 정규 이용시간</strong><span>{minute===null?'방문시간 미선택':`방문 희망 ${formatTime(minute)}`}</span></div>
 <p className="lf-time-hint">막대에 마우스를 올리거나 눌러 정확한 시작·종료 시간을 확인하세요.</p>
 <div className="lf-timeline" role="group" aria-label="일반 이용시간 비교"><div className="lf-axis"><span/>{[0,360,720,1080,1440].map(m=><span key={m}>{m/60}시</span>)}</div>{shortlist.map(c=>{const rs=selectedRows.filter(r=>r.placeId===c.id);const all=rowsFor.filter(r=>r.placeId===c.id);return <div key={c.id} className="lf-timeline-group"><strong>{c.name}</strong>{!rs.length?<p className="lf-no-hours">{c.status==='unknown'?'선택 목적/요일의 운영시간 미확인':all.length?'선택 요일에 기록된 이용시간 없음 · 세부 운영 확인':'해당 목적의 운영시간 미확인'}</p>:rs.map((r,i)=><div key={r.name+i} className="lf-time-row"><span>{r.name}</span><div className="lf-track">{r.intervals.map(([start,end])=>{const hours=`${formatTime(start)} – ${formatTime(end)}`;const midpoint=(start+end)/2;return <button key={start} type="button" className={`lf-time-segment${minute!==null&&minute>=start&&minute<end?' lf-time-match':''}${midpoint<240?' lf-tooltip-start':midpoint>1200?' lf-tooltip-end':''}`} style={{left:`${(start-min)/(max-min)*100}%`,width:`${(end-start)/(max-min)*100}%`}} aria-label={`${c.name} · ${r.name} · 운영시간 ${hours}`} onClick={e=>e.currentTarget.focus()} onKeyDown={e=>{if(e.key==='Escape')e.currentTarget.blur()}}><span className="lf-time-tooltip" aria-hidden="true"><span>정규 이용시간</span><strong>{hours}</strong></span></button>})}{minute!==null&&<b className="lf-time-line" style={{left:`${minute/1440*100}%`}}/>}</div><small>{r.intervals.map(([a,b])=>`${formatTime(a)}–${formatTime(b)}`).join(' / ')} · {r.note}</small>{r.source&&<a href={r.source} target="_blank" rel="noreferrer">출처</a>}</div>)}</div>})}</div><p className="lf-caution">운영시간은 등록된 이용 항목 기준이며 실시간 이용 가능·예약 여부가 아닙니다. 거리도 출입구나 도보경로가 아닌 대표점 간 직선거리입니다.</p></>}
 </section>
}
