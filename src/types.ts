export type PhotoItem = {
  id: string
  title: string
  src: string
}

export type ProvincePreset = {
  id: string
  name: string
  x: number
  y: number
}

export type CityEntry = {
  id: string
  name: string
  provinceId: string
  region: string
  x: number
  y: number
  photos: PhotoItem[]
}
