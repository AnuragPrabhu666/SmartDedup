import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Trash2, ShieldCheck } from 'lucide-react'
import { apiFetch } from '../api'

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function CleanupCenter() {
  const [scan, setScan] = useState(null)
  const [preview, setPreview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [confirming, setConfirming] = useState(false)
  const [working, setWorking] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  async function loadPreview(scanId) {
    const res = await apiFetch(`/scans/${scanId}/cleanup-preview/`)
    if (res.ok) setPreview(res.data)
  }

  useEffect(() => {
    async function load() {
      const res = await apiFetch('/scans/')
      const latestScan = res.ok
        ? res.data.find((item) => item.status === 'completed')
        : null
      if (latestScan) {
        setScan(latestScan)
        await loadPreview(latestScan.id)
      }
      setLoading(false)
    }
    load()
  }, [])

  async function handleCleanup() {
    setWorking(true)
    setError('')

    const res = await apiFetch(`/scans/${scan.id}/cleanup/`, {
      method: 'POST',
      body: { confirm: true },
    })

    setWorking(false)
    setConfirming(false)
    if (!res.ok) {
      setError(res.data?.detail || 'Cleanup failed')
      return
    }
    setResult(res.data)
    await loadPreview(scan.id)
  }

  if (loading) return <div className="text-muted">Loading...</div>

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Cleanup Center</h1>
      <p className="text-muted mt-1 mb-6">Review and remove duplicate files safely</p>

      {!scan && (
        <div className="text-muted text-sm">
          You have no scans yet.{' '}
          <Link to="/dedup" className="text-brand font-medium">
            Run a scan first
          </Link>
        </div>
      )}

      {result && (
        <div className="bg-green-50 text-green-700 rounded-xl px-4 py-3 text-sm mb-4">
          Cleanup complete: {result.files_removed} file(s) removed,{' '}
          {formatSize(result.bytes_reclaimed)} reclaimed.
        </div>
      )}

      {error && (
        <div className="bg-red-50 text-red-700 rounded-xl px-4 py-3 text-sm mb-4">{error}</div>
      )}

      {scan && preview && (
        <>
          <p className="text-xs text-muted mb-3">
            Based on {scan.method === 'block' ? 'block-level' : 'file-level'} scan #{scan.id}.
            If you uploaded or deleted files since then, run a new scan first so this list is up
            to date.
          </p>

          {preview.files_to_remove === 0 ? (
            <div className="bg-card border border-line rounded-2xl p-6 text-center">
              <ShieldCheck className="mx-auto text-brand" size={32} />
              <div className="font-medium mt-2">Nothing to clean up</div>
              <div className="text-sm text-muted">No duplicate files in this scan.</div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-card border border-line rounded-2xl p-4">
                  <div className="text-xs text-muted">Files to remove</div>
                  <div className="text-2xl font-semibold">{preview.files_to_remove}</div>
                </div>
                <div className="bg-card border border-line rounded-2xl p-4">
                  <div className="text-xs text-muted">Space to reclaim</div>
                  <div className="text-2xl font-semibold text-brand">
                    {formatSize(preview.bytes_to_reclaim)}
                  </div>
                </div>
              </div>

              <h2 className="font-medium mt-6 mb-2">What will happen</h2>
              <div className="grid gap-3">
                {preview.groups.map((group) => (
                  <div key={group.sha256} className="bg-card border border-line rounded-2xl p-4">
                    <div className="text-sm">
                      <span className="text-xs bg-brand-tint text-brand rounded-full px-2 py-0.5 mr-2">
                        Keep
                      </span>
                      {group.keep.name}
                    </div>
                    {group.remove.map((f) => (
                      <div key={f.id} className="text-sm text-muted mt-1">
                        <span className="text-xs bg-red-50 text-red-700 rounded-full px-2 py-0.5 mr-2">
                          Remove
                        </span>
                        {f.name} ({formatSize(f.size)})
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              {!confirming ? (
                <button
                  onClick={() => setConfirming(true)}
                  className="mt-6 flex items-center gap-2 bg-brand text-white rounded-xl px-5 py-2 font-medium"
                >
                  <Trash2 size={16} />
                  Remove duplicates
                </button>
              ) : (
                <div className="mt-6 bg-red-50 border border-red-200 rounded-2xl p-4">
                  <div className="font-medium text-red-700">Are you sure?</div>
                  <div className="text-sm text-red-700 mt-1">
                    This permanently deletes {preview.files_to_remove} file(s). It cannot be
                    undone.
                  </div>
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={handleCleanup}
                      disabled={working}
                      className="bg-red-600 text-white rounded-xl px-4 py-2 text-sm font-medium disabled:opacity-60"
                    >
                      {working ? 'Deleting...' : 'Yes, delete them'}
                    </button>
                    <button
                      onClick={() => setConfirming(false)}
                      disabled={working}
                      className="border border-line bg-card rounded-xl px-4 py-2 text-sm"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}

export default CleanupCenter