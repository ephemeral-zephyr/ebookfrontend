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
  // 注册钩子
  const registerHooks = () => {
    const rendition = getRendition()
    if (!rendition) return console.warn('Rendition 未初始化，无法注册钩子')
    
    // 1. 监听章节加载 (保持不变，用于翻页后重新画高亮)
    rendition.hooks.content.register(() => {
       applyAnnotationsToRendition()
    })

    // 2. 【核心修复】监听文字选中事件 (selected)
    rendition.on('selected', (cfiRange: string, contents: any) => {
      console.log('用户选中了文字，CFI范围:', cfiRange)
      
      // 为了调试，我们要获取选中的真实文本内容
      // epub.js 的 getRange(cfi) 可以拿到 Range 对象
      const range = rendition.getRange(cfiRange)
      const text = range ? range.toString() : '未知文本'
      console.log('选中的文本内容:', text)

      // --- 【临时测试逻辑】 ---
      // 为了验证功能，我们先做一个“自动高亮”：
      // 只要选中，就自动加一个黄色高亮并存入数据库
      // 等验证成功了，我们再把这里改成“弹出菜单”
      
      const newNote: Annotation = {
        id: crypto.randomUUID(), // 需要确保环境支持，或者用 Date.now().toString()
        cfi: cfiRange,
        text: text,
        color: '#ffeb3b', // 默认黄
        comment: '',
        chapterTitle: '未知章节', // 暂时写死，后续优化
        createdAt: Date.now()
      }

      addAnnotation(newNote)

      // 选中后，清除浏览器的蓝色原生选中状态，体验更好
      if (contents && contents.window) {
        contents.window.getSelection().removeAllRanges()
      }
    })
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
    addAnnotation,     // 导出给外部调用 (比如选中菜单)
    removeAnnotation,
    updateAnnotation,
    registerHooks,
    loadAnnotations    // 也可以手动调用
  }
}