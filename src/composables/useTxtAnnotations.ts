// src/composables/useTxtAnnotations.ts
import { ref, type Ref } from 'vue'
import { db } from '@/db'

// ✅ 1. 引入云端同步所需依赖
import { useUserStore } from '@/stores/user'
import { getAnnotationsFromCloud, saveAnnotationToCloud, deleteAnnotationFromCloud } from '@/api/reader'

// ✅ 2. 将参数从 bookId 改为 currentBook，以便获取 cloudId
export function useTxtAnnotations(bookId: Ref<number | undefined>, cloudId: Ref<string | number | undefined>, emit: any) {
  
  const userStore = useUserStore() // 获取当前用户状态

  const menuState = ref({
    visible: false,
    x: 0,
    y: 0,
    mode: 'create' as 'create' | 'edit',
    text: '',
    range: null as Range | null,
    paragraphId: '',
    currentId: '' // 🌟 记住当前操作的是哪条笔记
  })

  // ✅ 响应式数组，用来实时同步给侧边栏
  const annotationsList = ref<any[]>([])

  // ==========================================
  // 🌟 核心底层方法：供侧边栏和弹出菜单【共用】
  // ==========================================
  
  // 核心：根据 ID 删除笔记与 DOM 还原
  const removeAnnotation = async (id: string) => {
    if (!id) return
    try {
      await db.annotations.delete(id)
      annotationsList.value = annotationsList.value.filter(n => n.id !== id)

      // 从 DOM 中抹除高亮
      const marks = document.querySelectorAll(`mark[data-id="${id}"]`)
      marks.forEach(mark => {
        const parent = mark.parentNode
        if (!parent) return
        while (mark.firstChild) {
          parent.insertBefore(mark.firstChild, mark)
        }
        parent.removeChild(mark)
      })
      console.log('✅ TXT 笔记本地已删除:', id)

      // ✅ 3. 删除云端笔记
      if (userStore.token) {
        deleteAnnotationFromCloud(id).catch(e => console.error('TXT云端删除失败', e))
      }

    } catch (e) {
      console.error('❌ 删除笔记失败:', e)
    }
  }

  // 核心：根据 ID 更新笔记内容与 DOM 颜色
  const updateAnnotation = async (id: string, payload: any) => {
    if (!id) return
    try {
      await db.annotations.update(id, payload)
      
      const idx = annotationsList.value.findIndex(n => n.id === id)
      let updatedNote = null
      if (idx !== -1) {
        annotationsList.value[idx] = { ...annotationsList.value[idx], ...payload }
        updatedNote = annotationsList.value[idx]
      }

      // 如果改了颜色，同步更新 DOM
      if (payload.color) {
        const marks = document.querySelectorAll(`mark[data-id="${id}"]`)
        marks.forEach(mark => {
          (mark as HTMLElement).style.backgroundColor = payload.color
        })
      }

      // ✅ 4. 更新云端笔记
      if (userStore.token && cloudId.value && updatedNote) {
        const noteCloudDB = {
          ...updatedNote,
          bookId: cloudId.value // 使用云端ID
        }
        saveAnnotationToCloud(noteCloudDB).catch(e => console.error('TXT云端更新失败', e))
      }

    } catch (e) {
      console.error('❌ 更新笔记失败:', e)
    }
  }

  // ==========================================
  // 🌟 弹出菜单专属包装方法 (内部调用核心逻辑)
  // ==========================================
  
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
        console.log('✅ 笔记内容已更新:', newComment)
      }
    } catch (e) {
      console.error('❌ 读取笔记失败:', e)
    }
    menuState.value.visible = false
  }

  // ==========================================
  // 🌟 交互监听与渲染恢复逻辑
  // ==========================================

  const handleMarkClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement
    if (target && target.tagName.toLowerCase() === 'mark' && target.classList.contains('txt-highlight-mark')) {
      const noteId = target.dataset.id
      if (!noteId) return

      const rect = target.getBoundingClientRect()
      menuState.value = {
        visible: true,
        x: rect.left + rect.width / 2,
        y: rect.top - 10,
        mode: 'edit', 
        text: target.textContent || '',
        range: null,
        paragraphId: '',
        currentId: noteId 
      }
      e.stopPropagation() 
    } else {
      const selection = window.getSelection()
      if (!selection || selection.isCollapsed) {
        menuState.value.visible = false
      }
    }
  }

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
    const paragraphEl = container.closest('p[id^="txt-p-"]')
    if (!paragraphEl) return

    const rect = range.getBoundingClientRect()
    menuState.value = {
      visible: true,
      x: rect.left + rect.width / 2,
      y: rect.top - 10,
      mode: 'create',
      text: text,
      range: range,
      paragraphId: paragraphEl.id,
      currentId: ''
    }
  }

  const generateUUID = () => {
    return typeof crypto !== 'undefined' && crypto.randomUUID 
      ? crypto.randomUUID() 
      : 'txt-anno-' + Date.now()
  }

  const applyHighlight = async (color: string) => {
    const { range, text, paragraphId } = menuState.value
    // ✅ 提取本地 ID
    const localId = bookId.value
    if (!range || !paragraphId || !localId) return

    const startOffset = range.startOffset
    const endOffset = range.endOffset
    const fakeCfi = `txt-loc:${paragraphId}:${startOffset}:${endOffset}`

    const newNote = {
      id: generateUUID(),
      bookId: localId,
      cfi: fakeCfi,
      text: text,
      color: color,
      comment: '',
      chapterTitle: 'TXT 文本', 
      createdAt: Date.now()
    }

    try {
      await db.annotations.add(newNote)
      annotationsList.value.push(newNote)

      const mark = document.createElement('mark')
      mark.style.backgroundColor = color
      mark.style.color = 'inherit'
      mark.className = 'txt-highlight-mark'
      mark.dataset.id = newNote.id
      range.surroundContents(mark)

      // ✅ 5. 新增云端笔记同步
      if (userStore.token && cloudId.value) {
        const noteCloudDB = {
          ...newNote,
          bookId: cloudId.value
        }
        saveAnnotationToCloud(noteCloudDB).catch(e => console.error('TXT云端保存失败', e))
      }

    } catch (e) {
      console.warn('跨段落划线暂不支持或保存失败', e)
    }

    window.getSelection()?.removeAllRanges()
    menuState.value.visible = false
  }

  const restoreAnnotations = async () => {
    const localId = bookId.value
    const cId = cloudId.value
    if (!localId) return

    try {
      // ✅ 6. 加载云端数据合并到本地
      if (userStore.token && cId) {
        try {
          const res: any = await getAnnotationsFromCloud(Number(cId))
          const cloudList = res.data || []

          if (cloudList.length > 0) {
            const mappedList = cloudList.map((item: any) => ({
              ...item,
              bookId: localId,
              id: item.id || generateUUID()
            }))

            // 清理本地原有的TXT笔记，防止重复
            const oldLocalNotes = await db.annotations.where('bookId').equals(localId).toArray()
            const oldTxtNotes = oldLocalNotes.filter((n: any) => n.cfi && n.cfi.startsWith('txt-loc:'))
            for(const old of oldTxtNotes) {
                await db.annotations.delete(old.id)
            }

            await db.annotations.bulkAdd(mappedList)
          }
        } catch (e) {
          console.warn('TXT云端标注同步失败', e)
        }
      }

      // A. 加载本地数据进行渲染
      const allNotes = await db.annotations.where('bookId').equals(localId).toArray()
      const txtNotes = allNotes.filter((n: any) => n.cfi && n.cfi.startsWith('txt-loc:'))
      annotationsList.value = txtNotes
      
      if (txtNotes.length === 0) return

      const notesByParagraph: Record<string, any[]> = {}
      txtNotes.forEach((note: any) => {
        const parts = note.cfi.split(':')
        if (parts.length === 4) {
          const paragraphId = parts[1]
          if (!notesByParagraph[paragraphId]) notesByParagraph[paragraphId] = []
          notesByParagraph[paragraphId].push({
            id: note.id,
            color: note.color,
            startOffset: parseInt(parts[2]),
            endOffset: parseInt(parts[3])
          })
        }
      })

      for (const pId in notesByParagraph) {
        const pEl = document.getElementById(pId)
        if (!pEl) continue

        const notes = notesByParagraph[pId].sort((a, b) => b.startOffset - a.startOffset)
        
        let textNode: Node | null = null
        for (let i = 0; i < pEl.childNodes.length; i++) {
          const node = pEl.childNodes[i]
          if (node.nodeType === 3 && node.textContent?.trim() !== '') {
            textNode = node
            break
          }
        }

        if (!textNode) continue

        for (const note of notes) {
          try {
            const range = document.createRange()
            range.setStart(textNode, note.startOffset)
            range.setEnd(textNode, note.endOffset)

            const mark = document.createElement('mark')
            mark.style.backgroundColor = note.color || '#ffeb3b'
            mark.style.color = 'inherit'
            mark.className = 'txt-highlight-mark'
            mark.dataset.id = note.id

            range.surroundContents(mark)
          } catch (err) {
            console.warn(`渲染划线失败:`, err)
          }
        }
      }
    } catch (e) {
      console.error('读取数据失败:', e)
    }
  }

  const handleCopy = async () => {
    if (menuState.value.text) {
      await navigator.clipboard.writeText(menuState.value.text)
      window.getSelection()?.removeAllRanges()
      menuState.value.visible = false
    }
  }

  const handleAiAction = (action: string) => {
    emit('ai-action', { action: action, text: menuState.value.text }) 
    menuState.value.visible = false
  }

  return {
    annotationsList, 
    menuState,
    handleSelection,
    handleMarkClick, 
    applyHighlight,
    handleCopy,
    handleAiAction,
    deleteAnnotation, 
    editNote,          
    restoreAnnotations,
    removeAnnotation,
    updateAnnotation
  }
}