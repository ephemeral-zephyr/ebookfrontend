import { ref } from 'vue'
import type { Rendition, Book } from 'epubjs'
import type { Annotation } from './types'

export function useReaderAnnotations(
  getBook: () => Book | null,
  getRendition: () => Rendition | null
) {
  const annotations = ref<Annotation[]>([])

  // 生成唯一ID的简单辅助函数
  const generateId = () => Date.now().toString(36) + Math.random().toString(36).substr(2)

  // 核心 1: 添加标注 (数据 + 渲染)
  const addAnnotation = (cfi: string, text: string) => {
    const rendition = getRendition()
    if (!rendition) return

    // 1. 创建数据对象
    const newNote: Annotation = {
      id: generateId(),
      cfi,
      text: text.trim(),
      color: '#ffeb3b', // 默认黄色
      createdAt: Date.now()
    }

    // 2. 加入列表 (通常这里会同时调用 API 保存到数据库)
    annotations.value.push(newNote)

    // 3. 在书页上渲染高亮
    // epub.js 内置了 'highlight' 类型，也可以自定义
    rendition.annotations.add('highlight', cfi, {}, (e: Event) => {
      // 这里可以处理点击高亮区域的事件，比如弹出删除菜单
      console.log('点击了标注:', newNote)
    })
  }

  // 核心 2: 删除标注
  const removeAnnotation = (id: string) => {
    const index = annotations.value.findIndex(n => n.id === id)
    if (index > -1) {
      const note = annotations.value[index]
      const rendition = getRendition()
      
      // 1. 从书页移除高亮
      if (rendition) {
        rendition.annotations.remove(note.cfi, 'highlight')
      }
      
      // 2. 从列表移除 (通常这里也调用 API 同步删除)
      annotations.value.splice(index, 1)
    }
  }

  // 核心 3: 绑定选中事件
  // 这个函数需要在 rendition 初始化完成后调用
  const registerHooks = () => {
    const rendition = getRendition()
    const book = getBook()
    if (!rendition || !book) return

    // 监听 'selected' 事件：用户选中一段文字松开鼠标时触发
    rendition.on('selected', (cfiRange: string, contents: any) => {
      // 1. 获取选中的真实文字内容
      // 需要通过 book.getRange(cfi) 拿到 Range 对象，再 toString
      book.getRange(cfiRange).then((range) => {
        const text = range ? range.toString() : ''
        
        if (text) {
          // 2. 添加标注
          addAnnotation(cfiRange, text)
          
          // 3. 清除浏览器的原生选中状态 (不然看起来很乱)
          const selection = contents.window.getSelection()
          selection?.removeAllRanges()
        }
      })
    })

    console.log('标注功能已就绪，试着选中一段文字吧！')
  }

  // 核心 4: 恢复已有标注 (比如从数据库加载后)
  // 每次翻页或者重新打开书时，如果 annotations 列表里有数据，需要重新渲染到当前页
  // epub.js 的 annotations 其实是存储在内存里的，翻页后它会自动处理，
  // 但如果是初次加载，需要遍历 add 一遍。
  const restoreHighlights = () => {
    const rendition = getRendition()
    if (!rendition) return
    
    annotations.value.forEach(note => {
      rendition.annotations.add('highlight', note.cfi, {}, () => {})
    })
  }

  return {
    annotations,
    addAnnotation,
    removeAnnotation,
    registerHooks,
    restoreHighlights
  }
}