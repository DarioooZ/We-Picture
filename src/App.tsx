import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import { initialCities } from './data/initialCities'
import { provincePresets } from './data/provincePresets'
import type { CityEntry, PhotoItem } from './types'

function pointInTriangle(
  point: { x: number; y: number },
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number },
) {
  const area = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y)

  const alpha =
    ((b.y - c.y) * (point.x - c.x) + (c.x - b.x) * (point.y - c.y)) / area
  const beta =
    ((c.y - a.y) * (point.x - c.x) + (a.x - c.x) * (point.y - c.y)) / area
  const gamma = 1 - alpha - beta

  return alpha >= 0 && beta >= 0 && gamma >= 0
}

function normalizeCityName(name: string) {
  return name.replace(/\s*\d+$/, '').trim()
}

function getNodeLabel(cities: CityEntry[]) {
  if (cities.length === 1) {
    return cities[0].name
  }

  const normalizedNames = Array.from(new Set(cities.map((city) => normalizeCityName(city.name))))

  if (normalizedNames.length === 1) {
    return normalizedNames[0]
  }

  return `${cities.length}`
}

function App() {
  const [cities, setCities] = useState<CityEntry[]>(initialCities)
  const [hoveredNodeKey, setHoveredNodeKey] = useState<string | null>(null)
  const [activeCityId, setActiveCityId] = useState<string | null>(null)
  const [activePhoto, setActivePhoto] = useState<PhotoItem | null>(null)
  const [isPanelOpen, setIsPanelOpen] = useState(false)
  const [selectedProvinceId, setSelectedProvinceId] = useState(provincePresets[0]?.id ?? '')
  const [customCityName, setCustomCityName] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [mapDrift, setMapDrift] = useState({ x: 0, y: 0 })
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const clusterRefs = useRef(new Map<string, HTMLDivElement>())
  const previewCardRef = useRef<HTMLDivElement | null>(null)
  const sessionBlobUrlsRef = useRef(new Set<string>())

  const activeCity = cities.find((city) => city.id === activeCityId) ?? null
  const nodeGroups = useMemo(() => {
    const groups = new Map<string, { key: string; x: number; y: number; cities: CityEntry[] }>()

    cities.forEach((city) => {
      const key = `${city.x.toFixed(2)}:${city.y.toFixed(2)}`
      const existing = groups.get(key)

      if (existing) {
        existing.cities.push(city)
        return
      }

      groups.set(key, {
        key,
        x: city.x,
        y: city.y,
        cities: [city],
      })
    })

    return Array.from(groups.values())
  }, [cities])

  const hoveredNode = nodeGroups.find((node) => node.key === hoveredNodeKey) ?? null
  const isMapPinned = Boolean((hoveredNode && !activeCity) || activeCity)
  const effectiveMapDrift = isMapPinned ? { x: 0, y: 0 } : mapDrift
  const selectedProvince =
    provincePresets.find((province) => province.id === selectedProvinceId) ?? provincePresets[0]

  const activeTransform = useMemo(() => {
    if (!activeCity) {
      return 'translate3d(0, 0, 0) scale(1)'
    }

    const moveX = 50 - activeCity.x
    const moveY = 45 - activeCity.y

    return `translate3d(${moveX}%, ${moveY}%, 0) scale(1.82)`
  }, [activeCity])

  useEffect(() => {
    if (!notice) {
      return undefined
    }

    const timeout = window.setTimeout(() => setNotice(null), 3600)
    return () => window.clearTimeout(timeout)
  }, [notice])

  useEffect(() => {
    const sessionBlobUrls = sessionBlobUrlsRef.current

    return () => {
      sessionBlobUrls.forEach((url) => URL.revokeObjectURL(url))
      sessionBlobUrls.clear()
    }
  }, [])

  useEffect(() => {
    if (!hoveredNodeKey || activeCity) {
      return undefined
    }

    const handleWindowMouseMove = (event: MouseEvent) => {
      const clusterEl = clusterRefs.current.get(hoveredNodeKey)
      const previewEl = previewCardRef.current
      const target = event.target as Node | null

      if (!clusterEl || !previewEl) {
        setHoveredNodeKey(null)
        return
      }

      if (clusterEl.contains(target) || previewEl.contains(target)) {
        return
      }

      const clusterRect = clusterEl.getBoundingClientRect()
      const previewRect = previewEl.getBoundingClientRect()
      const anchor = {
        x: clusterRect.left + clusterRect.width / 2,
        y: clusterRect.top + clusterRect.height / 2,
      }

      const useLeftEdge = previewRect.left >= anchor.x
      const edgeTop = {
        x: useLeftEdge ? previewRect.left : previewRect.right,
        y: previewRect.top - 8,
      }
      const edgeBottom = {
        x: useLeftEdge ? previewRect.left : previewRect.right,
        y: previewRect.bottom + 8,
      }

      if (
        pointInTriangle(
          { x: event.clientX, y: event.clientY },
          anchor,
          edgeTop,
          edgeBottom,
        )
      ) {
        return
      }

      setHoveredNodeKey(null)
    }

    window.addEventListener('mousemove', handleWindowMouseMove)
    return () => window.removeEventListener('mousemove', handleWindowMouseMove)
  }, [activeCity, hoveredNodeKey])

  const handlePointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (isMapPinned || event.pointerType === 'touch') {
      return
    }

    const bounds = event.currentTarget.getBoundingClientRect()
    const offsetXRatio = (event.clientX - bounds.left) / bounds.width - 0.5
    const offsetYRatio = (event.clientY - bounds.top) / bounds.height - 0.5

    setMapDrift({
      x: offsetXRatio * -32,
      y: offsetYRatio * -22,
    })
  }

  const handlePointerLeave = () => {
    setMapDrift({ x: 0, y: 0 })
  }

  const handleFilesSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    const trimmedCityName = customCityName.trim()

    if (!selectedProvince || !trimmedCityName || files.length === 0) {
      setNotice('请选择省份、输入城市名后再上传照片。')
      event.target.value = ''
      return
    }

    const newPhotos: PhotoItem[] = files.map((file, index) => ({
      id: `${selectedProvince.id}-${Date.now()}-${index}`,
      title: file.name.replace(/\.[^.]+$/, ''),
      src: URL.createObjectURL(file),
    }))
    newPhotos.forEach((photo) => sessionBlobUrlsRef.current.add(photo.src))

    setCities((current) => {
      const existing = current.find(
        (city) => city.provinceId === selectedProvince.id && city.name === trimmedCityName,
      )

      if (existing) {
        return current.map((city) =>
          city.id === existing.id
            ? { ...city, photos: [...city.photos, ...newPhotos] }
            : city,
        )
      }

      const cityId = `${selectedProvince.id}-${Date.now()}`
      const nextCity: CityEntry = {
        id: cityId,
        name: trimmedCityName,
        provinceId: selectedProvince.id,
        region: selectedProvince.name,
        x: selectedProvince.x,
        y: selectedProvince.y + 6,
        photos: newPhotos,
      }

      return [...current, nextCity]
    })

    setActiveCityId(null)
    setHoveredNodeKey(null)
    setNotice(`${trimmedCityName} 已添加到 ${selectedProvince.name}。当前上传仅用于本次会话预览。`)
    setIsPanelOpen(false)
    setCustomCityName('')
    event.target.value = ''
  }

  return (
    <main
      className="app-shell"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <div className="ambient ambient-left" />
      <div className="ambient ambient-right" />

      <div>
        <header className="topbar">
          <div>
            <p className="eyebrow">Private Atlas</p>
            <h1>We Picture</h1>
          </div>
          <button
            className="add-button"
            type="button"
            aria-label="添加城市和照片"
            onClick={() => setIsPanelOpen((open) => !open)}
          >
            +
          </button>
        </header>

        <section className="map-stage">
          <div
            className="map-drift"
            style={{
              transform: `translate3d(${effectiveMapDrift.x}px, ${effectiveMapDrift.y}px, 0)`,
            }}
          >
            <div className="map-glow" />
            <div className="map-focus" style={{ transform: activeTransform }}>
              <div className="china-map-shell">
                <img
                  className="china-map-image"
                  src="/china-provinces.svg"
                  alt="China province map"
                  draggable="false"
                />
                <div className="map-node-layer">
                  {nodeGroups.map((node) => (
                    <div
                      key={node.key}
                      ref={(element) => {
                        if (element) {
                          clusterRefs.current.set(node.key, element)
                        } else {
                          clusterRefs.current.delete(node.key)
                        }
                      }}
                      className="node-cluster"
                      style={{ left: `${node.x}%`, top: `${node.y}%` }}
                      onMouseEnter={() => setHoveredNodeKey(node.key)}
                    >
                      <button
                        type="button"
                        className={`city-node ${node.cities.some((city) => city.id === activeCityId) ? 'is-active' : ''}`}
                        onFocus={() => setHoveredNodeKey(node.key)}
                        onBlur={() =>
                          setHoveredNodeKey((current) => (current === node.key ? null : current))
                        }
                        onClick={() => {
                          if (node.cities.length === 1) {
                            setActiveCityId(node.cities[0].id)
                          }
                          setHoveredNodeKey(node.key)
                        }}
                      >
                        <span className="city-node__pulse" />
                        <span className="city-node__label">
                          {getNodeLabel(node.cities)}
                        </span>
                      </button>

                      {hoveredNode?.key === node.key && !activeCity && (
                        <div
                          ref={previewCardRef}
                          className={`preview-card${node.x > 70 ? ' is-left' : ''}${node.y > 74 ? ' is-up' : ''}`}
                        >
                          <div className="preview-card__header">
                            <div>
                              <p>{node.cities[0].region}</p>
                              <h3>{node.cities.length === 1 ? node.cities[0].name : '城市列表'}</h3>
                            </div>
                            <span>{node.cities.length} 个城市</span>
                          </div>
                          <div className="preview-city-list">
                            {node.cities.map((city) => (
                              <button
                                key={city.id}
                                type="button"
                                className="preview-city-card"
                                onClick={() => setActiveCityId(city.id)}
                              >
                                <img src={city.photos[0]?.src} alt={city.name} loading="lazy" />
                                <div>
                                  <strong>{city.name}</strong>
                                  <span>{city.photos.length} 张照片</span>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <aside className={`curation-panel ${isPanelOpen ? 'is-open' : ''}`}>
            <div className="curation-panel__content">
              <p className="curation-panel__eyebrow">Curation</p>
              <h2>Add city and photos</h2>
              <p className="curation-panel__desc">
                先选择省份，再输入城市名称。新添加的城市会落在该省份的默认锚点位置。
              </p>

              <label className="field">
                <span>Province</span>
                <select
                  value={selectedProvince?.id ?? ''}
                  onChange={(event) => setSelectedProvinceId(event.target.value)}
                >
                  {provincePresets.map((province) => (
                    <option key={province.id} value={province.id}>
                      {province.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>City name</span>
                <input
                  type="text"
                  value={customCityName}
                  placeholder="例如：杭州"
                  onChange={(event) => setCustomCityName(event.target.value)}
                />
              </label>

              <button
                className="upload-button"
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={!selectedProvince || !customCityName.trim()}
              >
                Choose photos for this session
              </button>
              <input
                ref={fileInputRef}
                className="visually-hidden"
                type="file"
                accept="image/*"
                multiple
                onChange={handleFilesSelected}
              />

              <div className="panel-note">
                <strong>Persistent update</strong>
                <p>
                  For the real deployed content, place images in `public/photos` and add
                  photo items in `src/data/initialCities.ts`.
                </p>
              </div>
            </div>
          </aside>
        </section>

        {notice && <div className="notice">{notice}</div>}

        <section className="legend">
          <div>
            <p className="legend__label">Cities</p>
            <strong>{cities.length}</strong>
          </div>
        </section>
      </div>

      <div className={`city-modal ${activeCity ? 'is-open' : ''}`}>
        {activeCity && (
          <>
            <button
              type="button"
              className="city-modal__backdrop"
              aria-label="关闭城市相册"
              onClick={() => {
                setActiveCityId(null)
                setActivePhoto(null)
              }}
            />
            <section className="city-modal__panel" aria-label={`${activeCity.name} gallery`}>
              <header className="city-modal__header">
                <div>
                  <p>{activeCity.region}</p>
                  <h2>{activeCity.name}</h2>
                </div>
                <button
                  type="button"
                  className="city-modal__close"
                  onClick={() => {
                    setActiveCityId(null)
                    setActivePhoto(null)
                  }}
                >
                  Close
                </button>
              </header>

              <div className="city-modal__grid">
                {activeCity.photos.map((photo) => (
                  <button
                    key={photo.id}
                    type="button"
                    className="photo-card"
                    onClick={() => setActivePhoto(photo)}
                  >
                    <img src={photo.src} alt={photo.title} loading="lazy" />
                  </button>
                ))}
              </div>
            </section>
          </>
        )}
      </div>

      <div className={`lightbox ${activePhoto ? 'is-open' : ''}`}>
        {activePhoto && (
          <>
            <button
              type="button"
              className="lightbox__backdrop"
              aria-label="关闭大图"
              onClick={() => setActivePhoto(null)}
            />
            <figure className="lightbox__figure">
              <img src={activePhoto.src} alt={activePhoto.title} />
            </figure>
          </>
        )}
      </div>
    </main>
  )
}

export default App
