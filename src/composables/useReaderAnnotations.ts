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

  // 🌟 修改 1：升级菜单状态，适配新的 SelectionMenu 属性
  const menuState = ref({
    visible: false,
    x: 0,
    y: 0,
    cfi: '',
    text: '',
    anchorRect: null as DOMRect | null, // 选区精确矩形
    isForward: true,                    // 划选方向
    currentAnnotation: null as Annotation | null // 如果是编辑模式，传入完整的笔记对象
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
  // ---------------------------------------------------------
  // 事件注册逻辑 (彻底抛弃 rendition.on('selected')，改用原生双向监听)
  // ---------------------------------------------------------
  const registerHooks = () => {
    const rendition = getRendition()
    if (!rendition) return

    // 1. 注入选中样式 (保持原样)
    const injectSelectionStyle = (contents: any) => {
      const doc = contents.document
      if (!doc || !doc.head) return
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

    let lastInteractTime = 0

    // 🌟 核心函数：统一处理原生选区
    const handleNativeSelection = (iframeWindow: Window, contents: any) => {
      setTimeout(() => {
        try {
          const selection = iframeWindow.getSelection()
          if (!selection || selection.isCollapsed) return

          const text = selection.toString().trim()
          if (!text) return

          const range = selection.getRangeAt(0)
          let rect = range.getBoundingClientRect()
          
          if (!rect || (rect.width === 0 && rect.height === 0)) {
            const rects = range.getClientRects()
            if (rects && rects.length > 0) rect = rects[0]
          }
          if (!rect || (rect.width === 0 && rect.height === 0)) return

          // 🌟🌟🌟【核心修复】获取当前 iframe 在屏幕上的真实坐标
          let iframeRect: DOMRect | null = null
          const iframes = document.querySelectorAll('iframe')
          for (let i = 0; i < iframes.length; i++) {
            if (iframes[i].contentWindow === iframeWindow) {
              iframeRect = iframes[i].getBoundingClientRect()
              break
            }
          }

          if (!iframeRect) {
             console.log('👀 [DEBUG] 🚫 找不到对应的 iframe 元素')
             return
          }

         // 🎯 完美屏幕坐标 = iframe 坐标(通常是负数) + iframe 内部文字坐标(通常是巨大的正数)
          const absoluteLeft = iframeRect.left + rect.left
          const absoluteTop = iframeRect.top + rect.top

          // 🛡️ 2. 边界碰撞检测与安全坐标计算
          let rawX = absoluteLeft + (rect.width / 2)
          let rawY = absoluteTop - 10 // 预留距离

          // X 轴防超出：假设菜单最宽大约 280px，一半就是 140px。
          // 确保 x 坐标最小不能小于 150，最大不能超过屏幕宽度减去 150
          const screenWidth = window.innerWidth
          const safeX = Math.max(150, Math.min(rawX, screenWidth - 150))

          // 👈 【补充】Y 轴防超出：如果文字靠近屏幕顶部（比如 absoluteTop < 60）
          let safeY = rawY
          if (absoluteTop < 60) {
             // 顶部空间不足，把菜单扔到文字下方！(向下补偿文字高度 + 菜单高度)
             safeY = absoluteTop + rect.height + 60
          }

          // 判断划选方向
          let isForward = true
          if (selection.anchorNode && selection.focusNode) {
            const docRange = iframeWindow.document.createRange()
            docRange.setStart(selection.anchorNode, selection.anchorOffset)
            docRange.setEnd(selection.focusNode, selection.focusOffset)
            isForward = !docRange.collapsed
          }

          // 手动将 DOM Range 转换成 EPUB 的 CFI
          let cfiRange = ''
          try {
            cfiRange = contents.cfiFromRange(range)
          } catch (e) {
            return
          }

          // 🎯 更新状态，使用计算后的绝对坐标
          menuState.value = {
            visible: true,
            x: safeX,      // 👈 【修改】这里不再用原始加减，而是直接用算好的 safeX
            y: safeY,      // 👈 【修改】同理，直接用算好的 safeY
            cfi: cfiRange, 
            text,
            anchorRect: {
              ...rect,
              left: absoluteLeft,
              top: absoluteTop,
              right: absoluteLeft + rect.width,
              bottom: absoluteTop + rect.height,
            } as DOMRect,
            isForward,
            currentAnnotation: null
          }
        } catch (e) {
          console.error('原生选区处理失败:', e)
        }
      }, 50)
    }

    // 2. 注册 Hooks
    rendition.hooks.content.register((contents: any) => {
      injectSelectionStyle(contents)

      const doc = contents.document
      const win = contents.window

      // 🌟 【防线 1】：监听 iframe 内部的鼠标/触摸抬起
      doc.addEventListener('mouseup', () => handleNativeSelection(win, contents))
      doc.addEventListener('touchend', () => handleNativeSelection(win, contents))
    })

    // 3. 立即为当前已渲染的视图注入
    const activeContents = rendition.getContents()
    if (Array.isArray(activeContents)) activeContents.forEach(c => injectSelectionStyle(c))
    else if (activeContents) injectSelectionStyle(activeContents)

    // 🌟 【防线 2】：监听外层父 Window 的鼠标抬起！
    // 解决“鼠标拖动到阅读器外边侧边栏再松手”的终极痛点
    // 🌟 【防线 2】：监听外层父 Window 的鼠标抬起！
    // 解决“鼠标拖动到阅读器外边侧边栏再松手”的终极痛点
    const handleOutsideMouseUp = () => {
      // 获取当前的 contents，用 as any 绕过 ts 类型限制
      const currentContents: any = rendition.getContents()
      if (!currentContents) return
      
      // 强制明确它是一个 any[] 类型的数组
      const contentsArray: any[] = Array.isArray(currentContents) ? currentContents : [currentContents]
      
      contentsArray.forEach((contents) => {
        if (!contents || !contents.window) return
        const selection = contents.window.getSelection()
        // 只要有任何一个 iframe 里存在有效选区，立刻触发处理！
        if (selection && !selection.isCollapsed) {
           handleNativeSelection(contents.window, contents)
        }
      })
    }
    
    // 挂载和卸载外层监听
    window.addEventListener('mouseup', handleOutsideMouseUp)
    window.addEventListener('touchend', handleOutsideMouseUp)
    // 注意：如果是单页应用，理论上要在 onBeforeUnmount 移除这里的 window 监听，但在这里因为是 Hook，可以视情况处理

    // =======================================================
    // ⬇️ 以下处理点击已有的高亮笔记，以及点击空白处关闭菜单的逻辑
    // =======================================================
   // =======================================================
    // ⬇️ 处理点击已有的高亮笔记
    // =======================================================
    rendition.on('markClicked', (cfiRange: string, data: any, contents: any) => {
      console.log('👀 [DEBUG] 👆 1. 触发了 markClicked 事件！cfi:', cfiRange)
      lastInteractTime = Date.now()
      
      const target = annotations.value.find(a => a.cfi === cfiRange)
      if (!target) {
        console.log('👀 [DEBUG] 🚫 找不到对应的笔记对象！')
        return
      }
      console.log('👀 [DEBUG] 2. 找到的笔记对象:', target.text)

      const range = rendition.getRange(cfiRange)
      const rect = range.getBoundingClientRect()
      
      // 🌟🌟🌟 同步修复：获取 iframe 的真实坐标（防止飞出屏幕）
      let iframeRect: DOMRect | null = null
      const iframes = document.querySelectorAll('iframe')
      for (let i = 0; i < iframes.length; i++) {
        if (iframes[i].contentWindow === contents.window) {
          iframeRect = iframes[i].getBoundingClientRect()
          break
        }
      }

      if (!iframeRect) {
         console.log('👀 [DEBUG] 🚫 markClicked: 找不到对应的 iframe 元素')
         return
      }

      const absoluteLeft = iframeRect.left + rect.left
      const absoluteTop = iframeRect.top + rect.top

      let rawX = absoluteLeft + (rect.width / 2)
      let rawY = absoluteTop - 10 

      const screenWidth = window.innerWidth
      const safeX = Math.max(150, Math.min(rawX, screenWidth - 150))
      
      let safeY = rawY
      if (absoluteTop < 60) {
         safeY = absoluteTop + rect.height + 60
      }

      if (rect) {
        menuState.value = {
          visible: true,
          x: safeX,      // ✅ 使用安全 X
          y: safeY,      // ✅ 使用安全 Y
          cfi: cfiRange,
          text: target.text,
          anchorRect: {
            ...rect,
            left: absoluteLeft,
            top: absoluteTop,
            right: absoluteLeft + rect.width,
            bottom: absoluteTop + rect.height,
          } as DOMRect,
          isForward: true,
          currentAnnotation: target // 🌟 传入对象，通知组件进入编辑模式
        }
        console.log('👀 [DEBUG] 3. 点击高亮菜单状态更新完毕:', menuState.value)
      }
    })

    // ✅ 点击空白处关闭菜单 (这里也可以换成原生，但为了防止和高亮冲突，保留 rendition.on('click') 是安全的)
    rendition.on('click', (e: Event) => {
      if (Date.now() - lastInteractTime < 200) return
      const iframe = document.querySelector('#viewer iframe') as HTMLIFrameElement
      const selectedText = iframe?.contentWindow?.getSelection()?.toString().trim()
      
      // 如果此时还有原生选中文字，不关闭菜单
      if (selectedText && selectedText.length > 0) return

      if (menuState.value.visible) closeMenu()
    })

    // 同样，如果在外部点击空白处，也关闭菜单
    window.addEventListener('mousedown', (e) => {
       // 防止点击菜单本身时触发关闭
       const menuEl = document.querySelector('.selection-menu')
       if (menuEl && menuEl.contains(e.target as Node)) return
       
       if (menuState.value.visible) closeMenu()
    })
  }

  const closeMenu = () => {
    menuState.value.visible = false
    menuState.value.currentAnnotation = null
    const iframe = document.querySelector('#viewer iframe') as HTMLIFrameElement
    iframe?.contentWindow?.getSelection()?.removeAllRanges()
  }

  const handlePutAnnotation = (payload: { type: string; color: string; text: string; notes: string }) => {
    if (menuState.value.currentAnnotation) {
      // 走更新逻辑
      updateAnnotation(menuState.value.currentAnnotation.id, {
        color: payload.color,
        comment: payload.notes
        // 注：如果你的 Annotation 类型不支持 type (下划线/高亮)，这里可以忽略 type，或者后续扩展你的 DB
      })
    } else {
      // 走新建逻辑
      const newNote: Annotation = {
        id: generateUUID(),
        cfi: menuState.value.cfi,
        text: payload.text || menuState.value.text,
        color: payload.color,
        comment: payload.notes,
        chapterTitle: '章节', // 你的 getChapterTitle 逻辑
        createdAt: Date.now()
      }
      addAnnotation(newNote)
    }
    closeMenu()
  }

  const handleDeleteAnnotation = async () => {
    if (menuState.value.currentAnnotation) {
      await removeAnnotation(menuState.value.currentAnnotation.id)
      closeMenu()
    }
  }

  // 复制文本
  const copyText = async (textToCopy?: string) => { 
    const text = textToCopy || menuState.value.text
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      console.log('文本已成功复制到剪贴板');
    } catch (err) {
      console.error('复制失败:', err);
    } finally {
      closeMenu()
    }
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

  // const copyText = async () => { 
  //   // 确保菜单是打开的，并且有文字可以复制
  //   if (!menuState.value.visible || !menuState.value.text) return;

  //   try {
  //     // 1. 调用浏览器原生的剪贴板 API 写入选中的文本
  //     await navigator.clipboard.writeText(menuState.value.text);
      
  //     // 💡 提示：这里可以接入你项目里的全局提示组件 (UI框架)
  //     // 例如如果是 Element Plus，可以写： ElMessage.success('复制成功');
  //     console.log('文本已成功复制到剪贴板');

  //   } catch (err) {
  //     // ⚠️ 降级提示：Clipboard API 需要在安全环境 (HTTPS 或 localhost) 下才能工作
  //     console.error('复制失败，可能是浏览器权限限制:', err);
  //     // 如果你后续部署到没有 HTTPS 的服务器上，复制可能会失效，这里做个兜底提示
  //     alert('当前环境不支持一键复制，请使用快捷键 Ctrl+C / Cmd+C');
  //   } finally {
  //     // 2. 无论复制成功还是失败，都把菜单关掉
  //     menuState.value.visible = false;
      
  //     // 3. 清除 iframe (阅读器) 里的蓝色选中高亮背景，让页面恢复原状
  //     const iframe = document.querySelector('#viewer iframe') as HTMLIFrameElement;
  //     iframe?.contentWindow?.getSelection()?.removeAllRanges();
  //   }
  // }
  const getChapterTitle = (cfi: string): string => { return '章节' }
  
  // 🌟 修复报错 1：从 currentAnnotation 中读取 id
  const deleteCurrentSelection = async () => {
    if (menuState.value.currentAnnotation?.id) {
      await removeAnnotation(menuState.value.currentAnnotation.id)
      menuState.value.visible = false
    }
  }

  // 🌟 修复报错 2：从 currentAnnotation 中读取 id
  const editCurrentNote = async () => {
    if (!menuState.value.currentAnnotation?.id) return
    const target = annotations.value.find(a => a.id === menuState.value.currentAnnotation!.id)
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

  // 确保导出你后续组件需要用到的所有方法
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
    clearAnnotations, 
    // 别忘了导出刚才新增的给新 UI 用的方法
    closeMenu,
    handlePutAnnotation,
    handleDeleteAnnotation
  }
}