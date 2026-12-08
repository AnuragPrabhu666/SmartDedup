import { useEffect, useState } from 'react'
import { FileCheck, Blocks, Play, CircleHelp, X } from 'lucide-react'
import { apiFetch } from '../api'
import { formatSize } from '../utils'

const CHUNK_SIZES = [
  { value: 4096, label: '4 KB' },
  { value: 16384, label: '16 KB' },
  { value: 65536, label: '64 KB (recommended)' },
  { value: 262144, label: '256 KB' },
]

function StatCard({ label, value, accent }) {
  return (
    <div className="bg-card border border-line rounded-2xl p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className={`text-xl font-semibold ${accent ? 'text-brand' : ''}`}>{value}</div>
    </div>
  )
}

function StorageBars({ scan }) {
  const optimized = scan.total_size - scan.reclaimable_bytes
  const percent = scan.total_size > 0 ? (optimized / scan.total_size) * 100 : 100
  const afterLabel =
    scan.method === 'block' ? 'Each distinct chunk stored once' : 'After removing duplicates'

  return (
    <div className="bg-card border border-line rounded-2xl p-4 mt-3">
      <div className="text-sm text-muted mb-3">Storage comparison</div>
      <div className="flex justify-between text-sm mb-1">
        <span>Original</span>
        <span>{formatSize(scan.total_size)}</span>
      </div>
      <div className="h-3 bg-page rounded-full mb-3">
        <div className="h-3 bg-muted rounded-full" style={{ width: '100%' }} />
      </div>
      <div className="flex justify-between text-sm mb-1">
        <span>{afterLabel}</span>
        <span>{formatSize(optimized)}</span>
      </div>
      <div className="h-3 bg-page rounded-full">
        <div className="h-3 bg-brand rounded-full" style={{ width: `${percent}%` }} />
      </div>
      <div className="text-sm text-muted mt-3">
        Potential savings: {formatSize(scan.reclaimable_bytes)}
      </div>
    </div>
  )
}

