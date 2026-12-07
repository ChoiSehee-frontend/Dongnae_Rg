import { Tooltip } from 'react-leaflet'
import type { TimeStatus } from './lifeFinderModel'
import { formatDistance } from './lifeFinderModel'
import './marker-hover-tooltip.css'

/** Short category, not a raw data label or source description. */
export function markerCategory(category: string, name = ''): string {
 const value = category + ' ' + name
 if (category === 'project') return '개발계획'
 if (category === 'park') return '공원·녹지'
 if (/무인민원발급|발급기|주차장/.test(value)) return '생활편의'
 if (/복합생활|복합커뮤니티/.test(value)) return '복합생활시설'
 if (/아이누리|키즈카페|어린이집/.test(value)) return '육아·돌봄'
 if (/도서관/.test(value) || category === 'library') return '도서관'
 if (/박물관|민속/.test(value)) return '문화시설'
 if (/청춘센터|청년|창업/.test(value)) return '청년지원'
 if (/체육|수영|헬스/.test(value)) return '체육시설'
 if (/보건|의료|트라우마|노인|건강/.test(value) || category === 'health') return '건강·복지'
 if (/시장/.test(value) || category === 'market') return '시장·장보기'
 if (category === 'public' || /행정복지|민원/.test(value)) return '생활·공공시설'
 return '생활시설'
}
const shortStatus: Record<Exclude<TimeStatus, 'any'>, string> = {
 match: '선택 시간 포함',
 outside: '확인된 시간대 외',
 unknown: '운영시간 미확인',
}
type Props = {
 name: string
 category: string
 distance?: number
 status?: TimeStatus
 outsideTown?: boolean
 approximate?: boolean
 note?: string
 groupNames?: string[]
}

export function MarkerHoverTooltip({name,category,distance,status,outsideTown,approximate,note,groupNames}:Props) {
 const grouped = !!groupNames && groupNames.length > 1
 const hasTime = status && status !== 'any'
 return <Tooltip direction="top" offset={[0,-22]} opacity={1} className="dn-marker-hover-tooltip">
   <div className="dn-mht">
    <span className="dn-mht-category">{grouped?'인접 장소':category}{!grouped&&outsideTown&&<span className="dn-mht-area">흥해읍 외</span>}</span>
    <strong className="dn-mht-name">{grouped?`이 위치의 장소 ${groupNames.length}곳`:name}</strong>
    {grouped?<><div className="dn-mht-group">{groupNames.slice(0,3).map((n,i)=><span key={i}>{n}</span>)}{groupNames.length>3&&<span>외 {groupNames.length-3}곳</span>}</div><span className="dn-mht-hint">마커를 눌러 장소 선택</span></>:<>
      {(distance!==undefined||hasTime)&&<div className="dn-mht-facts">
       {distance!==undefined&&<div className="dn-mht-distance"><span>직선거리</span><b>{formatDistance(distance)}</b></div>}
       {hasTime&&<div className={'dn-mht-status dn-mht-status--'+status}><i aria-hidden="true"/><span>{shortStatus[status]}</span></div>}
      </div>}
      {approximate&&<span className="dn-mht-hint">위치 재확인 필요</span>}
      {note&&<span className="dn-mht-hint">{note}</span>}
    </>}
   </div>
 </Tooltip>
}
