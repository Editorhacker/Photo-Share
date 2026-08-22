import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  fetchPublicPhotos,
  publicPhotoUrl,
  getSelectionFolder,
  selectImage,
  deselectImage,
} from '../api.js'
import TopNav from '../components/TopNav.jsx'

function ShareGallery() {
  const { shareToken } = useParams()

  const [photos, setPhotos] = useState([])
  const [gallery, setGallery] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [nextPageToken, setNextPageToken] = useState(null)
  const [error, setError] = useState(null)

  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const [pendingId, setPendingId] = useState(null)

  const [activeIndex, setActiveIndex] = useState(null)
  const [zoom, setZoom] = useState(1)

  const gridRef = useRef(null)
  const loadingMoreRef = useRef(false)

  /* ------------------------------ data loading ----------------------------- */

  useEffect(() => {
    let cancelled = false

    Promise.all([fetchPublicPhotos(shareToken), getSelectionFolder(shareToken)])
      .then(([galleryData, selectionData]) => {
        if (cancelled) return

        const initial = galleryData.photos || []
        const selectedNames = new Set(selectionData.selectedImages || [])

        setGallery(galleryData)
        setPhotos(initial)
        setNextPageToken(galleryData.nextPageToken || null)
        setSelectedIds(
          new Set(
            initial.filter((p) => selectedNames.has(p.name)).map((p) => p.fileId)
          )
        )
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [shareToken])

  const handleLoadMore = useCallback(() => {
    if (loadingMoreRef.current || !nextPageToken) return

    loadingMoreRef.current = true
    setLoadingMore(true)

    fetchPublicPhotos(shareToken, nextPageToken)
      .then((data) => {
        setPhotos((prev) => [...prev, ...(data.photos || [])])
        setNextPageToken(data.nextPageToken || null)
      })
      .catch((err) => setError(err.message))
      .finally(() => {
        loadingMoreRef.current = false
        setLoadingMore(false)
      })
  }, [nextPageToken, shareToken])

  // Auto-fill viewport when a page doesn't fill the grid
  useEffect(() => {
    const el = gridRef.current
    if (
      el &&
      nextPageToken &&
      !loadingMore &&
      el.scrollHeight <= el.clientHeight
    ) {
      handleLoadMore()
    }
  }, [photos, nextPageToken, loadingMore, handleLoadMore])

  /* ------------------------------- selection ------------------------------- */

  const toggleSelect = useCallback(
    async (photo) => {
      if (!shareToken || pendingId) return

      const isSelected = selectedIds.has(photo.fileId)
      setPendingId(photo.fileId)
      setError(null)

      try {
        if (isSelected) {
          await deselectImage(shareToken, photo)
          setSelectedIds((prev) => {
            const next = new Set(prev)
            next.delete(photo.fileId)
            return next
          })
        } else {
          await selectImage(shareToken, photo)
          setSelectedIds((prev) => new Set(prev).add(photo.fileId))
        }
      } catch (err) {
        setError(err.message)
      } finally {
        setPendingId(null)
      }
    },
    [shareToken, selectedIds, pendingId]
  )

  /* -------------------------------- viewer --------------------------------- */

  const openImage = useCallback((index) => {
    setZoom(1)
    setActiveIndex(index)
  }, [])

  const closeViewer = useCallback(() => setActiveIndex(null), [])

  const goPrev = useCallback(() => {
    if (!photos.length) return
    setZoom(1)
    setActiveIndex((i) =>
      i === null ? 0 : i <= 0 ? photos.length - 1 : i - 1
    )
  }, [photos.length])

  const goNext = useCallback(() => {
    if (!photos.length) return
    setZoom(1)
    setActiveIndex((i) =>
      i === null ? 0 : i >= photos.length - 1 ? 0 : i + 1
    )
  }, [photos.length])

  const zoomIn = useCallback(
    () => setZoom((z) => Math.min(4, Number((z + 0.5).toFixed(2)))),
    []
  )

  const zoomOut = useCallback(
    () => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(2)))),
    []
  )

  useEffect(() => {
    if (activeIndex === null) return

    const onKey = (e) => {
      switch (e.key) {
        case 'Escape':
          closeViewer()
          break
        case 'ArrowLeft':
          goPrev()
          break
        case 'ArrowRight':
          goNext()
          break
        case '+':
        case '=':
          zoomIn()
          break
        case '-':
        case '_':
          zoomOut()
          break
        case '0':
          setZoom(1)
          break
        default:
          break
      }
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeIndex, closeViewer, goPrev, goNext, zoomIn, zoomOut])

  /* --------------------------------- render -------------------------------- */

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-background">
        <TopNav />
        <div className="mx-auto max-w-[1400px] px-4 py-16 text-center text-sm text-text-secondary">
          Loading gallery...
        </div>
      </div>
    )
  }

  if (error && photos.length === 0) {
    return (
      <div className="min-h-[100dvh] bg-background">
        <TopNav />
        <div className="mx-auto max-w-md px-4 py-16">
          <p className="rounded-xl bg-error-soft px-4 py-3 text-center text-sm text-error">
            {error}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-[100dvh] bg-background text-heading">
      <TopNav />

      <main className="mx-auto w-full max-w-[1400px] px-4 py-8">

        {/* HEADER */}
        <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
              {gallery?.customerName
                ? `${gallery.customerName}'s Gallery`
                : 'Photo Gallery'}
            </h1>

            <p className="mt-1 text-sm text-text-secondary">
              {photos.length} photos
              {gallery?.expiresAt &&
                ` · available until ${new Date(gallery.expiresAt).toLocaleDateString()}`}
            </p>
          </div>

          {selectedIds.size > 0 && (
            <span className="rounded-full bg-primary/10 px-3 py-1.5 text-sm font-medium text-primary">
              {selectedIds.size} selected
            </span>
          )}
        </header>

        {error && (
          <p className="mb-4 rounded-lg bg-error-soft px-3 py-2 text-xs text-error">
            {error}
          </p>
        )}

        {/* GRID */}
        {photos.length === 0 ? (
          <div className="neu-surface rounded-2xl px-4 py-16 text-center text-sm text-text-secondary">
            No photos in this gallery yet.
          </div>
        ) : (
          <div
            ref={gridRef}
            onScroll={(e) => {
              const el = e.currentTarget
              if (
                el.scrollTop + el.clientHeight >=
                el.scrollHeight - 400
              ) {
                handleLoadMore()
              }
            }}
            className="
              grid max-h-[calc(100dvh-220px)]
              grid-cols-2 gap-3 overflow-y-auto pr-1
              sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6
            "
          >
            {photos.map((photo, index) => {
              const isSelected = selectedIds.has(photo.fileId)

              return (
                <figure
                  key={photo.fileId}
                  className={`
                    group relative m-0 cursor-pointer overflow-hidden rounded-xl
                    bg-white shadow-sm ring-1 transition duration-200
                    hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.98]
                    ${isSelected ? 'ring-2 ring-primary' : 'ring-black/5'}
                  `}
                  onClick={() => openImage(index)}
                >
                  <div className="aspect-[4/3] w-full bg-slate-100">
                    <img
                      src={publicPhotoUrl(photo.fileId, shareToken)}
                      alt={photo.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </div>

                  {/* SELECT BUTTON */}
                  <button
                    type="button"
                    disabled={pendingId === photo.fileId}
                    aria-label={isSelected ? 'Deselect photo' : 'Select photo'}
                    onClick={(e) => {
                      e.stopPropagation()
                      toggleSelect(photo)
                    }}
                    className={`
                      absolute right-2 top-2 z-10 flex h-8 w-8 cursor-pointer items-center
                      justify-center rounded-full shadow-md transition
                      ${isSelected
                        ? 'bg-primary text-white'
                        : 'bg-white/90 text-transparent hover:bg-white hover:text-primary/50'}
                      disabled:opacity-60
                    `}
                  >
                    <svg className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </button>

                  {/* NAME OVERLAY */}
                  <figcaption className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/60 to-transparent px-3 pb-2 pt-6 text-xs font-medium text-white opacity-0 transition group-hover:opacity-100">
                    {photo.name}
                  </figcaption>
                </figure>
              )
            })}

            {loadingMore && (
              <p className="col-span-full py-4 text-center text-sm text-text-secondary">
                Loading more...
              </p>
            )}
          </div>
        )}
      </main>

      {/* LIGHTBOX VIEWER */}
      {activeIndex !== null && photos[activeIndex] && (
        <div className="fixed inset-0 z-[200] flex flex-col bg-black/95">

          {/* TOP BAR */}
          <div className="flex items-center justify-between px-5 py-3">
            <p className="truncate text-sm text-white/80">
              {photos[activeIndex].name}
              <span className="ml-2 opacity-60">
                ({activeIndex + 1}/{photos.length})
              </span>
            </p>

            <button
              type="button"
              onClick={() =>
                toggleSelect(photos[activeIndex])
              }
              disabled={pendingId === photos[activeIndex].fileId}
              className={`
                rounded-full px-3 py-1.5 text-xs font-medium transition
                ${selectedIds.has(photos[activeIndex].fileId)
                  ? 'bg-primary text-white'
                  : 'bg-white/10 text-white hover:bg-white/20'}
                disabled:opacity-60
              `}
            >
              {selectedIds.has(photos[activeIndex].fileId)
                ? '✓ Selected'
                : 'Select'}
            </button>
          </div>

          {/* IMAGE */}
          <div className="relative flex min-h-0 flex-1 items-center justify-center p-4">
            <img
              key={photos[activeIndex].fileId}
              src={publicPhotoUrl(photos[activeIndex].fileId, shareToken)}
              alt={photos[activeIndex].name}
              draggable={false}
              className="max-h-full max-w-full select-none object-contain transition-transform duration-150"
              style={{ transform: `scale(${zoom})` }}
            />

            <button
              type="button"
              aria-label="Previous photo"
              onClick={goPrev}
              className="absolute left-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-3xl text-white transition hover:bg-white/25"
            >
              &#8249;
            </button>

            <button
              type="button"
              aria-label="Next photo"
              onClick={goNext}
              className="absolute right-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-3xl text-white transition hover:bg-white/25"
            >
              &#8250;
            </button>
          </div>

          {/* CONTROLS */}
          <div className="flex items-center justify-center gap-1 pb-5">
            <button
              type="button"
              onClick={closeViewer}
              className="rounded-full bg-white/10 px-4 py-2 text-sm text-white transition hover:bg-white/20"
            >
              Close
            </button>

            <button
              type="button"
              onClick={zoomOut}
              disabled={zoom <= 1}
              className="h-9 w-9 rounded-full bg-white/10 text-xl text-white transition hover:bg-white/20 disabled:opacity-30"
            >
              &#8722;
            </button>

            <span className="w-14 text-center text-xs font-medium text-white">
              {Math.round(zoom * 100)}%
            </span>

            <button
              type="button"
              onClick={zoomIn}
              disabled={zoom >= 4}
              className="h-9 w-9 rounded-full bg-white/10 text-xl text-white transition hover:bg-white/20 disabled:opacity-30"
            >
              +
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default ShareGallery
