import { ref } from 'vue'
import type { Book } from 'epubjs'

export interface SearchResult {
  cfi: string
  excerpt: string
  label: string
}

export function useReaderSearch(getBook: () => Book | null) {
  const searchQuery = ref('')
  const searchResults = ref<SearchResult[]>([])
  const isSearching = ref(false)

  // 执行搜索
  const doSearch = async (q: string) => {
    const book = getBook()
    if (!book || !q || q.trim() === '') return

    isSearching.value = true
    searchQuery.value = q
    searchResults.value = [] // 清空旧结果

    // 获取所有骨架(章节)列表
    // 这里的 spineItems 包含了所有章节的元数据
    const spineItems = (book.spine as any).spineItems

    try {
      // 遍历每一章 (注意：这是一个串行过程，以免卡死浏览器)
      for (const item of spineItems) {
        // 如果用户中途清空了搜索框或开始了新搜索，停止当前任务
        if (searchQuery.value !== q) break 

        // 1. 加载章节文档 (这就好比后台偷偷打开了这一页)
        // 必须绑定 book.load 上下文
        await item.load(book.load.bind(book))

        // 2. 使用 epub.js 原生的 find 方法查找关键词
        // 它会返回 { cfi: string, excerpt: string } 数组
        const matches = await item.find(q)

        // 3. 处理结果
        if (matches && matches.length > 0) {
          // 我们可以尝试获取这一章的标题作为 label
          // 有些书没有 navLabel，可能需要回退逻辑
          const label = item.id // 或者尝试从 toc 匹配，这里简单用 id 或预置标题
          
          const formattedResults = matches.map((m: any) => ({
            cfi: m.cfi,
            excerpt: m.excerpt.trim(),
            label: label || '未知章节'
          }))

          // 实时将结果推送到列表，这样用户不用等搜完所有章就能看到部分结果
          searchResults.value.push(...formattedResults)
        }

        // 4. 非常重要：搜索完立即卸载文档，防止内存爆炸！
        item.unload()
      }
    } catch (e) {
      console.error('搜索出错:', e)
    } finally {
      // 只有当查询词没变时，才结束加载状态
      // (防止旧搜索结束时覆盖了新搜索的状态)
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