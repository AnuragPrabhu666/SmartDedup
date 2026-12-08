import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api'
import { formatDate, formatSize } from '../utils'

function statusClass(status) {
  if (status === 'completed') return 'bg-brand-tint text-brand'
  if (status === 'failed') return 'bg-red-50 text-red-700'
  return 'bg-page text-muted'
}

function ScanHistory() {
  const [scans, setScans] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const res = await apiFetch('/scans/')
      if (res.ok) setScans(res.data)
      setLoading(false)
    }
    load()
  }, [])

  if (loading) return <div className="text-muted">Loading...</div>

  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-semibold">Scan History</h1>
      <p className="text-muted mt-1 mb-6">All the scans you have run</p>

      {scans.length === 0 ? (
        <div className="text-sm text-muted">
          No scans yet.{' '}
          <Link to="/dedup" className="text-brand font-medium">
            Run your first scan
          </Link>
        </div>
      ) : (
        <div className="bg-card border border-line rounded-2xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted border-b border-line">
                <th className="px-4 py-3 font-medium">Scan</th>
                <th className="px-4 py-3 font-medium">Method</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Files</th>
                <th className="px-4 py-3 font-medium">Size</th>
                <th className="px-4 py-3 font-medium">Duplicates</th>
                <th className="px-4 py-3 font-medium">Savings</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {scans.map((scan) => (
                <tr key={scan.id} className="border-b border-line last:border-0 hover:bg-page">
                  <td className="px-4 py-3">
                    <Link to={`/history/${scan.id}`} className="text-brand font-medium">
                      #{scan.id}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    {scan.method === 'file' ? 'File-level' : 'Block-level'}
                  </td>
                  <td className="px-4 py-3">{formatDate(scan.created_at)}</td>
                  <td className="px-4 py-3">{scan.total_files}</td>
                  <td className="px-4 py-3">{formatSize(scan.total_size)}</td>
                  <td className="px-4 py-3">{scan.duplicate_files}</td>
                  <td className="px-4 py-3">{scan.savings_percent}%</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs rounded-full px-2 py-0.5 ${statusClass(scan.status)}`}>
                      {scan.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default ScanHistory