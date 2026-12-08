import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  FilePlus2,
} from 'lucide-react'
import { apiFetch } from '../api'
import { formatDate, formatSize } from '../utils'

const READ_KEY = 'smartdedup-read-notifications'

function getReadIds() {
  try {
    return JSON.parse(localStorage.getItem(READ_KEY) || '[]')
  } catch {
    return []
  }
}

function Notifications() {
  const [files, setFiles] = useState([])
  const [scans, setScans] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [readIds, setReadIds] = useState(getReadIds)
  const [error, setError] = useState('')

  useEffect(() => {
    async function load() {
      const [filesRes, scansRes] = await Promise.all([
        apiFetch('/files/'),
        apiFetch('/scans/'),
      ])
      if (filesRes.ok) setFiles(filesRes.data)
      if (scansRes.ok) setScans(scansRes.data)
      if (!filesRes.ok || !scansRes.ok) {
        setError('Some notifications could not be loaded.')
      }
      setLoading(false)
    }
    load()
  }, [])

  const notifications = useMemo(() => {
    const items = []
    let settings = {}
    try {
      settings = JSON.parse(localStorage.getItem('smartdedup-settings') || '{}')
    } catch {
      settings = {}
    }

    scans.forEach((scan) => {
      if (settings.scanNotifications === false) return
      if (scan.status === 'completed') {
        items.push({
          id: `scan-${scan.id}`,
          date: scan.completed_at || scan.created_at,
          kind: 'scan',
          title: `${scan.method === 'file' ? 'File-level' : 'Block-level'} scan completed`,
          text:
            scan.duplicate_files > 0
              ? `${scan.duplicate_files} duplicate item(s) found. ${formatSize(scan.reclaimable_bytes)} may be reclaimable.`
              : 'No duplicates were found.',
          icon: scan.duplicate_files > 0 ? Copy : CheckCircle2,
          tone: scan.duplicate_files > 0 ? 'brand' : 'green',
          to: `/history/${scan.id}`,
        })
      } else if (scan.status === 'failed') {
        items.push({
          id: `scan-${scan.id}`,
          date: scan.completed_at || scan.created_at,
          kind: 'error',
          title: 'Scan failed',
          text: `Scan #${scan.id} could not be completed. Review the scan and try again.`,
          icon: AlertCircle,
          tone: 'red',
          to: `/history/${scan.id}`,
        })
      }
    })

    files.slice(0, 20).forEach((file) => {
      if (settings.uploadNotifications === false) return
      items.push({
        id: `file-${file.id}`,
        date: file.uploaded_at,
        kind: 'file',
        title: 'File uploaded',
        text: `${file.original_name} (${formatSize(file.size)}) was added to your workspace.`,
        icon: FilePlus2,
        tone: 'brand',
        to: '/files',
      })
    })

    return items.sort((a, b) => new Date(b.date) - new Date(a.date))
  }, [files, scans])

  const visibleNotifications =
    filter === 'unread'
      ? notifications.filter((item) => !readIds.includes(item.id))
      : notifications
  const unreadCount = notifications.filter((item) => !readIds.includes(item.id)).length

  function saveReadIds(ids) {
    setReadIds(ids)
    localStorage.setItem(READ_KEY, JSON.stringify(ids))
  }

  function markRead(id) {
    if (!readIds.includes(id)) saveReadIds([...readIds, id])
  }

  function markAllRead() {
    saveReadIds(notifications.map((item) => item.id))
  }

  if (loading) return <div className="text-muted">Loading...</div>

  return (
    <div className="max-w-3xl">
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold">Notifications</h1>
          <p className="text-muted mt-1">Updates about uploads and deduplication scans</p>
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllRead}
            className="border border-line rounded-xl px-4 py-2 text-sm font-medium hover:bg-page shrink-0"
          >
            Mark all as read
          </button>
        )}
      </div>

      {error && (
        <div className="bg-red-50 text-red-700 rounded-xl px-4 py-3 text-sm mb-4">{error}</div>
      )}

      <div className="flex gap-2 mb-4">
        {[
          ['all', 'All'],
          ['unread', `Unread (${unreadCount})`],
        ].map(([value, label]) => (
          <button
            key={value}
            onClick={() => setFilter(value)}
            className={`rounded-xl px-3 py-2 text-sm ${
              filter === value
                ? 'bg-brand text-white font-medium'
                : 'border border-line bg-card hover:bg-page'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {visibleNotifications.length === 0 ? (
        <div className="bg-card border border-line rounded-2xl p-8 text-center">
          <CheckCircle2 className="mx-auto text-brand" size={32} />
          <div className="font-medium mt-3">
            {filter === 'unread' ? 'You are all caught up' : 'No notifications yet'}
          </div>
          <div className="text-sm text-muted mt-1">
            Upload files or run a scan to create updates.
          </div>
        </div>
      ) : (
        <div className="grid gap-3">
          {visibleNotifications.map((item) => {
            const Icon = item.icon
            const isUnread = !readIds.includes(item.id)
            const toneClass =
              item.tone === 'red'
                ? 'text-red-600'
                : item.tone === 'green'
                  ? 'text-green-600'
                  : 'text-brand'

            return (
              <Link
                key={item.id}
                to={item.to}
                onClick={() => markRead(item.id)}
                className={`bg-card border rounded-2xl p-4 flex gap-3 ${
                  isUnread ? 'border-brand' : 'border-line'
                }`}
              >
                <div className={`mt-0.5 ${toneClass}`}>
                  <Icon size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <div className="font-medium text-sm">{item.title}</div>
                    {isUnread && (
                      <span className="w-2 h-2 rounded-full bg-brand shrink-0" title="Unread" />
                    )}
                  </div>
                  <div className="text-sm text-muted mt-1">{item.text}</div>
                  <div className="text-xs text-muted mt-2">{formatDate(item.date)}</div>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default Notifications