function FileResults({ scan }) {
  return (
    <>
      <div className="grid grid-cols-4 gap-3">
        <StatCard label="Files scanned" value={scan.total_files} />
        <StatCard label="Total size" value={formatSize(scan.total_size)} />
        <StatCard label="Duplicate files" value={scan.duplicate_files} />
        <StatCard label="Potential savings" value={`${scan.savings_percent}%`} accent />
      </div>

      <StorageBars scan={scan} />

      <h3 className="font-medium mt-6 mb-2">Duplicate groups ({scan.groups.length})</h3>
      {scan.groups.length === 0 ? (
        <div className="text-sm text-muted">No duplicates found. Nice and tidy!</div>
      ) : (
        <div className="grid gap-3">
          {scan.groups.map((group) => (
            <div key={group.id} className="bg-card border border-line rounded-2xl p-4">
              <div className="flex justify-between text-sm">
                <span className="font-medium">
                  {group.copies} identical copies · {formatSize(group.file_size)} each
                </span>
                <span className="text-brand">Save {formatSize(group.reclaimable_bytes)}</span>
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
    </>
  )
}

function BlockResults({ scan }) {
  const repeated = scan.total_chunks - scan.unique_chunks
  const sizeLabel =
    CHUNK_SIZES.find((c) => c.value === scan.chunk_size)?.label.replace(' (recommended)', '') ||
    formatSize(scan.chunk_size)

  return (
    <>
      <div className="grid grid-cols-4 gap-3">
        <StatCard label="Files scanned" value={scan.total_files} />
        <StatCard label="Total size" value={formatSize(scan.total_size)} />
        <StatCard label="Total chunks" value={scan.total_chunks} />
        <StatCard label="Unique chunks" value={scan.unique_chunks} />
      </div>
      <div className="grid grid-cols-3 gap-3 mt-3">
        <StatCard label="Repeated chunks" value={repeated} />
        <StatCard label="Files sharing data" value={scan.duplicate_files} />
        <StatCard label="Potential savings" value={`${scan.savings_percent}%`} accent />
      </div>

      <StorageBars scan={scan} />

      <p className="text-sm text-muted mt-4">
        {scan.chunking === 'cdc'
          ? `Content-defined chunking (CDC) with a ${sizeLabel} target size, so chunks vary between a quarter and four times that size. `
          : `Fixed-size chunking with ${sizeLabel} chunks. `}
        A chunk counts as repeated when its SHA-256 fingerprint appeared before. Storing each
        distinct chunk only once would save the amount shown above.
      </p>
      <p className="text-xs text-muted mt-2">
        This scan analyses and stores unique chunks in a content-addressed chunk store.
        Your original files remain intact. Automatic block-level cleanup will be added next.
      </p>
    </>
  )
}

function ChunkGuide({ onClose }) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="chunk-guide-title"
        className="bg-card border border-line rounded-2xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-5 sm:p-6"
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 id="chunk-guide-title" className="text-xl font-semibold">
              How chunking works
            </h2>
            <p className="text-sm text-muted mt-1">
              Files are split into chunks, fingerprinted, then identical chunks can be stored once.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted hover:text-ink p-1"
            aria-label="Close guide"
          >
            <X size={20} />
          </button>
        </div>

        <div className="bg-page border border-line rounded-xl p-4 mb-4">
          <h3 className="font-medium">The idea in 3 steps</h3>
          <div className="grid gap-3 mt-3 sm:grid-cols-3">
            {[
              ['1', 'Split', 'Break each file into smaller pieces called chunks.'],
              ['2', 'Fingerprint', 'Give each chunk a SHA-256 fingerprint based on its contents.'],
              ['3', 'Compare', 'Matching fingerprints mean the same chunk can be stored once.'],
            ].map(([number, title, description]) => (
              <div key={number} className="flex gap-2 text-sm">
                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-brand-tint text-brand font-semibold shrink-0">
                  {number}
                </span>
                <div>
                  <div className="font-medium">{title}</div>
                  <p className="text-xs text-muted mt-0.5">{description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="bg-page border border-line rounded-xl p-4">
            <h3 className="font-medium">Fixed-size chunking</h3>
            <p className="text-xs text-muted mt-1 mb-3">
              Imagine cutting a strip every 4 characters. The cut points depend on position, not
              on what the characters are.
            </p>
            <p className="text-xs bg-brand-tint rounded-lg px-2 py-1.5 mb-3">
              <span className="font-medium text-brand">Use when:</span>{' '}
              files rarely change and you want a simple, fast scan.
            </p>
            <div className="text-xs text-muted mb-1">Original: ABCDEFGH</div>
            <div className="font-mono text-sm bg-card border border-line rounded-lg px-3 py-2 mb-3">
              <span className="text-brand font-semibold">ABCD</span>
              <span className="text-muted"> | </span>
              <span className="text-blue-700 font-semibold">EFGH</span>
            </div>
            <div className="text-xs text-muted mb-1">Insert X after B: ABXCDEFGH</div>
            <div className="font-mono text-sm bg-card border border-line rounded-lg px-3 py-2">
              <span className="text-red-600 font-semibold">ABXC</span>
              <span className="text-muted"> | </span>
              <span className="text-red-600 font-semibold">DEFG</span>
              <span className="text-muted"> | </span>
              <span className="text-red-600 font-semibold">H</span>
            </div>
            <p className="text-xs text-muted mt-3">
              The inserted character shifts the cuts. Even unchanged letters get grouped into
              different chunks, so fewer old chunks may match.
            </p>
          </div>

          <div className="bg-page border border-line rounded-xl p-4">
            <h3 className="font-medium">Content-defined chunking (CDC)</h3>
            <p className="text-xs text-muted mt-1 mb-3">
              Instead of cutting every 4 characters, CDC looks for a fingerprint pattern in the
              content to choose each cut.
            </p>
            <p className="text-xs bg-brand-tint rounded-lg px-2 py-1.5 mb-3">
              <span className="font-medium text-brand">Use when:</span>{' '}
              files change often and you want chunks to keep matching after insertions.
            </p>
            <div className="text-xs text-muted mb-1">Original file (illustrative)</div>
            <div className="font-mono text-sm bg-card border border-line rounded-lg px-3 py-2 mb-3">
              <span className="text-brand font-semibold">ABC</span>
              <span className="text-muted"> | </span>
              <span className="text-blue-700 font-semibold">DEFG</span>
              <span className="text-muted"> | </span>
              <span className="text-purple-700 font-semibold">HIJK</span>
              <span className="text-muted"> | </span>
              <span className="text-green-700 font-semibold">LMN</span>
            </div>
            <div className="text-xs text-muted mb-1">Insert X inside the second chunk</div>
            <div className="font-mono text-sm bg-card border border-line rounded-lg px-3 py-2">
              <span className="text-brand font-semibold">ABC</span>
              <span className="text-muted"> | </span>
              <span className="text-red-600 font-semibold">DEXFG</span>
              <span className="text-muted"> | </span>
              <span className="text-purple-700 font-semibold">HIJK</span>
              <span className="text-muted"> | </span>
              <span className="text-green-700 font-semibold">LMN</span>
            </div>
            <div className="mt-3" role="img" aria-label="CDC chunk comparison: chunks one, three, and four match; chunk two changed">
              <div className="text-[11px] text-muted mb-1">Compare each chunk</div>
              <div className="grid grid-cols-[52px_repeat(4,minmax(0,1fr))] gap-1 items-center">
                <span className="text-[10px] text-muted">Original</span>
                {['ABC', 'DEFG', 'HIJK', 'LMN'].map((chunk, index) => (
                  <span
                    key={`original-${chunk}`}
                    className={`font-mono text-[10px] text-center rounded px-1 py-1 ${
                      index === 1
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-green-100 text-green-800'
                    }`}
                  >
                    {chunk}
                  </span>
                ))}
                <span className="text-[10px] text-muted">After X</span>
                {['ABC', 'DEXFG', 'HIJK', 'LMN'].map((chunk, index) => (
                  <span
                    key={`edited-${chunk}`}
                    className={`font-mono text-[10px] text-center rounded px-1 py-1 ${
                      index === 1 ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-800'
                    }`}
                  >
                    {chunk}
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-[10px] text-muted">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-green-100" />
                  Same chunk — can match
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-red-100" />
                  Edited chunk — new fingerprint
                </span>
              </div>
            </div>
            <p className="text-xs text-muted mt-3">
              The first chunk stays the same, the edited chunk changes, and later cuts can line up
              again so unchanged chunks still match. Real CDC uses byte fingerprints—not text or
              word boundaries—so these cuts are just a small illustration.
            </p>
          </div>
        </div>

        <div className="bg-page border border-line rounded-xl p-4 mt-4">
          <h3 className="font-semibold">CDC calculation: why can “A” trigger a cut?</h3>
          <p className="text-xs text-muted mt-1 mb-3">
            The seeded table is generated once, so the same byte always looks up the same value.
            ASCII “A” is byte 65, so it uses <code>GEAR[65]</code>.
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="bg-card border border-line rounded-lg p-3">
              <div className="text-xs font-medium mb-2">Build the repeatable GEAR table</div>
              <pre className="font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-all">
{`_rng = random.Random(1234)
GEAR = [_rng.getrandbits(64) for _ in range(256)]

GEAR[0]  = 0xC735DF5EF7697FB9
GEAR[1]  = 0x1DE9EA6670D3DA1F
GEAR[2]  = 0x17346B4501EAF614
GEAR[3]  = 0xF149F542E935B870
GEAR[4]  = 0xCE97B5BDF073EED1
...
GEAR[65] = 0x0B9AB36679D6DEDB`}
              </pre>
            </div>
            <div className="bg-card border border-line rounded-lg p-3">
              <div className="text-xs font-medium mb-2">Use the value to decide the cut</div>
              <p className="text-xs text-muted mb-2">
                Illustrative 4-byte target: minimum is 1 byte. After the first byte <code>x</code>,
                the code checks <code>A</code>. Here is the general update rule; <code>old_h</code>
                means the fingerprint before this byte, and it starts at <code>0</code> for a new
                chunk.
              </p>
              <pre className="font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-all">
{`General:
h = ((old_h << 1) + GEAR[byte]) & MASK64

For A: old_h = 0, GEAR[A] = 0x0B9AB36679D6DEDB
h = ((0 << 1) + 0x0B9AB36679D6DEDB)
    & 0xFFFFFFFFFFFFFFFF
  = 0x0B9AB36679D6DEDB

64-bit h: [00]00 1011 ...
           ^^

General mask:
bits = avg_size.bit_length() - 1
mask = ((1 << bits) - 1) << (64 - bits)

For this example:
avg_size = 4 bytes (target chunk size)
4 = binary 100, so avg_size.bit_length() = 3
bits = avg_size.bit_length() - 1 = 3 - 1 = 2
mask = ((1 << 2) - 1) << (64 - 2)
     = 3 << 62
     = 0xC000000000000000

General cut test: (h & mask) == 0
For this example: h & 0xC000000000000000 = 0
The selected top two bits are 00 → cut after A`}
              </pre>
              <div className="font-mono text-xs bg-brand-tint text-brand rounded-lg p-2 mt-2 text-center">
                [xA] | [B C ...]
              </div>
            </div>
          </div>
          <p className="text-[11px] text-muted mt-3">
            This small target is only to make the math easy to follow. The app’s smallest selectable
            CDC target is 4 KB; its minimum chunk size is 1 KB.
          </p>
        </div>

        <div className="bg-brand-tint rounded-xl p-3 mt-4 text-sm">
          <span className="font-medium text-brand">Why this helps:</span>{' '}
          if a chunk’s fingerprint already exists, the store can reuse that chunk instead of
          keeping another copy. Fixed-size chunking is straightforward and fast; CDC is more
          resilient when data is inserted or shifted. The selected chunk size controls the target
          size for the cuts.
        </div>

        <div className="flex justify-end mt-5">
          <button
            type="button"
            onClick={onClose}
            className="bg-brand text-white rounded-xl px-4 py-2 text-sm font-medium"
          >
            Got it
          </button>
        </div>
      </section>
    </div>
  )
}

function DedupCenter() {
  const [method, setMethod] = useState('file')
  const [chunkSize, setChunkSize] = useState(65536)
  const [chunking, setChunking] = useState('fixed')
  const [scan, setScan] = useState(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const [showGuide, setShowGuide] = useState(false)

  async function handleRun() {
    setRunning(true)
    setError('')
    setScan(null)

    const body =
      method === 'block' ? { method, chunk_size: chunkSize, chunking } : { method }

    // 1. Start the scan
    const started = await apiFetch('/scans/', { method: 'POST', body })
    if (!started.ok) {
      setRunning(false)
      setError(started.data?.detail || 'Scan failed')
      return
    }

    // 2. Load the full result
    const detail = await apiFetch(`/scans/${started.data.id}/`)
    setRunning(false)
    if (!detail.ok) {
      setError('Scan finished, but the results could not be loaded.')
      return
    }
    setScan(detail.data)
  }

  function methodCard(value, Icon, title, text) {
    const selected = method === value
    return (
      <button
        type="button"
        onClick={() => {
          setMethod(value)
          setScan(null)
        }}
        className={`text-left bg-card rounded-2xl p-4 ${
          selected ? 'border-2 border-brand' : 'border border-line hover:bg-page'
        }`}
      >
        <div className="flex items-center gap-2 font-medium">
          <Icon size={20} className={selected ? 'text-brand' : 'text-muted'} />
          {title}
        </div>
        <p className="text-sm text-muted mt-1">{text}</p>
      </button>
    )
  }

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Deduplication Center</h1>
      <p className="text-muted mt-1 mb-6">
        Find duplicate files and see how much space you can save
      </p>

      <h2 className="text-sm font-medium mb-2">1. Choose a method</h2>
      <div className="grid grid-cols-2 gap-3">
        {methodCard(
          'file',
          FileCheck,
          'File-level',
          'Finds exact duplicate files using their SHA-256 fingerprint. Fast and simple.'
        )}
        {methodCard(
          'block',
          Blocks,
          'Block-level',
          'Cuts files into chunks and finds shared parts inside different files.'
        )}
      </div>

      {method === 'block' && (
        <div className="mt-6">
          <div className="flex items-center justify-between gap-3 mb-2">
            <h2 className="text-sm font-medium">2. Configure the scan</h2>
            <button
              type="button"
              onClick={() => setShowGuide(true)}
              className="inline-flex items-center gap-1.5 text-sm text-brand hover:underline"
              aria-haspopup="dialog"
            >
              <CircleHelp size={16} />
              Guide
            </button>
          </div>
          <div className="bg-card border border-line rounded-2xl p-4">
            <div className="text-sm mb-1">Chunking type</div>
            <div className="grid grid-cols-2 gap-2 mb-3">
              {[
                ['fixed', 'Fixed-size', 'Cuts every N bytes. Fast, but breaks if data shifts.'],
                ['cdc', 'CDC', 'Cuts where the content says to. Survives inserted data.'],
              ].map(([value, label, hint]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setChunking(value)}
                  className={`text-left rounded-xl p-3 ${
                    chunking === value
                      ? 'border-2 border-brand bg-brand-tint'
                      : 'border border-line hover:bg-page'
                  }`}
                >
                  <div className="text-sm font-medium">{label}</div>
                  <div className="text-xs text-muted">{hint}</div>
                </button>
              ))}
            </div>
            <label className="block text-sm text-muted mb-1">
              {chunking === 'cdc' ? 'Target chunk size' : 'Chunk size'}
            </label>
            <select
              value={chunkSize}
              onChange={(e) => setChunkSize(Number(e.target.value))}
              className="border border-line rounded-xl px-3 py-2 text-sm bg-card outline-none focus:border-brand"
            >
              {CHUNK_SIZES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted mt-2">
              Smaller chunks find more shared data but take longer and create many more
              database rows. Larger chunks are faster but can miss small overlaps.
            </p>
          </div>
        </div>
      )}

      {showGuide && <ChunkGuide onClose={() => setShowGuide(false)} />}

      <h2 className="text-sm font-medium mt-6 mb-2">
        {method === 'block' ? '3. Run the scan' : '2. Run the scan'}
      </h2>
      <button
        onClick={handleRun}
        disabled={running}
        className="flex items-center gap-2 bg-brand text-white rounded-xl px-5 py-2 font-medium disabled:opacity-60"
      >
        <Play size={16} />
        {running ? 'Scanning...' : `Run ${method === 'block' ? 'block-level' : 'file-level'} scan`}
      </button>

      {error && (
        <div className="bg-red-50 text-red-700 text-sm rounded-xl px-4 py-2 mt-4">{error}</div>
      )}

      {scan && scan.total_files === 0 && (
        <div className="text-muted text-sm mt-6">
          No files were scanned. Upload some files first, then run a scan.
        </div>
      )}

      {scan && scan.total_files > 0 && (
        <div className="mt-8">
          <h2 className="text-lg font-semibold mb-3">Results</h2>
          {scan.method === 'block' ? <BlockResults scan={scan} /> : <FileResults scan={scan} />}
        </div>
      )}
    </div>
  )
}

export default DedupCenter