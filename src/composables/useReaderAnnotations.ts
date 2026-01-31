import { ref, type Ref, watch } from 'vue'
import type { Book, Rendition } from 'epubjs'
import type { Annotation } from './types'
import { db } from '@/db'
import { useUserStore } from '@/stores/user' // 1. 引入用户 Store
import { 
  getAnnotationsFromCloud, 
  saveAnnotationToCloud, 
  deleteAnnotationFromCloud 
} from '@/api/reader' // 2. 引入 API

export function useReaderAnnotations(
  getBook: () => Book | null,
  getRendition: () => Rendition | null,
  currentBookId: Ref<number> 
) {
  const annotations = ref<Annotation[]>([])
  const userStore = useUserStore() // 获取当前用户状态
  
  const menuState = ref({
    visible: false,
    x: 0,
    y: 0,
    cfi: '',
    text: '',
    mode: 'create' as 'create' | 'edit',
    currentId: '' as string | undefined
  })

  // ---------------------------------------------------------
  // 1. 加载逻辑：本地 + 云端合并
  // ---------------------------------------------------------
  const loadAnnotations = async () => {
    const rendition = getRendition()
    if (!currentBookId.value || !rendition) return 
    // 【调试日志 1】打印当前书籍 ID
    console.log('📚 [调试] 当前书籍 ID:', currentBookId.value)

    try {
      // A. 先加载本地 (保证速度)
      let list = await db.annotations.where('bookId').equals(currentBookId.value).toArray()
      console.log('🏠 [调试] 本地缓存标注数量:', list.length)
      // B. 如果登录了，去云端拉取最新数据
      if (userStore.token) {
        try {
          console.log('☁️ [调试] 正在向云端请求标注, bookId=', currentBookId.value)
          const res: any = await getAnnotationsFromCloud(currentBookId.value)
          // 【调试日志 2】打印云端返回的数据
          console.log('☁️ [调试] 云端返回结果:', res)
          const cloudList = res.data || []
          console.log('☁️ [调试] 云端标注数量:', cloudList.length)
          
          if (cloudList.length > 0) {
            // 简单策略：以云端为准，覆盖本地 (或者你可以写更复杂的合并逻辑)
            // 1. 清空本地该书的旧标注
            await db.annotations.where('bookId').equals(currentBookId.value).delete()
            
            // 2. 将云端数据写入本地
            // 注意：后端字段如果和前端完全一致直接 bulkAdd，如果不一致需要 map 一下
            // 假设你后端的 UserBookAnnotation 字段和前端 Annotation 接口一致
            await db.annotations.bulkAdd(cloudList)
            
            // 3. 更新内存列表
            list = cloudList
          }
        } catch (e) {
          console.warn('云端标注同步失败，使用本地缓存', e)
        }
      }
      
      // C. 渲染
      annotations.value = list.map(item => ({
        ...item,
        color: item.color || '#ffeb3b' 
      }))
      
      applyAnnotationsToRendition()
      
    } catch (e) {
      console.error('加载标注失败', e)
    }
  }

  // 渲染到 EPUB.js (保持不变)
  const applyAnnotationsToRendition = () => {
    const rendition = getRendition()
    if (!rendition) return

    // 先清除所有高亮，防止重复
    // 这里的 clean 可能会报错，如果 epubjs 版本不支持，可以忽略
    try {
      // @ts-ignore
      rendition.annotations.remove(undefined, 'highlight') 
    } catch(e) {}

    annotations.value.forEach(note => {
      rendition.annotations.add('highlight', note.cfi, {}, () => {}, 'hl-class', {
        fill: note.color,
        'fill-opacity': '0.3',
        'mix-blend-mode': 'multiply'
      })
    })
  }

  // ---------------------------------------------------------
  // 2. 新增逻辑：本地 + 云端
  // ---------------------------------------------------------
  const addAnnotation = async (note: Annotation) => {
    // A. 内存更新
    annotations.value.push(note)
    
    // B. 渲染更新
    const rendition = getRendition()
    rendition?.annotations.add('highlight', note.cfi, {}, () => {}, 'hl-class', {
        fill: note.color,
        'fill-opacity': '0.3',
        'mix-blend-mode': 'multiply'
    })

    // C. 数据库更新
    if (currentBookId.value) {
      const noteDB = {
        id: note.id,
        bookId: currentBookId.value,
        cfi: note.cfi,
        text: note.text,
        color: note.color,
        comment: note.comment,
        chapterTitle: note.chapterTitle,
        createdAt: note.createdAt
      }

      await db.annotations.add(noteDB)

      // D. 云端同步
      if (userStore.token) {
        saveAnnotationToCloud(noteDB).catch(e => console.error('云端保存失败', e))
      }
    }
  }

  // ---------------------------------------------------------
  // 3. 删除逻辑：本地 + 云端
  // ---------------------------------------------------------
  const removeAnnotation = async (id: string) => {
    const target = annotations.value.find(a => a.id === id)
    if (!target) return

    annotations.value = annotations.value.filter(a => a.id !== id)
    
    const rendition = getRendition()
    rendition?.annotations.remove(target.cfi, 'highlight')

    await db.annotations.delete(id)

    // 云端同步
    if (userStore.token) {
      deleteAnnotationFromCloud(id).catch(e => console.error('云端删除失败', e))
    }
  }
  
  // ---------------------------------------------------------
  // 4. 更新逻辑 (修改笔记/颜色)：本地 + 云端
  // ---------------------------------------------------------
  const updateAnnotation = async (id: string, payload: Partial<Annotation>) => {
    const idx = annotations.value.findIndex(a => a.id === id)
    if (idx === -1) return
    
    // 合并新数据
    const updatedNote = { ...annotations.value[idx], ...payload }
    annotations.value[idx] = updatedNote

    // 更新 DB
    await db.annotations.update(id, payload)

    // 重新渲染高亮颜色 (如果是改颜色)
    if (payload.color) {
        const rendition = getRendition()
        rendition?.annotations.remove(updatedNote.cfi, 'highlight')
        rendition?.annotations.add('highlight', updatedNote.cfi, {}, () => {}, 'hl-class', {
            fill: updatedNote.color, 'fill-opacity': '0.3', 'mix-blend-mode': 'multiply'
        })
    }

    // 云端同步 (复用 save 接口，后端 JPA 的 save 既是新增也是更新)
    if (userStore.token) {
        // 需要构造完整的对象发给后端，因为只发 partial 可能导致后端其他字段置空
        // 所以我们用 updatedNote 构造
        const noteDB = {
            id: updatedNote.id,
            bookId: currentBookId.value,
            cfi: updatedNote.cfi,
            text: updatedNote.text,
            color: updatedNote.color,
            comment: updatedNote.comment,
            chapterTitle: updatedNote.chapterTitle,
            createdAt: updatedNote.createdAt
        }
        saveAnnotationToCloud(noteDB).catch(e => console.error('云端更新失败', e))
    }
  }

  // ---------------------------------------------------------
  // 事件注册逻辑 (基本保持不变)
  // ---------------------------------------------------------
  const registerHooks = () => {
    const rendition = getRendition()
    if (!rendition) return

    rendition.hooks.content.register((contents: any) => {
      const doc = contents.document
      const style = doc.createElement('style')
      style.innerHTML = `::selection { background: rgba(255, 235, 59, 0.3); }` 
      doc.head.appendChild(style)
    })
    
    //这段代码会使标注一直在不停的加厚，删除
    // rendition.on('relocated', () => {
    //   setTimeout(() => {
    //     applyAnnotationsToRendition()
    //   }, 100)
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

  // 监听初始化
  watch([currentBookId, getRendition], ([newId, newRendition]) => {
    if (newId && newRendition) {
      loadAnnotations()
    } else {
      if (!newId) annotations.value = []
    }
  }, { immediate: true })

  const copyText = async () => { /* ... */ }
  const getChapterTitle = (cfi: string): string => { return '章节' }
  const deleteCurrentSelection = async () => { 
     if (menuState.value.currentId) {
      await removeAnnotation(menuState.value.currentId)
      menuState.value.visible = false
    }
  }
  const editCurrentNote = async () => { 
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