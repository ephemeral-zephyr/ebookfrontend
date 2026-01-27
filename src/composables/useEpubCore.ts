import { ref } from 'vue'
import ePub, { Book, Rendition } from 'epubjs'
import type { TocItem, EpubLocation } from './types'

export function useEpubCore(bookUrl: string) {
  const book = ref<Book | null>(null)
  const rendition = ref<any>(null)
  const toc = ref<TocItem[]>([])
  const activeHref = ref('')

  const initBook = async (el: string) => {
    book.value = ePub(bookUrl)
    await book.value.ready
    await book.value.locations.generate(160)

    toc.value = book.value.navigation.toc as TocItem[]

    rendition.value = book.value.renderTo(el, {
      width: '100%',
      height: '100%',
      spread: 'none',
      flow: 'paginated'
    })

    await rendition.value.display()
  }

  const bindRelocated = (cb: (loc: EpubLocation) => void) => {
    rendition.value?.on('relocated', cb)
  }

  return {
    book,
    rendition,
    toc,
    activeHref,
    initBook,
    bindRelocated
  }
}
