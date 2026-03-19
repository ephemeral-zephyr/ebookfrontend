// src/composables/usePdfAnnotations.ts
import { ref, type Ref } from 'vue'
import { db } from '@/db'

export function usePdfAnnotations(bookId: Ref<number | undefined>, emit: any) {
  const menuState = ref({
    visible: false, x: 0, y: 0, mode: 'create' as 'create' | 'edit',
    text: '', range: null as Range | null, pageNo: '', currentId: ''
  })

  const annotationsList = ref<any[]>([])

  // ==========================================
  // 🌟 新增核心：底层删除与修改逻辑 (双端共用)
  // ==========================================
  
  const removeAnnotation = async (id: string) => {
    if (!id) return
    try {
      await db.annotations.delete(id)
      annotationsList.value = annotationsList.value.filter(n => n.id !== id)

      // 🌟 PDF 专属剥离术：去掉 span 的颜色和标记类名
      const spans = document.querySelectorAll(`span.pdf-highlight-mark[data-id="${id}"]`)
      spans.forEach(span => {
        const el = span as HTMLElement
        el.style.backgroundColor = ''
        el.style.color = '' // 恢复原来的文字颜色状态
        el.classList.remove('pdf-highlight-mark')
        delete el.dataset.id
      })
      console.log('✅ PDF 笔记已删除:', id)
    } catch (e) {
      console.error('❌ 删除笔记失败:', e)
    }
  }

  const updateAnnotation = async (id: string, payload: any) => {
    if (!id) return
    try {
      await db.annotations.update(id, payload)
      const idx = annotationsList.value.findIndex(n => n.id === id)
      if (idx !== -1) annotationsList.value[idx] = { ...annotationsList.value[idx], ...payload }

      // 如果更新了颜色，实时渲染到页面上
      if (payload.color) {
        const spans = document.querySelectorAll(`span.pdf-highlight-mark[data-id="${id}"]`)
        spans.forEach(span => {
          (span as HTMLElement).style.backgroundColor = payload.color
        })
      }
    } catch (e) {
      console.error('❌ 更新笔记失败:', e)
    }
  }

  // ==========================================
  // 🌟 菜单操作与点击监听
  // ==========================================

  // 监听点击已有的划线
  const handleMarkClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement
    if (target && target.tagName.toLowerCase() === 'span' && target.classList.contains('pdf-highlight-mark')) {
      const noteId = target.dataset.id
      if (!noteId) return

      const rect = target.getBoundingClientRect()
      menuState.value = {
        visible: true, x: rect.left + rect.width / 2, y: rect.top - 10,
        mode: 'edit', text: target.textContent || '', range: null, pageNo: '', currentId: noteId
      }
      e.stopPropagation()
    } else {
      const selection = window.getSelection()
      if (!selection || selection.isCollapsed) {
        menuState.value.visible = false
      }
    }
  }

  const deleteAnnotation = async () => {
    if (menuState.value.currentId) {
      await removeAnnotation(menuState.value.currentId)
      menuState.value.visible = false
    }
  }

  const editNote = async () => {
    const id = menuState.value.currentId
    if (!id) return
    try {
      const targetNote = await db.annotations.get(id)
      if (!targetNote) return
      const newComment = prompt('📝 请输入您的读书感悟:', targetNote.comment || '')
      if (newComment !== null) {
        await updateAnnotation(id, { comment: newComment })
      }
    } catch (e) {}
    menuState.value.visible = false
  }

  // ==========================================
  // 🌟 原有核心流程保持不变
  // ==========================================

  const handleSelection = () => {
    const selection = window.getSelection()
    if (!selection || selection.isCollapsed) {
      if (menuState.value.visible) menuState.value.visible = false
      return
    }

    const range = selection.getRangeAt(0)
    const text = selection.toString().trim()
    if (!text) return

    let container = range.commonAncestorContainer as HTMLElement
    if (container.nodeType === 3) container = container.parentElement as HTMLElement
    const pageEl = container.closest('.page-item')
    if (!pageEl) return
    const pageNo = pageEl.getAttribute('data-page') || ''

    const rect = range.getBoundingClientRect()
    menuState.value = {
      visible: true, x: rect.left + rect.width / 2, y: rect.top - 10,
      mode: 'create', text, range, pageNo, currentId: ''
    }
  }

  const generateUUID = () => typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'pdf-anno-' + Date.now()

  const applyHighlight = async (color: string) => {
    const { range, text, pageNo } = menuState.value
    if (!range || !pageNo || !bookId.value) return

    const textLayer = document.getElementById(`pdf-text-${pageNo}`)
    if (!textLayer) return

    const spans = textLayer.querySelectorAll('span')
    const matchedIndices: number[] = []
    
    spans.forEach((span, index) => {
      if (range.intersectsNode(span)) matchedIndices.push(index)
    })

    if (matchedIndices.length === 0) {
      window.getSelection()?.removeAllRanges()
      menuState.value.visible = false
      return
    }

    const fakeCfi = `pdf-loc:${pageNo}:${matchedIndices.join(',')}`
    const newNote = {
      id: generateUUID(), bookId: bookId.value, cfi: fakeCfi,
      text, color, comment: '', chapterTitle: `第 ${pageNo} 页`, createdAt: Date.now()
    }

    try {
      await db.annotations.add(newNote)
      annotationsList.value.push(newNote)

      // 找到 matchedIndices.forEach 这一段
      matchedIndices.forEach((idx: number) => {
        const span = spans[idx]
        if (span) {
          // 🌟 修改点：不仅设置 bg，更要设置 CSS 变量
          span.style.setProperty('--anno-color', color) 
          span.style.backgroundColor = color // 保留作为兜底
          
          span.style.color = 'transparent'
          span.classList.add('pdf-highlight-mark')
          span.dataset.id = newNote.id
        }
      })
    } catch (e) { console.error('保存 PDF 笔记失败', e) }

    window.getSelection()?.removeAllRanges()
    menuState.value.visible = false
  }

  const loadAnnotations = async () => {
    if (!bookId.value) return
    const allNotes = await db.annotations.where('bookId').equals(bookId.value).toArray()
    annotationsList.value = allNotes.filter(n => n.cfi && n.cfi.startsWith('pdf-loc:'))
  }

  const restorePageAnnotations = (pageNo: number) => {
    const notesInThisPage = annotationsList.value.filter(n => n.cfi.startsWith(`pdf-loc:${pageNo}:`))
    if (notesInThisPage.length === 0) return

    const textLayer = document.getElementById(`pdf-text-${pageNo}`)
    if (!textLayer) return
    const spans = textLayer.querySelectorAll('span')

    notesInThisPage.forEach(note => {
      const parts = note.cfi.split(':')
      if (parts.length >= 3) {
        const indices = parts[2].split(',').map(Number)
        // 找到 indices.forEach 这一段
        indices.forEach((idx: number) => {
          const span = spans[idx]
          if (span) {
            // 🌟 修改点：从 note 对象里取颜色设置给变量
            const noteColor = note.color || '#ffeb3b'
            span.style.setProperty('--anno-color', noteColor)
            span.style.backgroundColor = noteColor
            
            span.style.color = 'transparent'
            span.classList.add('pdf-highlight-mark')
            span.dataset.id = note.id
          }
        })
      }
    })
  }

  const handleAiAction = (action: string) => {
    emit('ai-action', { action, text: menuState.value.text }) 
    menuState.value.visible = false
  }

  const handleCopy = async () => {
    if (menuState.value.text) {
      await navigator.clipboard.writeText(menuState.value.text)
      window.getSelection()?.removeAllRanges()
      menuState.value.visible = false
    }
  }

  return {
    annotationsList, menuState, handleSelection, applyHighlight, handleAiAction, handleCopy,
    loadAnnotations, restorePageAnnotations, 
    handleMarkClick, removeAnnotation, updateAnnotation, deleteAnnotation, editNote // 👈 补全暴露出去的函数
  }
}