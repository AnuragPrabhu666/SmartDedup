export function formatSize(bytes) {
  let settings = {}
  try {
    settings = JSON.parse(localStorage.getItem('smartdedup-settings') || '{}')
  } catch {
    settings = {}
  }

  const binary = settings.sizeUnit !== 'decimal'
  const unit = binary ? 1024 : 1000
  const labels = binary
    ? ['B', 'KB', 'MB', 'GB', 'TB']
    : ['B', 'kB', 'MB', 'GB', 'TB']

  let value = bytes
  let index = 0
  while (value >= unit && index < labels.length - 1) {
    value /= unit
    index += 1
  }

  const decimals = index === 0 ? 0 : index === 4 ? 2 : 1
  return `${value.toFixed(decimals)} ${labels[index]}`
}

export function formatDate(isoString) {
  return new Date(isoString).toLocaleString()
}