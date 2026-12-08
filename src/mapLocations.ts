/** Map coordinates are reference points, never verified entrances or full facility geometry. */
export type Locatable = { latitude?:number|null;longitude?:number|null;map_pin_status?:string }
export function mapPinAvailable(p:Locatable|undefined):boolean {
 return !!p && p.map_pin_status!=='not_located' && typeof p.latitude==='number' && Number.isFinite(p.latitude)
    && typeof p.longitude==='number' && Number.isFinite(p.longitude)
    && p.latitude>35 && p.latitude<37 && p.longitude>128 && p.longitude<131
}
export function mapPinTone(p:Locatable|undefined):'mapped'|'address'|'legacy'|'unmapped' {
 if(!mapPinAvailable(p))return 'unmapped'
 if(p?.map_pin_status==='previous_data_unverified')return 'legacy'
 if(p?.map_pin_status==='address_reference')return 'address'
 return 'mapped'
}
export function mapPinLabel(p:Locatable|undefined):string {
 if(!mapPinAvailable(p))return '지도 좌표 미확인 · 주소로 검색'
 switch(p?.map_pin_status){
  case 'building_centroid':return 'OSM 건물 대표점 · 출입구 아님'
  case 'address_reference':return '주소 대표점 · 출입구/세부 시설 위치 미확인'
  case 'public_dataset_point':return '공공데이터 등록 좌표 · 출입구 아님'
  case 'previous_data_unverified':return '기존 자료의 참고 좌표 · 위치 재확인 필요'
  default:return '위치 자료 · 출입구 미확인'
 }
}
export function mapSearchUrl(address:string):string {
 return 'https://map.kakao.com/link/search/'+encodeURIComponent(address)
}
