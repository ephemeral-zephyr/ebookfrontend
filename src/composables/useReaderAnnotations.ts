// src/composables/useReaderAnnotations.ts
import { ref, type Ref, watch } from 'vue'
import type { Book, Rendition } from 'epubjs'
import type { Annotation } from './types'
import { db } from '@/db' // 引入 DB

export function useReaderAnnotations(
  getBook: () => Book | null,
  getRendition: () => Rendition | null,
  // 新增：需要知道当前是哪本书，用来查 DB
  currentBookId: Ref<number> 
) {
  const annotations = ref<Annotation[]>([])
  // 【新增】菜单状态
  const menuState = ref({
    visible: false,
    x: 0,
    y: 0,
    cfi: '',
    text: ''
  })

  // 1. 从 DB 加载标注
  const loadAnnotations = async () => {
    if (!currentBookId.value) return
    try {
      // 从 annotations 表查找 bookId 匹配的所有记录
      const list = await db.annotations.where('bookId').equals(currentBookId.value).toArray()
      
      // 转换一下格式 (虽然 DB 结构和 Annotation 类型基本一致，但保险起见)
      annotations.value = list.map(item => ({
        ...item,
        // 确保颜色有默认值
        color: item.color || '#ffeb3b' 
      }))
      
      // 加载完数据后，需要在电子书上“画”出来
      applyAnnotationsToRendition()
      
    } catch (e) {
      console.error('加载标注失败', e)
    }
  }

  // 2. 将标注渲染到页面上 (epub.js 核心逻辑)
  const applyAnnotationsToRendition = () => {
    const rendition = getRendition()
    if (!rendition) return

    // 先清除所有旧的渲染 (防止重复)
    // 这里的 'annotations' 是 epub.js 内部的命名空间，不要搞混
    // rendition.annotations.remove(...) 只能一个个删，或者我们假定 epub.js 会处理
    
    annotations.value.forEach(note => {
      // 使用 epub.js 的 add 方法高亮
      // type, cfiRange, data, cb, className, styles
      rendition.annotations.add('highlight', note.cfi, {}, () => {}, 'hl-class', {
        fill: note.color,
        'fill-opacity': '0.3',
        'mix-blend-mode': 'multiply'
      })
    })
  }

  // 3. 添加标注 (保存到 DB)
  const addAnnotation = async (note: Annotation) => {
    // 先更新 UI
    annotations.value.push(note)
    
    // 再画到书上
    const rendition = getRendition()
    rendition?.annotations.add('highlight', note.cfi, {}, () => {}, 'hl-class', {
        fill: note.color,
        'fill-opacity': '0.3',
        'mix-blend-mode': 'multiply'
    })

    // 最后存 DB
    if (currentBookId.value) {
      await db.annotations.add({
        id: note.id,
        bookId: currentBookId.value,
        cfi: note.cfi,
        text: note.text,
        color: note.color,
        comment: note.comment,
        chapterTitle: note.chapterTitle,
        createdAt: note.createdAt
      })
    }
  }

  // 4. 删除标注 (从 DB 移除)
  const removeAnnotation = async (id: string) => {
    const target = annotations.value.find(a => a.id === id)
    if (!target) return

    // UI 移除
    annotations.value = annotations.value.filter(a => a.id !== id)
    
    // 画布移除
    const rendition = getRendition()
    rendition?.annotations.remove(target.cfi, 'highlight')

    // DB 移除
    await db.annotations.delete(id)
  }
  
  // 更新标注 (比如修改笔记内容)
  const updateAnnotation = async (id: string, payload: Partial<Annotation>) => {
    const idx = annotations.value.findIndex(a => a.id === id)
    if (idx === -1) return
    
    // 更新内存
    const oldNote = annotations.value[idx]
    const newNote = { ...oldNote, ...payload }
    annotations.value[idx] = newNote
    
    // 如果颜色变了，需要重画 (简化起见，这里先不处理重画逻辑，通常用户只改笔记内容)
    
    // 更新 DB
    await db.annotations.update(id, payload)
  }

  // 注册钩子：当书的内容重新渲染时（比如翻页），需要重新画高亮
  const registerHooks = () => {
    const rendition = getRendition()
    if (!rendition) return

    // 1. 样式注入 (保持不变)
    rendition.hooks.content.register((contents: any) => {
      const doc = contents.document
      const style = doc.createElement('style')
      style.innerHTML = `::selection { background: rgba(255, 235, 59, 0.3); }` 
      doc.head.appendChild(style)
    })
    
    // 【核心修改】：使用一个标志位来忽略“自带的点击”
    let ignoreNextClick = false

    // 2. 处理选中 (Selected)
    rendition.on('selected', (cfiRange: string, contents: any) => {
      
      // 【关键】：立起盾牌，告诉 Click 事件“接下来这次点击不算数”
      ignoreNextClick = true

      const range = rendition.getRange(cfiRange)
      const text = range ? range.toString() : ''
      if (!text) return

      const rect = range.getBoundingClientRect()
      const viewerRect = document.getElementById('viewer')?.getBoundingClientRect()

      if (rect && viewerRect) {
        const x = viewerRect.left + rect.left + (rect.width / 2)
        const y = viewerRect.top + rect.top - 40 

        menuState.value = {
          visible: true,
          x,
          y,
          cfi: cfiRange,
          text
        }
      }
    })

    // 3. 处理点击 (Click) - 消耗盾牌逻辑
    rendition.on('click', (e: Event) => {
      // 如果菜单本来就是关的，直接无视
      if (!menuState.value.visible) return

      // 【核心逻辑】：检查是否有“免死金牌”
      if (ignoreNextClick) {
        // 消耗掉这个标志位，下次点击就会生效了
        ignoreNextClick = false
        return
      }

      // 如果没有标志位，说明这是用户特意点的第二次
      menuState.value.visible = false
      
      // 清除选中状态
      const iframe = document.querySelector('#viewer iframe') as HTMLIFrameElement
      iframe?.contentWindow?.getSelection()?.removeAllRanges()
    })
    
    // 翻页必关
    rendition.on('relocated', () => {
      menuState.value.visible = false
      ignoreNextClick = false // 翻页重置状态
    })
  }
  
  // 【新增】处理菜单动作：用户选了颜色
  const confirmSelection = (color: string) => {
    if (!menuState.value.visible) return

    const newNote: Annotation = {
      id: crypto.randomUUID(),
      cfi: menuState.value.cfi,
      text: menuState.value.text,
      color: color,
      comment: '',
      chapterTitle: '未知章节', // 之后我们可以优化这里
      createdAt: Date.now()
    }

    addAnnotation(newNote)
    
    // 操作完成，关闭菜单
    menuState.value.visible = false
    
    // 清除选中区
    const rendition = getRendition()
    // epub.js 没有直接清除选中的简单 API，
    // 通常可以通过重新 display 或者让 iframe 的 selection 清空
    // 这里我们简单处理：
    const iframe = document.querySelector('#viewer iframe') as HTMLIFrameElement
    iframe?.contentWindow?.getSelection()?.removeAllRanges()
  }

  // 监听 bookId 变化，自动加载
  watch(currentBookId, (newId) => {
    if (newId) {
      loadAnnotations()
    } else {
      annotations.value = []
    }
  })

  return {
    annotations,
    menuState,       // 导出菜单状态
    confirmSelection,// 导出确认函数
    addAnnotation,     // 导出给外部调用 (比如选中菜单)
    removeAnnotation,
    updateAnnotation,
    registerHooks,
    loadAnnotations    // 也可以手动调用
  }
}