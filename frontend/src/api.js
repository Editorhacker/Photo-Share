const API_BASE = 'https://photo-share-u8v4.onrender.com/api/v1'

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  })

  const data = await res.json().catch(() => ({}))

  if (!res.ok) {
    throw new Error(data.message || `Request failed with status ${res.status}`)
  }

  return data
}

export const registerUser = ({ fullName, email, password }) =>
  request('/users/register', {
    method: 'POST',
    body: JSON.stringify({ fullName, email, password }),
  })

export const loginUser = ({ email, password }) =>
  request('/users/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })

export const logoutUser = () =>
  request('/users/logout', { method: 'POST' })

export const connectDrive = () => request('/drive/connect')

export const createShareLink = ({ folderId, days, customerName }) =>
  request('/drive/shareFolder', {
    method: 'POST',
    body: JSON.stringify({ folderId, days, customerName }),
  })

export const createDriveFolder = (folderName) =>
  request('/drive/createfolder', {
    method: 'POST',
    body: JSON.stringify({ folderName }),
  })

export const deleteDriveFolder = (folderId) =>
  request('/drive/deleteFolder', {
    method: 'DELETE',
    body: JSON.stringify({ folderId }),
  })

export const listDriveFolders = () => request('/drive/listFoler')

export const listDriveImages = (folderId) =>
  request(`/drive/listImage?folderId=${encodeURIComponent(folderId)}`)

export const driveImageUrl = (fileId) => `${API_BASE}/drive/image/${fileId}`

export const fetchPublicPhotos = (shareToken, pageToken) =>
  request(
    `/share/${shareToken}/photos${
      pageToken ? `?pageToken=${encodeURIComponent(pageToken)}` : ''
    }`,
  )

export const publicPhotoUrl = (fileId, shareToken) =>
  `${API_BASE}/share/view/${fileId}?shareToken=${encodeURIComponent(shareToken)}`

export const getSelectionFolder = (shareToken) =>
  request(`/share/${shareToken}/selection-folder`)

export const selectImage = (shareToken, { fileId, name }) =>
  request(`/share/${shareToken}/select`, {
    method: 'POST',
    body: JSON.stringify({ fileId, fileName: name }),
  })

export const deselectImage = (shareToken, { name }) =>
  request(`/share/${shareToken}/deselect`, {
    method: 'POST',
    body: JSON.stringify({ fileName: name }),
  })

export const listSelectionFolders = () =>
  request('/drive/listSelections')

export function uploadDriveImage(folderId, file, onProgress) {
  return new Promise((resolve, reject) => {
    const formData = new FormData()
    formData.append('image', file)
    formData.append('folderId', folderId)

    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${API_BASE}/drive/uploadImage`)
    xhr.withCredentials = true

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100))
      }
    }

    xhr.onload = () => {
      let data = {}
      try {
        data = JSON.parse(xhr.responseText)
      } catch {
        // ignore parse errors; fall through to status check
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data)
      } else {
        reject(new Error(data.message || `Upload failed with status ${xhr.status}`))
      }
    }

    xhr.onerror = () => reject(new Error('Network error during upload'))

    xhr.send(formData)
  })
}
