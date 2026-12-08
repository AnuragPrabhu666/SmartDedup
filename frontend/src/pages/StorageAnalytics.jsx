import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api'
import { formatDate, formatSize } from '../utils'

function scanLabel(scan) {
  if (scan.method === 'file') return 'File-level'
  const type = scan.chunking === 'cdc' ? 'CDC' : 'Fixed'
  return `${type} ${formatSize(scan.chunk_size)}`
}

function StatCard({ label, value, accent }) {
  return (
    <div className="bg-card border border-line rounded-2xl p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className={`text-xl font-semibold ${accent ? 'text-brand' : ''}`}>{value}</div>
    </div>
  )
}

function CompareCard({ title, scan }) {
  if (!scan) {
    return (
      <div className="bg-card border border-line rounded-2xl p-4">
        <div className="font-medium">{title}</div>
        <div className="text-sm text-muted mt-2">
          No scan yet.{' '}
          <Link to="/dedup" className="text-brand font-medium">
            Run one
          </Link>
        </div>
      </div>
    )
  }

  const avgChunk = scan.total_chunks > 0 ? Math.round(scan.total_size / scan.total_chunks) : 0
  const rows = [
    ['Scan', `#${scan.id} (${formatDate(scan.created_at)})`],
    ['Target chunk size', formatSize(scan.chunk_size)],
    ['Files', scan.total_files],
    ['Total size', formatSize(scan.total_size)],
    ['Total chunks', scan.total_chunks],
    ['Unique chunks', scan.unique_chunks],
    ['Average chunk size', formatSize(avgChunk)],
    ['Potential savings', `${scan.savings_percent}%`],
  ]

  return (
    <div className="bg-card border border-line rounded-2xl p-4">
      <div className="font-medium mb-2">{title}</div>
      <div className="grid gap-1 text-sm">
        {rows.map(([name, value]) => (
          <div key={name} className="flex justify-between">
            <span className="text-muted">{name}</span>
            <span>{value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function StorageAnalytics() {
  const [files, setFiles] = useState([])
  const [scans, setScans] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const [filesRes, scansRes] = await Promise.all([apiFetch('/files/'), apiFetch('/scans/')])
      if (filesRes.ok) setFiles(filesRes.data)
      if (scansRes.ok) setScans(scansRes.data)
      setLoading(false)
    }
    load()
  }, [])

  if (loading) return <div className="text-muted">Loading...</div>

  const totalStorage = files.reduce((sum, f) => sum + f.size, 0)
  const finished = scans.filter((s) => s.status === 'completed' && s.total_files > 0)
  const bestSavings = finished.reduce((best, s) => Math.max(best, s.savings_percent), 0)

  // The API lists the newest scan first, so reverse the last 10 to read oldest to newest
  const chartScans = finished.slice(0, 10).reverse()
  const chartMax = Math.max(10, ...chartScans.map((s) => s.savings_percent))

  const latestFixed = finished.find((s) => s.method === 'block' && s.chunking === 'fixed')
  const latestCdc = finished.find((s) => s.method === 'block' && s.chunking === 'cdc')
  const differentData =
    latestFixed && latestCdc && latestFixed.total_size !== latestCdc.total_size

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-semibold">Storage Analytics</h1>
      <p className="text-muted mt-1 mb-6">How your storage and your scans compare</p>

      <div className="grid grid-cols-4 gap-3">
        <StatCard label="Files stored" value={files.length} />
        <StatCard label="Storage used" value={formatSize(totalStorage)} />
        <StatCard label="Scans run" value={scans.length} />
        <StatCard label="Best savings found" value={`${bestSavings}%`} accent />
      </div>

      <h2 className="font-medium mt-8 mb-2">Savings per scan</h2>
      {chartScans.length === 0 ? (
        <div className="text-sm text-muted">
          No finished scans yet.{' '}
          <Link to="/dedup" className="text-brand font-medium">
            Run a scan
          </Link>
        </div>
      ) : (
        <div className="bg-card border border-line rounded-2xl p-4">
          <div className="flex items-end gap-3 h-48">
            {chartScans.map((s) => (
              <div
                key={s.id}
                className="flex-1 flex flex-col items-center justify-end h-full min-w-0"
                title={`Scan #${s.id}: ${scanLabel(s)}, ${s.savings_percent}% savings`}
              >
                <div className="text-xs text-muted mb-1">{s.savings_percent}%</div>
                <div
                  className={`w-full rounded-t-lg ${s.method === 'file' ? 'bg-muted' : 'bg-brand'}`}
                  style={{ height: `${(s.savings_percent / chartMax) * 85}%`, minHeight: '3px' }}
                />
              </div>
            ))}
          </div>
          <div className="flex gap-3 mt-2">
            {chartScans.map((s) => (
              <div key={s.id} className="flex-1 text-center min-w-0">
                <div className="text-xs font-medium">#{s.id}</div>
                <div className="text-[10px] text-muted truncate">{scanLabel(s)}</div>
              </div>
            ))}
          </div>
          <div className="flex gap-4 text-xs text-muted mt-3">
            <span className="flex items-center gap-1">
              <span className="inline-block w-3 h-3 rounded bg-muted" /> File-level
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block w-3 h-3 rounded bg-brand" /> Block-level
            </span>
          </div>
        </div>
      )}

      <h2 className="font-medium mt-8 mb-2">Fixed-size vs CDC</h2>
      <p className="text-sm text-muted mb-3">Your most recent block-level scan of each type.</p>
      <div className="grid grid-cols-2 gap-3">
        <CompareCard title="Fixed-size" scan={latestFixed} />
        <CompareCard title="CDC" scan={latestCdc} />
      </div>
      {differentData && (
        <p className="text-xs text-muted mt-2">
          These scans covered different amounts of data, so the comparison is only fair if you
          ran them on the same files. Run both again after your last upload to compare them
          properly.
        </p>
      )}
    </div>
  )
}

export default StorageAnalytics