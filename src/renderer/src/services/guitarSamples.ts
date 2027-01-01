/** Recorded notes by pitch. They are part of the code, so that they load offline and on desktop. */
const files = import.meta.glob<string>('../assets/guitar/*.mp3', {
  eager: true,
  query: '?inline',
  import: 'default'
})

export const SAMPLES = Object.entries(files).map(([path, url]) => ({
  pitch: Number(path.match(/(\d+)\.mp3$/)![1]),
  url
}))
