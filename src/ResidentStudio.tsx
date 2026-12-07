import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { GeoJSON, MapContainer, Marker, TileLayer } from 'react-leaflet'
import L from 'leaflet'
import type { Feature, MultiPolygon } from 'geojson'
import rawSpots from './data/resident-spots-v3.json'
import rawPlan from './data/heunghae-plan-v13.json'
import rawProjectLocations from './data/project-map-locations.json'
import './resident-v3.css'
import {ResidentDeepDive,ResidentParticipation,ResidentBenefitCards} from './ResidentDeepDive'
import './resident-v4.css'
import {ResidentV5Views,ResidentV5PlaceExtra} from './ResidentV5Views'
import v5Data from './data/v5_data.json'
import { mapPinAvailable, mapPinLabel, mapPinTone, mapSearchUrl } from './mapLocations'
import { FinderControls, OriginMap, ComparePanel, TimeBadge, DistanceMark } from './LifeFinder'
import type { Candidate, Origin } from './LifeFinder'
import { distanceMeters, relevantSchedules, timeStatus, formatDistance } from './lifeFinderModel'
import type { LifePurpose, TimeStatus } from './lifeFinderModel'
import { MarkerHoverTooltip, markerCategory } from './MarkerHoverTooltip'

type Theme = 'now' | 'future'
type Purpose = LifePurpose
type Spot = { id:string; name:string; kind:'park'|'library'|'public'|'health'|'market';typeName:string;tag:string;summary:string; purpose:string[]; address:string;position:[number,number]|null;photo:string|null;photoCredit:string|null;amenities:Record<string,string[]>;activity:string;eligibility:string;cost:string;caution:string;basis:string;sources:[string,string][];dataLevel:string;phone:string|null;mapVerified:boolean }
type District = {id:string;name:string;place:string;planArea:number;planPeriod:string;theme:string;summary:string;notice?:{date:string;number:string;title:string;url:string}}
type DataItem={id:string;name:string;position:[number,number]|null;kind:string;quality?:string;time?:TimeStatus;comparison?:boolean}
type Props={ town:{id:string;name:string;gu:string};boundary:Feature<MultiPolygon>;attribution:ReactNode }
const originalSpots=rawSpots as unknown as Spot[]
// The V5 integrated place directory is the single source for both the main map and place search.
// Preserve rich V3 detail for existing records, but do not drop newly collected V5 facilities.
const spots:Spot[] = v5Data.places.map(p=>{
 const old=originalSpots.find(s=>s.id===p.place_id)
 const pos: [number,number]|null = mapPinAvailable(p) ? [p.latitude as number,p.longitude as number] : null
 if(old) return { ...old, position:pos, mapVerified:mapPinTone(p)!=='legacy' && mapPinTone(p)!=='unmapped',
    address:p.address||old.address, summary:p.services||old.summary,
    caution:[old.caution, mapPinLabel(p)].filter(Boolean).join(' · '),
    dataLevel:p.publish_status||old.dataLevel }
 const kind:Spot['kind'] = p.category==='park'?'park':/도서관/.test(p.category+' '+p.name)?'library':/보건|의료|건강|노인|복지/.test(p.category+' '+p.name)?'health':/시장/.test(p.name)?'market':'public'
 const purpose=new Set<string>(['생활시설'])
 if(kind==='park'||/산림|산책|휴양/.test(p.services)) purpose.add('산책')
 if(/아이|어린이|육아|가족|돌봄|놀이/.test(p.services+' '+p.name)) purpose.add('아이와')
 if(/체험|전시|문화|도서|강좌|체육|교육|박물관|수영/.test(p.services+' '+p.name)) purpose.add('체험')
 if(v5Data.benefits.some(b=>b.place_id===p.place_id)) purpose.add('혜택')
 const kindLabel:Record<Spot['kind'],string>={park:'공원·녹지',library:'도서관',public:'생활·공공시설',health:'건강·복지',market:'시장·상권'}
 const urls=(p.source_urls||'').split(/[|;]/).map(t=>t.trim()).filter(t=>/^https?:\/\//.test(t))
 return {id:p.place_id,name:p.name,kind,typeName:kindLabel[kind],tag:p.scope,
  summary:p.services, purpose:[...purpose],address:p.address,position:pos,photo:null,photoCredit:null,
  amenities:{}, activity:p.services,eligibility:p.target_users||'이용 대상은 운영기관 확인이 필요해요.',
  cost:p.cost||'이용료 확인 필요',caution:[p.notes,mapPinLabel(p)].filter(Boolean).join(' · '),
  basis:p.checked_at||'자료 기준일 확인 필요',sources:urls.map(url=>['공식 안내·자료',url] as [string,string]),
  dataLevel:p.publish_status,phone:null,mapVerified:mapPinTone(p)!=='legacy'&&mapPinTone(p)!=='unmapped'}
}).sort((a,b)=>Number(a.kind==='park')-Number(b.kind==='park'))
const districts=rawPlan.projects as District[]
type ProjectLocation = {id:string;position:[number,number];kind:'related_site'|'legacy_reference'|'regional_reference';label:string;basis:string;address:string;projectSource:string;coordinateSource:string|null}
const projectLocations = rawProjectLocations.locations as ProjectLocation[]
function projectLocation(id:string|undefined):ProjectLocation|undefined {
 return projectLocations.find(p=>p.id===id && mapPinAvailable({latitude:p.position[0],longitude:p.position[1]}))
}
function Icon({name,size=20}:{name:string;size?:number}){
 const d:Record<string,ReactNode>={
  pin:<><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.4"/></>,
  map:<><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Z"/><path d="M9 3v15M15 6v15"/></>,
  compass:<><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/></>,
  leaf:<><path d="M21 3C9 3 4 8 4 15a6 6 0 0 0 6 6c7 0 11-8 11-18Z"/><path d="M4 20c2-6 6-10 11-12"/></>,
  tree:<><path d="m12 3-6 9h3l-4 6h14l-4-6h3L12 3ZM12 18v4"/></>,
  smile:<><circle cx="12" cy="12" r="9"/><path d="M8 14c2 3 6 3 8 0M8 9h.01M16 9h.01"/></>,
  calendar:<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18M8 15h3"/></>,
  building:<><path d="M4 21V7l8-4 8 4v14M2 21h20M8 10h2M14 10h2M8 14h2M14 14h2M10 21v-4h4v4"/></>,
  gift:<><rect x="3" y="9" width="18" height="12" rx="2"/><path d="M3 13h18M12 9v12M12 9c-8 0-8-7-4-7 3 0 4 5 4 7Zm0 0c8 0 8-7 4-7-3 0-4 5-4 7Z"/></>,
  book:<><path d="M12 5c-3-2-7-2-10-1v15c3-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-7-1-10 1Zm0 0v15"/></>,
  heart:<><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 1 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></>,
  market:<><path d="M3 10h18l-2-6H5l-2 6Zm2 0v11h14V10M9 21v-7h6v7"/></>,
  search:<><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></>,
  back:<path d="m14 5-7 7 7 7M7 12h14"/>,
  arrow:<path d="M5 12h14m-6-6 6 6-6 6"/>,
  check:<path d="m4 12 5 5L20 6"/>,
  info:<><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7h.01"/></>,
  clock:<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/></>,
  layers:<><path d="m12 2 9 5-9 5-9-5 9-5Zm-9 10 9 5 9-5M3 17l9 5 9-5"/></>,
  photo:<><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m3 17 6-5 4 3 3-2 5 4"/></>,
  external:<path d="M14 4h6v6M20 4l-9 9M20 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h5"/>,
  star:<path d="m12 2 3.1 6.2 6.9 1-5 5 .9 6.8-5.9-3.2L6.1 21l.9-6.8-5-5 6.9-1L12 2Z"/>,
  close:<path d="M5 5 19 19M19 5 5 19"/>,
  chevron:<path d="m7 10 5 5 5-5"/>,
  note:<><path d="M5 3h14v18H5zM8 8h8M8 12h8M8 16h5"/></>
 }
 return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">{d[name]??d.pin}</svg>
}
function kindIcon(k:string){return k==='park'?'tree':k==='library'?'book':k==='health'?'heart':k==='market'?'market':k==='project'?'building':'gift'}
function tagForSpot(k:string){return k==='park'?'산책·휴식':k==='library'?'도서관':k==='health'?'건강·보건':k==='market'?'장보기':'생활·공공'}
function markerIcon(k:string,active:boolean,overlap=0,quality='building_centroid',time:TimeStatus='any',comparison=false){
 const klass=k==='project'?'dn-marker--project':k==='park'?'dn-marker--park':k==='health'?'dn-marker--health':k==='library'?'dn-marker--library':k==='market'?'dn-marker--market':'dn-marker--place'
 const symbol=overlap>1?String(overlap):quality==='regional_reference'?'?':k==='park'?'♣':k==='project'?'▥':k==='health'?'+':k==='library'?'▤':k==='market'?'▣':'⌂'
 const qualityClass=quality==='regional_reference'?' dn-marker--project-region':quality==='legacy_reference'?' dn-marker--project-legacy':quality==='previous_data_unverified'?' dn-marker--provisional':quality==='address_reference'?' dn-marker--address':''
 return L.divIcon({className:'dn-pin-container',html:`<div class="dn-marker ${klass}${qualityClass}${active||comparison?' is-active':''}${time==='outside'?' lf-marker--muted':time==='match'?' lf-marker--match':time==='unknown'?' lf-marker--unknown':''}">${symbol}</div>${quality==='regional_reference'?'<span class="dn-project-region-label">성곡리 참고점</span>':''}`,iconSize:[46,46],iconAnchor:[23,23]})
}
function Memo({id}:{id:string}){
 const key='dongnae:personal-note-v3:'+id
 const [value,setValue]=useState(()=>{try{return localStorage.getItem(key)??''}catch{return ''}})
 const [message,setMessage]=useState('입력하면 이 브라우저에 자동 저장돼요.')
 function edit(next:string){setValue(next);try{localStorage.setItem(key,next);setMessage('이 브라우저에 저장했어요.')}catch{setMessage('저장할 수 없어요. 브라우저 설정을 확인하세요.')}}
 return <section className="dn-memo"><div className="dn-memo-title"><Icon name="note" size={18}/><h4>이곳에 대한 내 생각</h4></div><textarea aria-label="개인 메모" value={value} onChange={e=>edit(e.target.value)} maxLength={600} placeholder="기억하고 싶은 점이나 나중에 확인할 내용을 적어 보세요." rows={3}/><div className="dn-memo-foot"><span role="status">{message}</span><span>{value.length}/600</span></div><p><Icon name="info" size={14}/> 비공개 개인 메모예요. 주민 후기나 지자체 제출이 아니에요.</p></section>
}
function PhotoTile({place,large=false}:{place:Spot;large?:boolean}){
 const [failed,setFailed]=useState(false)
 return <div className={'dn-image dn-image--'+place.kind+(large?' is-large':'')}>{place.photo&&!failed?<><img src={place.photo} alt={`${place.name} 관련 제공 사진`} loading="lazy" onError={()=>setFailed(true)}/><span className="dn-image-note">제공 사진 · 촬영 위치 확인 필요</span></>:<><span className="dn-image-art"><Icon name={kindIcon(place.kind)} size={large?64:32}/></span>{large&&<span className="dn-image-empty">등록된 실제 사진이 없어요</span>}</>}</div>
}
function AppSpotDetail({place,onBack,onShowMap,candidate,origin,radius,compared,compareCount,onCompare}:{place:Spot;onBack:()=>void;onShowMap:()=>void;candidate?:Candidate;origin:Origin|null;radius:number;compared:boolean;compareCount:number;onCompare:()=>void}){
 return <article className="dn-detail"><button className="dn-text-back" type="button" onClick={onBack}><Icon name="back" size={17}/> 목록으로 돌아가기</button><PhotoTile place={place} large/>
  <div className="dn-detail-content"><div className="dn-detail-meta"><span className="dn-chip dn-chip--neutral"><Icon name={kindIcon(place.kind)} size={14}/>{place.typeName}</span><span className="dn-chip dn-chip--neutral"><Icon name="info" size={14}/>{place.dataLevel}</span></div><h2>{place.name}</h2><p className="dn-detail-sub">{place.tag}</p>
  <div className="dn-address"><Icon name="pin" size={17}/><span>{place.address}</span>{place.position?<button type="button" onClick={onShowMap} className="dn-inline-btn">지도에서 위치 보기</button>:<a className="dn-inline-btn" href={mapSearchUrl(place.address.includes('추가 확인')?place.name:place.address||place.name)} target="_blank" rel="noreferrer">외부 지도에서 주소 검색 ↗</a>}</div>
  <div className="lf-detail-actions">{candidate&&<><TimeBadge status={candidate.status}/>{origin&&<DistanceMark candidate={candidate} radius={radius}/>}</>}<button className="lf-add" type="button" aria-pressed={compared} disabled={!compared&&compareCount>=3} onClick={onCompare}>{compared?'✓ 비교 선택됨 · 제외':'＋ 이 장소 비교 추가'}</button>{compareCount>0&&<button type="button" className="lf-jump-compare" onClick={()=>document.querySelector('.lf-compare')?.scrollIntoView({behavior:'smooth',block:'start'})}>후보 {compareCount}곳 비교 보기 ↓</button>}</div>
  <div className="dn-qna"><section><h3><span>01</span> 어떤 곳인가요?</h3><p>{place.summary}</p></section>
  <section><h3><span>02</span> 여기서 무엇을 할 수 있나요?</h3><p>{place.activity}</p><div className="dn-facility-tags">{Object.entries(place.amenities).flatMap(([k,vals])=>vals.slice(0,7).map(v=><span key={k+v}>{v}</span>))}</div></section>
  <section><h3><span>03</span> 나도 이용할 수 있나요?</h3><p>{place.eligibility}</p><p className="dn-cost">{place.cost}</p></section></div>
  <div className="dn-caution"><Icon name="info" size={19}/><p>{place.caution}</p></div>
  <details className="dn-sources"><summary>자세한 시설정보·공식 출처 <Icon name="chevron" size={18}/></summary><div className="dn-source-content"><p><strong>자료 기준</strong> {place.basis}</p>{place.phone&&<p><strong>관리·문의</strong> {place.phone}</p>}{place.photoCredit&&<p><strong>사진</strong> {place.photoCredit}</p>}{place.sources.map(([name,url])=><a href={url} key={url} target="_blank" rel="noreferrer"><Icon name="external" size={15}/>{name}</a>)}</div></details>
  <ResidentV5PlaceExtra placeId={place.id}/>
  <Memo key={place.id} id={place.id}/></div></article>
}
function ProjectDetail({project,onBack,onMap}:{project:District;onBack:()=>void;onMap:()=>void}){
 const gok=project.id==='gokgang'
 const loc=projectLocation(project.id)
 return <article className="dn-detail dn-project-detail"><button className="dn-text-back" type="button" onClick={onBack}><Icon name="back" size={17}/> 개발사업 목록</button>
 <div className="dn-project-hero"><div className="dn-project-hero-sky"><Icon name="building" size={58}/></div><p>우리 동네의 변화</p><h2>{project.name} 도시개발사업</h2><span>계획·고시 자료를 쉽게 풀어봤어요</span></div>
 <div className="dn-detail-content"><div className="dn-status-duo"><div><span>사업 정보</span><strong><Icon name="note" size={15}/> {project.notice?'고시 기록 확인':'도시기본계획 수록'}</strong></div><div><span>주민 이용 여부</span><strong><Icon name="clock" size={15}/> 시설별 개방일 미확인</strong></div></div>
 <p className="dn-project-place"><Icon name="pin" size={16}/>{project.place} 일원 {loc?<button type="button" onClick={onMap}>{loc.kind==='regional_reference'?'지역 참고점 보기':'참고 위치 보기'}</button>:<a href={mapSearchUrl('포항시 '+project.place)} target="_blank" rel="noreferrer">외부 지도 검색 ↗</a>}</p>
 {loc&&<div className={'dn-project-location-evidence'+(loc.kind==='regional_reference'?' is-regional':'')}><strong>{loc.label}</strong><p>{loc.basis}</p><small>좌표 근거: {loc.address}</small><div><a href={loc.projectSource} target="_blank" rel="noreferrer">사업 연계 자료 ↗</a>{loc.coordinateSource&&<a href={loc.coordinateSource} target="_blank" rel="noreferrer">좌표 원자료 ↗</a>}</div></div>}
 <div className="dn-qna"><section><h3><span>01</span> 무엇이 생길 계획인가요?</h3><p>{gok?'어린이공원 4곳, 초등학교 부지 1곳, 주차장 2곳, 도로 32개 노선, 완충녹지 5곳이 계획에 포함돼 있어요.':`${project.theme}을 위한 계획사업으로 수록돼 있어요. 개별 시설 종류와 수량은 추가 확인이 필요해요.`}</p>{gok&&<div className="dn-facility-tags"><span>어린이공원 4</span><span>학교 부지 1</span><span>주차장 2</span><span>도로 32개 노선</span></div>}</section>
 <section><h3><span>02</span> 언제 이용할 수 있나요?</h3><p><strong>개별 시설의 개방일은 아직 확인되지 않았어요.</strong></p><p>{gok?'고시에서 확인된 사업기간 종료 예정일은 2027.12.31이에요. 실제 준공·시설 개방일과는 달라요.':'계획서에 기록된 과거 사업기간은 현재 개방 일정이 아니에요.'}</p></section>
 <section><h3><span>03</span> 주변 생활은 어떻게 달라질까요?</h3><p>{gok?'공원·학교 부지·도로가 계획되어 있어 기존 생활시설과의 위치 관계를 살펴볼 수 있어요. 실제 개방 여부나 교통 개선 효과는 아직 단정할 수 없어요.':'해당 사업이 주변 시설과 어떤 관계를 갖는지는 확인된 사업구역·시설계획 도면이 필요해요.'}</p></section></div>
 <div className="dn-timeline"><h3><Icon name="clock" size={18}/> 확인된 변경 기록</h3>{gok?<><div><time>2024</time><p>시설 배치 및 개발계획 변경 고시 자료 확인</p></div><div><time>2026</time><p>사업기간 종료 예정일을 2027.12.31로 연장하는 고시 기록 확인</p></div></>:<div><time>{project.notice?.date?.slice(0,4)??'과거'}</time><p>{project.notice?.title??'도시기본계획에 수록된 기록'} · 개별 시설 운영현황은 별도 확인</p></div>}</div>
 <div className="dn-caution"><Icon name="info" size={19}/><p>지도 마커는 대표 위치일 수 있으며 사업구역 경계가 아니에요. 계획된 시설과 이용 가능한 시설을 혼동하지 마세요.</p></div>
 <details className="dn-sources"><summary>자세한 내용과 공식 자료 <Icon name="chevron" size={18}/></summary><div className="dn-source-content"><p><strong>위치</strong> {project.place}</p><p><strong>도시기본계획 당시 면적</strong> {project.planArea.toLocaleString('ko-KR')}㎡ (최근 면적과 다를 수 있음)</p><p><strong>계획서상 기간</strong> {project.planPeriod}</p>{project.notice&&<a href={project.notice.url} target="_blank" rel="noreferrer"><Icon name="external" size={15}/>{project.notice.number} · 고시 원문</a>}{gok&&<a href="https://www.eum.go.kr/web/gs/gv/gvGosiDet.jsp?seq=638365" target="_blank" rel="noreferrer"><Icon name="external" size={15}/> 2026년 곡강지구 변경고시</a>}</div></details><Memo key={project.id} id={'project:'+project.id}/></div></article>
}
export function ResidentStudio({town,boundary,attribution}:Props){
 const [view,setView]=useState<'explore'|'plan'|'participate'>('explore')
 const [v5Mode,setV5Mode]=useState<'map'|'benefits'|'places'|'programs'>('map')
 const [theme,setTheme]=useState<Theme>('now')
 const [purpose,setPurpose]=useState<Purpose>('all')
 const [day,setDay]=useState(2)
 const [minute,setMinute]=useState<number|null>(null)
 const [origin,setOrigin]=useState<Origin|null>(null)
 const [radius,setRadius]=useState(2000)
 const [picking,setPicking]=useState(false)
 const [comparison,setComparison]=useState<string[]>([])
 const [showTimeOutside,setShowTimeOutside]=useState(false)
 const [search,setSearch]=useState('')
 const [selectedId,setSelectedId]=useState<string|null>(null)
 const [showCurrent,setShowCurrent]=useState(false)
 const [sheetOpen,setSheetOpen]=useState(true)
 const [clusterItems,setClusterItems]=useState<DataItem[]>([])
 const mapRef=useRef<L.Map|null>(null)
 const prevMap=useRef<{center:L.LatLng;zoom:number}|null>(null)
 const listRef=useRef<HTMLDivElement|null>(null)
 const listScroll=useRef(0)
 const townBounds=useMemo(()=>L.geoJSON(boundary).getBounds(),[boundary])
 const isPilot=town.name==='흥해읍'
 const allPlaces=isPilot?spots:[]
 const candidatePlaces=useMemo(()=>allPlaces.filter(p=>{
  const canonical=v5Data.places.find(x=>x.place_id===p.id)
  const words=`${p.name} ${canonical?.category??''} ${p.summary} ${Object.values(p.amenities).flat().join(' ')}`
  const matches=purpose==='all'||
   (purpose==='benefits'&&v5Data.benefits.some(b=>b.place_id===p.id))||
   (purpose==='experience'&&(v5Data.programs.some(e=>e.place_id===p.id)||v5Data.onsite_activities.some(e=>e.place_id===p.id)||/체험|전시|유아숲|박물관/.test(words)))||
   (purpose==='culture'&&/도서관|문화|박물관|독서|전시|음악|청년창업|창업플랫폼/.test(words)&&p.id!=='facility:C03')||
   (purpose==='sport'&&/운동|수영|체육|농구|배드민턴|헬스|탁구|족구|스케이트/.test(words))||
   (purpose==='walk'&&(p.kind==='park'||/산책|휴양|수련장/.test(words)))||
   (purpose==='kids'&&/아이|어린이|유아|육아|가족|돌봄|놀이|보육|키즈/.test(words))||
   (purpose==='services'&&p.kind!=='park')
  return matches&&(!search||`${p.name} ${p.tag} ${p.typeName} ${p.summary} ${p.address}`.includes(search))
 }),[allPlaces,purpose,search])
 const candidates=useMemo<Candidate[]>(()=>candidatePlaces.map(p=>{
  const c=v5Data.places.find(x=>x.place_id===p.id)!
  const distance=origin&&p.position?distanceMeters(origin.position,p.position):null
  return {id:p.id,name:p.name,position:p.position,distance,status:timeStatus(p.id,purpose,day,minute),inRange:distance===null||distance<=radius,scope:c.scope,quality:c.map_pin_status}
 }).sort((a,b)=>{const rank=(x:Candidate)=>x.status==='match'?0:x.status==='unknown'?1:x.status==='outside'?2:0;return Number(!a.inRange)-Number(!b.inRange)||rank(a)-rank(b)|| (a.distance??Infinity)-(b.distance??Infinity)}),[candidatePlaces,origin,radius,purpose,day,minute])
 const eligible=candidates.filter(c=>c.inRange)
 const visible=eligible.filter(c=>showTimeOutside||c.status!=='outside')
 const hiddenTime=eligible.filter(c=>c.status==='outside').length
 const outsideRange=candidates.filter(c=>!c.inRange)
 const filteredPlaces=visible.map(c=>allPlaces.find(x=>x.id===c.id)!)
 const anchors=useMemo(()=>allPlaces.filter(p=>p.position&&v5Data.places.find(c=>c.place_id===p.id)?.scope==='흥해읍').map(p=>({id:p.id,name:p.name,position:p.position!})),[allPlaces])
 const compareCandidates=useMemo(()=>allPlaces.filter(p=>comparison.includes(p.id)).map(p=>{
  const c=v5Data.places.find(x=>x.place_id===p.id)!
  const distance=origin&&p.position?distanceMeters(origin.position,p.position):null
  return {id:p.id,name:p.name,position:p.position,distance,status:timeStatus(p.id,purpose,day,minute),inRange:distance===null||distance<=radius,scope:c.scope,quality:c.map_pin_status}
 }),[allPlaces,comparison,origin,radius,purpose,day,minute])
 const compareRows=compareCandidates.flatMap(c=>relevantSchedules(c.id,purpose))
 function resetFinder(){setPurpose('all');setDay(2);setMinute(null);setOrigin(null);setRadius(2000);setPicking(false);setComparison([]);setShowTimeOutside(false);setSearch('');setSelectedId(null);setClusterItems([]);mapRef.current?.fitBounds(townBounds,{padding:[32,32]})}
 function choosePurpose(p:Purpose){setPurpose(p);setSelectedId(null);setSearch('');setComparison([]);setClusterItems([]);setShowTimeOutside(false)}
 function chooseOrigin(next:Origin|null){setOrigin(next);setPicking(false);setSelectedId(null);setClusterItems([]);setSheetOpen(true);if(!next)mapRef.current?.fitBounds(townBounds,{padding:[32,32]})}
 function toggleComparison(id:string){setComparison(prev=>prev.includes(id)?prev.filter(x=>x!==id):prev.length<3?[...prev,id]:prev)}
 const filteredDistricts=isPilot?districts.filter(d=>`${d.name} ${d.place} ${d.theme}`.includes(search)):[]
 const selectedPlace=theme==='now'?allPlaces.find(p=>p.id===selectedId):undefined
 const selectedProject=theme==='future'?districts.find(d=>'project:'+d.id===selectedId):undefined
 const mapData=useMemo<DataItem[]>(()=>{
  const current=theme==='now'?filteredPlaces.filter(p=>p.position):showCurrent?allPlaces.filter(p=>p.position&&p.kind==='park'):[]
  const next=theme==='future'?filteredDistricts.map(d=>{const a=projectLocation(d.id);return {id:'project:'+d.id,name:d.name+' 도시개발사업',kind:'project',position:a?.position??null,quality:a?.kind} as DataItem}).filter(x=>x.position):[]
  return [...current.map(x=>({id:x.id,name:x.name,kind:x.kind,position:x.position,quality:v5Data.places.find(p=>p.place_id===x.id)?.map_pin_status||'previous_data_unverified',time:theme==='now'?visible.find(c=>c.id===x.id)?.status:undefined,comparison:theme==='now'&&comparison.includes(x.id)})),...next]
 },[theme,filteredPlaces,filteredDistricts,showCurrent,visible,comparison])
 const grouped=useMemo(()=>{
  const g=new Map<string,DataItem[]>()
  mapData.forEach(p=>{if(!p.position)return;const key=p.position.map(a=>a.toFixed(4)).join('/');g.set(key,[...(g.get(key)??[]),p])})
  return [...g.values()]
 },[mapData])
 function changeTheme(next:Theme){setPicking(false);setV5Mode('map');restore();setView('explore');setTheme(next);setSelectedId(null);setClusterItems([]);setSearch('');setSheetOpen(true)}
 function changeView(next:'explore'|'plan'|'participate'){setPicking(false);if(view==='explore')restore();setView(next);setSelectedId(null);setClusterItems([])}
 function jumpToProject(id:string){setV5Mode('map');setTheme('future');setSearch('');setSelectedId('project:'+id);setSheetOpen(true);setView('explore')}
 function restore(){if(prevMap.current&&mapRef.current)mapRef.current.setView(prevMap.current.center,prevMap.current.zoom,{animate:false});prevMap.current=null}
 function back(){setSelectedId(null);setClusterItems([]);restore();setTimeout(()=>{if(listRef.current)listRef.current.scrollTop=listScroll.current},10)}
 function choose(id:string,pos:[number,number]|null){setClusterItems([]);if(!selectedId&&mapRef.current){prevMap.current={center:mapRef.current.getCenter(),zoom:mapRef.current.getZoom()};listScroll.current=listRef.current?.scrollTop??0}setSelectedId(id);setSheetOpen(true);if(pos&&mapRef.current)mapRef.current.setView(pos,Math.max(14,mapRef.current.getZoom()),{animate:false})}
 const focusMap=()=>{setSheetOpen(false);if(selectedPlace?.position&&mapRef.current)mapRef.current.setView(selectedPlace.position,15)}
 function focusProject(){const a=projectLocation(selectedProject?.id);if(a?.position&&mapRef.current){setSheetOpen(false);mapRef.current.setView(a.position,14,{animate:false})}}
 useEffect(()=>{if(selectedId===null&&listRef.current)listRef.current.scrollTop=listScroll.current},[selectedId])
 // Refit the future map after switching from a life-finder radius or changing search.
 useEffect(()=>{
  if(theme!=='future'||view!=='explore')return
  const frame=requestAnimationFrame(()=>{
   const map=mapRef.current
   if(!map)return
   map.invalidateSize()
   const active=selectedId?.startsWith('project:')?projectLocation(selectedId.slice(8)):undefined
   if(active){map.setView(active.position,14,{animate:false});return}
   const points=filteredDistricts.flatMap(d=>{const pos=projectLocation(d.id)?.position;return pos?[pos]:[]})
   if(showCurrent)points.push(...allPlaces.filter(p=>p.kind==='park'&&p.position).map(p=>p.position!))
   if(points.length)map.fitBounds(L.latLngBounds(points),{padding:[52,52],maxZoom:14,animate:false})
   else map.fitBounds(townBounds,{padding:[32,32],animate:false})
  })
  return ()=>cancelAnimationFrame(frame)
 },[theme,view,search,showCurrent,townBounds])
 const projectPinCount=mapData.filter(p=>p.kind==='project'&&p.quality!=='regional_reference').length
 const regionalPinCount=mapData.filter(p=>p.kind==='project'&&p.quality==='regional_reference').length
 const activeCount=theme==='now'?filteredPlaces.length:filteredDistricts.length
 return <main className="dn-app">
  <header className="dn-header"><a href="#" className="dn-brand"><span className="dn-brand-symbol"><Icon name="map" size={24}/></span><span>동네알기<small>KNOW YOUR NEIGHBORHOOD</small></span></a><div className="dn-header-center"><span className="dn-label">지금 보고 있는 동네</span><strong><Icon name="pin" size={17}/> 포항시 {town.gu} {town.name}</strong></div><nav className="dn-v4-topnav" aria-label="주요 서비스 메뉴"><button type="button" className={view==='explore'?'active':''} aria-current={view==='explore'?'page':undefined} onClick={()=>changeView('explore')}>동네 지도</button><button type="button" className={view==='plan'?'active':''} aria-current={view==='plan'?'page':undefined} onClick={()=>changeView('plan')}>도시계획·변화</button><button type="button" className={view==='participate'?'active':''} aria-current={view==='participate'?'page':undefined} onClick={()=>changeView('participate')}>주민 참여</button></nav><a className="dn-switch" href="#pohang"><Icon name="layers" size={18}/> 다른 동네 찾기</a></header>
  <div className="dn-page"><div className="dn-intro"><div><p className="dn-eyebrow"><span/> 주민의 일상과 도시의 미래를 잇는 동네 지도</p><h1>{view==='explore'?<>우리 동네, <em>무엇이 궁금하세요?</em></>:view==='plan'?<>우리 동네, <em>어떻게 달라질까요?</em></>:<>우리 동네, <em>함께 생각해요.</em></>}</h1></div><p>생활정보를 확인하고 도시의 변화를 이해하며,<br/>내가 바라는 점을 기록할 수 있어요.</p></div>
  {view==='explore'?<>
  <nav className="dn-tabs" aria-label="탐색 주제"><button type="button" className={'dn-tab dn-tab--now'+(theme==='now'?' is-active':'')} aria-pressed={theme==='now'} onClick={()=>changeTheme('now')}><span className="dn-tab-icon"><Icon name="leaf" size={24}/></span><span><strong>지금 뭐가 있지?</strong><small>시설 · 활동 · 이용정보</small></span><Icon name="arrow" size={19}/></button><button type="button" className={'dn-tab dn-tab--future'+(theme==='future'?' is-active':'')} aria-pressed={theme==='future'} onClick={()=>changeTheme('future')}><span className="dn-tab-icon"><Icon name="building" size={24}/></span><span><strong>앞으로 뭐가 생기지?</strong><small>개발사업 · 계획 · 변화</small></span><Icon name="arrow" size={19}/></button></nav>
  {theme==='now'&&<nav className="dn-v5-quicknav" aria-label="동네 생활 탐색 방식">
    <button type="button" className={v5Mode==='map'?'active':''} aria-pressed={v5Mode==='map'} onClick={()=>setV5Mode('map')}>🗺 생활지도</button>
    <button type="button" className={v5Mode==='places'?'active':''} aria-pressed={v5Mode==='places'} onClick={()=>setV5Mode('places')}>⌂ 장소·시설 비교</button>
    <button type="button" className={v5Mode==='benefits'?'active':''} aria-pressed={v5Mode==='benefits'} onClick={()=>setV5Mode('benefits')}>◇ 주민 혜택</button>
    <button type="button" className={v5Mode==='programs'?'active':''} aria-pressed={v5Mode==='programs'} onClick={()=>setV5Mode('programs')}>▦ 행사·프로그램</button>
  </nav>}
  {theme==='now' && v5Mode!=='map' ? <ResidentV5Views mode={v5Mode} onOpenPlace={id=>{const place=spots.find(x=>x.id===id);setV5Mode('map');setTheme('now');resetFinder();if(place)choose(id,place.position)}}/> :
  <>{theme==='now'&&isPilot&&<FinderControls purpose={purpose} choosePurpose={choosePurpose} day={day} setDay={d=>{setDay(d);setSelectedId(null);setClusterItems([])}} minute={minute} setMinute={m=>{setMinute(m);setSelectedId(null);setClusterItems([]);setShowTimeOutside(false)}} origin={origin} chooseOrigin={chooseOrigin} anchors={anchors} picking={picking} setPicking={v=>{setPicking(v);if(v){setSelectedId(null);setClusterItems([])}}} radius={radius} setRadius={r=>{setRadius(r);setSelectedId(null);setClusterItems([])}} reset={resetFinder} icon={name=><Icon name={name} size={15}/>}/>}
  <div className="dn-workspace"><section className="dn-map-card" aria-label={`${town.name} 지역 지도`}><div className={'dn-map-head'+(theme==='future'?' dn-map-head--future':'')}><div><span className="dn-overline">{theme==='now'?'OUR NEIGHBORHOOD':'NEIGHBORHOOD CHANGE'}</span><h2>{theme==='now'?'우리 동네 생활지도':'우리 동네 변화지도'}</h2><p>{theme==='now'?'선택한 생활조건에 따라 장소가 표시돼요.':'확인된 계획과 기존 장소의 관계를 살펴보세요.'}</p></div><span className="dn-map-count"><Icon name="pin" size={15}/>{theme==='future'?'사업 참고점 '+projectPinCount+' · 지역 참고점 '+regionalPinCount:mapData.filter(x=>x.position).length+'곳 지도 표시'}</span></div>
    <div className="dn-map-frame"><MapContainer center={[36.101,129.349]} zoom={12} bounds={townBounds} boundsOptions={{padding:[32,32]}} className="dn-map" scrollWheelZoom ref={mapRef} zoomControl={false}><TileLayer attribution='© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/><GeoJSON data={boundary} interactive={false} style={{color:'#2E7866',weight:2,fillColor:'#C5E9D8',fillOpacity:.06,dashArray:'5 7'}}/>{theme==='now'&&isPilot&&<OriginMap origin={origin} picking={picking} onPick={chooseOrigin} radius={radius}/>}{grouped.map(group=><Marker key={group[0]!.position!.join('_')} position={group[0]!.position!} title={group.map(g=>g.kind==='project'?g.name+' · '+(projectLocation(g.id.slice(8))?.label??'위치 미확인'):g.name).join(' / ')} icon={markerIcon(group[0]!.kind,group.some(g=>g.id===selectedId),group.length,group[0]!.quality,group.some(g=>g.time==='match')?'match':group.every(g=>g.time==='outside')?'outside':group.some(g=>g.time==='unknown')?'unknown':'any',group.some(g=>g.comparison))} eventHandlers={{click:()=>{if(picking&&theme==='now'){const item=group[0]!;chooseOrigin({position:item.position!,name:item.name,id:item.id});return}if(group.length===1){const item=group[0]!;choose(item.id,item.position)}else{setClusterItems(group);setSheetOpen(true);setSelectedId(null)}}}}><MarkerHoverTooltip name={group[0]!.name} category={markerCategory(group[0]!.kind==='project'?'project':v5Data.places.find(p=>p.place_id===group[0]!.id)?.category??group[0]!.kind,group[0]!.name)} distance={theme==='now'&&origin&&group.length===1?distanceMeters(origin.position,group[0]!.position!):undefined} status={theme==='now'&&minute!==null?group[0]!.time:undefined} outsideTown={theme==='now'&&v5Data.places.find(p=>p.place_id===group[0]!.id)?.scope!=='흥해읍'} approximate={group[0]!.quality==='previous_data_unverified'} note={group[0]!.kind==='project'?projectLocation(group[0]!.id.slice(8))?.label:undefined} groupNames={group.length>1?group.map(g=>g.name):undefined}/></Marker>)}</MapContainer>
      <div className="dn-map-floating"><span className="dn-map-floating-dot"/><span>{theme==='now'?(picking?'지도에서 기준 위치를 선택하세요':origin?`반경 ${radius>=1000?radius/1000+'km':radius+'m'} · 직선거리 / 출입구 아님`:'시설·공원 주소 대표점 및 등록 좌표 · 출입구 아님'):'사업 참고점·지역 참고점이며 실제 구역 경계 아님'}</span></div><div className="dn-map-controls"><button type="button" aria-label="지도 확대" onClick={()=>mapRef.current?.zoomIn()}>+</button><button type="button" aria-label="지도 축소" onClick={()=>mapRef.current?.zoomOut()}>−</button><button type="button" aria-label="동네 전체 보기" onClick={()=>{const map=mapRef.current;if(!map)return;const pts=theme==='future'?mapData.flatMap(p=>p.position?[p.position]:[]):[];map.fitBounds(pts.length?L.latLngBounds(pts):townBounds,{padding:[32,32],maxZoom:14})}}><Icon name="compass" size={18}/></button></div>
    </div><div className="dn-map-bottom"><div className="dn-map-legend"><span><i className="dn-dot dn-dot--park"/>공원·녹지</span><span><i className="dn-dot dn-dot--place"/>생활시설</span>{theme==='future'?<><span><i className="dn-dot dn-dot--project"/>사업 참고점</span><span><i className="dn-project-region-dot"/>점선: 기존·지역 참고점</span></>:<>{minute!==null&&<><span className="lf-map-legend"><i className="lf-legend-match"/>안내 시간 포함</span><span className="lf-map-legend"><i className="lf-legend-unknown"/>시간 미확인</span></>}{origin&&<span className="lf-map-legend"><i className="lf-legend-origin"/>출발 기준</span>}</>}</div>{theme==='future'?<label className="dn-map-compare"><input type="checkbox" checked={showCurrent} onChange={e=>setShowCurrent(e.target.checked)}/> 현재 공원도 함께 보기</label>:<small>위치 미확인 {filteredPlaces.filter(p=>!p.position).length}곳은 목록·주소 검색으로 안내{minute!==null&&<><br/>초록 테두리: 안내 시간 포함 · 점선: 시간 미확인</>}</small>}</div>
  </section>
  <aside className={'dn-panel'+(sheetOpen?' is-open':'')}><button className="dn-sheet-handle" type="button" onClick={()=>setSheetOpen(p=>!p)} aria-expanded={sheetOpen}><span/><span>{sheetOpen?'정보 접기':'목록 보기'} <Icon name="chevron" size={15}/></span></button>
    {selectedPlace?<AppSpotDetail place={selectedPlace} onBack={back} onShowMap={focusMap} candidate={candidates.find(c=>c.id===selectedPlace.id)??compareCandidates.find(c=>c.id===selectedPlace.id)} origin={origin} radius={radius} compared={comparison.includes(selectedPlace.id)} compareCount={comparison.length} onCompare={()=>toggleComparison(selectedPlace.id)}/>:selectedProject?<ProjectDetail project={selectedProject} onBack={back} onMap={focusProject}/>:<div className="dn-rail" ref={listRef}>
      <div className="dn-rail-heading"><div><span className="dn-overline">{theme==='now'?'EXPLORE THE NEIGHBORHOOD':'WHAT IS CHANGING?'}</span><h2>{theme==='now'?'조건에 맞는 장소를 찾아볼까요?':'우리 동네에 어떤 변화가?'}</h2><p>{theme==='now'?'가까운 곳과 방문시간을 살펴보고 후보를 비교해 보세요.':'계획 내용과 실제 개방 여부를 나눠서 확인해요.'}</p></div></div>
      {theme==='future'&&<button className="dn-v4-deeper-link" type="button" onClick={()=>changeView('plan')}><Icon name="layers" size={18}/> <span><strong>도시기본계획과 실제 변화 비교</strong><small>2030 계획 방향 · 변화 기록 · 인구계획 비교</small></span><Icon name="arrow" size={17}/></button>}
      {theme==='now'&&comparison.length>0&&<button type="button" className="lf-jump-compare" onClick={()=>document.querySelector('.lf-compare')?.scrollIntoView({behavior:'smooth',block:'start'})}>후보 {comparison.length}곳 비교 보기 ↓</button>}{theme==='now'&&isPilot&&<div className="lf-result-strip" role="status"><strong>목적에 맞는 장소 {candidates.length}곳</strong>{origin&&<span>· 거리 범위 내 위치 {eligible.filter(c=>c.distance!==null).length}곳</span>}{minute!==null&&<span>· 안내 시간 포함 {eligible.filter(c=>c.status==='match').length}곳 / 시간 미확인 {eligible.filter(c=>c.status==='unknown').length}곳</span>}{origin&&eligible.some(c=>c.distance===null)&&<span>· 거리 미확인 {eligible.filter(c=>c.distance===null).length}곳</span>}</div>}
      <label className="dn-search"><Icon name="search" size={19}/><input aria-label="장소·사업 검색" type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder={theme==='now'?'장소·활동을 검색해 보세요':'개발사업 이름을 검색해 보세요'}/></label>
      {theme==='now'&&purpose==='experience'&&<div className="dn-feature-note"><div className="dn-feature-note-icon"><Icon name="calendar" size={21}/></div><div><strong>행사 정보도 함께 찾을 수 있어요</strong><p>모집 중인지 확인된 행사만 그렇게 표시해요. 지역 공식 일정을 확인해 보세요.</p><a href="https://pohang.go.kr/phtour/wmap/festival/index.do?date_type=5&menu_idx=29" rel="noreferrer" target="_blank">포항시 공식 행사 일정 <Icon name="external" size={14}/></a></div></div>}
      {theme==='now'&&purpose==='benefits'&&<ResidentBenefitCards onChoosePlace={id=>{const place=spots.find(x=>x.id===id);if(place)choose(id,place.position)}}/>}
      {clusterItems.length>1&&<div className="dn-cluster-pick"><strong>같은 위치에 표시된 장소 {clusterItems.length}곳</strong><p>원하는 장소를 선택하세요.</p>{clusterItems.map(item=><button type="button" key={item.id} onClick={()=>choose(item.id,item.position)}>{item.name} <Icon name="arrow" size={15}/></button>)}</div>}
      <div className="dn-list-title"><h3>{theme==='now'?'탐색 결과':'주요 개발사업'}</h3><span>{activeCount}곳 · {theme==='now'?'선별된 대표 장소':'기존 고시자료 기준'}</span></div>
      {theme==='now'?<div className="dn-place-list">{hiddenTime>0&&<label className="lf-outside-list"><input type="checkbox" checked={showTimeOutside} onChange={e=>setShowTimeOutside(e.target.checked)}/> 확인된 운영시간 외 {hiddenTime}곳도 보기</label>}{filteredPlaces.map(place=>{const c=visible.find(x=>x.id===place.id)!;return <div key={place.id} className={'lf-place-wrap'+(c.status==='outside'?' lf-muted':'')}><button key={place.id} type="button" className="dn-place-card" onClick={()=>choose(place.id,place.position)}><PhotoTile place={place}/><span className="dn-place-card-info"><span className="dn-place-kind"><Icon name={kindIcon(place.kind)} size={14}/>{tagForSpot(place.kind)}</span><strong>{place.name}</strong><span className="dn-place-summary">{place.summary}</span><TimeBadge status={c.status}/>{origin&&<DistanceMark candidate={c} radius={radius}/>} {c.scope!=='흥해읍'&&<span className="lf-badge">흥해읍 외</span>}{(v5Data.benefits.some(b=>b.place_id===place.id)||v5Data.programs.some(e=>e.place_id===place.id))&&<span className="dn-v552-linked-badges">{v5Data.benefits.some(b=>b.place_id===place.id)&&<small>혜택 연결</small>}{v5Data.programs.some(e=>e.place_id===place.id)&&<small>프로그램 연결</small>}</span>}<span className="dn-place-foot"><Icon name="check" size={13}/>{place.dataLevel}</span></span><span className="dn-place-arrow"><Icon name="arrow" size={17}/></span></button><button type="button" className="lf-add" aria-pressed={comparison.includes(place.id)} disabled={!comparison.includes(place.id)&&comparison.length>=3} onClick={()=>toggleComparison(place.id)}>{comparison.includes(place.id)?'✓ 비교 선택됨 · 제외':'＋ 비교 추가'}</button></div>})}{outsideRange.length>0&&<details className="lf-outside-list"><summary>직선거리 범위 밖 {outsideRange.length}곳</summary>{outsideRange.map(c=><div key={c.id}>{c.name} · {formatDistance(c.distance!)}</div>)}</details>}{filteredPlaces.length===0&&<div className="dn-empty">이 조건에서 연결된 장소가 아직 없어요.<small>다른 목적을 선택하거나 검색어를 바꿔 보세요.</small></div>}</div>:<div className="dn-place-list dn-project-list">{filteredDistricts.map(project=><button type="button" key={project.id} className="dn-place-card dn-project-card" onClick={()=>{const x=projectLocation(project.id);choose('project:'+project.id,x?.position??null)}}><div className="dn-project-icon"><Icon name="building" size={25}/></div><span className="dn-place-card-info"><span className="dn-place-kind">개발사업 · 기록 확인</span><strong>{project.name} 도시개발사업</strong><span className="dn-place-summary">{project.place} 일원 · 시설별 개방일 미확인</span><span className="dn-place-foot"><Icon name="pin" size={13}/>{projectLocation(project.id)?.label??'지도 위치 미확인'}</span></span><span className="dn-place-arrow"><Icon name="arrow" size={17}/></span></button>)}{filteredDistricts.length===0&&<div className="dn-empty">이 조건에서 확인된 사업이 없어요.</div>}</div>}
      <div className="dn-rail-bottom"><Icon name="info" size={18}/><p>{theme==='now'?'지도 마커는 수집자료의 등록 좌표·건물 대표점·주소 대표점입니다. 입구 좌표가 아니며, 테두리 마커는 과거 위치 자료로 재검증이 필요해요.':'사업기간은 개별 시설 개방일과 달라요. 확인되지 않은 효과나 사업구역 경계는 표시하지 않아요.'}</p></div>
    </div>}
  </aside></div>{theme==='now'&&isPilot&&<ComparePanel candidates={compareCandidates} rows={compareRows} day={day} minute={minute} origin={origin} radius={radius} selected={comparison} choose={toggleComparison} onFocus={id=>{const place=allPlaces.find(p=>p.id===id);if(place){choose(id,place.position);document.querySelector('.dn-workspace')?.scrollIntoView({behavior:'smooth',block:'start'})}}}/>}</>}</>:view==='plan'?<ResidentDeepDive code={String(boundary.properties?.adm_cd??'37012110')} townName={town.name} onSelectProject={jumpToProject} onExplore={()=>{changeView('explore');changeTheme('future')}}/>:<ResidentParticipation code={String(boundary.properties?.adm_cd??'37012110')} townName={town.name}/>}<footer className="dn-footer"><span>동네알기 · 주민 질문 중심 시범 화면</span><span>공식자료와 개인 메모는 구분됩니다 · {attribution}</span></footer></div>
 </main>
}
