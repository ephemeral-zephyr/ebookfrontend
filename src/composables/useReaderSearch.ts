import { ref } from 'vue'
import type { Book } from 'epubjs'

export interface SearchResult {
  cfi: string
  excerpt: string
  label: string // 这里将存储真实的章节标题
}

export function useReaderSearch(getBook: () => Book | null) {
  const searchQuery = ref('')
  const searchResults = ref<SearchResult[]>([])
  const isSearching = ref(false)

  // 辅助函数：获取章节标题 (复用性很强)
  const getChapterLabel = (book: Book, spineItem: any) => {
    // 1. 尝试从 spine item 本身获取 (有些书会有)
    if (spineItem.label) return spineItem.label.trim()

    // 2. 尝试用 href 去目录 (toc/navigation) 里反查
    const href = spineItem.href
    if (book.navigation) {
      const navItem = (book.navigation as any).get(href)
      if (navItem && navItem.label) {
        return navItem.label.trim()
      }
    }

    // 3. 兜底显示
    return `第 ${spineItem.index + 1} 节`
  }

  const doSearch = async (q: string) => {
    // 【修改点】：如果接收到空字符串，不再直接 return，而是执行 clearSearch
    if (!q || q.trim() === '') {
      clearSearch()
      return
    }
    const book = getBook()
    if (!book || !q || q.trim() === '') return

    isSearching.value = true
    searchQuery.value = q
    searchResults.value = [] 

    // 获取所有骨架(章节)
    const spineItems = (book.spine as any).spineItems

    try {
      for (const item of spineItems) {
        if (searchQuery.value !== q) break 

        // 1. 获取当前正在搜的这一章的标题
        const chapterTitle = getChapterLabel(book, item)

        await item.load(book.load.bind(book))
        const matches = await item.find(q)

        if (matches && matches.length > 0) {
          const formattedResults = matches.map((m: any) => ({
            cfi: m.cfi,
            excerpt: m.excerpt.trim(),
            label: chapterTitle // 存入真实的标题
          }))
          searchResults.value.push(...formattedResults)
        }

        item.unload()
      }
    } catch (e) {
      console.error('搜索出错:', e)
    } finally {
      if (searchQuery.value === q) {
        isSearching.value = false
      }
    }
  }

  const clearSearch = () => {
    searchQuery.value = ''
    searchResults.value = []
    isSearching.value = false
  }

  return {
    searchQuery,
    searchResults,
    isSearching,
    doSearch,
    clearSearch
  }
}