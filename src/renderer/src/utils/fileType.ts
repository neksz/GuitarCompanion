export const getFileType = (filename: string): 'pdf' | 'gp' | 'txt' | 'other' => {
  const lower = filename.toLowerCase()
  if (lower.endsWith('.pdf')) return 'pdf'
  if (
    lower.endsWith('.gp3') ||
    lower.endsWith('.gp4') ||
    lower.endsWith('.gp5') ||
    lower.endsWith('.gpx') ||
    lower.endsWith('.gp')
  )
    return 'gp'
  if (lower.endsWith('.txt')) return 'txt'
  return 'other'
}
