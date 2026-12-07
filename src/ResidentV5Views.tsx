import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { MapContainer, Marker, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import data from './data/v5_data.json'
import './resident-v5.css'
import {mapPinAvailable,mapPinLabel,mapPinTone,mapSearchUrl} from './mapLocations'
import { MarkerHoverTooltip, markerCategory } from './MarkerHoverTooltip'

type Place = typeof data.places[number]
type Benefit = typeof data.benefits[number]
type Program = typeof data.programs[number]
type Change = typeof data.development_changes[number]
type ViewMode = 'benefits' | 'places' | 'programs'

const places = data.places as Place[]
const benefits = data.benefits as Benefit[]
const programs = data.programs as Program[]
const changes = data.development_changes as Change[]
const projects = data.projects
const onsiteActivities = data.onsite_activities
const today = () => new Date().toLocaleDateString('sv-SE')
const validUrl = (url: string | undefined): string | undefined => {
  const candidate = (url || '').split(/[;,\s]+/).find(v => /^https?:\/\//i.test(v))
  return candidate
}
const placeName = (id: string): string => places.find(p => p.place_id === id)?.name || '연결된 장소 미확인'
const isMapped = (p: Place) => mapPinAvailable(p)
const legacyDetailIds = new Set(['park:47113-00079','park:47113-00091','park:47113-00089','park:47113-00085','park:47113-00083','park:47113-00081','park:47113-00080','spot:sabang','spot:doeum','place:library','place:health','place:office','place:market','place:ainuri'])
const makePin = (p:Place,selected:boolean) => {
 const tone=mapPinTone(p)
 const symbol=p.category==='park'?'♣':/도서관/.test(p.name)?'▤':/보건|노인|복지/.test(p.name)?'+':/체육|수영/.test(p.name)?'◈':'⌂'
 return L.divIcon({className:'dn-v5-pin-shell',html:`<span class="dn-v5-pin dn-v5-pin--${tone}${selected?' active':''}">${symbol}</span>`,iconSize:[36,36],iconAnchor:[18,18]})
}
function MapViewport({items,selectedId}:{items:Place[];selectedId:string|null}){
 const map=useMap()
 const locs=useMemo(()=>items.filter(isMapped),[items])
 const signature=locs.map(p=>p.place_id).join('|')
 useEffect(()=>{
  if(!locs.length)return
  const bounds=L.latLngBounds(locs.map(p=>[p.latitude as number,p.longitude as number]))
  if(bounds.isValid())map.fitBounds(bounds.pad(.12),{padding:[20,20],maxZoom:14,animate:false})
 },[map,signature]) // the filtered set changes when the search/category changes
 useEffect(()=>{
  const p=items.find(x=>x.place_id===selectedId)
  if(p&&isMapped(p))map.setView([p.latitude as number,p.longitude as number],Math.max(14,map.getZoom()),{animate:false})
 },[map,selectedId])
 return null
}

function Source({url, checked}: {url?: string, checked?:string}) {
  const safe = validUrl(url)
  return <div className="dn-v5-source">{checked && <span>확인 기준: {checked}</span>}{safe && <a href={safe} target="_blank" rel="noreferrer">공식 자료 확인 ↗</a>}</div>
}

function InfoNotice({children}: {children: ReactNode}) {
  return <p className="dn-v5-notice">ⓘ {children}</p>
}

function OnsiteActivities({placeId}: {placeId:string}) {
  const matches = onsiteActivities.filter(a=>a.place_id===placeId)
  if (!matches.length) return null
  return <section className="dn-v551-experiences" aria-label="이곳에서 할 수 있는 비체육 활동">
    <h4>이곳에서 무엇을 누릴 수 있나요?</h4>
    <p className="dn-v551-disclaimer">정기적인 시설 이용과 날짜가 정해진 행사는 구분해 안내해요.</p>
    {matches.map(a=><article key={a.activity_id} className="dn-v551-experience">
      <strong>{a.title}</strong>
      <p>{a.value_to_resident}</p>
      <p><b>이용 방법</b> {a.how_to_use}</p>
      <small>{a.status}</small>
      <Source url={a.source_url} checked={a.checked_at}/>
    </article>)}
  </section>
}

function classifyBenefit(b: Benefit): string { return b.resident_group || 'family' }
function benefitCoverage(b: Benefit): 'local'|'city'|'nationwide' {
  if (b.place_id && places.find(p=>p.place_id===b.place_id)?.scope==='흥해읍') return 'local'
  if (/전국/.test(b.scope)) return 'nationwide'
  return 'city'
}
function benefitCurrentStatus(b: Benefit): string {
  return b.status
}
function matchesPlaceFilter(p: Place, filter: string): boolean {
  if (filter === 'all') return true
  const value = `${p.category} ${p.services} ${p.name}`
  if (filter === 'youth') return /청년|창업|취업/.test(value)
  if (filter === 'sport') return /체육|수영|헬스|운동|농구|배드민턴|탁구|족구/.test(value)
  if (filter === 'health') return /보건|노인|복지|돌봄|건강|의료|트라우마/.test(value)
  if (filter === 'culture') return /도서관|박물관|민속|문화|예술|체험|배움/.test(value)
  if (filter === 'convenience') return /주차|발급|민원|시장|교통/.test(value)
  if (filter === 'nature') return p.category === 'park' || /산책|휴양|수련장|녹지/.test(value)
  return false
}
function isLocalProgram(p: Program): boolean {
  return p.scope.includes('흥해읍') || (p.place_id ? places.find(x=>x.place_id===p.place_id)?.scope==='흥해읍' : false)
}
function programLiveStatus(p: Program): string {
  if (p.course_group_id !== 'notice:heunghae-2027-01-classes') return p.status
  const now=today()
  if (now>p.end_date) return '지난 강좌 · 다음 회차는 별도 확인'
  if (now>=p.start_date) return '1월 운영기간 · 실제 수업/잔여석 공식 공고 확인'
  if (now>p.application_end) return '신규 접수 마감 · 추가 모집 여부 별도 확인'
  if (now>=p.application_start) return '신규 접수기간 · QR 신청 및 추첨제'
  return '신규 접수 예정 (12월 16일 시작)'
}
function programPhase(p: Program): 'past'|'dated'|'unknown' {
  if (!p.start_date || !p.end_date) return 'unknown'
  return p.end_date < today() ? 'past' : 'dated'
}

export function ResidentV5Views({mode, onOpenPlace}: {mode:ViewMode; onOpenPlace?:(id:string)=>void}) {
  const [benefitFilter,setBenefitFilter]=useState('all')
  const [coverageFilter,setCoverageFilter]=useState('all')
  const [placeFilter,setPlaceFilter]=useState('all')
  const [programFilter,setProgramFilter]=useState('dated')
  const [programArea,setProgramArea]=useState('local')
  const [search,setSearch]=useState('')
  const [selectedPlaceId,setSelectedPlaceId]=useState<string|null>(null)
  const [selectedBenefitId,setSelectedBenefitId]=useState<string|null>(null)
  const [selectedProgramId,setSelectedProgramId]=useState<string|null>(null)
  const [showAll,setShowAll]=useState(false)

  const filteredBenefits = useMemo(() => benefits.filter(b => (benefitFilter === 'all' || classifyBenefit(b) === benefitFilter) && (coverageFilter === 'all' || benefitCoverage(b) === coverageFilter) && (!search || `${b.title} ${b.description} ${b.target_users} ${b.scope} ${b.application}`.includes(search))).sort((a,b)=>Number(benefitCoverage(a)!=='local')-Number(benefitCoverage(b)!=='local')),[benefitFilter,coverageFilter,search])
  const sortedPlaces = useMemo(() => places.filter(p => matchesPlaceFilter(p,placeFilter) && (!search || `${p.name} ${p.services} ${p.address}`.includes(search))).sort((a,b) => Number(a.scope!=='흥해읍') - Number(b.scope!=='흥해읍') || Number(a.category === 'park') - Number(b.category === 'park')),[placeFilter,search])
  const filteredPlaces = showAll ? sortedPlaces : sortedPlaces.slice(0,12)
  const filteredPrograms = useMemo(() => programs.filter(p => (programFilter === 'all' || (programFilter === 'dated' ? programPhase(p) === 'dated' || Boolean(p.application_end && p.application_end >= today()) : programPhase(p) === programFilter)) && (programArea === 'all' || isLocalProgram(p)) && (!search || `${p.title} ${p.description} ${p.place_display}`.includes(search))).sort((a,b)=>(a.start_date || a.application_end || '9999').localeCompare(b.start_date || b.application_end || '9999')),[programFilter,programArea,search])
  const selectedPlace = places.find(p=>p.place_id===selectedPlaceId) || null
  const selectedBenefit = benefits.find(b=>b.benefit_id===selectedBenefitId) || null
  const selectedProgram = programs.find(p=>p.program_id===selectedProgramId) || null
  const mapPlaces = sortedPlaces.filter(isMapped)

  return <section className="dn-v5-section" aria-label="V5.5 주민 생활 정보와 시각화">
    <div className="dn-v5-heading"><span className="dn-v5-kicker">생활에 바로 쓰는 동네 정보 · V5.5.1</span><h2>{mode==='benefits'?'나는 어떤 혜택을 누릴 수 있을까?':mode==='places'?'어디에서 무엇을 할 수 있을까?':'언제, 어디서 참여할 수 있을까?'}</h2><p>{mode==='benefits'?'대상과 이용조건을 기준으로 찾아보세요. 해당 여부는 공식 안내에서 확인해야 해요.':mode==='places'?'공원·도서관·체육시설·의료·문화·생활편의를 한 번에 비교할 수 있어요.':'모집 여부가 확인되지 않은 일정과 이미 지난 행사는 분리해서 보여줘요.'}</p></div>
    <label className="dn-v5-search">정보 찾기<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="시설·활동·혜택을 검색해 보세요"/></label>
    {mode==='benefits' && <>
      <div className="dn-v5-filters" role="group" aria-label="혜택 관심분야">{[['all','전체'],['family','아이·돌봄'],['birth','임신·출산'],['education','학생·교육'],['youth','청년·창업'],['employment','취업·일자리'],['senior','어르신'],['accessible','장애인·감면']].map(([k,label])=><button type="button" key={k} aria-pressed={benefitFilter===k} onClick={()=>{setBenefitFilter(k);setSelectedBenefitId(null)}}>{label}</button>)}</div>
      <div className="dn-v54-coverage" role="group" aria-label="적용 지역 필터"><span>지역 범위</span>{[['all','전체'],['local','흥해읍 소재 시설'],['city','포항시·시내 시설'],['nationwide','전국 공통 제도']].map(([k,label])=><button key={k} type="button" aria-pressed={coverageFilter===k} onClick={()=>{setCoverageFilter(k);setSelectedBenefitId(null)}}>{label}</button>)}</div>
      <div className="dn-v5-split"><div className="dn-v5-scrollcards">
        <p className="dn-v5-count">조건에 맞는 자료 {filteredBenefits.length}건 <small>확보한 자료 안에서 검색한 결과예요</small></p>
        {filteredBenefits.map(b=><button type="button" className={`dn-v5-result${selectedBenefitId===b.benefit_id?' active':''}`} key={b.benefit_id} onClick={()=>setSelectedBenefitId(b.benefit_id)}><span className="dn-v5-result-icon">◇</span><span><strong>{b.title}</strong><small>{benefitCoverage(b)==='local'?'흥해읍 시설':benefitCoverage(b)==='nationwide'?'전국 공통 제도':'포항시/시내 시설'} · {b.scope}</small><span className="dn-v5-result-sub">{b.cost_or_amount}</span></span><span className="dn-v5-result-arrow">→</span></button>)}
        {!filteredBenefits.length&&<p className="dn-v5-empty">해당 조건으로 확보된 자료가 없어요. 실제 혜택이 없다는 뜻은 아니에요.</p>}
      </div><div className="dn-v5-detail">
        {selectedBenefit?<><span className="dn-v5-kicker">이용 조건 상세</span><h3>{selectedBenefit.title}</h3><dl><dt>누가 이용하나요?</dt><dd>{selectedBenefit.target_users}</dd><dt>어떤 혜택인가요?</dt><dd>{selectedBenefit.description}</dd><dt>비용·지원</dt><dd>{selectedBenefit.cost_or_amount}</dd><dt>신청·이용 방법</dt><dd>{selectedBenefit.application}</dd><dt>안내 기준 상태</dt><dd>{benefitCurrentStatus(selectedBenefit)} (확인일 {selectedBenefit.checked_at})</dd>{selectedBenefit.place_id&&<><dt>연결 시설</dt><dd><button className="dn-v5-textbutton" onClick={()=>setSelectedPlaceId(selectedBenefit.place_id)}>{placeName(selectedBenefit.place_id)} 살펴보기 ↗</button></dd></>}</dl><Source url={selectedBenefit.source_url} checked={selectedBenefit.checked_at}/></>:<div className="dn-v5-placeholder"><span>✧</span><strong>혜택을 선택해 주세요</strong><p>선택한 혜택의 대상, 금액, 신청방법과 공식 출처를 보여줘요.</p></div>}
      </div></div>
      {selectedPlaceId&&<PlaceInlineDetail id={selectedPlaceId} onOpenPlace={onOpenPlace} onClose={()=>setSelectedPlaceId(null)}/>}
      <InfoNotice>현재 혜택·서비스 {benefits.length}건은 공식 안내를 선별 수집한 것이며 포항시 전체 조사 결과가 아니에요. 전국 공통 제도와 흥해읍 소재 시설을 구분했어요. 지원 대상·신청 가능 여부는 원문에서 확인해 주세요.</InfoNotice>
    </>}
    {mode==='places' && <>
      <div className="dn-v5-filters" role="group" aria-label="이용 목적">{[['all','전체'],['culture','배움·문화'],['sport','운동'],['health','건강·돌봄'],['convenience','교통·편의'],['youth','청년·창업'],['nature','공원·휴식']].map(([k,label])=><button key={k} type="button" aria-pressed={placeFilter===k} onClick={()=>{setPlaceFilter(k);setSelectedPlaceId(null);setShowAll(false)}}>{label}</button>)}</div>
      <div className="dn-v5-split"><div className="dn-v5-scrollcards">
        <p className="dn-v5-count">조건에 맞는 장소 {sortedPlaces.length}곳 <small>공원 외 생활시설을 먼저 보여줘요</small></p>
        {filteredPlaces.map(p=><button type="button" key={p.place_id} className={`dn-v5-result${selectedPlaceId===p.place_id?' active':''}`} onClick={()=>setSelectedPlaceId(p.place_id)}><span className="dn-v5-result-icon">{p.category==='park'?'♣':'⌂'}</span><span><strong>{p.name}</strong><small>{p.scope} · {p.category}</small><span className="dn-v5-result-sub">{p.services}</span></span><span className="dn-v5-result-arrow">→</span></button>)}
        {sortedPlaces.length>12&&!showAll&&<button className="dn-v5-more" type="button" onClick={()=>setShowAll(true)}>나머지 장소 {sortedPlaces.length-12}곳 더 보기</button>}
        {!sortedPlaces.length&&<p className="dn-v5-empty">해당 조건의 자료가 아직 없어요.</p>}
      </div><div className="dn-v5-detail">
        {selectedPlace?<><span className="dn-v5-kicker">장소별 이용정보</span><h3>{selectedPlace.name}</h3><p className="dn-v5-lead">{selectedPlace.services}</p><dl><dt>주소</dt><dd>{selectedPlace.address}</dd><dt>운영시간</dt><dd>{selectedPlace.hours || '별도 확인 필요'}</dd><dt>비용</dt><dd>{selectedPlace.cost || '별도 확인 필요'}</dd><dt>감면·혜택</dt><dd>{selectedPlace.discount || '해당 내용 확인되지 않음'}</dd><dt>예약</dt><dd>{selectedPlace.booking || '방문 전 운영기관 확인'}</dd><dt>지도 위치</dt><dd>{mapPinLabel(selectedPlace)} {!isMapped(selectedPlace)&&<a href={mapSearchUrl(selectedPlace.address.includes('추가 확인')?selectedPlace.name:selectedPlace.address||selectedPlace.name)} target="_blank" rel="noreferrer">외부 지도에서 주소 검색 ↗</a>}</dd></dl>
          <OnsiteActivities placeId={selectedPlace.place_id}/>
          {benefits.filter(b=>b.place_id===selectedPlace.place_id).length>0&&<div className="dn-v5-related"><strong>이곳의 혜택</strong>{benefits.filter(b=>b.place_id===selectedPlace.place_id).map(b=><button key={b.benefit_id} type="button" onClick={()=>setSelectedBenefitId(b.benefit_id)}>{b.title}</button>)}</div>}
          {selectedBenefit?.place_id===selectedPlace.place_id&&<p className="dn-v5-related-extra">{selectedBenefit.cost_or_amount} · {selectedBenefit.application}</p>}
          {programs.some(e=>e.place_id===selectedPlace.place_id)&&<div className="dn-v5-related"><strong>연결된 행사·프로그램</strong>{programs.filter(e=>e.place_id===selectedPlace.place_id).map(e=><p key={e.program_id} className="dn-v5-related-extra">{e.title} · {e.start_date || (e.application_end?`신청 마감 ${e.application_end}`:'일정 확인 필요')} · {programPhase(e)==='past'?'지난 기록':e.status}</p>)}</div>}
          <Source url={selectedPlace.source_urls} checked={selectedPlace.checked_at}/>{onOpenPlace&&legacyDetailIds.has(selectedPlace.place_id)&&<button type="button" className="dn-v5-more" onClick={()=>onOpenPlace(selectedPlace.place_id)}>기존 상세지도에서 보기 →</button>}
        </>:<div className="dn-v5-placeholder"><span>⌖</span><strong>장소를 선택해 주세요</strong><p>위치·서비스·요금·운영정보를 같은 형식으로 비교하고, 확인되지 않은 정보는 숨기지 않아요.</p></div>}
      </div></div>
      <div className="dn-v5-verified"><div><h3>선택 조건의 지도 마커 {mapPlaces.length}곳</h3><p>전체 장소 {sortedPlaces.length}곳 중 좌표가 있는 장소를 표시해요. 기존 공공데이터 좌표, 건물·주소 대표점을 구분하며 출입구를 뜻하지 않아요.</p><div className="dn-v5-mapkey"><span><i className="dn-v5-mapkey-dot"/>확인된 주소·등록 좌표</span><span><i className="dn-v5-mapkey-dot is-old"/>이전 자료의 참고 좌표</span></div>{sortedPlaces.length>mapPlaces.length&&<p className="dn-v5-unmapped">위치 미확인 {sortedPlaces.length-mapPlaces.length}곳: 목록의 주소에서 외부 지도 검색 가능</p>}</div><div className="dn-v5-smallmap"><MapContainer center={[36.1128,129.3446]} zoom={12} scrollWheelZoom={false} style={{height:'100%',width:'100%'}}><MapViewport items={sortedPlaces} selectedId={selectedPlaceId}/><TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'/>{mapPlaces.map(p=><Marker key={p.place_id} position={[p.latitude as number,p.longitude as number]} icon={makePin(p,selectedPlaceId===p.place_id)} eventHandlers={{click:()=>setSelectedPlaceId(p.place_id)}}><MarkerHoverTooltip name={p.name} category={markerCategory(p.category,p.name)} outsideTown={p.scope!=='흥해읍'} approximate={p.map_pin_status==='previous_data_unverified'}/></Marker>)}</MapContainer></div></div>
    </>}
    {mode==='programs' && <>
      <div className="dn-v5-filters" role="group" aria-label="프로그램 일정 상태">{[['dated','현재·예정 / 접수 기한'],['all','전체 기록'],['past','지난 행사'],['unknown','일정 미확인']].map(([k,label])=><button type="button" key={k} aria-pressed={programFilter===k} onClick={()=>{setProgramFilter(k);setSelectedProgramId(null)}}>{label}</button>)}</div>
      <div className="dn-v55-local-head">
        <div><strong>흥해읍에서 신청하는 프로그램</strong><p>흥해복합커뮤니티센터 2027년 1월 강좌 6종 · 모집 공고는 <strong>1건</strong> · 신청 12/16~12/21 21:00 (추첨제)</p></div>
        <a href="https://www.phsisul.org/sisul_32/sub/notice_view.do?prc=read&prcValue=6f14783b78958cc23c23c9cf42b66030" target="_blank" rel="noreferrer">공식 공고·QR 확인 ↗</a>
      </div>
      <div className="dn-v55-area-filter" role="group" aria-label="행사 지역 범위">{[['local','흥해읍 프로그램'],['all','포항시 전체 자료']].map(([k,label])=><button type="button" key={k} aria-pressed={programArea===k} onClick={()=>{setProgramArea(k);setSelectedProgramId(null)}}>{label}</button>)}</div>
      <ProgramMonthTimeline items={filteredPrograms} selectedId={selectedProgramId} onSelect={setSelectedProgramId}/>
      <div className="dn-v5-split"><div className="dn-v5-scrollcards"><p className="dn-v5-count">선택 조건의 프로그램 {filteredPrograms.length}건 <small>흥해읍 외 포항시 행사도 포함 · 전체 행사 목록 아님</small></p><ol className="dn-v5-programline">{filteredPrograms.map(p=><li key={p.program_id} className={programPhase(p)}><button type="button" className={`dn-v5-result${selectedProgramId===p.program_id?' active':''}`} onClick={()=>setSelectedProgramId(p.program_id)}><span><strong>{p.start_date|| (p.application_end?`행사일 미확인 · 접수 마감 ${p.application_end}`:'행사일 미확인')}</strong><small>{p.end_date&&p.end_date!==p.start_date?`~ ${p.end_date}`:''} · {programPhase(p)==='past'?'지난 행사':programPhase(p)==='unknown'?'개별 회차 확인 필요':'일정·모집 확인 필요'}</small><span className="dn-v5-result-sub">{p.title} · {p.course_group_id ? programLiveStatus(p) : p.status}</span></span><span className="dn-v5-result-arrow">→</span></button></li>)}</ol>{!filteredPrograms.length&&<p className="dn-v5-empty">이 조건에서 확인된 일정이 없어요. 실제 개최되는 행사 전체를 뜻하지 않아요.</p>}</div>
      <div className="dn-v5-detail">{selectedProgram?<><span className="dn-v5-kicker">행사·프로그램 상세</span><h3>{selectedProgram.title}</h3><dl><dt>장소</dt><dd>{selectedProgram.place_display|| (selectedProgram.place_id?placeName(selectedProgram.place_id):'별도 확인')}</dd>{selectedProgram.place_id&&<><dt>시설 이용안내</dt><dd><button type="button" className="dn-v5-textbutton" onClick={()=>setSelectedPlaceId(selectedProgram.place_id)}>이 장소의 운영정보·편의시설 확인 →</button></dd></>}<dt>{selectedProgram.event_date_kind==='monthly_course_period'?'강좌 운영 월':'행사 일정'}</dt><dd>{selectedProgram.start_date?`${selectedProgram.start_date} ~ ${selectedProgram.end_date}`:'행사 날짜 미확인'}{selectedProgram.event_date_kind==='monthly_course_period'&&' (매일 강습 아님)'}</dd>{selectedProgram.course_schedule&&<><dt>요일·시간</dt><dd>{selectedProgram.course_schedule}</dd></>}{selectedProgram.application_window&&<><dt>신청·접수기간</dt><dd>{selectedProgram.application_window}</dd></>}<dt>누가 참여하나요?</dt><dd>{selectedProgram.audience}</dd><dt>비용</dt><dd>{selectedProgram.cost}</dd><dt>신청</dt><dd>{selectedProgram.application}</dd>{validUrl(selectedProgram.application_url)&&<><dt>신청 링크</dt><dd><a href={validUrl(selectedProgram.application_url)} rel="noreferrer" target="_blank">신청 페이지 열기 ↗</a></dd></>}<dt>안내 기준 상태</dt><dd>{selectedProgram.application_end && selectedProgram.application_end < today()?'기록된 신청 마감일 경과 · 참가·행사 여부 별도 확인':programPhase(selectedProgram)==='past'?'지난 행사 · 현재 신청 불가':programLiveStatus(selectedProgram)}</dd></dl><Source url={selectedProgram.source_url} checked={selectedProgram.checked_at}/></>:<div className="dn-v5-placeholder"><span>◷</span><strong>일정 하나를 선택해 주세요</strong><p>날짜와 장소, 참여 대상과 비용을 확인할 수 있어요.</p></div>}</div></div>
      {selectedPlaceId&&<PlaceInlineDetail id={selectedPlaceId} onOpenPlace={onOpenPlace} onClose={()=>setSelectedPlaceId(null)}/>}
      <InfoNotice>현재 {programs.length}건은 일부 선별된 행사·강좌·모집 사례이며, 포항시 전체 일정이 아니에요. 2027년 1월 흥해복합커뮤니티센터 6개 강좌는 하나의 모집공고에서 확인된 서로 다른 반이며, 1월 월간 기간이 매일 수업을 뜻하지 않아요. 날짜/접수·잔여석/실제 수업은 공식 공고에서 확인해 주세요.</InfoNotice>
    </>}
  </section>
}

// 동일한 필터 결과를 리스트와 날짜 시각화에 함께 사용한다 (Week 14: coordinated views).
const DAY_MS = 86_400_000
const dateUTC = (s: string): number => Date.parse(`${s}T00:00:00Z`)
function ProgramMonthTimeline({items,selectedId,onSelect}: {items:Program[],selectedId:string|null,onSelect:(id:string)=>void}) {
  const [month,setMonth] = useState(()=>today().slice(0,7))
  const [year,monthNumber] = month.split('-').map(Number)
  const start = Date.UTC(year,monthNumber-1,1)
  const end = Date.UTC(year,monthNumber,0)
  const total = Math.round((end-start)/DAY_MS)+1
  const shift = (n:number) => setMonth(new Date(Date.UTC(year,monthNumber-1+n,1)).toISOString().slice(0,7))
  type Line = {p: Program,kind: 'registration'|'course'|'event'|'deadline',a:number,b:number}
  const allLines: Line[] = []
  for(const p of items) {
    if(p.application_start && p.application_end) {
      allLines.push({p,kind:'registration',a:dateUTC(p.application_start),b:dateUTC(p.application_end)})
    }
    if(p.start_date && p.end_date) {
      allLines.push({p,kind:p.event_date_kind==='monthly_course_period'?'course':'event',a:dateUTC(p.start_date),b:dateUTC(p.end_date)})
    } else if (p.application_end && !p.application_start) {
      allLines.push({p,kind:'deadline',a:dateUTC(p.application_end),b:dateUTC(p.application_end)})
    }
  }
  const lines=allLines.filter(row=>Number.isFinite(row.a)&&Number.isFinite(row.b)&&row.a<=end&&row.b>=start).sort((a,b)=>a.a-b.a||a.p.title.localeCompare(b.p.title,'ko'))
  const current=dateUTC(today())
  const currentAt=current>=start&&current<=end?((current-start)/DAY_MS+0.5)/total*100:null
  const kindLabel=(kind:Line['kind'])=>kind==='registration'?'신규 접수':kind==='course'?'강좌 운영 월':kind==='deadline'?'신청 마감':'행사 기간'
  return <div className="dn-v54-calendar" aria-label={`${month} 행사·강좌 운영기간 및 신청기간 시간축`}>
    <div className="dn-v54-calendar-head"><div><strong>언제 신청하고, 언제 참여할까?</strong><small>접수기간(황토색)과 실제 강좌 운영 월(녹색)을 구분해요. 강좌는 매일 열리지 않아요.</small></div><div className="dn-v54-calendar-switch"><button type="button" onClick={()=>shift(-1)} aria-label="이전 달">‹</button><span>{year}년 {monthNumber}월</span><button type="button" onClick={()=>shift(1)} aria-label="다음 달">›</button></div></div>
    <div className="dn-v54-calendar-axis"><span>1일</span><span>{Math.min(8,total)}일</span><span>{Math.min(15,total)}일</span><span>{Math.min(22,total)}일</span><span>{total}일</span></div>
    {lines.length?<div className="dn-v54-calendar-lines">{lines.map(({p,kind,a,b})=>{
      const left=Math.max(0,(Math.max(start,a)-start)/DAY_MS)/total*100
      const width=Math.max(1.5,(Math.min(end,b)-Math.max(start,a))/DAY_MS/total*100+100/total)
      return <div className="dn-v54-calendar-line" key={`${p.program_id}:${kind}`}><button type="button" className="dn-v54-calendar-label" onClick={()=>onSelect(p.program_id)} title={`${p.title} · ${kindLabel(kind)}`}>{p.title} <small>· {kindLabel(kind)}</small></button><div className="dn-v54-calendar-track">{currentAt!==null&&<i className="dn-v54-today" style={{left:`${currentAt}%`}} aria-hidden="true"/>}<button type="button" className={`dn-v54-calendar-bar dn-v55-${kind}${selectedId===p.program_id?' selected':''}`} style={{left:`${left}%`,width:`${width}%`}} title={`${p.title} · ${kindLabel(kind)}: ${kind==='deadline'?p.application_end:`${new Date(a).toISOString().slice(0,10)} ~ ${new Date(b).toISOString().slice(0,10)}`}`} aria-label={`${p.title}, ${kindLabel(kind)}`} aria-pressed={selectedId===p.program_id} onClick={()=>onSelect(p.program_id)}/></div></div>
    })}</div>:<p className="dn-v54-calendar-empty">이 달에 확인된 일정·신청기간이 없어요. 실제 프로그램이 없다는 뜻은 아니에요.</p>}
    <div className="dn-v54-calendar-legend"><span><i className="dn-v55-registration"/>신규 접수기간</span><span><i className="dn-v55-course"/>강좌 운영 월</span><span><i className="event"/>일반 행사기간</span><span><i className="deadline"/>마감일만 확인</span>{currentAt!==null&&<span><i className="today"/>오늘</span>}</div>
  </div>
}

function PlaceInlineDetail({id,onOpenPlace,onClose}: {id:string;onOpenPlace?:(id:string)=>void;onClose:()=>void}) {
  const place=places.find(p=>p.place_id===id)
  if (!place) return null
  return <div className="dn-v5-inline"><button type="button" className="dn-v5-close" onClick={onClose}>닫기 ×</button><h3>{place.name}</h3><p>{place.services}</p><p><strong>주소</strong> {place.address}</p><p><strong>운영 안내</strong> {place.hours||'확인 필요'}</p><OnsiteActivities placeId={id}/><Source url={place.source_urls} checked={place.checked_at}/>{onOpenPlace&&legacyDetailIds.has(id)&&<button type="button" className="dn-v5-more" onClick={()=>onOpenPlace(id)}>지도에서 이 장소 보기 →</button>}</div>
}

const fromYear=2008, toYear=2027
function timelinePosition(d:string) { const y=Number(d.slice(0,4));if(!Number.isFinite(y))return 0;return Math.min(100,Math.max(0,((y-fromYear)/(toYear-fromYear))*100)) }
function changeKind(c:Change) {return c.evidence_type.includes('고시')?'notice':c.evidence_type.includes('회의')?'report':'facility'}
export function ResidentV5ChangeTimeline() {
  const [projectId,setProjectId]=useState('project:heunghae-regeneration')
  const events=useMemo(()=>changes.filter(c=>c.project_id===projectId&&c.date&&!c.publish_status.includes('비노출')).sort((a,b)=>a.date.localeCompare(b.date)),[projectId])
  const [selectedId,setSelectedId]=useState<string|null>(null)
  const selected = events.find(e=>e.change_id===selectedId) || events[events.length-1] || null
  return <section className="dn-v5-change" aria-labelledby="dn-v5-change-title">
   <div className="dn-v5-heading"><span className="dn-v5-kicker">계획에서 실제 생활까지</span><h2 id="dn-v5-change-title">우리 동네는 언제, 무엇이 달라졌을까?</h2><p>행정 고시와 실제 시설 이용 사실을 구분한 타임라인이야. 확인된 기록만 표시하고 달성률을 추정하지 않아.</p></div>
   <div className="dn-v5-filters" role="group" aria-label="개발사업 선택">{[['project:heunghae-regeneration','흥해읍 특별재생'],['project:gokgang','곡강지구 개발']].map(([id,label])=><button type="button" key={id} aria-pressed={projectId===id} onClick={()=>{setProjectId(id);setSelectedId(null)}}>{label}</button>)}</div>
   <div className="dn-v5-timechart" role="group" aria-label="연도별 공식 기록을 선택하는 시간축"><div className="dn-v5-track"><div className="dn-v5-track-line"/>{events.map((event,i)=><button type="button" aria-label={`${event.date} ${event.title}`} aria-pressed={selected?.change_id===event.change_id} title={`${event.date} ${event.title}`} key={event.change_id} className={`dn-v5-event-dot ${changeKind(event)}${selected?.change_id===event.change_id?' active':''}`} style={{left:`${timelinePosition(event.date)}%`,top:`${(i%3)*25+6}px`}} onClick={()=>setSelectedId(event.change_id)} />)}</div><div className="dn-v5-axis">{[2008,2012,2016,2020,2024,2027].map(year=><span key={year}>{year}</span>)}</div><div className="dn-v5-legend"><span><i className="notice"/> 고시·계획 기록</span><span><i className="report"/> 의회·공식 보고</span><span><i className="facility"/> 시설·사업 기록</span></div></div>
   <div className="dn-v5-change-body"><ol className="dn-v5-change-list">{events.map(event=><li key={event.change_id}><button type="button" className={selected?.change_id===event.change_id?'active':''} onClick={()=>setSelectedId(event.change_id)}><time>{event.date}</time><strong>{event.title}</strong><span>자세히 →</span></button></li>)}</ol>
      <article className="dn-v5-change-detail">{selected?<><span className="dn-v5-kicker">확인 기록 상세</span><h3>{selected.title}</h3><p><strong>기록 날짜</strong> {selected.date}</p><p><strong>계획·사업 내용</strong> {selected.planned_content || '상세 계획 내용 별도 확인'}</p><p><strong>확인된 기록</strong> {selected.verified_change}</p><p><strong>실제 이용 여부</strong> {selected.actual_public_use || '이 자료로 확인되지 않음'}</p><Source url={selected.source_url} checked={selected.checked_at}/></>:<p>기록을 선택해 주세요.</p>}</article>
   </div>
   {projectId==='project:gokgang'&&<InfoNotice>2026년 10월 23일 당시 공사 중지 보고가 있었어. 현재 재개 여부는 확인되지 않았고, 2027년 12월 31일은 당시 고시상 사업기간 종료 예정일이지 시설 개방일이 아니야.</InfoNotice>}
   {projectId==='project:heunghae-regeneration'&&<div className="dn-v5-milestones"><h3>실제 운영·이전이 별도로 확인된 시설</h3><p>아래 기록은 시설 자체의 확인된 이력이며, 특별재생사업의 공식 완료 성과로 자동 산입하지 않아.</p>{data.facility_milestones.map(m=><article key={m.event_id}><time>{m.event_date}</time><strong>{m.verified_event}</strong><span>{m.public_use_note}</span><small>{m.project_association}</small><Source url={m.source_url}/></article>)}</div>}
   {projectId==='project:heunghae-regeneration'&&<InfoNotice>이 타임라인은 확보된 고시·공식 보고 기록의 흐름이야. 시설별 준공·운영 상태가 다르고, 보고된 사업연계가 모호한 항목은 달성 실적으로 계산하지 않아.</InfoNotice>}
   <details className="dn-v5-project-meta"><summary>사업 기본정보와 기존 계획</summary><p>{projects.find(p=>p.project_id===projectId)?.status}</p><p>기존 도시기본계획의 지표 및 분석은 위의 '도시기본계획의 방향'과 '우리 동네 현황 비교'에서 계속 확인할 수 있어.</p></details>
  </section>
}

export function ResidentV5PlaceExtra({placeId}:{placeId:string}){
  const p=places.find(place=>place.place_id===placeId)
  const linked=benefits.filter(b=>b.place_id===placeId)
  const linkedPrograms=programs.filter(e=>e.place_id===placeId)
  if(!p) return null
  return <section className="dn-v5-place-extra" aria-label="V5.4 최신 장소 이용정보">
    <h3>추가 확인된 이용정보</h3>
    {p.hours&&<p><strong>운영 안내</strong> {p.hours}</p>}
    {p.discount&&<p><strong>무료·감면 정보</strong> {p.discount}</p>}
    {p.booking&&<p><strong>신청·예약</strong> {p.booking}</p>}
    {linked.length>0&&<div className="dn-v5-extra-list"><strong>여기서 이용할 수 있는 혜택</strong>{linked.map(b=><details key={b.benefit_id}><summary>{b.title}</summary><p>{b.target_users}</p><p>{b.cost_or_amount}</p><p>{b.application}</p><Source url={b.source_url} checked={b.checked_at}/></details>)}</div>}
    {linkedPrograms.length>0&&<div className="dn-v5-extra-list"><strong>이곳의 프로그램 기록</strong>{linkedPrograms.map(e=><p key={e.program_id}>{e.title} · {programPhase(e)==='past'?'지난 행사':e.status}</p>)}</div>}
    <InfoNotice>{isMapped(p)?mapPinLabel(p):'수치 좌표가 없는 장소는 주소를 외부 지도에서 검색할 수 있어요.'} 자료 기준일과 실제 방문 시점은 다를 수 있어요.</InfoNotice>
    <Source url={p.source_urls} checked={p.checked_at}/>
  </section>
}
