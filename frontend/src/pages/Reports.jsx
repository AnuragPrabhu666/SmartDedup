import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download } from 'lucide-react'
import { apiFetch } from '../api'
import { formatDate, formatSize } from '../utils'

// Wrap one value for a CSV file
function csvCell(value) {
  let text = String(value ?? '')
  // Stop spreadsheet programs from running a file name like "=1+1" as a formula
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = "'" + text
  return `"${text.replace(/"/g, '""')}"`
}

function downloadCsv(filename, rows) {
  const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n')
  // The \uFEFF at the start lets Excel read non-English file names correctly
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function methodLabel(scan) {
  if (scan.method === 'file') return 'File-level'
  return `${scan.chunking === 'cdc' ? 'CDC' : 'Fixed-size'} ${formatSize(scan.chunk_size)}`
}

function Reports() {
  const [scans, setScans] = useState([])
  const [scanId, setScanId] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    async function load() {
      const res = await apiFetch('/scans/')
      if (res.ok) {
        const done = res.data.filter((s) => s.status === 'completed')
        setScans(done)
        if (done.length > 0) setScanId(String(done[0].id)) // newest first
      }
      setLoading(false)
    }
    load()
  }, [])

  const scan = scans.find((s) => String(s.id) === scanId)

  function downloadSummary() {
    const isBlock = scan.method === 'block'
    const rows = [
      ['Field', 'Value'],
      ['Scan ID', scan.id],
      ['Method', scan.method === 'file' ? 'File-level' : 'Block-level'],
    ]
    if (isBlock) {
      rows.push(
        ['Chunking', scan.chunking === 'cdc' ? 'CDC' : 'Fixed-size'],
        ['Chunk size (bytes)', scan.chunk_size],
        ['Total chunks', scan.total_chunks],
        ['Unique chunks', scan.unique_chunks]
      )
    }
    rows.push(
      ['Date', formatDate(scan.created_at)],
      ['Status', scan.status],
      ['Files scanned', scan.total_files],
      ['Total size (bytes)', scan.total_size],
      [isBlock ? 'Files sharing data' : 'Duplicate files', scan.duplicate_files],
      ['Potential savings (bytes)', scan.reclaimable_bytes],
      ['Potential savings (%)', scan.savings_percent]
    )
    downloadCsv(`smartdedup-scan-${scan.id}-summary.csv`, rows)
  }

  async function downloadDetails() {
    setBusy(true)
    setError('')

    if (scan.method === 'file') {
      const res = await apiFetch(`/scans/${scan.id}/`)
      setBusy(false)
      if (!res.ok) {
        setError('Could not load the scan details.')
        return
      }
      const rows = [
        ['Group', 'SHA-256', 'Copies', 'File size (bytes)', 'Reclaimable (bytes)', 'File ID', 'File name'],
      ]
      res.data.groups.forEach((g, i) => {
        g.files.forEach((f) => {
          rows.push([i + 1, g.sha256, g.copies, g.file_size, g.reclaimable_bytes, f.id, f.name])
        })
      })
      downloadCsv(`smartdedup-scan-${scan.id}-duplicates.csv`, rows)
    } else {
      const res = await apiFetch(`/scans/${scan.id}/blocks/`)
      setBusy(false)
      if (!res.ok) {
        setError('Could not load the chunk details.')
        return
      }
      const rows = [
        ['SHA-256', 'Chunk size (bytes)', 'Times it appears', 'File', 'Chunk number', 'Starts at byte'],
      ]
      res.data.shared_chunks.forEach((c) => {
        c.locations.forEach((loc) => {
          rows.push([c.sha256, c.size, c.occurrences, loc.file, loc.index, loc.offset])
        })
      })
      downloadCsv(`smartdedup-scan-${scan.id}-repeated-chunks.csv`, rows)
    }
  }

  if (loading) return <div className="text-muted">Loading...</div>

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Reports</h1>
      <p className="text-muted mt-1 mb-6">Download your scan results as CSV files for Excel</p>

      {scans.length === 0 ? (
        <div className="text-sm text-muted">
          No finished scans yet.{' '}
          <Link to="/dedup" className="text-brand font-medium">
            Run a scan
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
                #{s.id} · {formatDate(s.created_at)} · {methodLabel(s)} · {s.total_files} file(s)
              </option>
            ))}
          </select>

          {scan && (
            <>
              <div className="grid grid-cols-4 gap-3 mt-6">
                <div className="bg-card border border-line rounded-2xl p-4">
                  <div className="text-xs text-muted">Method</div>
                  <div className="text-sm font-semibold mt-1">{methodLabel(scan)}</div>
                </div>
                <div className="bg-card border border-line rounded-2xl p-4">
                  <div className="text-xs text-muted">Files</div>
                  <div className="text-xl font-semibold">{scan.total_files}</div>
                </div>
                <div className="bg-card border border-line rounded-2xl p-4">
                  <div className="text-xs text-muted">Total size</div>
                  <div className="text-xl font-semibold">{formatSize(scan.total_size)}</div>
                </div>
                <div className="bg-card border border-line rounded-2xl p-4">
                  <div className="text-xs text-muted">Savings</div>
                  <div className="text-xl font-semibold text-brand">{scan.savings_percent}%</div>
                </div>
              </div>

              <div className="grid gap-3 mt-6">
                <div className="bg-card border border-line rounded-2xl p-4 flex items-center justify-between">
                  <div>
                    <div className="font-medium">Scan summary</div>
                    <div className="text-sm text-muted">One row for each number in this scan.</div>
                  </div>
                  <button
                    onClick={downloadSummary}
                    className="flex items-center gap-2 bg-brand text-white rounded-xl px-4 py-2 text-sm font-medium"
                  >
                    <Download size={16} />
                    Summary CSV
                  </button>
                </div>

                <div className="bg-card border border-line rounded-2xl p-4 flex items-center justify-between">
                  <div>
                    <div className="font-medium">
                      {scan.method === 'file' ? 'Duplicate files' : 'Repeated chunks'}
                    </div>
                    <div className="text-sm text-muted">
                      {scan.method === 'file'
                        ? 'Every duplicate group and the files in it.'
                        : 'The 50 most repeated chunks and where each one sits (up to 20 places each).'}
                    </div>
                  </div>
                  <button
                    onClick={downloadDetails}
                    disabled={busy}
                    className="flex items-center gap-2 border border-line rounded-xl px-4 py-2 text-sm font-medium hover:bg-page disabled:opacity-60"
                  >
                    <Download size={16} />
                    {busy ? 'Preparing...' : 'Details CSV'}
                  </button>
                </div>
              </div>
            </>
          )}

          {error && (
            <div className="bg-red-50 text-red-700 text-sm rounded-xl px-4 py-2 mt-4">{error}</div>
          )}
        </>
      )}
    </div>
  )
}

export default Reports