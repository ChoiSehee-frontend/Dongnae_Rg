import { useEffect, useMemo, useState } from 'react'
import { ProjectStory } from './ProjectStory'
import { TownHome, towns } from './Towns'
import projects from './data/projects.json'
import './resident.css'

// The resident-centered explorer is the first screen, not a secondary page.
// Keep existing shareable #town/... and #project/... URLs working.
const pilotTown = towns.find((town) => town.name === '흥해읍')

function TownChooser() {
  const [query, setQuery] = useState('')
  const matches = useMemo(() => {
    const keyword = query.trim().toLocaleLowerCase('ko-KR')
    return towns.filter((town) => (town.name + ' ' + town.gu).toLocaleLowerCase('ko-KR').includes(keyword))
  }, [query])

  return <main className="resident-town-chooser">
    <header className="resident-chooser-header">
      <a href="#" className="resident-chooser-brand" aria-label="동네알기 첫 화면">⌂ <strong>동네알기</strong></a>
      {pilotTown && <a href={'#town/' + pilotTown.id} className="resident-chooser-return">흥해읍 지도로 돌아가기</a>}
    </header>
    <section className="resident-chooser-content">
      <p className="resident-chooser-eyebrow">동네 선택</p>
      <h1>어느 동네를 살펴볼까요?</h1>
      <p className="resident-chooser-lead">동네를 선택하면 생활시설과 앞으로의 변화를 같은 지도에서 볼 수 있어요.</p>
      <label className="resident-chooser-search" htmlFor="resident-town-search">
        동네 이름 검색
        <input id="resident-town-search" autoComplete="off" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="예: 흥해읍, 장량동" />
      </label>
      {pilotTown && <section className="resident-chooser-feature">
        <div><small>자세한 자료가 준비된 시범 지역</small><h2>포항시 북구 흥해읍</h2><p>공원·생활시설과 주요 개발지구 5곳을 살펴볼 수 있어요.</p></div>
        <a href={'#town/' + pilotTown.id}>흥해읍 살펴보기 →</a>
      </section>}
      <h2 className="resident-chooser-section-title">포항시 읍·면·동</h2>
      <div className="resident-chooser-groups">
        {(['북구', '남구'] as const).map((gu) => {
          const list = matches.filter((town) => town.gu === gu)
          return list.length > 0 ? <section className="resident-chooser-group" key={gu}>
            <h3>{gu} <span>{list.length}곳</span></h3>
            <div className="resident-chooser-towns">{list.map((town) => <a key={town.id} href={'#town/' + town.id}>{town.name}<span aria-hidden="true">→</span></a>)}</div>
          </section> : null
        })}
        {matches.length === 0 && <div className="resident-chooser-empty" role="status">일치하는 동네가 없어요. 읍·면·동 이름으로 다시 검색해 주세요.</div>}
      </div>
      <p className="resident-chooser-note">현재는 포항시 시범 서비스예요. 동네에 따라 제공되는 생활정보의 범위가 다를 수 있어요.</p>
    </section>
  </main>
}

function App() {
  const [hash, setHash] = useState(() => window.location.hash)
  useEffect(() => {
    const onHashChange = () => setHash(window.location.hash)
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  if (hash === '#pohang' || hash === '#towns' || hash === '#choose') return <TownChooser />

  const projectId = hash.match(/^#project\/([^/]+)$/)?.[1]
  if (projectId) {
    const project = projects.projects.find((entry) => entry.id === projectId)
    if (project) return <ProjectStory project={project} />
  }

  const townId = hash.match(/^#town\/([^/]+)$/)?.[1] ?? pilotTown?.id
  if (townId && towns.some((town) => town.id === townId)) return <TownHome key={townId} id={townId} />

  return <TownChooser />
}

export default App
