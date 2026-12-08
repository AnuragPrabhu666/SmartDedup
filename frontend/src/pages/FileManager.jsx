import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, File as FileIcon, Search, Trash2, Upload } from 'lucide-react'
import { apiDownload, apiFetch } from '../api'
import { formatDate, formatSize } from '../utils'

function FileManager() {
  const [files, setFiles] = useState([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [extension, setExtension] = useState('all')
  const [sort, setSort] = useState('newest')
  const [selected, setSelected] = useState([])
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')

  async function loadFiles() {
    setLoading(true)
    const res = await apiFetch('/files/')
    if (res.ok) setFiles(res.data)
    else setError(res.data?.detail || 'Could not load files.')
    setLoading(false)
  }

  useEffect(() => {
    loadFiles()
  }, [])

  const hashCounts = useMemo(() => {
    const counts = {}
    files.forEach((file) => {
      counts[file.sha256] = (counts[file.sha256] || 0) + 1
    })
    return counts
  }, [files])

  const extensions = useMemo(() => {
    const names = new Set()
    files.forEach((file) => {
      const name = file.original_name.toLowerCase()
      const dot = name.lastIndexOf('.')
      names.add(dot > -1 ? name.slice(dot + 1) : 'none')
    })
    return Array.from(names).sort()
  }, [files])

  const visibleFiles = useMemo(() => {
    const text = query.trim().toLowerCase()
    const filtered = files.filter((file) => {
      const name = file.original_name.toLowerCase()
      const dot = name.lastIndexOf('.')
      const fileExtension = dot > -1 ? name.slice(dot + 1) : 'none'
      const matchesText =
        text === '' || name.includes(text) || file.sha256.toLowerCase().includes(text)
      return matchesText && (extension === 'all' || fileExtension === extension)
    })

    return [...filtered].sort((a, b) => {
      if (sort === 'oldest') return new Date(a.uploaded_at) - new Date(b.uploaded_at)
      if (sort === 'name') return a.original_name.localeCompare(b.original_name)
      if (sort === 'largest') return b.size - a.size
      if (sort === 'smallest') return a.size - b.size
      return new Date(b.uploaded_at) - new Date(a.uploaded_at)
    })
  }, [files, query, extension, sort])

  const totalSize = files.reduce((sum, file) => sum + file.size, 0)
  const duplicateCount = files.filter((file) => hashCounts[file.sha256] > 1).length

  function toggleSelected(id) {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    )
  }

  function toggleVisible() {
    const visibleIds = visibleFiles.map((file) => file.id)
    const allVisibleSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selected.includes(id))
    setSelected((current) =>
      allVisibleSelected
        ? current.filter((id) => !visibleIds.includes(id))
        : Array.from(new Set([...current, ...visibleIds]))
    )
  }

  async function deleteFiles(ids) {
    if (
      ids.length === 0 ||
      !window.confirm(`Delete ${ids.length} selected file(s)? This cannot be undone.`)
    ) {
      return
    }

    setWorking(true)
    setError('')
    const results = await Promise.all(
      ids.map((id) => apiFetch(`/files/${id}/`, { method: 'DELETE' }))
    )
    const failures = results.filter((result) => !result.ok).length
    setSelected([])
    setWorking(false)
    await loadFiles()
    if (failures > 0) setError(`${failures} file(s) could not be deleted.`)
  }

  async function downloadFile(file) {
    setError('')
    const result = await apiDownload(
      `/files/${file.id}/download/`,
      file.original_name
    )
    if (!result.ok) setError(result.detail)
  }

  if (loading) return <div className="text-muted">Loading...</div>

  return (
    <div className="max-w-5xl">
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold">File Manager</h1>
          <p className="text-muted mt-1">Browse, filter, download, and delete uploaded files</p>
        </div>
        <Link
          to="/upload"
          className="flex items-center gap-2 bg-brand text-white rounded-xl px-4 py-2 text-sm font-medium shrink-0"
        >
          <Upload size={16} />
          Upload
        </Link>
      </div>

      {error && (
        <div className="bg-red-50 text-red-700 rounded-xl px-4 py-3 text-sm mb-4">{error}</div>
      )}

      {files.length === 0 ? (
        <div className="bg-card border border-line rounded-2xl p-8 text-center">
          <FileIcon className="mx-auto text-muted" size={32} />
          <div className="font-medium mt-3">No files uploaded</div>
          <div className="text-sm text-muted mt-1 mb-4">
            Upload files to start managing your storage.
          </div>
          <Link
            to="/upload"
            className="inline-flex items-center gap-2 bg-brand text-white rounded-xl px-4 py-2 text-sm font-medium"
          >
            <Upload size={16} />
            Upload files
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3 mb-4">
            <div className="bg-card border border-line rounded-2xl p-4">
              <div className="text-xs text-muted">Total files</div>
              <div className="text-xl font-semibold mt-1">{files.length}</div>
            </div>
            <div className="bg-card border border-line rounded-2xl p-4">
              <div className="text-xs text-muted">Storage used</div>
              <div className="text-xl font-semibold mt-1">{formatSize(totalSize)}</div>
            </div>
            <div className="bg-card border border-line rounded-2xl p-4">
              <div className="text-xs text-muted">Files with duplicates</div>
              <div className="text-xl font-semibold mt-1">{duplicateCount}</div>
            </div>
          </div>

          <div className="flex gap-3 mb-3">
            <div className="flex-1 flex items-center gap-2 bg-card border border-line rounded-xl px-3 py-2">
              <Search size={16} className="text-muted" />
              <input
                className="flex-1 outline-none bg-transparent text-sm"
                placeholder="Search name or SHA-256..."
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <select
              value={extension}
              onChange={(event) => setExtension(event.target.value)}
              className="border border-line rounded-xl px-3 py-2 text-sm bg-card outline-none"
            >
              <option value="all">All types</option>
              {extensions.map((item) => (
                <option key={item} value={item}>
                  .{item}
                </option>
              ))}
            </select>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value)}
              className="border border-line rounded-xl px-3 py-2 text-sm bg-card outline-none"
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="name">Name</option>
              <option value="largest">Largest</option>
              <option value="smallest">Smallest</option>
            </select>
          </div>

          {selected.length > 0 && (
            <div className="flex items-center justify-between bg-brand-tint border border-brand rounded-xl px-4 py-2 mb-3">
              <span className="text-sm font-medium">{selected.length} selected</span>
              <button
                onClick={() => deleteFiles(selected)}
                disabled={working}
                className="flex items-center gap-2 text-sm text-red-700 font-medium disabled:opacity-60"
              >
                <Trash2 size={16} />
                Delete selected
              </button>
            </div>
          )}

          <div className="text-xs text-muted mb-2">
            Showing {visibleFiles.length} of {files.length} file(s)
          </div>

          {visibleFiles.length === 0 ? (
            <div className="text-sm text-muted bg-card border border-line rounded-2xl p-6">
              No files match the current filters.
            </div>
          ) : (
            <div className="bg-card border border-line rounded-2xl overflow-hidden">
              <div className="grid grid-cols-[32px_minmax(0,1fr)_100px_180px_72px] gap-3 items-center px-4 py-2 border-b border-line text-xs text-muted">
                <input
                  type="checkbox"
                  checked={
                    visibleFiles.length > 0 &&
                    visibleFiles.every((file) => selected.includes(file.id))
                  }
                  onChange={toggleVisible}
                  aria-label="Select visible files"
                />
                <span>File</span>
                <span>Size</span>
                <span>Uploaded</span>
                <span className="text-right">Actions</span>
              </div>
              {visibleFiles.map((file) => (
                <div
                  key={file.id}
                  className="grid grid-cols-[32px_minmax(0,1fr)_100px_180px_72px] gap-3 items-center px-4 py-3 border-b border-line last:border-b-0"
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(file.id)}
                    onChange={() => toggleSelected(file.id)}
                    aria-label={`Select ${file.original_name}`}
                  />
                  <div className="flex items-center gap-3 min-w-0">
                    <FileIcon size={18} className="text-brand shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{file.original_name}</div>
                      <div className="text-xs text-muted flex items-center gap-2">
                        <span>SHA-256 {file.sha256.slice(0, 10)}...</span>
                        {hashCounts[file.sha256] > 1 && (
                          <span className="text-brand">Duplicate</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-sm">{formatSize(file.size)}</div>
                  <div className="text-xs text-muted">{formatDate(file.uploaded_at)}</div>
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => downloadFile(file)}
                      className="text-muted hover:text-brand"
                      title="Download"
                    >
                      <Download size={18} />
                    </button>
                    <button
                      onClick={() => deleteFiles([file.id])}
                      disabled={working}
                      className="text-muted hover:text-red-600 disabled:opacity-60"
                      title="Delete"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default FileManager
