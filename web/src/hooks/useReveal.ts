import { useEffect } from 'react'

const REVEALED = 'is-revealed'

export function useReveal() {
  useEffect(() => {
    const root = document.body

    if (typeof IntersectionObserver === 'undefined') {
      const revealAll = () => {
        for (const node of root.querySelectorAll<HTMLElement>(`[data-reveal]:not(.${REVEALED})`)) {
          node.classList.add(REVEALED)
        }
      }
      revealAll()
      const mutations = new MutationObserver(revealAll)
      mutations.observe(root, { childList: true, subtree: true })
      return () => mutations.disconnect()
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          entry.target.classList.add(REVEALED)
          observer.unobserve(entry.target)
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    )

    const observePending = () => {
      for (const node of root.querySelectorAll<HTMLElement>(`[data-reveal]:not(.${REVEALED})`)) {
        observer.observe(node)
      }
    }

    observePending()

    const mutations = new MutationObserver(observePending)
    mutations.observe(root, { childList: true, subtree: true })

    return () => {
      mutations.disconnect()
      observer.disconnect()
    }
  }, [])
}
