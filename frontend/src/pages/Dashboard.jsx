import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Files, Database, Copy, Leaf } from 'lucide-react'
import { apiFetch } from '../api'

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

function Dashboard() {
  const [files, setFiles] = useState([])
  const [scans, setScans] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const [filesRes, scansRes] = await Promise.all([
        apiFetch('/files/'),
        apiFetch('/scans/'),
      ])
      if (filesRes.ok) setFiles(filesRes.data)
      if (scansRes.ok) setScans(scansRes.data)
      setLoading(false)
    }
    load()
  }, [])

  const totalSize = files.reduce((sum, f) => sum + f.size, 0)
  const latestScan = scans[0] // the API lists the newest scan first

  const stats = [
    { label: 'Total files', value: files.length, icon: Files },
    { label: 'Storage used', value: formatSize(totalSize), icon: Database },
    {
      label: 'Duplicates found',
      value: latestScan ? latestScan.duplicate_files : '-',
      icon: Copy,
    },
    {
      label: 'Space you can save',
      value: latestScan ? formatSize(latestScan.reclaimable_bytes) : '-',
      icon: Leaf,
    },
  ]

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <p className="text-muted mt-1 mb-6">Overview of your storage and scans</p>

      {loading ? (
        <div className="text-muted">Loading...</div>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-3">
            {stats.map((s) => (
              <div key={s.label} className="bg-card border border-line rounded-2xl p-4">
                <div className="flex items-center gap-2 text-sm text-muted">
                  <s.icon size={16} className="text-brand" />
                  {s.label}
                </div>
                <div className="text-2xl font-semibold mt-1">{s.value}</div>
              </div>
            ))}
          </div>

          {latestScan && (
            <p className="text-xs text-muted mt-2">
              Duplicate numbers come from your latest scan (#{latestScan.id}). Run a new scan
              to refresh them.
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 mt-6">
            <div className="bg-card border border-line rounded-2xl p-4">
              <h2 className="font-medium mb-3">Recent scans</h2>
              {scans.length === 0 ? (
                <div className="text-sm text-muted">
                  No scans yet.{' '}
                  <Link to="/dedup" className="text-brand font-medium">
                    Run your first scan
                  </Link>
                </div>
              ) : (
                <div className="grid gap-2">
                  {scans.slice(0, 5).map((scan) => (
                    <div key={scan.id} className="flex justify-between items-center text-sm">
                      <div>
                        <div className="font-medium">
                          {scan.method === 'file' ? 'File-level' : 'Block-level'} scan #{scan.id}
                        </div>
                        <div className="text-xs text-muted">
                          {new Date(scan.created_at).toLocaleString()}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-xs bg-brand-tint text-brand rounded-full px-2 py-0.5">
                          {scan.status}
                        </span>
                        <div className="text-xs text-muted mt-1">
                          {scan.savings_percent}% savings
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-card border border-line rounded-2xl p-4">
              <h2 className="font-medium mb-3">Quick actions</h2>
              <div className="grid gap-2">
                <Link
                  to="/upload"
                  className="border border-line rounded-xl px-4 py-2 text-sm hover:bg-page"
                >
                  Upload files
                </Link>
                <Link
                  to="/dedup"
                  className="bg-brand text-white rounded-xl px-4 py-2 text-sm font-medium"
                >
                  Run a scan
                </Link>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export default Dashboard