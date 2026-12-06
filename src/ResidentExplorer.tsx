import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { GeoJSON, MapContainer, Marker, TileLayer, Tooltip } from 'react-leaflet'
import L from 'leaflet'
import type { Feature, MultiPolygon } from 'geojson'
import parks from './data/parks.json'
import heunghaePlan from './data/heunghae-plan-v13.json'
import projects from './data/projects.json'
import { life } from './TownWorkspace'
import { HeunghaeProjectDetail } from './HeunghaeProjectDetail'
import './resident.css'

type Topic = 'now' | 'future'
type Category = 'park' | 'facility' | 'parking' | 'welfare' | 'project'
type ResidentItem = {
  id: string
  title: string
  category: Category
  summary: string
  location: string
  position?: [number, number]
  usage: string
  basis: string
  details: [string, string][]
  sources: [string, string][]
  projectId?: string
}
type Props = {
  town: { id: string; name: string; gu: string }
  boundary: Feature<MultiPolygon>
  plans: Record<string, string>
  attribution: ReactNode
}

const filters: { id: Category; label: string }[] = [
  { id: 'park', label: '공원' },
  { id: 'facility', label: '생활시설' },
  { id: 'parking', label: '주차장' },
  { id: 'welfare', label: '복지·보건' },
]

function iconPath(category: Category): string {
  switch (category) {
    case 'park': return '<path d="M12 3 6 12h3l-3 5h12l-3-5h3L12 3Zm0 14v4"/>'
    case 'project': return '<rect x="5" y="9" width="6" height="12"/><rect x="13" y="4" width="6" height="17"/><path d="M3 21h18M7 12h2M15 8h2M15 12h2"/>'
    case 'parking': return '<path d="M7 20V4h6a5 5 0 0 1 0 10H7"/>'
    case 'welfare': return '<path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7V3Z"/>'
    case 'facility': return '<path d="M4 21h16M6 21V6l6-3 6 3v15M9 10h1M14 10h1M9 14h1M14 14h1M11 21v-4h2v4"/>'
  }
}

function CategoryIcon({ category }: { category: Category }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: iconPath(category) }} />
}

function isCoordinate(value: unknown): value is [number, number] {
  return Array.isArray(value) && value.length === 2 && value.every((number) => typeof number === 'number' && Number.isFinite(number))
}

function markerIcon(category: Category, selected = false, count = 0): L.DivIcon {
  const path = iconPath(category)
  const html = count > 1
    ? '<span class="resident-pin resident-pin--cluster" aria-hidden="true">' + count + '</span>'
    : '<span class="resident-pin resident-pin--' + category + (selected ? ' is-selected' : '') + '" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg></span>'
  return L.divIcon({ className: 'resident-leaflet-marker', html, iconSize: [44, 44], iconAnchor: [22, 22] })
}

function PrivateMemo({ id }: { id: string }) {
  const key = 'dongnae:personal-note:' + id
  const [value, setValue] = useState(() => {
    try { return localStorage.getItem(key) ?? '' } catch { return '' }
  })
  const [message, setMessage] = useState('')
  function edit(next: string) {
    setValue(next)
    try {
      localStorage.setItem(key, next)
      setMessage('이 브라우저에 자동 저장됐어요.')
    } catch {
      setMessage('자동 저장이 되지 않았어요. 브라우저 설정을 확인해 주세요.')
    }
  }
  return <section className="resident-memo" aria-label="개인 메모">
    <h3>이곳에 대한 내 생각</h3>
    <label htmlFor={'resident-note-' + id}>기억하고 싶은 점을 적어 보세요.</label>
    <textarea id={'resident-note-' + id} value={value} maxLength={600} onChange={(event) => edit(event.target.value)} rows={3} placeholder="예: 산책하기 좋은 곳인지 나중에 확인해 보기" />
    <p role="status">{message || '작성 중인 내용도 이 브라우저에만 저장돼요.'}</p>
    <small>개인 메모이며, 다른 주민에게 공개되거나 지자체에 제출되지 않아요.</small>
  </section>
}

