import { ref, type Ref, watch } from 'vue'
import type { Book, Rendition } from 'epubjs'
import type { Annotation, CurrentBookContext } from './types'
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
  // 🔄 修改点 1：把 currentBookId: Ref<number> 改成传入整个对象
  currentBook: Ref<CurrentBookContext | null>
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
  // 1. 加载逻辑：本地 + 云端合并
  // ---------------------------------------------------------
  const loadAnnotations = async () => {
    const rendition = getRendition()

    // 🔄 修改点 2：使用 currentBook.value 判断
    if (!currentBook.value || !rendition) return

    // ✅ 获取两个关键 ID
    const localId = currentBook.value.id
    const cloudId = currentBook.value.cloudId

    console.log(`📚 [调试] 准备加载标注. LocalID: ${localId}, CloudID: ${cloudId}`)

    try {
      // A. 加载本地 (使用 localId)
      let list = await db.annotations.where('bookId').equals(localId).toArray()

      // B. 加载云端 (使用 cloudId)
      if (userStore.token && cloudId) {
        try {
          const res: any = await getAnnotationsFromCloud(cloudId) // 传 cloudId
          const cloudList = res.data || []

          if (cloudList.length > 0) {
            const mappedList = cloudList.map((item: any) => ({
              ...item,
              bookId: localId, // 🔄 存入本地前，强制把身份证改成 LocalID
              uuid: item.uuid || generateUUID()
            }))

            await db.annotations.where('bookId').equals(localId).delete()
            await db.annotations.bulkAdd(mappedList)
            list = mappedList
          }
        } catch (e) {
          console.warn('云端标注同步失败', e)
        }
      }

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
    } catch (e) { }

    annotations.value.forEach(note => {
      rendition.annotations.add('highlight', note.cfi, {}, () => { }, 'hl-class', {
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
    // 🛑 安全检查
    if (!currentBook.value) return;

    const localId = currentBook.value.id;
    const cloudId = currentBook.value.cloudId;

    // A. 内存更新
    annotations.value.push(note)

    // B. 渲染更新
    const rendition = getRendition()
    rendition?.annotations.add('highlight', note.cfi, {}, () => { }, 'hl-class', {
      fill: note.color, 'fill-opacity': '0.3', 'mix-blend-mode': 'multiply'
    })

    // C. 数据库更新 (存入 IndexedDB 用 LocalID)
    const noteLocalDB = {
      id: note.id,
      bookId: localId, // ✅ 用本地 ID
      cfi: note.cfi,
      text: note.text,
      color: note.color,
      comment: note.comment,
      chapterTitle: note.chapterTitle,
      createdAt: note.createdAt
    }
    await db.annotations.add(noteLocalDB)

    // D. 云端同步 (发送给后端用 CloudID)
    if (userStore.token && cloudId) {
      // 🔄 构造发给云端的对象，把 bookId 替换成 cloudId
      const noteCloudDB = {
        ...noteLocalDB,
        bookId: cloudId // ✅ 用云端 ID
      }
      saveAnnotationToCloud(noteCloudDB).catch(e => console.error('云端保存失败', e))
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
    if (!currentBook.value) return; // 安全检查

    const idx = annotations.value.findIndex(a => a.id === id)
    if (idx === -1) return

    const updatedNote = { ...annotations.value[idx], ...payload }
    annotations.value[idx] = updatedNote

    await db.annotations.update(id, payload)

    if (payload.color) {
      const rendition = getRendition()
      rendition?.annotations.remove(updatedNote.cfi, 'highlight')
      rendition?.annotations.add('highlight', updatedNote.cfi, {}, () => { }, 'hl-class', {
        fill: updatedNote.color, 'fill-opacity': '0.3', 'mix-blend-mode': 'multiply'
      })
    }

    // 云端同步
    if (userStore.token && currentBook.value.cloudId) {
      const noteCloudDB = {
        id: updatedNote.id,
        bookId: currentBook.value.cloudId, // ✅ 传云端 ID
        cfi: updatedNote.cfi,
        text: updatedNote.text,
        color: updatedNote.color,
        comment: updatedNote.comment,
        chapterTitle: updatedNote.chapterTitle,
        createdAt: updatedNote.createdAt
      }
      saveAnnotationToCloud(noteCloudDB).catch(e => console.error('云端更新失败', e))
    }
  }

  // ---------------------------------------------------------
  // 事件注册逻辑 (修复事件冲突与弹窗丢失)
  const registerHooks = () => {
    const rendition = getRendition()
    if (!rendition) return

    // 🌟 核心修复 1：提取注入样式的公共方法
    const injectSelectionStyle = (contents: any) => {
      const doc = contents.document
      if (!doc || !doc.head) return
      
      // 防止重复注入（给 style 打个 id 标签）
      if (doc.getElementById('custom-selection-style')) return

      const style = doc.createElement('style')
      style.id = 'custom-selection-style'
      style.innerHTML = `
        ::selection { background: rgba(115, 130, 140, 0.3) !important; color: #1a1a1a !important; }
        ::-moz-selection { background: rgba(115, 130, 140, 0.3) !important; color: #1a1a1a !important; }
        ::-webkit-selection { background: rgba(115, 130, 140, 0.3) !important; color: #1a1a1a !important; }
        html, body { -webkit-touch-callout: none !important; }
      `
      doc.head.appendChild(style)

      doc.addEventListener('contextmenu', (e: Event) => e.preventDefault())
    }

    // 🌟 核心修复 2：注册 Hook (负责后续翻页、切换章节、切换排版时的自动注入)
    rendition.hooks.content.register((contents: any) => {
      injectSelectionStyle(contents)
    })

    // 🌟 核心修复 3：立即补救！获取当前已经渲染好的视图，强制立刻注入一次
    const activeContents = rendition.getContents()
    // activeContents 可能是一个数组，也可能是一个单独的对象，做一下兼容处理
    if (Array.isArray(activeContents)) {
      activeContents.forEach(content => injectSelectionStyle(content))
    } else if (activeContents) {
      injectSelectionStyle(activeContents)
    }

    // --- 下面的事件监听逻辑保持不变 ---
    let lastInteractTime = 0

    rendition.on('selected', (cfiRange: string, contents: any) => {
      // 记录交互时间，锁定接下来的意外点击
      lastInteractTime = Date.now()

      setTimeout(() => {
        try {
          const range = rendition.getRange(cfiRange)
          const text = range ? range.toString().trim() : ''
          if (!text) return

          let rect = range.getBoundingClientRect()
          
          if (!rect || (rect.width === 0 && rect.height === 0)) {
            const rects = range.getClientRects()
            if (rects && rects.length > 0) {
              rect = rects[0]
            }
          }

          const viewerEl = document.getElementById('viewer')
          if (!viewerEl || !rect || (rect.width === 0 && rect.height === 0)) {
             console.warn('无法获取选区坐标，取消弹出菜单')
             return
          }

          const viewerRect = viewerEl.getBoundingClientRect()

          menuState.value = {
            visible: true,
            x: viewerRect.left + rect.left + (rect.width / 2),
            y: Math.max(10, viewerRect.top + rect.top - 40),
            cfi: cfiRange,
            text,
            mode: 'create',
            currentId: undefined
          }
        } catch (e) {
          console.error('弹出菜单计算坐标失败:', e)
        }
      }, 50)
    })

    rendition.on('markClicked', (cfiRange: string, data: any, contents: any) => {
      lastInteractTime = Date.now()
      const target = annotations.value.find(a => a.cfi === cfiRange)
      if (!target) return

      const range = rendition.getRange(cfiRange)
      const rect = range.getBoundingClientRect()
      const viewerRect = document.getElementById('viewer')?.getBoundingClientRect()

      if (rect && viewerRect) {
        menuState.value = {
          visible: true,
          x: viewerRect.left + rect.left + (rect.width / 2),
          y: Math.max(10, viewerRect.top + rect.top - 40),
          cfi: cfiRange,
          text: target.text,
          mode: 'edit',
          currentId: target.id
        }
      }
    })

    rendition.on('click', (e: Event) => {
      if (Date.now() - lastInteractTime < 200) {
        return
      }

      const iframe = document.querySelector('#viewer iframe') as HTMLIFrameElement
      const selectedText = iframe?.contentWindow?.getSelection()?.toString().trim()
      
      if (selectedText && selectedText.length > 0) {
        return
      }

      if (!menuState.value.visible) return

      menuState.value.visible = false
      iframe?.contentWindow?.getSelection()?.removeAllRanges()
    })
  }

  // 放在文件顶部或工具类里
  function generateUUID() {
    // 1. 如果是安全环境 (HTTPS/localhost)，直接用浏览器的原生方法
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }

    // 2. 如果是 HTTP 环境，使用手动算法生成 (Polyfill)
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  const confirmSelection = (color: string) => {
    if (!menuState.value.visible) return
    const newNote: Annotation = {
      id: generateUUID(),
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
  watch([currentBook, getRendition], ([newBook, newRendition]) => {
    // 只要有书对象(含ID) 和 rendition，就开始加载
    if (newBook && newBook.id && newRendition) {
      requestAnimationFrame(() => {
        loadAnnotations()
      })
    } else {
      // 换书或清空时，清空标注列表
      if (!newBook) annotations.value = []
    }
  }, { immediate: true })

  const copyText = async () => { 
    // 确保菜单是打开的，并且有文字可以复制
    if (!menuState.value.visible || !menuState.value.text) return;

    try {
      // 1. 调用浏览器原生的剪贴板 API 写入选中的文本
      await navigator.clipboard.writeText(menuState.value.text);
      
      // 💡 提示：这里可以接入你项目里的全局提示组件 (UI框架)
      // 例如如果是 Element Plus，可以写： ElMessage.success('复制成功');
      console.log('文本已成功复制到剪贴板');

    } catch (err) {
      // ⚠️ 降级提示：Clipboard API 需要在安全环境 (HTTPS 或 localhost) 下才能工作
      console.error('复制失败，可能是浏览器权限限制:', err);
      // 如果你后续部署到没有 HTTPS 的服务器上，复制可能会失效，这里做个兜底提示
      alert('当前环境不支持一键复制，请使用快捷键 Ctrl+C / Cmd+C');
    } finally {
      // 2. 无论复制成功还是失败，都把菜单关掉
      menuState.value.visible = false;
      
      // 3. 清除 iframe (阅读器) 里的蓝色选中高亮背景，让页面恢复原状
      const iframe = document.querySelector('#viewer iframe') as HTMLIFrameElement;
      iframe?.contentWindow?.getSelection()?.removeAllRanges();
    }
  }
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

  /*清空当前所有标注*/
  const clearAnnotations = () => {
    annotations.value = []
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
    editCurrentNote,
    clearAnnotations, // 导出此方法
  }
}