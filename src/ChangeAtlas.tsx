import {useEffect, useMemo, useState} from 'react'
import {MapContainer, TileLayer, CircleMarker, Popup, useMap} from 'react-leaflet'
import data from './data/v5_data.json'
import gokgangNotice from './data/gokgang-notice-v12.json'
import './change-atlas.css'

type Lane='plan'|'change'|'use'
type Event={id:string; title:string; date:string; lane:Lane; fact:string; plan:string; use:string; urls:string; checked:string; placeIds:string[]; caveat:string}
type FacilityComparison={id:string; name:string; planned:string; verified:string; status:'usable'|'reported'|'unknown'|'association'; eventId:string; source:string}
const labels:Record<Lane,string>={plan:'계획·고시',change:'확인된 변화',use:'시설 운영 기록'}
const colors:Record<Lane,string>={plan:'#77639b',change:'#267565',use:'#b07b32'}
const safeUrls=(s:string)=>Array.from(new Set(s.match(/https?:\/\/[^\s|]+/g)||[]))
const epoch=(s:string)=>Date.parse(s+'T00:00:00Z')
const isExactDay=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)
function facilityComparisons(projectId:string):FacilityComparison[]{
 const changes=data.development_changes
 const find=(id:string)=>changes.find(e=>e.change_id===id)!
 if(projectId==='project:gokgang'){
  const plan=gokgangNotice.landUse2024
  const source=gokgangNotice.notices['2024'].url
  return [
   {id:'parks',name:'어린이공원',planned:`${plan.childrenParkCount}곳 · ${plan.childrenParks.toLocaleString()}㎡`,verified:'개별 공원 준공·개방 자료 미확인',status:'unknown',eventId:'notice:gokgang:2024-09-11',source},
   {id:'school',name:'초등학교 부지',planned:`${plan.elementarySchoolCount}곳 · ${plan.elementarySchool.toLocaleString()}㎡`,verified:'학교 설립·개교 자료 미확인',status:'unknown',eventId:'notice:gokgang:2024-09-11',source},
   {id:'roads',name:'도로',planned:`${plan.roadsCount}개 노선 · ${plan.roadsLengthM.toLocaleString()}m`,verified:'개별 도로 개통 자료 미확인',status:'unknown',eventId:'notice:gokgang:2024-09-11',source},
   {id:'parking',name:'주차장',planned:`${plan.parkingCount}곳 · ${plan.parking.toLocaleString()}㎡`,verified:'개별 주차장 운영 자료 미확인',status:'unknown',eventId:'notice:gokgang:2024-09-11',source},
  ]
 }
 return [
  {id:'library-ainuri',name:'도서관·아이누리플라자',planned:'공공도서관·아이누리플라자 조성',verified:'2025.03.18 개관·운영 개시 안내 확인',status:'usable',eventId:'batch03:HR-03',source:find('batch03:HR-03').source_url},
  {id:'health',name:'북구보건소·트라우마센터',planned:'보건소·트라우마센터 조성',verified:'2025.03.31 이전·4월 운영은 확인. 특별재생사업의 직접 성과 여부는 별도 검증 필요',status:'association',eventId:'milestone:health:2025-03-31',source:data.facility_milestones.find(m=>m.event_id==='milestone:health:2025-03-31')!.source_url},
  {id:'community',name:'복합커뮤니티센터',planned:'복합커뮤니티센터 조성',verified:'동명 시설 운영 확인 · 계획시설과 동일 사업인지는 미확정',status:'association',eventId:'batch03:HR-07',source:find('batch03:HR-07').source_url},
  {id:'housing',name:'공공임대주택',planned:'200세대 조성·입주 계획',verified:'실제 입주 완료 여부 미확인',status:'unknown',eventId:'batch03:HR-06',source:find('batch03:HR-06').source_url},
  {id:'safety',name:'재난대피·지원시설',planned:'대피·구호시설 및 재난 플랫폼 계획',verified:'시설별 준공·운영 실적 미확인',status:'unknown',eventId:'batch03:HR-08',source:find('batch03:HR-08').source_url},
  {id:'castle',name:'흥해읍성 테마 복원',planned:'읍성 테마 복원',verified:'2023년 8월 사업 완료 보고 · 이용 조건 미확인',status:'reported',eventId:'batch03:HR-02',source:find('batch03:HR-02').source_url},
 ]
}
const comparisonLabels={usable:'운영 기록 확인',reported:'완료 보고',unknown:'이용 상태 미확인',association:'운영 확인 · 사업 연계 미확정'}
export function atlasEvents(projectId:string):Event[]{
 const events:Event[]=data.development_changes.filter(e=>e.project_id===projectId&&!e.publish_status.includes('비노출')).map(e=>({id:e.change_id,title:e.title,date:e.date,lane:(e.evidence_type.includes('고시')||['batch03:HR-01','batch03:HR-06','batch03:HR-08'].includes(e.change_id))?'plan':e.change_id==='batch03:HR-03'?'use':'change',fact:e.verified_change,plan:e.planned_content,use:e.actual_public_use,urls:e.source_url,checked:e.checked_at,placeIds:data.entity_links.filter(l=>l.from_id===e.change_id&&l.confidence==='높음').map(l=>l.to_id),caveat:e.notes}))
 if(projectId==='project:heunghae-regeneration')data.facility_milestones.forEach(m=>events.push({id:m.event_id,title:m.verified_event,date:m.event_date,lane:'change',fact:m.verified_event,plan:'시설 자체의 이력 — 사업 성과로 합산하지 않아요.',use:m.public_use_note,urls:m.source_url,checked:'',placeIds:[m.place_id],caveat:m.project_association}))
 return events
}
function MapFocus({lat,lng}:{lat:number;lng:number}){const map=useMap();useEffect(()=>{map.setView([lat,lng],16) },[map,lat,lng]);return null}
export function ChangeAtlas(){
 const [projectId,setProject]=useState('project:heunghae-regeneration')
 const [selectedId,select]=useState<string|null>('batch03:HR-03')
 const [selectedFacilityId,selectFacility]=useState<string|null>(null)
 const [range,setRange]=useState<[string,string]>(['2023-01-01','2027-01-01'])
 const [activePlace,setPlace]=useState<string|null>(null)
 const [undatedOpen,setUndatedOpen]=useState(false)
 const events=useMemo(()=>atlasEvents(projectId),[projectId])
 const selected=events.find(e=>e.id===selectedId)
 const comparisons=facilityComparisons(projectId)
 const selectedFacility=comparisons.find(c=>c.id===selectedFacilityId)||null
 const dated=events.filter(e=>isExactDay(e.date))
 const uncertain=events.filter(e=>!isExactDay(e.date))
 const visible=dated.filter(e=>e.date>=range[0]&&e.date<=range[1]).sort((a,b)=>a.date.localeCompare(b.date))
 const linked=data.places.filter(p=>selected?.placeIds.includes(p.place_id))
 const place=linked.find(p=>p.place_id===activePlace)||linked[0]
 const geocoded=place&&place.map_pin_status==='building_centroid'&&place.latitude&&place.longitude?place:null
 const min=epoch(range[0]),max=epoch(range[1]); const pos=(s:string)=>7+(epoch(s)-min)/(max-min)*86
 const year1=Number(range[0].slice(0,4)),year2=Number(range[1].slice(0,4))
 const years=Array.from({length:year2-year1+1},(_,i)=>year1+i).filter((y,i)=>i%Math.max(1,Math.ceil((year2-year1)/6))===0&&(`${y}-01-01`>=range[0]&&`${y}-01-01`<=range[1]))
 function choose(e:Event, fromFacility=false){
  if(!fromFacility)selectFacility(null)
  if(isExactDay(e.date)&&(e.date<range[0]||e.date>range[1]))setRange([e.date<range[0]?e.date:range[0],e.date>range[1]?e.date:range[1]])
  if(!isExactDay(e.date))setUndatedOpen(true)
  select(e.id);setPlace(null)
 }
 function filterRange(next:[string,string]){
  const nextVisible=dated.filter(e=>e.date>=next[0]&&e.date<=next[1]).sort((a,b)=>a.date.localeCompare(b.date))
  setRange(next)
  if(!selected||!isExactDay(selected.date)||selected.date<next[0]||selected.date>next[1]){select(nextVisible[0]?.id||null);setPlace(null);selectFacility(null)}
 }
 const counts=(lane:Lane)=>visible.filter(e=>e.lane===lane).length
 return <section className="ca" aria-labelledby="ca-title">
  <header className="ca-head"><div><p className="ca-eyebrow">CHANGE ATLAS / 흥해읍</p><h2 id="ca-title">계획은 기록으로,<br/><em>변화는 우리 생활로.</em></h2><p>무엇이 계획됐고, 무엇이 실제로 확인됐을까요?<br/>기록을 선택하면 시설 이용정보와 위치가 함께 연결돼요.</p></div><div className="ca-head-note"><span>자료 확인 기준</span><strong>2026.12.04–06</strong><small>현재 상태를 실시간으로 보여주는 자료는 아니에요.</small></div></header>
  <div className="ca-projects" aria-label="사업 선택">{[['project:heunghae-regeneration','01','흥해읍 특별재생사업'],['project:gokgang','02','곡강지구 도시개발사업']].map(([id,n,name])=><button key={id} aria-pressed={id===projectId} onClick={()=>{setProject(id);select(id==='project:gokgang'?'batch03:GOK-02':'batch03:HR-03');setPlace(null);selectFacility(null);setUndatedOpen(false);setRange(id==='project:gokgang'?['2008-01-01','2027-01-01']:['2023-01-01','2027-01-01'])}}><span>{n}</span>{name}<b aria-hidden="true">↗</b></button>)}</div>
  <div className="ca-insight"><span>이 사업을 읽는 핵심</span><p>{projectId==='project:gokgang'?<>고시가 바뀌었다고, 시설이 열린 것은 아니에요. <strong>2026.10.23 당시 공사 중지 보고</strong> 이후 재개 여부는 미확인이에요.</>:<>도서관·아이누리플라자의 <strong>2025.03.18 개관·운영 개시</strong>는 확인됐어요. 모든 계획시설의 완료를 뜻하지는 않아요.</>}</p></div>
  <section className="ca-comparison" aria-labelledby="ca-compare-title"><div className="ca-comparison-head"><div><p className="ca-eyebrow">PLAN → EVIDENCE → USE</p><h3 id="ca-compare-title">계획된 시설, 지금 어디까지 확인됐을까요?</h3></div><p>항목을 선택하면 해당 시설의 확인 상태와 관련 공식 기록을 따로 볼 수 있어요.</p></div><div className="ca-comparison-key" aria-hidden="true"><span>계획에 수록</span><span>확인된 기록 · 이용 상태</span></div><p className="ca-comparison-hint">검증된 대표 계획 항목 {comparisons.length}개 · 개별 시설의 확인 상태를 구분했어요.</p><div className="ca-comparison-rows">{comparisons.map(c=><button key={c.id} type="button" className={'ca-comparison-row '+(selectedFacilityId===c.id?'active':'')} aria-pressed={selectedFacilityId===c.id} onClick={()=>{selectFacility(c.id);const event=events.find(e=>e.id===c.eventId);if(event)choose(event,true)}}><span className="ca-comp-plan"><strong>{c.name}</strong><small>{c.planned}</small></span><span className="ca-comp-connector" aria-hidden="true"><i/></span><span className="ca-comp-result"><b className={'ca-status ca-status-'+c.status}>{comparisonLabels[c.status]}</b><small>{c.verified}</small></span><span className="ca-comp-arrow" aria-hidden="true">↗</span></button>)}</div>{selectedFacility&&<div className="ca-facility-detail" aria-live="polite"><div className="ca-facility-title"><span>선택한 계획 항목</span><strong>{selectedFacility.name}</strong><button type="button" aria-label="선택한 계획 항목 닫기" onClick={()=>selectFacility(null)}>닫기 ×</button></div><div className="ca-facility-compare"><div><span>계획에 포함된 내용</span><p>{selectedFacility.planned}</p></div><div><span>실제 확인된 내용</span><b className={'ca-status ca-status-'+selectedFacility.status}>{comparisonLabels[selectedFacility.status]}</b><p>{selectedFacility.verified}</p></div></div><p className="ca-facility-caution">같은 고시를 근거로 하더라도 시설별 준공·개방 증거는 각각 필요해요. 이 항목의 선택은 다른 시설의 완료나 이용 가능을 뜻하지 않아요.</p>{safeUrls(selectedFacility.source).map((url,i)=><a href={url} key={url} target="_blank" rel="noreferrer">이 항목의 근거 {i+1} ↗</a>)}</div>}<p className="ca-comparison-foot">출처: <a href={projectId==='project:gokgang'?gokgangNotice.notices['2024'].url:safeUrls(data.projects.find(p=>p.project_id===projectId)?.source_url||'')[0]} target="_blank" rel="noreferrer">계획 자료 ↗</a> · 행별 확인 기록은 선택 후 공식 근거에서 확인하세요. 이 목록은 검토된 대표 항목이며 사업 전체의 완료율이나 시설 전수조사가 아니에요.</p></section>
  <div className="ca-body"><div className="ca-evidence">
   <div className="ca-chart-head"><h3>기록의 시간, 세 가지 층위</h3><span>{visible.length}개 날짜 확인 기록</span></div>
   <div className="ca-range"><label>시작일<input type="date" value={range[0]} max={range[1]} onChange={e=>{if(e.target.value&&e.target.value<range[1])filterRange([e.target.value,range[1]])}}/></label><span>—</span><label>종료일<input type="date" value={range[1]} min={range[0]} onChange={e=>{if(e.target.value&&e.target.value>range[0])filterRange([range[0],e.target.value])}}/></label><button onClick={()=>filterRange(['2023-01-01','2027-01-01'])}>최근 기록</button><button onClick={()=>filterRange(['2008-01-01','2027-01-01'])}>전체 보기</button></div>
   <div className="ca-overview" aria-label="전체 기간 개요"><span>2008</span><div>{dated.map(e=><button key={e.id} aria-label={`${e.date} ${e.title} 확대`} title={`${e.date} ${e.title}`} style={{left:`${(epoch(e.date)-epoch('2008-01-01'))/(epoch('2027-01-01')-epoch('2008-01-01'))*100}%`,background:colors[e.lane]}} onClick={()=>{choose(e);setRange([`${Number(e.date.slice(0,4))-1}-01-01`,`${Number(e.date.slice(0,4))+1}-12-31`])}}/>)}<i style={{left:`${Math.max(0,(min-epoch('2008-01-01'))/(epoch('2027-01-01')-epoch('2008-01-01'))*100)}%`,right:`${Math.max(0,100-(max-epoch('2008-01-01'))/(epoch('2027-01-01')-epoch('2008-01-01'))*100)}%`}}/></div><span>2027</span></div>
   <div className="ca-chart" role="group" aria-label="날짜에 비례하는 사건 시간축">
    <svg viewBox="0 0 760 300" preserveAspectRatio="none" aria-hidden="true"><defs><pattern id="ca-hatch" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6L6 0" stroke="#e6e8e3"/></pattern></defs>{years.map(y=><g key={y}><line x1={`${pos(y+'-01-01')}%`} x2={`${pos(y+'-01-01')}%`} y1="16" y2="270" stroke="#dce4df"/></g>)}{selected&&visible.some(e=>e.id===selected.id)&&<line x1={`${pos(selected.date)}%`} x2={`${pos(selected.date)}%`} y1="12" y2="270" stroke={colors[selected.lane]} strokeDasharray="3 5"/>}</svg><div className="ca-ticks" aria-hidden="true">{years.map(y=><span key={y} style={{left:pos(y+'-01-01')+'%'}}>{y}</span>)}</div>
    {(['plan','change','use'] as Lane[]).map((lane,index)=><div key={lane} className={`ca-lane ca-lane-${lane}`} style={{top:index*30+'%'}}><span className="ca-lane-name">{labels[lane]} <small>{counts(lane)}</small></span>{visible.filter(e=>e.lane===lane).map((e,i,list)=><button key={e.id} className={'ca-node '+(selected?.id===e.id?'selected':'')} style={{left:pos(e.date)+'%',top:(30+((i>0&&pos(e.date)-pos(list[i-1].date)<14)?(i%3)*34:0))+'px',color:colors[lane]}} aria-label={`${e.date} ${labels[lane]} ${e.title}`} aria-pressed={selected?.id===e.id} onClick={()=>choose(e)} title={`${e.date} ${e.title}`}><span>{lane==='plan'?'◇':lane==='use'?'■':'●'}</span></button>)}</div>)}
   </div>
   <p className="ca-reading">◇ 계획·고시 <span>● 확인된 변화</span> ■ 운영 개시 기록 <small>점 = 사건일 · 선은 기간이나 진행률이 아니에요.</small></p>
   <div className="ca-records" aria-label="시간축과 연결된 기록 목록">{visible.map(e=><button key={e.id} aria-pressed={selected?.id===e.id} onClick={()=>choose(e)}><time>{e.date.replace(/-/g,'.')}<i style={{background:colors[e.lane]}}/></time><strong>{e.title}</strong><span>↗</span></button>)}{!visible.length&&<p>선택한 기간에 날짜가 확인된 기록이 없어요. 기간을 넓혀 보세요.</p>}</div>
   {uncertain.length>0&&<div className="ca-unscheduled"><button type="button" className="ca-unscheduled-toggle" aria-expanded={undatedOpen} onClick={()=>setUndatedOpen(!undatedOpen)}>날짜를 확정할 수 없는 기록 <span>{uncertain.length}건</span><b aria-hidden="true">{undatedOpen?'−':'+'}</b></button>{undatedOpen&&<div><p>월까지만 알거나 여러 시점이 섞인 기록은 시간축에 임의 배치하지 않았어요.</p>{uncertain.map(e=><button key={e.id} aria-pressed={selected?.id===e.id} onClick={()=>choose(e)}><span>{e.date||'시점 미확정'}</span>{e.title}<b>↗</b></button>)}</div>}</div>}
  </div>
  <aside className="ca-detail" aria-label="선택한 기록의 상세정보"><div className="ca-detail-inner" aria-live="polite">{selected?<><p className="ca-eyebrow">선택한 기록 / {labels[selected.lane]}</p><time>{selected.date||'시점 미확정'}{selected.date.length===7?' · 월 단위 기록':''}</time><h3>{selected.title}</h3><h4>실제로 확인된 것은?</h4><p>{selected.fact}</p><div className="ca-use"><span>주민 이용은 별도 확인</span><p>{selected.use}</p></div><details><summary>계획 원문·해석 유의사항</summary><p>{selected.plan}</p><p>{selected.caveat||'이 기록만으로 현재 시설 이용 여부를 단정할 수 없어요.'}</p><small>레코드 ID: {selected.id}</small></details><div className="ca-sources">{safeUrls(selected.urls).map((url,i)=><a key={url} href={url} target="_blank" rel="noreferrer">공식 근거 {i+1} ↗</a>)}<small>확인일 {selected.checked||'원 수집본 확인일 미기재'}</small></div></>:<p className="ca-no-selection">선택한 기간에 해당하는 사건이 없어요. 기간을 조정하거나 위의 계획시설을 선택해 주세요.</p>}</div></aside></div>
  <section className="ca-life" aria-labelledby="ca-life-title"><div className="ca-life-head"><p className="ca-eyebrow">LINKED VIEW / 기록 → 생활</p><h3 id="ca-life-title">이 변화가 닿는 장소</h3><p>사건을 고르면 연결된 시설과 이용조건을 함께 보여줘요.</p></div>{linked.length?<><div className="ca-place-tabs">{linked.map(p=><button key={p.place_id} aria-pressed={place?.place_id===p.place_id} onClick={()=>setPlace(p.place_id)}>{p.name} ↗</button>)}</div><div className="ca-place-body"><div><h4>{place?.name}</h4><p>{place?.services}</p><dl><dt>주소</dt><dd>{place?.address}</dd><dt>시간</dt><dd>{place?.hours||'운영시간 확인 필요'}</dd><dt>비용</dt><dd>{place?.cost||'확인 필요'}</dd><dt>이용·예약</dt><dd>{place?.booking||'시설별 안내 확인 필요'}</dd></dl>{safeUrls(place?.source_urls||'').filter(u=>!u.includes('welfarehello')).map((u,i)=><a key={i} href={u} target="_blank" rel="noreferrer">시설 안내 {i+1} ↗ </a>)}<small>이용정보 확인일 {place?.checked_at||'미기재'}</small></div><div className="ca-map">{geocoded?<><MapContainer center={[Number(geocoded.latitude),Number(geocoded.longitude)]} zoom={16} style={{height:250,width:'100%'}} scrollWheelZoom={false}><TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='© OpenStreetMap contributors'/><MapFocus lat={Number(geocoded.latitude)} lng={Number(geocoded.longitude)}/><CircleMarker center={[Number(geocoded.latitude),Number(geocoded.longitude)]} radius={12} pathOptions={{color:'#267565',fillOpacity:.6}}><Popup>{geocoded.name}</Popup></CircleMarker></MapContainer><p>검증된 건물 대표점 · 출입구 위치가 아니에요.<br/>OSM / ODbL · {geocoded.geo_quality}</p></>:<div className="ca-map-empty"><span>⌖</span><strong>지도 위치는 확인이 더 필요해요.</strong><p>주소는 안내하되, 검증되지 않은 좌표는 지도에 표시하지 않아요.</p></div>}</div></div></>:<div className="ca-no-link">이 기록과 직접 연결이 검증된 시설 이용정보가 없어요. 계획시설의 개방을 의미하지 않아요.</div>}</section>
  <footer className="ca-footer">이 그림은 확보한 기록을 보여줘요. 기록의 수는 사업 달성률이나 성과 점수가 아니에요. 시점·사업 연계가 불명확한 정보는 별도로 구분했어요.</footer>
 </section>
}
