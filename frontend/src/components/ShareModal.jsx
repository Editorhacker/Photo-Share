import { useEffect, useState } from 'react'
import { createShareLink, listDriveFolders } from '../api.js'

function ShareModal({ onClose }) {
  const [folders, setFolders] = useState([])
  const [loadingFolders, setLoadingFolders] = useState(true)
  const [folderId, setFolderId] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [days, setDays] = useState('')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState(null)
  const [linkUrl, setLinkUrl] = useState(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false
    listDriveFolders()
      .then(({ folders }) => {
        if (!cancelled) {
          setFolders(folders)
          setError(null)
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
      .finally(() => {
        if (!cancelled) setLoadingFolders(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!folderId) {
      setError('Please select a folder.')
      return
    }
    setCreating(true)
    setError(null)
    setCopied(false)
    try {
      const { shareToken } = await createShareLink({
        folderId,
        days: parseInt(days, 10) || undefined,
        customerName,
      })
      setLinkUrl(`${window.location.origin}/share/${shareToken}`)
    } catch (err) {
      setError(err.message)
    } finally {
      setCreating(false)
    }
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(linkUrl)
      setCopied(true)
    } catch {
      setError('Failed to copy link.')
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="neu-surface w-full max-w-[440px] rounded-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-xl font-semibold text-heading">
            Create share link
          </h3>
          <button
            type="button"
            className="neu-btn flex h-8 w-8 items-center justify-center rounded-full text-lg leading-none"
            onClick={onClose}
          >
            &times;
          </button>
        </div>

        {!linkUrl ? (
          <form className="flex flex-col gap-2" onSubmit={handleCreate}>
            <label htmlFor="share-folder" className="mt-2 text-sm text-heading">
              Folder
            </label>
            <select
              id="share-folder"
              value={folderId}
              onChange={(e) => setFolderId(e.target.value)}
              disabled={loadingFolders}
              className="neu-input rounded-xl px-3 py-2.5 disabled:opacity-60"
            >
              <option value="">
                {loadingFolders ? 'Loading folders...' : 'Select a folder'}
              </option>
              {folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
            </select>

            <label
              htmlFor="share-customer"
              className="mt-2 text-sm text-heading"
            >
              Customer name
            </label>
            <input
              id="share-customer"
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. John Doe"
              className="neu-input rounded-xl px-3 py-2.5"
            />

            <label htmlFor="share-days" className="mt-2 text-sm text-heading">
              Expiry (days)
            </label>
            <input
              id="share-days"
              type="number"
              min="1"
              value={days}
              onChange={(e) => setDays(e.target.value)}
              placeholder="e.g. 7 (leave empty for no expiry)"
              className="neu-input rounded-xl px-3 py-2.5"
            />

            {error && (
              <p className="mt-2 rounded-xl bg-error-soft px-3 py-2 text-sm text-error">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="neu-btn-accent mt-3 rounded-xl py-3"
              disabled={creating || loadingFolders}
            >
              {creating ? 'Creating...' : 'Create link'}
            </button>
          </form>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="rounded-xl bg-success-soft px-3 py-2 text-sm text-success">
              Share link created.
            </p>
            <label htmlFor="share-link" className="mt-2 text-sm text-heading">
              Public link
            </label>
            <div className="flex gap-2">
              <input
                id="share-link"
                type="text"
                readOnly
                value={linkUrl}
                className="neu-input min-w-0 flex-1 rounded-xl px-3 py-2.5"
              />
              <button
                type="button"
                className="neu-btn rounded-xl px-4 py-3 text-sm"
                onClick={handleCopy}
              >
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
            {error && (
              <p className="mt-2 rounded-xl bg-error-soft px-3 py-2 text-sm text-error">
                {error}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default ShareModal