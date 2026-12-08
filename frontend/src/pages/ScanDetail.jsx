import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { apiFetch } from '../api'
import { formatDate, formatSize } from '../utils'

function ScanDetail() {
  const { id } = useParams()
  const [scan, setScan] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      setLoading(true)
      const res = await apiFetch(`/scans/${id}/`)
      setScan(res.ok ? res.data : null)
      setLoading(false)
    }
    load()
  }, [id])

  if (loading) return <div className="text-muted">Loading...</div>

  return (
    <div className="max-w-3xl">
      <Link to="/history" className="flex items-center gap-1 text-sm text-brand mb-4">
        <ArrowLeft size={16} />
        Back to Scan History
      </Link>

      {!scan ? (
        <div className="text-muted">Scan not found.</div>
      ) : (
        <>
          <h1 className="text-2xl font-semibold">Scan #{scan.id}</h1>
          <p className="text-muted mt-1 mb-6">
            {scan.method === 'file' ? 'File-level' : 'Block-level'} scan ·{' '}
            {formatDate(scan.created_at)} · {scan.status}
          </p>

          <div className="grid grid-cols-4 gap-3">
            <div className="bg-card border border-line rounded-2xl p-4">
              <div className="text-xs text-muted">Files scanned</div>
              <div className="text-xl font-semibold">{scan.total_files}</div>
            </div>
            <div className="bg-card border border-line rounded-2xl p-4">
              <div className="text-xs text-muted">Total size</div>
              <div className="text-xl font-semibold">{formatSize(scan.total_size)}</div>
            </div>
            <div className="bg-card border border-line rounded-2xl p-4">
              <div className="text-xs text-muted">Duplicates</div>
              <div className="text-xl font-semibold">{scan.duplicate_files}</div>
            </div>
            <div className="bg-card border border-line rounded-2xl p-4">
              <div className="text-xs text-muted">Savings</div>
              <div className="text-xl font-semibold text-brand">{scan.savings_percent}%</div>
            </div>
          </div>

          <h2 className="font-medium mt-6 mb-2">Duplicate groups ({scan.groups.length})</h2>
          {scan.groups.length === 0 ? (
            <div className="text-sm text-muted">No duplicates were found in this scan.</div>
          ) : (
            <div className="grid gap-3">
              {scan.groups.map((group) => (
                <div key={group.id} className="bg-card border border-line rounded-2xl p-4">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">
                      {group.copies} identical copies · {formatSize(group.file_size)} each
                    </span>
                    <span className="text-brand">
                      Save {formatSize(group.reclaimable_bytes)}
                    </span>
                  </div>
                  <div className="text-xs text-muted mt-1">
                    SHA-256 {group.sha256.slice(0, 16)}...
                  </div>
                  <ul className="text-sm mt-2 list-disc list-inside">
                    {group.files.map((f) => (
                      <li key={f.id}>{f.name}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          <p className="text-xs text-muted mt-4">
            This is a snapshot from when the scan ran. Files you removed since then may no
            longer exist.
          </p>
        </>
      )}
    </div>
  )
}

export default ScanDetail