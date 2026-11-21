import { useEffect } from 'react'

export function useDocumentMeta({ title, description }) {
  useEffect(() => {
    const prevTitle = document.title
    if (title) document.title = title

    let metaDesc = document.querySelector('meta[name="description"]')
    let created = false
    const prevDesc = metaDesc?.getAttribute('content') || ''

    if (description) {
      if (!metaDesc) {
        metaDesc = document.createElement('meta')
        metaDesc.setAttribute('name', 'description')
        document.head.appendChild(metaDesc)
        created = true
      }
      metaDesc.setAttribute('content', description)
    }

    return () => {
      document.title = prevTitle
      if (metaDesc && description) {
        if (created) metaDesc.remove()
        else metaDesc.setAttribute('content', prevDesc)
      }
    }
  }, [title, description])
}