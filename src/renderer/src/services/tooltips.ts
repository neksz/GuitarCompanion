// Shows every title attribute as a tooltip in the style of the app, in place of the browser's own.

const DELAY_MS = 450
/** Moving on to the next button shows its tooltip at once. */
const WARM_MS = 400
const GAP = 8

let bubble: HTMLDivElement | null = null
let current: HTMLElement | null = null
let text = ''
let borrowedLabel = false
let timer = 0
let hiddenAt = 0

/** The browser would show its own tooltip while the attribute is there. */
function takeTitle(el: HTMLElement): void {
  text = el.title
  el.removeAttribute('title')
  // For an icon button the title can be the only name that screen readers have
  if (borrowedLabel || (!el.hasAttribute('aria-label') && !el.textContent?.trim())) {
    el.setAttribute('aria-label', text)
    borrowedLabel = true
  }
}

// A title can change while it is shown, like "Mute" to "Unmute"
const observer = new MutationObserver(() => {
  if (!current?.title) return
  takeTitle(current)
  if (bubble?.isConnected) show()
})

function show(): void {
  if (!current?.isConnected || !text) return hide()
  bubble ??= Object.assign(document.createElement('div'), { className: 'tooltip' })
  bubble.textContent = text
  // Fullscreen shows only what is inside the fullscreen element
  const container = document.fullscreenElement ?? document.body
  if (bubble.parentElement !== container) container.append(bubble)

  const target = current.getBoundingClientRect()
  const { offsetWidth: width, offsetHeight: height } = bubble
  const left = target.left + target.width / 2 - width / 2
  const fitsBelow = target.bottom + GAP + height <= window.innerHeight
  const top = fitsBelow ? target.bottom + GAP : Math.max(GAP, target.top - GAP - height)
  bubble.style.left = `${Math.max(GAP, Math.min(left, window.innerWidth - width - GAP))}px`
  bubble.style.top = `${top}px`
}

function hide(): void {
  window.clearTimeout(timer)
  if (!bubble?.isConnected) return
  bubble.remove()
  hiddenAt = performance.now()
}

function leave(): void {
  hide()
  observer.disconnect()
  if (current) {
    if (!current.title) current.title = text
    if (borrowedLabel) current.removeAttribute('aria-label')
  }
  current = null
  borrowedLabel = false
}

function enter(el: HTMLElement | null): void {
  if (el === current) return
  leave()
  if (!el) return
  current = el
  takeTitle(el)
  observer.observe(el, { attributes: true, attributeFilter: ['title'] })
  timer = window.setTimeout(show, performance.now() - hiddenAt < WARM_MS ? 0 : DELAY_MS)
}

const titled = (target: EventTarget | null): HTMLElement | null => {
  if (!(target instanceof Element)) return null
  const el = target.closest<HTMLElement>('[title]:not([title=""])')
  // The current one has no title while its tooltip is in use. Something inside it can have its own
  if (current?.contains(target) && !(el && current.contains(el))) return current
  return el
}

export function startTooltips(): void {
  document.addEventListener('pointerover', (e) => {
    // A finger has nothing to hover with
    if (e.pointerType !== 'touch') enter(titled(e.target))
  })
  document.documentElement.addEventListener('pointerleave', leave)
  document.addEventListener('focusin', (e) => {
    if (e.target instanceof Element && e.target.matches(':focus-visible')) enter(titled(e.target))
  })
  document.addEventListener('focusout', leave)
  // Using the button, or moving what is under the pointer, puts the tooltip away
  for (const event of ['pointerdown', 'keydown', 'scroll', 'wheel']) {
    document.addEventListener(event, hide, { capture: true, passive: true })
  }
  document.addEventListener('fullscreenchange', hide)
}
