import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { fetchPublicPhotos, publicPhotoUrl, getSelectionFolder, selectImage, deselectImage } from '../api.js'
import TopNav from '../components/TopNav.jsx'

const MIN_SCALE = 1
const MAX_SCALE = 4
const ZOOM_STEP = 0.25

function ShareGallery() {
  const { shareToken } = useParams()

  const [photos, setPhotos] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [nextPageToken, setNextPageToken] = useState(null)
  const [gallery, setGallery] = useState(null)
  const [error, setError] = useState(null)

  const [selectedImages, setSelectedImages] = useState(new Set())

  const [activeIndex, setActiveIndex] = useState(null)
  const [scale, setScale] = useState(MIN_SCALE)
  const [natural, setNatural] = useState(null)
  const [fit, setFit] = useState(null)

  const wrapRef = useRef(null)
  const gridRef = useRef(null)

  const zoomIn = useCallback(() => {
    setScale((current) =>
      Math.min(
        MAX_SCALE,
        Number((current + ZOOM_STEP).toFixed(2))
      )
    )
  }, [])

  const zoomOut = useCallback(() => {
    setScale((current) =>
      Math.max(
        MIN_SCALE,
        Number((current - ZOOM_STEP).toFixed(2))
      )
    )
  }, [])

  const resetZoom = useCallback(() => {
    setScale(MIN_SCALE)
  }, [])

  const resetView = useCallback(() => {
    setScale(MIN_SCALE)

    if (wrapRef.current) {
      wrapRef.current.scrollTop = 0
      wrapRef.current.scrollLeft = 0
    }
  }, [])

  const openImage = useCallback(
    (index) => {
      setNatural(null)
      setFit(null)
      resetView()
      setActiveIndex(index)
    },
    [resetView]
  )

  const goPrev = useCallback(() => {
    if (!photos.length) return

    setNatural(null)
    setFit(null)
    setScale(MIN_SCALE)

    setActiveIndex((current) => {
      if (current === null) return 0

      return current <= 0
        ? photos.length - 1
        : current - 1
    })
  }, [photos.length])

  const goNext = useCallback(() => {
    if (!photos.length) return

    setNatural(null)
    setFit(null)
    setScale(MIN_SCALE)

    setActiveIndex((current) => {
      if (current === null) return 0

      return current >= photos.length - 1
        ? 0
        : current + 1
    })
  }, [photos.length])

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Only handle keyboard shortcuts when viewer is open
      if (activeIndex === null) return

      // Don't interfere with typing
      const tag = e.target?.tagName?.toLowerCase()

      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select'
      ) {
        return
      }

      switch (e.key) {
        case 'Escape':
          e.preventDefault()
          setActiveIndex(null)
          break

        case 'ArrowLeft':
          e.preventDefault()
          setNatural(null)
          setFit(null)
          setScale(MIN_SCALE)

          setActiveIndex((current) => {
            if (photos.length === 0) return null

            return current <= 0
              ? photos.length - 1
              : current - 1
          })
          break

        case 'ArrowRight':
          e.preventDefault()
          setNatural(null)
          setFit(null)
          setScale(MIN_SCALE)

          setActiveIndex((current) => {
            if (photos.length === 0) return null

            return current >= photos.length - 1
              ? 0
              : current + 1
          })
          break

        case '+':
        case '=':
          e.preventDefault()

          setScale((current) =>
            Math.min(
              MAX_SCALE,
              Number((current + ZOOM_STEP).toFixed(2))
            )
          )
          break

        case '-':
        case '_':
          e.preventDefault()

          setScale((current) =>
            Math.max(
              MIN_SCALE,
              Number((current - ZOOM_STEP).toFixed(2))
            )
          )
          break

        case '0':
          e.preventDefault()
          setScale(MIN_SCALE)
          break

        default:
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [activeIndex, photos.length])

  // Selection logic
  const fetchSelectionFolder = useCallback(async () => {
    if (!shareToken) return
    try {
      await getSelectionFolder(shareToken)
    } catch (err) {
      console.error('Failed to fetch selection folder:', err)
    }
  }, [shareToken])

  const toggleImageSelection = useCallback(async (fileId) => {
    if (!shareToken) return
    
    const newSelected = new Set(selectedImages)
    const isSelected = newSelected.has(fileId)
    
    try {
      if (isSelected) {
        await deselectImage(shareToken, fileId)
        newSelected.delete(fileId)
      } else {
        await selectImage(shareToken, fileId)
        newSelected.add(fileId)
      }
      setSelectedImages(newSelected)
    } catch (err) {
      console.error('Failed to toggle selection:', err)
      setError(err.message)
    }
  }, [shareToken, selectedImages])

  // Image natural dimensions
  const handleImgLoad = useCallback((e) => {
    const w = e.target.naturalWidth
    const h = e.target.naturalHeight

    if (w && h) {
      setNatural({ w, h })
    }
  }, [])

  // Calculate fitted image size in viewer
  useEffect(() => {
    if (activeIndex === null) return

    const el = wrapRef.current

    if (!el || !natural) return

    const update = () => {
      const padding = 48

      const availableWidth = Math.max(
        el.clientWidth - padding,
        0
      )

      const availableHeight = Math.max(
        el.clientHeight - padding,
        0
      )

      const ratio = Math.min(
        availableWidth / natural.w,
        availableHeight / natural.h
      )

      setFit({
        w: natural.w * ratio,
        h: natural.h * ratio,
      })
    }

    update()

    const ro = new ResizeObserver(update)
    ro.observe(el)

    return () => ro.disconnect()
  }, [activeIndex, natural])

  // Fetch gallery
  useEffect(() => {
    let cancelled = false

    fetchPublicPhotos(shareToken)
      .then((data) => {
        if (cancelled) return

        setPhotos(data.photos || [])
        setNextPageToken(data.nextPageToken || null)
        setGallery(data)
        setError(null)
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [shareToken])

  // Fetch selection folder when gallery loads
  useEffect(() => {
    if (gallery) {
      fetchSelectionFolder()
    }
  }, [gallery, fetchSelectionFolder])

  // Load next page
  const handleLoadMore = useCallback(() => {
    if (loadingMore || !nextPageToken) return

    setLoadingMore(true)

    fetchPublicPhotos(shareToken, nextPageToken)
      .then((data) => {
        setPhotos((prev) => [
          ...prev,
          ...(data.photos || []),
        ])

        setNextPageToken(data.nextPageToken || null)
        setError(null)
      })
      .catch((err) => {
        setError(err.message)
      })
      .finally(() => {
        setLoadingMore(false)
      })
  }, [
    loadingMore,
    nextPageToken,
    shareToken,
  ])

  // Infinite scroll
  const handleGridScroll = (e) => {
    const el = e.currentTarget

    if (
      el.scrollTop + el.clientHeight >=
      el.scrollHeight - 400
    ) {
      handleLoadMore()
    }
  }

  // If content doesn't fill viewport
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
  }, [
    photos,
    nextPageToken,
    loadingMore,
    handleLoadMore,
  ])

  // Loading state
  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-background">
        <TopNav />

        <main className="mx-auto w-full max-w-[1400px] px-6 py-8">
          <div className="neu-surface rounded-2xl p-8">
            <p className="text-center text-sm text-text-secondary">
              Loading gallery...
            </p>
          </div>
        </main>
      </div>
    )
  }

  // Error state
  if (error && photos.length === 0) {
    return (
      <div className="min-h-[100dvh] bg-background">
        <TopNav />

        <main className="mx-auto w-full max-w-[1400px] px-6 py-8">
          <div className="neu-surface rounded-2xl p-8">
            <p className="rounded-xl bg-error-soft px-4 py-3 text-sm text-error">
              {error}
            </p>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-[100dvh] bg-background text-heading">
      <TopNav />

      <main className="mx-auto w-full max-w-[1400px] px-6 py-8">

        {/* PAGE HEADER */}
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">

          <div>
            <p className="mb-2 text-sm font-medium uppercase tracking-[0.12em] text-primary">
              Shared Gallery
            </p>

            <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
              {gallery?.customerName
                ? `${gallery.customerName}'s Gallery`
                : 'Photo Gallery'}
            </h1>

            {gallery?.expiresAt && (
              <p className="mt-2 text-sm text-text-secondary">
                Available until{' '}
                {new Date(
                  gallery.expiresAt
                ).toLocaleDateString()}
              </p>
            )}
          </div>

        </div>

        {/* GALLERY */}
        <section className="neu-surface rounded-2xl p-5 md:p-6">

          {/* STATUS */}
          <div className="mb-6 flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-green-500" />

            <span className="text-sm font-medium text-text-secondary">
              Google Drive connected
            </span>
          </div>

          {/* GALLERY TITLE */}
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold">
                {gallery?.customerName
                  ? gallery.customerName
                  : 'Gallery'}
              </h2>

              <p className="mt-1 text-sm text-text-secondary">
                {photos.length} photos
              </p>
            </div>
          </div>

          {/* EMPTY */}
          {photos.length === 0 ? (
            <div className="neu-well-sm rounded-xl px-4 py-12 text-center">
              <p className="text-sm text-text-secondary">
                No photos in this gallery yet.
              </p>
            </div>
          ) : (

            /* PHOTO GRID */
            <div
              ref={gridRef}
              onScroll={handleGridScroll}
              className="
                grid
                grid-cols-2
                gap-4
                sm:grid-cols-3
                md:grid-cols-4
                lg:grid-cols-6
                xl:grid-cols-8
                max-h-[calc(100dvh-300px)]
                overflow-y-auto
                pr-1
              "
            >
              {photos.map((photo, index) => (
                <figure
                  key={photo.fileId}
                  className="
                    group
                    m-0
                    cursor-pointer
                    overflow-hidden
                    rounded-xl
                    bg-background
                    shadow-sm
                    transition-all
                    duration-200
                    hover:-translate-y-1
                    hover:shadow-lg
                    active:scale-[0.98]
                    relative
                  "
                  onClick={() => openImage(index)}
                >

                  {/* SELECTION CHECKBOX */}
                  <div
                    className="
                      absolute
                      top-2
                      right-2
                      z-10
                      flex
                      h-8
                      w-8
                      cursor-pointer
                      items-center
                      justify-center
                      rounded-full
                      bg-white/90
                      text-primary
                      shadow-md
                      transition-all
                      duration-200
                      hover:bg-white
                      hover:scale-110
                    "
                    onClick={(e) => {
                      e.stopPropagation()
                      e.preventDefault()
                      toggleImageSelection(photo.fileId)
                    }}
                  >
                    {selectedImages.has(photo.fileId) ? (
                      <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    ) : (
                      <svg className="h-5 w-5 opacity-0" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    )}
                  </div>

                  {/* SELECTION INDICATOR OVERLAY */}
                  {selectedImages.has(photo.fileId) && (
                    <div
                      className="
                        absolute
                        inset-0
                        z-5
                        bg-primary/20
                        pointer-events-none
                        transition-opacity
                        duration-200
                      "
                    />
                  )}

                  {/* IMAGE */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-200">

                    <img
                      src={publicPhotoUrl(
                        photo.fileId,
                        shareToken
                      )}
                      alt={photo.name}
                      loading="lazy"
                      className="
                        block
                        h-full
                        w-full
                        object-cover
                        transition-transform
                        duration-300
                        group-hover:scale-105
                      "
                    />

                    {/* Hover overlay */}
                    <div
                      className="
                        pointer-events-none
                        absolute
                        inset-0
                        bg-black/0
                        transition
                        group-hover:bg-black/10
                      "
                    />
                  </div>

                  {/* FILE NAME */}
                  <figcaption className="px-3 py-2.5">
                    <p
                      className="
                        truncate
                        text-xs
                        font-medium
                        text-text-secondary
                      "
                      title={photo.name}
                    >
                      {photo.name}
                    </p>
                  </figcaption>

                </figure>
              ))}

              {/* LOADING MORE */}
              {loadingMore && (
                <div className="col-span-full py-6 text-center">
                  <p className="text-sm text-text-secondary">
                    Loading more photos...
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      {/* IMAGE VIEWER */}
      {activeIndex !== null &&
        photos[activeIndex] && (

          <div className="fixed inset-0 z-[200] flex flex-col bg-black/90">

            {/* CLOSE */}
            <button
              type="button"
              className="
                absolute
                right-5
                top-4
                z-[210]
                flex
                h-10
                w-10
                cursor-pointer
                items-center
                justify-center
                rounded-full
                bg-white/10
                text-3xl
                text-white
                transition
                hover:bg-white/20
              "
              onClick={() => setActiveIndex(null)}
            >
              &times;
            </button>

            {/* PREVIOUS */}
            <button
              type="button"
              aria-label="Previous photo"
              onClick={goPrev}
              className="
                absolute
                left-4
                top-1/2
                z-[210]
                flex
                h-12
                w-12
                -translate-y-1/2
                items-center
                justify-center
                rounded-full
                bg-white/10
                text-4xl
                text-white
                backdrop-blur-sm
                transition
                hover:bg-white/25
                active:scale-95
              "
            >
              &#8249;
            </button>

            {/* IMAGE */}
            <div
              ref={wrapRef}
              className="
                flex
                min-h-0
                flex-1
                items-center
                justify-center
                overflow-auto
                p-6
              "
            >
              {fit?.w > 0 && fit?.h > 0 ? (
                <div
                  className="
                    shrink-0
                    transition-[width,height]
                    duration-150
                  "
                  style={{
                    width: `${fit.w * scale}px`,
                    height: `${fit.h * scale}px`,
                  }}
                >
                  <img
                    className="
                      block
                      h-full
                      w-full
                      select-none
                      object-contain
                    "
                    src={publicPhotoUrl(
                      photos[activeIndex].fileId,
                      shareToken
                    )}
                    alt={photos[activeIndex].name}
                    draggable={false}
                    onLoad={handleImgLoad}
                  />
                </div>
              ) : (
                <img
                  className="
                    block
                    max-h-full
                    max-w-full
                    select-none
                    object-contain
                  "
                  src={publicPhotoUrl(
                    photos[activeIndex].fileId,
                    shareToken
                  )}
                  alt={photos[activeIndex].name}
                  draggable={false}
                  onLoad={handleImgLoad}
                />
              )}
            </div>

            {/* NEXT */}
            <button
              type="button"
              aria-label="Next photo"
              onClick={goNext}
              className="
                absolute
                right-4
                top-1/2
                z-[210]
                flex
                h-12
                w-12
                -translate-y-1/2
                items-center
                justify-center
                rounded-full
                bg-white/10
                text-4xl
                text-white
                backdrop-blur-sm
                transition
                hover:bg-white/25
                active:scale-95
              "
            >
              &#8250;
            </button>

            {/* ZOOM CONTROLS */}
            <div
              className="
                absolute
                bottom-5
                left-1/2
                z-[210]
                flex
                -translate-x-1/2
                items-center
                gap-1
                rounded-full
                bg-black/40
                px-2
                py-2
                text-white
                backdrop-blur-md
              "
            >
              <button
                type="button"
                onClick={zoomOut}
                disabled={scale <= MIN_SCALE}
                className="
                  h-9
                  w-9
                  rounded-full
                  text-xl
                  transition
                  hover:bg-white/20
                  disabled:cursor-not-allowed
                  disabled:opacity-30
                "
              >
                &#8722;
              </button>

              <span className="min-w-[55px] text-center text-sm font-medium">
                {Math.round(scale * 100)}%
              </span>

              <button
                type="button"
                onClick={zoomIn}
                disabled={scale >= MAX_SCALE}
                className="
                  h-9
                  w-9
                  rounded-full
                  text-xl
                  transition
                  hover:bg-white/20
                  disabled:cursor-not-allowed
                  disabled:opacity-30
                "
              >
                +
              </button>

              <button
                type="button"
                onClick={resetZoom}
                className="
                  rounded-full
                  px-3
                  py-2
                  text-xs
                  transition
                  hover:bg-white/20
                "
              >
                Reset
              </button>
            </div>

            {/* FILE NAME */}
            <p
              className="
                absolute
                bottom-6
                left-6
                z-[210]
                max-w-[50%]
                truncate
                text-sm
                text-white
              "
            >
              {photos[activeIndex].name}

              <span className="ml-2 opacity-60">
                ({activeIndex + 1} / {photos.length})
              </span>
            </p>
          </div>
        )}
    </div>
  )
}

export default ShareGallery