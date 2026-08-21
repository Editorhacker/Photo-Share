import { driveImageUrl } from '../api.js'

function SelectionView({ selection, onBack }) {
  const images = selection.selectedImages || []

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
        <div>
          <h3 className="text-xl font-semibold text-heading">{selection.albumName}</h3>
          <p className="text-sm text-text-secondary">
            {selection.selectedCount} image(s) selected by client
          </p>
        </div>
      </div>

      {images.length === 0 && (
        <div className="neu-well-sm flex flex-col items-center gap-3 rounded-xl px-3 py-8 text-center">
          <p className="text-text-secondary">No images selected yet</p>
        </div>
      )}

      {images.length > 0 && (
        <div className="grid max-h-[65vh] grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4 overflow-y-auto pr-1">
          {images.map((image) => (
            <figure
              key={image.id}
              className="neu-surface-sm m-0 rounded-xl"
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
    </div>
  )
}

export default SelectionView