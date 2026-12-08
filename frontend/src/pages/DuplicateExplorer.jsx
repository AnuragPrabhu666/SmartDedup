import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import { apiFetch } from '../api'
import { formatDate, formatSize } from '../utils'

function DuplicateExplorer() {
  const [files, setFiles] = useState([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [onlyDuplicates, setOnlyDuplicates] = useState(true)

  useEffect(() => {
    async function load() {
      const res = await apiFetch('/files/')
      if (res.ok) setFiles(res.data)
      setLoading(false)
    }
    load()
  }, [])

  // Put files with the same SHA-256 into the same group
  const byHash = {}
  files.forEach((f) => {
    if (!byHash[f.sha256]) byHash[f.sha256] = []
    byHash[f.sha256].push(f)
  })

  const text = query.trim().toLowerCase()
  const groups = Object.entries(byHash)
    .map(([sha256, groupFiles]) => ({
      sha256,
      files: groupFiles,
      size: groupFiles[0].size,
    }))
    .filter((g) => !onlyDuplicates || g.files.length > 1)
    .filter(
      (g) =>
        text === '' ||
        g.sha256.includes(text) ||
        g.files.some((f) => f.original_name.toLowerCase().includes(text))
    )
    .sort((a, b) => b.files.length - a.files.length || b.size - a.size)

  const duplicateGroups = Object.values(byHash).filter((g) => g.length > 1).length

  if (loading) return <div className="text-muted">Loading...</div>

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Duplicate Explorer</h1>
      <p className="text-muted mt-1 mb-6">
        Browse your files grouped by their SHA-256 fingerprint
      </p>

      {files.length === 0 ? (
        <div className="text-sm text-muted">
          You have no files yet.{' '}
          <Link to="/upload" className="text-brand font-medium">
            Upload some files
          </Link>
        </div>
      ) : (
        <>
          <div className="flex gap-3 items-center">
            <div className="flex-1 flex items-center gap-2 bg-card border border-line rounded-xl px-3 py-2">
              <Search size={16} className="text-muted" />
              <input
                className="flex-1 outline-none bg-transparent text-sm"
                placeholder="Search by file name or SHA-256..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-muted whitespace-nowrap">
              <input
                type="checkbox"
                checked={onlyDuplicates}
                onChange={(e) => setOnlyDuplicates(e.target.checked)}
              />
              Duplicates only
            </label>
          </div>

          <p className="text-xs text-muted mt-2 mb-4">
            {files.length} file(s) · {duplicateGroups} group(s) with duplicates · showing{' '}
            {groups.length} group(s)
          </p>

          {groups.length === 0 ? (
            <div className="text-sm text-muted">
              {onlyDuplicates && text === ''
                ? 'No duplicates found. Nice and tidy!'
                : 'No groups match your search.'}
            </div>
          ) : (
            <div className="grid gap-3">
              {groups.map((g) => (
                <div key={g.sha256} className="bg-card border border-line rounded-2xl p-4">
                  <div className="flex justify-between items-center text-sm">
                    <span className="font-medium">
                      {g.files.length} {g.files.length === 1 ? 'file' : 'identical files'} ·{' '}
                      {formatSize(g.size)} each
                    </span>
                    {g.files.length > 1 ? (
                      <span className="text-xs bg-brand-tint text-brand rounded-full px-2 py-0.5">
                        Save {formatSize(g.size * (g.files.length - 1))}
                      </span>
                    ) : (
                      <span className="text-xs bg-page text-muted rounded-full px-2 py-0.5">
                        Unique
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-muted mt-1 break-all">SHA-256 {g.sha256}</div>
                  <ul className="mt-2 grid gap-1">
                    {g.files.map((f) => (
                      <li key={f.id} className="flex justify-between text-sm">
                        <span>{f.original_name}</span>
                        <span className="text-xs text-muted">{formatDate(f.uploaded_at)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {duplicateGroups > 0 && (
            <p className="text-sm text-muted mt-6">
              Ready to free up space?{' '}
              <Link to="/dedup" className="text-brand font-medium">
                Run a scan
              </Link>{' '}
              and then use the Cleanup Center.
            </p>
          )}
        </>
      )}
    </div>
  )
}

export default DuplicateExplorer