import { useEffect, useState } from 'react'
import { CloudUpload, File as FileIcon, Trash2 } from 'lucide-react'
import { apiFetch } from '../api'

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function UploadFiles() {
  const [files, setFiles] = useState([])
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [unzip, setUnzip] = useState(true)
  const [message, setMessage] = useState(null)

  async function loadFiles() {
    const { ok, data } = await apiFetch('/files/')
    if (ok) setFiles(data)
  }

  useEffect(() => {
    loadFiles()
  }, [])

  async function uploadFiles(fileList) {
    if (fileList.length === 0) return
    setBusy(true)
    setMessage(null)

    let uploaded = 0
    const errors = []

    for (const file of fileList) {
      const isZip = file.name.toLowerCase().endsWith('.zip')
      const path = isZip && unzip ? '/files/upload-zip/' : '/files/'

      const formData = new FormData()
      formData.append('file', file)

      const { ok, data } = await apiFetch(path, { method: 'POST', body: formData })
      if (ok) {
        uploaded += data.count ?? 1
      } else {
        errors.push(`${file.name}: ${data?.detail || 'upload failed'}`)
      }
    }

    setBusy(false)
    await loadFiles()
    if (errors.length > 0) {
      setMessage({ type: 'error', text: errors.join(' | ') })
    } else {
      setMessage({ type: 'success', text: `${uploaded} file(s) uploaded.` })
    }
  }

  function handleDrop(event) {
    event.preventDefault()
    setDragging(false)
    uploadFiles(Array.from(event.dataTransfer.files))
  }

  function handlePick(event) {
    const picked = Array.from(event.target.files)
    event.target.value = '' // lets you pick the same file again later
    uploadFiles(picked)
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this file?')) return
    const { ok } = await apiFetch(`/files/${id}/`, { method: 'DELETE' })
    if (ok) loadFiles()
  }

  // How many files share each SHA-256 fingerprint
  const hashCounts = {}
  files.forEach((f) => {
    hashCounts[f.sha256] = (hashCounts[f.sha256] || 0) + 1
  })

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Upload Files</h1>
      <p className="text-muted mt-1 mb-6">Upload single files or a ZIP archive</p>

      <label
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`block cursor-pointer border-2 border-dashed rounded-2xl p-10 text-center bg-card ${
          dragging ? 'border-brand bg-brand-tint' : 'border-line'
        }`}
      >
        <CloudUpload className="mx-auto text-brand" size={36} />
        <div className="font-medium mt-2">
          {busy ? 'Uploading...' : 'Drag files here or click to browse'}
        </div>
        <div className="text-sm text-muted">Supports any file and .zip archives</div>
        <input type="file" multiple className="hidden" onChange={handlePick} disabled={busy} />
      </label>

      <label className="flex items-center gap-2 text-sm text-muted mt-3">
        <input type="checkbox" checked={unzip} onChange={(e) => setUnzip(e.target.checked)} />
        Unpack ZIP files into separate files
      </label>

      {message && (
        <div
          className={`rounded-xl px-4 py-2 text-sm mt-4 ${
            message.type === 'error' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'
          }`}
        >
          {message.text}
        </div>
      )}

      <h2 className="text-lg font-semibold mt-8 mb-3">Your files ({files.length})</h2>

      {files.length === 0 ? (
        <div className="text-muted text-sm">No files yet. Upload your first file above.</div>
      ) : (
        <div className="grid gap-2">
          {files.map((f) => (
            <div
              key={f.id}
              className="bg-card border border-line rounded-xl px-4 py-3 flex items-center gap-3"
            >
              <FileIcon size={20} className="text-brand shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">{f.original_name}</div>
                <div className="text-xs text-muted">
                  {formatSize(f.size)} · SHA-256 {f.sha256.slice(0, 10)}...
                </div>
              </div>
              {hashCounts[f.sha256] > 1 && (
                <span className="text-xs bg-brand-tint text-brand rounded-full px-2 py-0.5">
                  Duplicate
                </span>
              )}
              <button
                onClick={() => handleDelete(f.id)}
                className="text-muted hover:text-red-600"
                title="Delete"
              >
                <Trash2 size={18} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default UploadFiles