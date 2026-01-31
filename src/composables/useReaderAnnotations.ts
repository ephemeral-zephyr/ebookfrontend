// src/composables/useReaderAnnotations.ts
import { ref, type Ref, watch } from 'vue'
import type { Book, Rendition } from 'epubjs'
import type { Annotation } from './types'
import { db } from '@/db' 

export function useReaderAnnotations(
  getBook: () => Book | null,
  getRendition: () => Rendition | null,
  currentBookId: Ref<number> 
) {
  const annotations = ref<Annotation[]>([])
  const menuState = ref({
    visible: false,
    x: 0,
    y: 0,
    cfi: '',
    text: '',
    mode: 'create' as 'create' | 'edit',
    currentId: '' as string | undefined
  })

  // 1. 加载并渲染
  const loadAnnotations = async () => {
    // 双重检查：必须有书ID，且 Rendition 必须已经初始化
    const rendition = getRendition()
    if (!currentBookId.value || !rendition) {
      // console.log('等待 Rendition 初始化...') 
      return 
    }

    try {
      const list = await db.annotations.where('bookId').equals(currentBookId.value).toArray()
      
      annotations.value = list.map(item => ({
        ...item,
        color: item.color || '#ffeb3b' 
      }))
      
      applyAnnotationsToRendition()
      
      // console.log('标注加载成功，数量:', list.length)
    } catch (e) {
      console.error('加载标注失败', e)
    }
  }

  // 2. 渲染核心逻辑
  const applyAnnotationsToRendition = () => {
    const rendition = getRendition()
    if (!rendition) return

    // 可以在这里加个日志，看看到底有没有执行
    // console.log('正在渲染标注到页面...', annotations.value)

    annotations.value.forEach(note => {
      // 这里的 add 会自动去重，或者 epub.js 会处理
      rendition.annotations.add('highlight', note.cfi, {}, () => {}, 'hl-class', {
        fill: note.color,
        'fill-opacity': '0.3',
        'mix-blend-mode': 'multiply'
      })
    })
  }

  // 3. 添加 (UI + DB)
  const addAnnotation = async (note: Annotation) => {
    annotations.value.push(note)
    
    const rendition = getRendition()
    rendition?.annotations.add('highlight', note.cfi, {}, () => {}, 'hl-class', {
        fill: note.color,
        'fill-opacity': '0.3',
        'mix-blend-mode': 'multiply'
    })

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

  // 4. 删除
  const removeAnnotation = async (id: string) => {
    const target = annotations.value.find(a => a.id === id)
    if (!target) return

    annotations.value = annotations.value.filter(a => a.id !== id)
    
    const rendition = getRendition()
    rendition?.annotations.remove(target.cfi, 'highlight')

    await db.annotations.delete(id)
  }
  
  // 更新
  const updateAnnotation = async (id: string, payload: Partial<Annotation>) => {
    const idx = annotations.value.findIndex(a => a.id === id)
    if (idx === -1) return
    
    annotations.value[idx] = { ...annotations.value[idx], ...payload }
    await db.annotations.update(id, payload)
  }

  const registerHooks = () => {
    const rendition = getRendition()
    if (!rendition) return

    // 确保样式注入
    rendition.hooks.content.register((contents: any) => {
      const doc = contents.document
      const style = doc.createElement('style')
      style.innerHTML = `::selection { background: rgba(255, 235, 59, 0.3); }` 
      doc.head.appendChild(style)
    })
    
    // 【修复】：监听页面渲染完成事件 (Relocated)，重新确保标注存在
    // 很多时候跳转章节会导致 View 重建，手动补一次更保险
    //这段代码会使页面重复渲染，颜色越来越深，所以注释掉了
    // rendition.on('relocated', () => {
    //   //applyAnnotationsToRendition()
    //   menuState.value.visible = false
    //   ignoreNextClick = false
    // })

    let ignoreNextClick = false

    rendition.on('selected', (cfiRange: string, contents: any) => {
      ignoreNextClick = true
      const range = rendition.getRange(cfiRange)
      const text = range ? range.toString() : ''
      if (!text) return

      const rect = range.getBoundingClientRect()
      const viewerRect = document.getElementById('viewer')?.getBoundingClientRect()

      if (rect && viewerRect) {
        menuState.value = {
          visible: true,
          x: viewerRect.left + rect.left + (rect.width / 2),
          y: viewerRect.top + rect.top - 40,
          cfi: cfiRange,
          text,
          mode: 'create',
          currentId: undefined
        }
      }
    })

    rendition.on('markClicked', (cfiRange: string, data: any, contents: any) => {
      ignoreNextClick = true
      const target = annotations.value.find(a => a.cfi === cfiRange)
      if (!target) return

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
          mode: 'edit',
          currentId: target.id
        }
      }
    })

    rendition.on('click', (e: Event) => {
      if (!menuState.value.visible) return
      if (ignoreNextClick) {
        ignoreNextClick = false
        return
      }
      menuState.value.visible = false
      const iframe = document.querySelector('#viewer iframe') as HTMLIFrameElement
      iframe?.contentWindow?.getSelection()?.removeAllRanges()
    })
  }
  
  const confirmSelection = (color: string) => {
    if (!menuState.value.visible) return
    const newNote: Annotation = {
      id: crypto.randomUUID(),
      cfi: menuState.value.cfi,
      text: menuState.value.text,
      color: color,
      comment: '',
      chapterTitle: getChapterTitle(menuState.value.cfi),
      createdAt: Date.now()
    }
    addAnnotation(newNote)
    menuState.value.visible = false
    const iframe = document.querySelector('#viewer iframe') as HTMLIFrameElement
    iframe?.contentWindow?.getSelection()?.removeAllRanges()
  }

  // 【核心修复】：同时监听 ID 和 Rendition 的状态
  // 只有当 ID 存在 且 Rendition 已经由 useEpubCore 创建完毕时，才去加载
  watch([currentBookId, getRendition], ([newId, newRendition]) => {
    if (newId && newRendition) {
      loadAnnotations()
    } else {
      // 没书的时候清空
      if (!newId) annotations.value = []
    }
  }, { immediate: true })

  const copyText = async () => { /* 保持原样 */ }
  const getChapterTitle = (cfi: string): string => { /* 保持原样 */ return '章节' }
  const deleteCurrentSelection = async () => { /* 保持原样 */
     if (menuState.value.currentId) {
      await removeAnnotation(menuState.value.currentId)
      menuState.value.visible = false
    }
  }
  const editCurrentNote = async () => { /* 保持原样 */
    if (!menuState.value.currentId) return
    const target = annotations.value.find(a => a.id === menuState.value.currentId)
    if (!target) return
    const newComment = prompt('请输入笔记内容:', target.comment || '')
    if (newComment !== null) {
      await updateAnnotation(target.id, { comment: newComment })
      menuState.value.visible = false
    }
  }

  return {
    annotations,
    menuState,
    confirmSelection,
    addAnnotation,
    removeAnnotation,
    updateAnnotation,
    registerHooks,
    loadAnnotations,
    copyText,
    deleteCurrentSelection,
    editCurrentNote
  }
}