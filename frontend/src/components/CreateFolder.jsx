import { useCallback, useEffect, useState } from 'react'
import { createDriveFolder, deleteDriveFolder, listDriveFolders, listSelectionFolders } from '../api.js'
import FolderView from './FolderView.jsx'
import SelectionView from './SelectionView.jsx'

function CreateFolder() {
  const [folderName, setFolderName] = useState('')
  const [creating, setCreating] = useState(false)
  const [loadingFolders, setLoadingFolders] = useState(true)
  const [folders, setFolders] = useState([])
  const [selections, setSelections] = useState([])
  const [activeFolder, setActiveFolder] = useState(null)
  const [activeSelection, setActiveSelection] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  const loadFolders = useCallback(async () => {
    try {
      const { folders } = await listDriveFolders()
      setFolders(folders)
      setError(null)
    } catch (err) {
      setError(err.message)
    }
  }, [])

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

  useEffect(() => {
    let cancelled = false
    listSelectionFolders()
      .then(({ selections }) => {
        if (!cancelled) {
          setSelections(selections)
          setError(null)
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!folderName.trim()) return
    setCreating(true)
    setError(null)
    setSuccess(null)
    try {
      const { folderId, message } = await createDriveFolder(folderName.trim())
      setSuccess(`${message} (${folderId})`)
      setFolderName('')
      setLoadingFolders(true)
      await loadFolders()
      setLoadingFolders(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setCreating(false)
    }
  }

  const handleDeleteFolder = async (folder) => {
    if (!window.confirm(`Delete folder "${folder.name}" and all its images?`)) return
    setDeletingId(folder.id)
    setError(null)
    setSuccess(null)
    try {
      await deleteDriveFolder(folder.id)
      setSuccess('Folder deleted successfully.')
      await loadFolders()
    } catch (err) {
      setError(err.message)
    } finally {
      setDeletingId(null)
    }
  }

  if (activeFolder) {
    return (
      <FolderView
        folder={activeFolder}
        onBack={() => {
          setActiveFolder(null)
          loadFolders()
        }}
      />
    )
  }

  if (activeSelection) {
    return (
      <SelectionView
        selection={activeSelection}
        onBack={() => {
          setActiveSelection(null)
          loadFolders()
        }}
      />
    )
  }

  return (
    <div className="mt-4 border-t border-white/40 pt-4">
      <h3 className="mb-3 text-lg font-semibold text-heading">Folders</h3>

      <form className="flex gap-3" onSubmit={handleSubmit}>
        <input
          type="text"
          value={folderName}
          onChange={(e) => setFolderName(e.target.value)}
          placeholder="Folder name"
          required
          className="neu-input flex-1 rounded-xl px-3 py-2.5"
        />
        <button
          type="submit"
          className="neu-btn-accent text-[16px] rounded-xl px-6 py-2.5"
          disabled={creating}
        >
          {creating ? 'Creating...' : 'Create folder'}
        </button>
      </form>

      {success && (
        <p className="mt-2 rounded-xl bg-success-soft px-3 py-2 text-sm text-success">
          {success}
        </p>
      )}
      {error && (
        <p className="mt-2 rounded-xl bg-error-soft px-3 py-2 text-sm text-error">
          {error}
        </p>
      )}

      <ul className="mt-4 flex flex-col gap-2">
        {loadingFolders && (
          <li className="neu-well-sm rounded-xl px-3 py-2.5 text-center text-text-secondary">
            Loading folders...
          </li>
        )}
        {!loadingFolders && folders.length === 0 && (
          <li className="neu-well-sm rounded-xl px-3 py-2.5 text-center text-text-secondary">
            No folders yet.
          </li>
        )}
        {folders.map((folder) => (
          <li key={folder.id} className="flex items-center gap-2">
            <button
              type="button"
              className="neu-btn w-full rounded-xl px-3 py-2.5 text-left text-[15px]"
              onClick={() => setActiveFolder(folder)}
            >
              {folder.name}
            </button>
            <button
              type="button"
              className="neu-btn shrink-0 rounded-xl px-3 py-2.5 text-[15px] text-error"
              onClick={() => handleDeleteFolder(folder)}
              disabled={deletingId === folder.id}
              aria-label={`Delete ${folder.name}`}
            >
              {deletingId === folder.id ? 'Deleting...' : 'Delete'}
            </button>
          </li>
        ))}
      </ul>

      {selections.length > 0 && (
        <div className="mt-6">
          <h3 className="mb-3 text-lg font-semibold text-heading">Client Selections</h3>
          <ul className="flex flex-col gap-2">
            {selections.map((selection) => (
              <li key={selection.albumId} className="flex items-center gap-2">
                <button
                  type="button"
                  className="neu-btn w-full rounded-xl px-3 py-2.5 text-left text-[15px]"
                  onClick={() => setActiveSelection(selection)}
                >
                  <div className="flex items-center justify-between">
                    <span>
                      {selection.albumName} - {selection.selectedCount} selected
                    </span>
                    <span className="text-sm text-text-secondary">
                      {selection.expiresAt ? new Date(selection.expiresAt).toLocaleDateString() : 'No expiry'}
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export default CreateFolder