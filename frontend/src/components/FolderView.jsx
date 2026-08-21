import { useEffect, useRef, useState } from 'react'
import { driveImageUrl, listDriveImages, uploadDriveImage } from '../api.js'

function FolderView({ folder, onBack }) {
  const fileInputRef = useRef(null)
  const [images, setImages] = useState([])
  const [loadingImages, setLoadingImages] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [totalCount, setTotalCount] = useState(0)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  useEffect(() => {
    let cancelled = false
    listDriveImages(folder.id)
      .then(({ images }) => {
        if (!cancelled) {
          setImages(images)
          setError(null)
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
      .finally(() => {
        if (!cancelled) setLoadingImages(false)
      })
    return () => {
      cancelled = true
    }
  }, [folder.id])

  const handleSelectFiles = (event) => {
    const isJpeg = (file) =>
      file.type === 'image/jpeg' ||
      file.type === 'image/jpg' ||
      /\.jpe?g$/i.test(file.name)

    const files = Array.from(event.target.files || []).filter(isJpeg)

    if (files.length === 0) {
      setError('Only JPEG/JPG images are allowed.')
      event.target.value = ''
      return
    }

    uploadAll(files)
    event.target.value = ''
  }

  const uploadAll = async (files) => {
    setUploading(true)
    setError(null)
    setSuccess(null)
    setTotalCount(files.length)
    setCurrentIndex(0)
    setProgress(0)

    let uploaded = 0
    for (let i = 0; i < files.length; i++) {
      setCurrentIndex(i + 1)
      setProgress(0)
      try {
        await uploadDriveImage(folder.id, files[i], (p) => setProgress(p))
        uploaded++
      } catch (err) {
        setError(err.message)
        break
      }
    }

    setUploading(false)
    if (uploaded > 0) {
      setSuccess(`${uploaded} of ${files.length} image(s) uploaded.`)
      refreshImages()
    }
  }

  const overallProgress = Math.round(
    ((currentIndex - 1) + progress / 100) / Math.max(totalCount, 1) * 100
  )

  const refreshImages = () => {
    listDriveImages(folder.id)
      .then(({ images }) => {
        setImages(images)
        setError(null)
      })
      .catch((err) => setError(err.message))
  }

  return (
    <div className="mt-4 flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="neu-btn rounded-xl px-3 py-1.5 text-sm"
          onClick={onBack}
        >
          Back
        </button>
        <h3 className="text-xl font-semibold text-heading">{folder.name}</h3>
      </div>

      {loadingImages && (
        <p className="neu-well-sm rounded-xl px-3 py-8 text-center text-text-secondary">
          Loading images...
        </p>
      )}

      {!loadingImages && images.length === 0 && (
        <div className="neu-well-sm flex flex-col items-center gap-3 rounded-xl px-3 py-8 text-center">
          <p className="text-text-secondary">Upload your images here</p>
          <button
            type="button"
            className="neu-btn-accent rounded-xl px-8 py-3"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            Upload
          </button>
        </div>
      )}

      {images.length > 0 && (
        <div className="grid max-h-[65vh] grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4 overflow-y-auto pr-1">
          {images.map((image) => (
            <figure
              key={image.id}
              className="neu-surface-sm m-0  rounded-xl"
            >
              <img
                src={driveImageUrl(image.id)}
                alt={image.name}
                className="block h-[150px] w-full object-cover"
              />
              <figcaption className="truncate px-2 py-2 text-[13px] text-text-secondary">
                {image.name}
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      {images.length > 0 && (
        <button
          type="button"
          className="neu-btn-accent mx-auto min-w-[200px] rounded-xl px-8 py-3"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? 'Uploading...' : 'Upload more images'}
        </button>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,image/jpeg,image/jpg"
        multiple
        hidden
        onChange={handleSelectFiles}
      />

      {uploading && (
        <div className="flex flex-col gap-1.5">
          {totalCount > 1 && (
            <p className="text-sm text-text-secondary">
              Uploading {currentIndex} of {totalCount} images
            </p>
          )}
          <div className="neu-well-sm h-2.5 w-full overflow-hidden rounded-full">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-200"
              style={{ width: `${overallProgress}%` }}
            />
          </div>
          <p className="self-end text-sm text-text-secondary">
            {overallProgress}%
          </p>
        </div>
      )}

      {success && (
        <p className="rounded-xl bg-success-soft px-3 py-2 text-sm text-success">
          {success}
        </p>
      )}
      {error && (
        <p className="rounded-xl bg-error-soft px-3 py-2 text-sm text-error">
          {error}
        </p>
      )}
    </div>
  )
}

export default FolderView