export function ResidentExplorer({ town, boundary, plans, attribution }: Props) {
  const censusCode = String(boundary.properties?.adm_cd ?? '')
  const townBounds = useMemo(() => L.geoJSON(boundary).getBounds(), [boundary])
  const mapRef = useRef<L.Map | null>(null)
  const savedMap = useRef<{ center: L.LatLng; zoom: number } | null>(null)
  const listRef = useRef<HTMLDivElement | null>(null)
  const savedListScroll = useRef(0)
  const [topic, setTopic] = useState<Topic>('now')
  const [category, setCategory] = useState<Category>('park')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [compareParks, setCompareParks] = useState(false)
  const [clusterIds, setClusterIds] = useState<string[] | null>(null)
  const [panelOpen, setPanelOpen] = useState(false)

  const parkItems = useMemo<ResidentItem[]>(() => parks
    .filter((park) => park.adm_cd === censusCode)
    .map((park): ResidentItem => ({
      id: 'park:' + park.id,
      title: park.name,
      category: 'park',
      summary: park.kind + ' · 산책로·휴게시설 세부 정보는 추가 확인이 필요해요.',
      location: park.address,
      position: isCoordinate([park.lat, park.lng]) ? [park.lat, park.lng] as [number, number] : undefined,
      usage: '개방 시간, 출입구, 산책로 등은 현재 자료에 없어 확인이 필요해요.',
      basis: '공원 공공데이터 ' + park.date + ' 기준',
      details: [['시설 종류', park.kind], ['수록 면적', park.area_m2.toLocaleString('ko-KR') + '㎡'], ['공원 운영 여부', '현재 자료로는 확인되지 않음']],
      sources: [['전국도시공원정보표준데이터', 'https://www.data.go.kr/data/15012890/standard.do']],
    })), [censusCode])

  const currentItems = useMemo<ResidentItem[]>(() => {
    if (town.name !== '흥해읍') return parkItems
    const facilities: ResidentItem[] = life.filter((entry) => entry.group === 1 || entry.id === 'market').map((entry): ResidentItem => ({
      id: 'place:' + entry.id,
      title: entry.title,
      category: entry.id === 'bukgu-health' || entry.id === 'heunghae-culture' ? 'welfare' : 'facility',
      summary: entry.note,
      location: entry.rows.find(([label]) => label === '주소' || label === '위치' || label === '장소')?.[1] ?? entry.note,
      position: entry.pos,
      usage: entry.rows.find(([label]) => label === '운영 정보' || label === '당일 운영')?.[1] ?? '방문 전 운영시간과 이용조건을 확인해 주세요.',
      basis: '기존 공식 안내 자료 · 현재 운영 상태는 별도 확인',
      details: entry.rows,
      sources: entry.sources,
    }))
    return [...parkItems, ...facilities]
  }, [parkItems, town.name])

  const futureItems = useMemo<ResidentItem[]>(() => {
    if (town.name === '흥해읍') return heunghaePlan.projects.map((entry): ResidentItem => {
      const matched = projects.projects.find((project) => project.id === entry.id)
      const isGokgang = entry.id === 'gokgang'
      return {
        id: 'project:' + entry.id,
        projectId: entry.id,
        title: entry.name + ' 도시개발사업',
        category: 'project' as const,
        summary: isGokgang
          ? '어린이공원 4곳, 초등학교 부지 1곳, 도로 32개 노선 등이 계획돼 있어요.'
          : entry.theme + '에 관한 과거 도시기본계획 수록 사업이에요. 시설별 계획은 추가 확인이 필요해요.',
        location: entry.place + ' 일원',
        position: isCoordinate(matched?.position) ? matched.position : undefined,
        usage: isGokgang
          ? '시설별 개방일은 미확인. 고시상 사업기간 종료 예정일은 2027.12.31이에요. 개방일과는 달라요.'
          : '시설별 개방일 및 현재 공사 단계는 확인이 필요해요.',
        basis: isGokgang ? '2024·2026년 변경 고시 기준' : '2030 포항 도시기본계획 당시 자료' + (entry.notice ? ' · ' + entry.notice.date + ' 고시 기록' : ''),
        details: [
          ['계획서 당시 면적', entry.planArea.toLocaleString('ko-KR') + '㎡'],
          ['계획서 당시 사업기간', entry.planPeriod],
          ['현재 공사·준공 단계', '후속 공식자료로 별도 확인 필요'],
          ['개별 시설 개방일', '확인되지 않음'],
          ['지도 위치', isGokgang ? '곡강리 대표지점 · 실제 사업구역 경계 아님' : '검증된 위치 좌표 미확보'],
        ],
        sources: entry.notice ? [[entry.notice.number + ' · ' + entry.notice.title, entry.notice.url]] : [],
      }
    })
    return projects.projects.filter((project) => plans[project.id] === town.name).map((project): ResidentItem => ({
      id: 'project:' + project.id,
      projectId: project.id,
      title: project.name,
      category: 'project',
      summary: project.summary,
      location: town.name + ' 관련 사업 (정확한 사업구역 별도 확인)',
      position: isCoordinate(project.position) ? project.position : undefined,
      usage: '시설별 개방일은 확인되지 않았어요.',
      basis: project.source + ' 고시 기록',
      details: [['공사·준공 단계', '별도 확인 필요'], ['개별 시설 개방일', '확인되지 않음']],
      sources: [[project.source + ' 공식자료', project.url]],
    }))
  }, [plans, town.name])

  const visibleItems = useMemo(() => topic === 'now'
    ? currentItems.filter((item) => item.category === category)
    : futureItems, [topic, category, currentItems, futureItems])
  const allItems = useMemo(() => [...currentItems, ...futureItems], [currentItems, futureItems])
  const selected = allItems.find((item) => item.id === selectedId) ?? null

  const mapItems = useMemo(() => {
    if (topic === 'future' && compareParks) return [...futureItems, ...parkItems]
    return visibleItems
  }, [topic, compareParks, futureItems, parkItems, visibleItems])
  const markerGroups = useMemo(() => {
    const groups = new Map<string, ResidentItem[]>()
    mapItems.forEach((item) => {
      if (!item.position) return
      const key = item.position.map((value) => value.toFixed(5)).join(',')
      groups.set(key, [...(groups.get(key) ?? []), item])
    })
    return [...groups.entries()].map(([key, items]) => ({ key, position: items[0]!.position!, items }))
  }, [mapItems])

  useEffect(() => {
    if (!selectedId && listRef.current) listRef.current.scrollTop = savedListScroll.current
  }, [selectedId, topic, category])

  function restoreMap() {
    const previous = savedMap.current
    if (previous && mapRef.current) mapRef.current.setView(previous.center, previous.zoom, { animate: false })
    savedMap.current = null
  }
  function clearSelection() {
    restoreMap()
    setSelectedId(null)
    setClusterIds(null)
    setPanelOpen(true)
  }
  function chooseItem(item: ResidentItem) {
    if (selectedId === null && mapRef.current) {
      savedMap.current = { center: mapRef.current.getCenter(), zoom: mapRef.current.getZoom() }
      savedListScroll.current = listRef.current?.scrollTop ?? 0
    }
    setSelectedId(item.id)
    setClusterIds(null)
    setPanelOpen(true)
    const map = mapRef.current
    if (item.position && map) map.setView(item.position, Math.max(map.getZoom(), 14), { animate: false })
  }
  function chooseTopic(next: Topic) {
    restoreMap()
    setTopic(next)
    setSelectedId(null)
    setClusterIds(null)
    savedListScroll.current = 0
    setPanelOpen(true)
  }
  function chooseCategory(next: Category) {
    restoreMap()
    setCategory(next)
    setSelectedId(null)
    setClusterIds(null)
    savedListScroll.current = 0
    setPanelOpen(true)
  }

  return <main className="resident-board">
    <header className="resident-header">
      <a className="resident-brand" href="#" aria-label="동네알기 첫 화면">⌂ <strong>동네알기</strong></a>
      <div className="resident-location"><span aria-hidden="true">⌖</span><strong>포항시 {town.gu} {town.name}</strong></div>
      <a className="resident-change-town" href="#pohang">다른 동네 찾기</a>
    </header>
    <nav className="resident-topics" aria-label="살펴볼 주제">
      <button type="button" className={topic === 'now' ? 'resident-topic is-active' : 'resident-topic'} aria-pressed={topic === 'now'} onClick={() => chooseTopic('now')}>
        <strong>지금 뭐가 있지?</strong><span>공원·생활시설 찾기</span>
      </button>
      <button type="button" className={topic === 'future' ? 'resident-topic is-active' : 'resident-topic'} aria-pressed={topic === 'future'} onClick={() => chooseTopic('future')}>
        <strong>앞으로 뭐가 생기지?</strong><span>개발사업·계획 살펴보기</span>
      </button>
    </nav>
    <div className="resident-filters" aria-label="정보 종류 선택">
      {topic === 'now' ? filters.map((filter) => <button key={filter.id} type="button" aria-pressed={category === filter.id} className={category === filter.id ? 'resident-filter is-active' : 'resident-filter'} onClick={() => chooseCategory(filter.id)}>
        <CategoryIcon category={filter.id} /> {filter.label}
      </button>) : <>
        <span className="resident-filter is-active" aria-current="true"><CategoryIcon category="project" /> 개발사업</span>
        <label className="resident-compare"><input type="checkbox" checked={compareParks} onChange={(event) => setCompareParks(event.target.checked)} /> 현재 공원도 함께 보기</label>
      </>}
    </div>
    <section className="resident-stage" aria-label={town.name + ' 지도와 장소 정보'}>
      <div className="resident-map-wrap">
        <MapContainer ref={mapRef} bounds={townBounds} boundsOptions={{ padding: [24, 24] }} className="resident-map" scrollWheelZoom={true}>
          <TileLayer attribution='© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <GeoJSON data={boundary} interactive={false} style={{ color: '#226A45', weight: 2, fillColor: '#EAF4EE', fillOpacity: .06, dashArray: '5 5' }} />
          {markerGroups.map((group) => <Marker key={group.key} position={group.position} icon={markerIcon(group.items[0]!.category, group.items.some((item) => item.id === selectedId), group.items.length)} eventHandlers={{ click: () => {
            if (group.items.length === 1) chooseItem(group.items[0]!)
            else { clearSelection(); setClusterIds(group.items.map((item) => item.id)) }
          } }}>
            <Tooltip>{group.items.length > 1 ? '겹친 장소 ' + group.items.length + '곳 · 눌러서 선택' : group.items[0]!.title}</Tooltip>
          </Marker>)}
        </MapContainer>
        <div className="resident-map-note">{topic === 'now' ? '선택한 시설이 지도에 표시돼요.' : '위치가 확인된 사업만 표시돼요. 표시점은 사업 경계가 아닐 수 있어요.'}</div>
        <div className="resident-map-legend"><span className="resident-key resident-key--current">● 현재 시설</span><span className="resident-key resident-key--plan">◆ 개발계획</span><span>위치 미확인 항목은 목록에서 확인</span></div>
      </div>
      <aside className={panelOpen ? 'resident-panel is-open' : 'resident-panel is-collapsed'} aria-label="장소 목록 또는 상세정보">
        <button type="button" className="resident-panel-toggle" onClick={() => setPanelOpen((value) => !value)} aria-expanded={panelOpen}>
          {panelOpen ? '정보 접기' : '장소 목록 보기'} <span aria-hidden="true">{panelOpen ? '⌄' : '⌃'}</span>
        </button>
        <div className="resident-panel-content">
          {selected ? <div className="resident-detail">
            <button className="resident-back" type="button" onClick={clearSelection}>← {topic === 'now' ? '시설 목록' : '개발사업 목록'}으로</button>
            <div className="resident-detail-head"><small>{selected.category === 'project' ? '◇ 계획 자료 · 현재 진행 단계 확인 필요' : '○ 시설 정보 · 현재 운영 여부 확인 필요'}</small><h2>{selected.title}</h2><p className="resident-basis">{selected.basis}</p></div>
            <div className="resident-answer"><h3>{selected.category === 'project' ? '무엇이 생길 계획인가요?' : '어떤 곳인가요?'}</h3><p>{selected.summary}</p></div>
            <div className="resident-answer"><h3>{selected.category === 'project' ? '언제 이용할 수 있나요?' : '어디에 있나요?'}</h3><p>{selected.category === 'project' ? selected.usage : selected.location}</p></div>
            <div className="resident-answer"><h3>{selected.category === 'project' ? '우리 생활과 어떤 관계가 있나요?' : '이용에 필요한 정보는?'}</h3><p>{selected.category === 'project' ? '주거·공원·도로 등 계획이 주변 생활과 연결될 수 있어요. 실제 편익이나 교통 영향은 확인된 근거가 없어 단정할 수 없어요.' : selected.usage}</p></div>
            <details className="resident-more"><summary>자세한 내용과 공식 자료</summary>
              {selected.projectId && town.name === '흥해읍' ? <HeunghaeProjectDetail projectId={selected.projectId} /> : <dl>{selected.details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
              {selected.sources.length > 0 && <ul>{selected.sources.map(([label, url]) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{label} ↗</a></li>)}</ul>}
              {selected.sources.length === 0 && <p>연결된 개별 공식자료는 추가 확인이 필요해요.</p>}
              {attribution}
            </details>
            <PrivateMemo key={selected.id} id={town.id + ':' + selected.id} />
          </div> : <div className="resident-list-view">
            <div className="resident-list-heading"><h2>{topic === 'future' ? '개발사업' : filters.find((filter) => filter.id === category)?.label} 목록 <span>({visibleItems.length}곳)</span></h2><small>이름순 · 위치 미확인 항목 포함</small></div>
            {clusterIds && <div className="resident-cluster-list"><strong>같은 위치에 표시된 장소 {clusterIds.length}곳</strong>{clusterIds.map((id) => { const entry = allItems.find((item) => item.id === id); return entry ? <button type="button" key={id} onClick={() => chooseItem(entry)}>{entry.title} →</button> : null })}</div>}
            {visibleItems.length > 0 ? <div className="resident-items" ref={listRef}>
              {[...visibleItems].sort((a, b) => a.title.localeCompare(b.title, 'ko')).map((item) => <button type="button" key={item.id} onClick={() => chooseItem(item)} className="resident-list-item">
                <span className={'resident-list-icon resident-list-icon--' + item.category} aria-hidden="true"><CategoryIcon category={item.category} /></span>
                <span className="resident-list-copy"><strong>{item.title}</strong><small>{item.position ? (item.category === 'project' ? '대표지점 표시 · 사업구역 아님' : '지도에 위치 표시') : '지도 위치 확인 필요'} · {item.category === 'project' ? '개방일 미확인' : '운영 정보 확인 필요'}</small></span>
                <span className="resident-item-arrow" aria-hidden="true">›</span>
              </button>)}
            </div> : <div className="resident-empty"><strong>현재 연결된 정보가 없어요.</strong><p>이 동네의 해당 자료는 아직 확보하지 못했어요. 다른 종류를 선택해 보세요.</p></div>}
            <p className="resident-list-footnote">자료에 없다는 이유로 실제 시설이 없거나 이용할 수 없다는 뜻은 아니에요.</p>
          </div>}
        </div>
      </aside>
    </section>
    <footer className="resident-footer">현재 이용 가능한 시설과 계획된 시설은 서로 다른 정보예요. 자료 기준일과 이용 상태를 함께 확인해 주세요.</footer>
  </main>
}
