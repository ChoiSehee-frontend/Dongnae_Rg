import {useState} from 'react'
import type {ReactNode} from 'react'
import {HeunghaePlan,HeunghaeChanges} from './GokgangStudy'
import {TownData} from './TownData'
import {Feedback} from './Feedback'
import benefits from './data/resident-benefits-v4.json'
import {ChangeAtlas} from './ChangeAtlas'

export type DeepDiveSection='plan'|'changes'|'stats'

export function ResidentDeepDive({code,townName,onSelectProject,onExplore}:{code:string;townName:string;onSelectProject:(id:string)=>void;onExplore:()=>void}){
 const [section,setSection]=useState<DeepDiveSection>('plan')
 return <section className="dn-v4-full" aria-labelledby="dn-v4-plan-title">
  <div className="dn-v4-hero dn-v4-hero--plan"><div><span className="dn-v4-eyebrow">URBAN PLANNING & CHANGE</span><h2 id="dn-v4-plan-title">우리 동네의 계획과 변화</h2><p>{townName}에 관해 도시기본계획에서 어떤 미래를 그렸는지, 확인된 변화는 무엇인지 함께 살펴봐요.</p></div><button type="button" onClick={onExplore}>변화지도에서 보기 ↗</button></div>
  <div className="dn-v4-plan-disclaimer"><strong>자료 읽는 방법</strong><p>2018년 수립된 「2030 포항 도시기본계획」은 미래 방향을 제시하는 계획이에요. 실적이나 실제 개방일과 같지 않아요. 2040 계획은 수립 추진 단계여서 기존 계획을 대체하는 확정 자료처럼 표시하지 않아요. <a href="https://council.pohang.go.kr/mnts/cnts/mnt/mntsViewer.php?schSn=6112" target="_blank" rel="noreferrer">포항시의회 2026.10.23 관련 기록 ↗</a></p></div>
  <div className="dn-v4-subnav" role="group" aria-label="계획과 변화 상세 항목">
   <button type="button" aria-pressed={section==='plan'} className={section==='plan'?'active':''} onClick={()=>setSection('plan')}>도시기본계획의 방향</button>
   <button type="button" aria-pressed={section==='changes'} className={section==='changes'?'active':''} onClick={()=>setSection('changes')}>계획과 실제 변화</button>
   <button type="button" aria-pressed={section==='stats'} className={section==='stats'?'active':''} onClick={()=>setSection('stats')}>우리 동네 현황 비교</button>
  </div>
  <div className="dn-v4-deep-content">
   {section==='plan'&&<HeunghaePlan onSelect={onSelectProject}/>}
   {section==='changes'&&<><div className="dn-v4-metric-caution"><strong>‘달성도’는 어떻게 읽어야 하나요?</strong><p>계획 인구와 관측 인구의 단순 비율은 공식 계획 달성률이 아니에요. 사업 인가 기록은 준공이나 시설 개방을 뜻하지 않아요. 자료의 기준 연도와 공간 범위를 확인해 주세요.</p></div><ChangeAtlas/><details className="dn-v4-legacy-analysis"><summary>추가 분석 · 흥해읍 인구와 기존 사업 기록</summary><HeunghaeChanges onSelect={onSelectProject}/></details></>}
   {section==='stats'&&<TownData code={code}/>}
  </div>
 </section>
}

export function ResidentParticipation({code,townName}:{code:string;townName:string}){
 return <section className="dn-v4-full dn-v4-participation" aria-labelledby="dn-v4-voice-title">
  <div className="dn-v4-hero dn-v4-hero--participation"><div><span className="dn-v4-eyebrow">NEIGHBORHOOD VOICE</span><h2 id="dn-v4-voice-title">우리 동네에 대한 내 생각</h2><p>시설을 이용한 경험과 바라는 변화를 직접 정리해 보세요.</p></div></div>
  <div className="dn-v4-participation-grid">
   <div className="dn-v4-voice-main"><h3>의견·경험 작성하기</h3><p className="dn-v4-soft">예를 들어, 공원에 쉼터가 부족했던 경험이나 개발사업에 바라는 시설을 적어볼 수 있어요.</p><Feedback id={'town:'+code} townName={townName}/></div>
   <aside className="dn-v4-voice-aside"><h3>주민의 질문에서 시작했어요</h3><p>현재 탐색 화면은 소수의 주민 심층 인터뷰에서 반복적으로 나온 요구를 반영했어요.</p><ul><li>동네 시설에서 실제로 무엇을 할 수 있나요?</li><li>나는 어떤 프로그램과 혜택을 누릴 수 있나요?</li><li>개발사업 이후 무엇이 달라지나요?</li></ul><p className="dn-v4-source-note">인터뷰 의견은 정성적 참고자료이며 전체 주민의 대표 의견이나 공개 리뷰가 아니에요.</p><div className="dn-v4-privacy"><strong>개인 메모 시범 기능</strong><p>이 화면의 내용은 현재 브라우저에만 저장돼요. 다른 주민과 공유되거나 지자체에 제출되지 않아요. 공개 참여게시판은 별도 서버와 동의 절차가 필요해 아직 구현하지 않았어요.</p></div></aside>
  </div>
 </section>
}

type Benefit=typeof benefits[number]
export function ResidentBenefitCards({placeId,onChoosePlace}:{placeId?:string;onChoosePlace?:(id:string)=>void}){
 const list=benefits.filter(p=>!placeId||p.placeId===placeId)
 if(!list.length)return null
 return <section className={'dn-v4-benefits'+(placeId?' dn-v4-benefits--detail':'')} aria-label="확인된 주민 혜택과 이용조건">
  <div className="dn-v4-benefit-head"><strong>{placeId?'이 시설에서 누릴 수 있는 이용·감면 정보':'내가 이용할 수 있는 혜택'}</strong><span>공식 안내 확인 · 2026.12.04</span></div>
  {list.map(b=><BenefitCard key={b.id} item={b} onChoosePlace={onChoosePlace}/>)}
 </section>
}
function BenefitCard({item,onChoosePlace}:{item:Benefit;onChoosePlace?:(id:string)=>void}){
 const [expanded,setExpanded]=useState(false)
 return <article className="dn-v4-benefit-card"><div className="dn-v4-benefit-title"><span>{item.scope} · {item.kind}</span><strong>{item.title}</strong></div><p className="dn-v4-benefit-summary">{item.summary}</p>
  <dl><dt>누가?</dt><dd>{item.target}</dd><dt>어떤 혜택?</dt><dd>{item.benefit}</dd></dl>
  <button className="dn-v4-benefit-expand" type="button" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?'신청·이용 안내 접기':'이용·신청 방법 자세히 보기'} <span aria-hidden="true">{expanded?'−':'+'}</span></button>
  {expanded&&<div className="dn-v4-benefit-extra"><p>{item.how}</p><p>{item.caution}</p></div>}
  <div className="dn-v4-benefit-actions">{item.placeId&&onChoosePlace&&<button type="button" onClick={()=>onChoosePlace(item.placeId!)}>연결된 시설 보기</button>}<a href={item.source} target="_blank" rel="noreferrer">공식 안내 확인 ↗</a></div>
 </article>
}

export function DeepDiveSectionWrap({children}:{children:ReactNode}){return <div className="dn-v4-section-wrap">{children}</div>}
