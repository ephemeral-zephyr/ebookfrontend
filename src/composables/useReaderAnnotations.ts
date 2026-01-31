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
    text: '',
    mode: 'create' as 'create' | 'edit', // 【新增】模式
    currentId: '' as string | undefined  // 【新增】当前操作的标注 ID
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
          text,
          mode: 'create', // 模式：创建
          currentId: undefined
        }
      }
    })

    // B. 【新增】监听点击已有高亮 (markClicked)
    rendition.on('markClicked', (cfiRange: string, data: any, contents: any) => {
      console.log('点击了高亮:', cfiRange)
      
      // 也要屏蔽随后的 click 事件，防止菜单秒关
      ignoreNextClick = true

      // 1. 根据 CFI 找到对应的 Annotation 对象
      // 注意：这里用 === 比较字符串，可能不稳，最好 check 包含关系
      // 但 epub.js 点击返回的 cfiRange 通常和添加时的一致
      const target = annotations.value.find(a => a.cfi === cfiRange)
      if (!target) return

      // 2. 计算坐标 (获取该 CFI 在屏幕上的位置)
      const range = rendition.getRange(cfiRange)
      const rect = range.getBoundingClientRect()
      const viewerRect = document.getElementById('viewer')?.getBoundingClientRect()

      if (rect && viewerRect) {
        menuState.value = {
          visible: true,
          x: viewerRect.left + rect.left + (rect.width / 2),
          y: viewerRect.top + rect.top - 40,
          cfi: cfiRange,
          text: target.text,
          mode: 'edit',     // 模式：编辑
          currentId: target.id // 记录 ID，以便删除或修改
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
      chapterTitle: getChapterTitle(menuState.value.cfi), // 之后我们可以优化这里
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

  // 【新增】复制当前选中的文字
  const copyText = async () => {
    if (!menuState.value.text) return
    
    try {
      await navigator.clipboard.writeText(menuState.value.text)
      console.log('复制成功')
      // 这里可以加一个简单的 Toast 提示，比如 alert('复制成功') 或者用你 UI 库的消息组件
      
      // 复制完关闭菜单
      menuState.value.visible = false
      
      // 清除选中
      const iframe = document.querySelector('#viewer iframe') as HTMLIFrameElement
      iframe?.contentWindow?.getSelection()?.removeAllRanges()
    } catch (err) {
      console.error('复制失败', err)
    }
  }

  // 【新增】辅助函数：根据 CFI 获取章节名称
  const getChapterTitle = (cfi: string): string => {
    const book = getBook()
    if (!book) return '未知章节'
    
    // epub.js 提供了一个 spine (脊柱/章节列表)，我们可以遍历它
    // 或者是通过 navigation.toc 来查。
    // 最简单的方法是利用 spine item 的 href 来匹配 toc。
    
    try {
      // 1. 获取该 CFI 对应的 Spine Item (章节文件对象)
      const spineItem = book.spine.get(cfi)
      if (!spineItem) return '未知章节'
      
      // 2. 获取该章节的 href (例如 "chapter1.html")
      const href = spineItem.href
      
      // 3. 在目录 (toc) 中查找这个 href 对应的标题
      // book.navigation.toc 是一个树状结构，我们需要递归查找
      // 或者是 flatten 后的列表。epub.js 内部通常有 toc 数组。
      const toc = book.navigation.toc
      
      // 简单的递归查找函数
      const findTitle = (items: any[]): string | null => {
        for (const item of items) {
          // 匹配 href (有时候 toc 的 href 带有锚点 #xxx，需要去掉比较)
          const itemHref = item.href.split('#')[0]
          const targetHref = href.split('#')[0]
          
          if (itemHref === targetHref) {
            return item.label.trim()
          }
          
          // 如果有子章节，递归查
          if (item.subitems && item.subitems.length > 0) {
            const found = findTitle(item.subitems)
            if (found) return found
          }
        }
        return null
      }
      
      const title = findTitle(toc)
      return title || '未知章节' // 如果目录里没找到，就真的不知道了
      
    } catch (e) {
      console.warn('获取章节标题失败', e)
      return '未知章节'
    }
  }

  // 【新增】处理菜单动作：删除当前高亮
  const deleteCurrentSelection = async () => {
    if (menuState.value.currentId) {
      await removeAnnotation(menuState.value.currentId)
      menuState.value.visible = false
    }
  }

  // 【新增】处理菜单动作：编辑笔记
  // 目前先用简单的 prompt 弹窗，后续可以优化成好看的 Modal
  const editCurrentNote = async () => {
    if (!menuState.value.currentId) return
    
    const target = annotations.value.find(a => a.id === menuState.value.currentId)
    if (!target) return

    // 弹出输入框 (带默认值)
    const newComment = prompt('请输入笔记内容:', target.comment || '')
    
    // 如果用户点了取消 (null)，则不处理；如果是空字符串，表示清空笔记
    if (newComment !== null) {
      await updateAnnotation(target.id, { comment: newComment })
      // 可以在这里加个 Toast 提示成功
      menuState.value.visible = false
    }
  }

  return {
    annotations,
    menuState,       // 导出菜单状态
    confirmSelection,// 导出确认函数
    addAnnotation,     // 导出给外部调用 (比如选中菜单)
    removeAnnotation,
    updateAnnotation,
    registerHooks,
    loadAnnotations,    // 也可以手动调用
    copyText,
    deleteCurrentSelection, // 导出
    editCurrentNote
  }
}