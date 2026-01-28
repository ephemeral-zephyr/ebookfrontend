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
      spread: 'auto', // always强制双页显示 (宽屏下会显示两页，窄屏自动单页)
      // 或者用 'auto'，它会根据屏幕宽度自动决定是否分栏
      flow: 'paginated',
      manager: 'default'
    })

    // 监听页面跳转
    rendition.value.on('relocated', (location: any) => {
      if (location.start?.href) {
        const cleanHref = location.start.href.split('#')[0];
        // 只有当值真正改变时才触发响应式更新，减少递归组件的重绘压力
        if (activeHref.value !== cleanHref) {
          activeHref.value = cleanHref;
        }
      }
    });

    await rendition.value.display()

  }

  const bindRelocated = (cb: (loc: EpubLocation) => void) => {
    rendition.value?.on('relocated', cb)
  }

  const syncCurrentHref = () => {
    const loc = rendition.value?.currentLocation();
    if (loc?.start?.href) {
      const h = loc.start.href.split('#')[0];
      activeHref.value = h;
    }
  }
  
  return {
    book,
    rendition,
    toc,
    activeHref,
    initBook,
    bindRelocated,
    syncCurrentHref
  }
}
