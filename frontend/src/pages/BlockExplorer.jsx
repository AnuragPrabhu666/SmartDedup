import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api'
import { formatDate, formatSize } from '../utils'

function BlockExplorer() {
  const [scans, setScans] = useState([])
  const [scanId, setScanId] = useState('')
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadingReport, setLoadingReport] = useState(false)

  useEffect(() => {
    async function load() {
      const res = await apiFetch('/scans/')
      if (res.ok) {
        const blockScans = res.data.filter((s) => s.method === 'block')
        setScans(blockScans)
        if (blockScans.length > 0) setScanId(String(blockScans[0].id)) // newest first
      }
      setLoading(false)
    }
    load()
  }, [])

  useEffect(() => {
    if (!scanId) return
    async function loadReport() {
      setLoadingReport(true)
      const res = await apiFetch(`/scans/${scanId}/blocks/`)
      setReport(res.ok ? res.data : null)
      setLoadingReport(false)
    }
    loadReport()
  }, [scanId])

  if (loading) return <div className="text-muted">Loading...</div>

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-semibold">Block Explorer</h1>
      <p className="text-muted mt-1 mb-6">See which chunks are shared between your files</p>

      {scans.length === 0 ? (
        <div className="text-sm text-muted">
          No block-level scans yet.{' '}
          <Link to="/dedup" className="text-brand font-medium">
            Run a block-level scan
          </Link>
        </div>
      ) : (
        <>
          <label className="block text-sm text-muted mb-1">Scan</label>
          <select
            value={scanId}
            onChange={(e) => setScanId(e.target.value)}
            className="border border-line rounded-xl px-3 py-2 text-sm bg-card outline-none focus:border-brand"
          >
            {scans.map((s) => (
              <option key={s.id} value={s.id}>
                #{s.id} · {formatDate(s.created_at)} ·{' '}
                {s.chunking === 'cdc' ? 'CDC' : 'Fixed'} {formatSize(s.chunk_size)} ·{' '}
                {s.total_files} file(s)
              </option>
            ))}
          </select>

          {loadingReport && <div className="text-muted mt-6">Loading...</div>}

          {!loadingReport && report && (
            <>
              <div className="grid grid-cols-3 gap-3 mt-6">
                <div className="bg-card border border-line rounded-2xl p-4">
                  <div className="text-xs text-muted">Total chunks</div>
                  <div className="text-xl font-semibold">{report.total_chunks}</div>
                </div>
                <div className="bg-card border border-line rounded-2xl p-4">
                  <div className="text-xs text-muted">Unique chunks</div>
                  <div className="text-xl font-semibold">{report.unique_chunks}</div>
                </div>
                <div className="bg-card border border-line rounded-2xl p-4">
                  <div className="text-xs text-muted">Chunks that repeat</div>
                  <div className="text-xl font-semibold text-brand">{report.repeated_groups}</div>
                </div>
              </div>

              <h2 className="font-medium mt-6 mb-2">Files and their shared data</h2>
              {report.files.length === 0 ? (
                <div className="text-sm text-muted">This scan has no files.</div>
              ) : (
                <div className="grid gap-2">
                  {report.files.map((f) => {
                    const percent =
                      f.total_bytes > 0 ? (f.repeated_bytes / f.total_bytes) * 100 : 0
                    return (
                      <div key={f.id} className="bg-card border border-line rounded-2xl p-4">
                        <div className="flex justify-between text-sm">
                          <span className="font-medium">{f.name}</span>
                          <span className="text-muted">
                            {f.repeated_chunks} of {f.total_chunks} chunks repeat
                          </span>
                        </div>
                        <div className="h-2 bg-page rounded-full mt-2">
                          <div
                            className="h-2 bg-brand rounded-full"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <div className="text-xs text-muted mt-1">
                          {formatSize(f.repeated_bytes)} of {formatSize(f.total_bytes)} (
                          {percent.toFixed(1)}%) is made of chunks that also appear elsewhere
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              <h2 className="font-medium mt-6 mb-2">
                Repeated chunks ({report.shown} of {report.repeated_groups} shown)
              </h2>
              {report.shared_chunks.length === 0 ? (
                <div className="text-sm text-muted">
                  No chunk repeats in this scan, so there is nothing to save.
                </div>
              ) : (
                <div className="grid gap-3">
                  {report.shared_chunks.map((chunk) => (
                    <div
                      key={chunk.sha256}
                      className="bg-card border border-line rounded-2xl p-4"
                    >
                      <div className="flex justify-between text-sm">
                        <span className="font-medium">
                          Appears {chunk.occurrences} times · {formatSize(chunk.size)}
                        </span>
                        <span className="text-xs bg-brand-tint text-brand rounded-full px-2 py-0.5">
                          Save {formatSize(chunk.size * (chunk.occurrences - 1))}
                        </span>
                      </div>
                      <div className="text-xs text-muted mt-1">
                        SHA-256 {chunk.sha256.slice(0, 16)}...
                      </div>
                      <ul className="mt-2 grid gap-1 text-sm">
                        {chunk.locations.map((loc, i) => (
                          <li key={i} className="flex justify-between">
                            <span>{loc.file}</span>
                            <span className="text-xs text-muted">
                              chunk #{loc.index} · starts at byte {loc.offset}
                            </span>
                          </li>
                        ))}
                      </ul>
                      {chunk.occurrences > chunk.locations.length && (
                        <div className="text-xs text-muted mt-1">
                          ...and {chunk.occurrences - chunk.locations.length} more places
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {!loadingReport && !report && (
            <div className="text-sm text-muted mt-6">Could not load this scan.</div>
          )}
        </>
      )}
    </div>
  )
}

export default BlockExplorer