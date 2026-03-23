import { ref, shallowRef } from 'vue'
import jschardet from 'jschardet'
// ✅ 1. 扩展段落接口，增加 isVolume 字段，方便给“卷”加更夸张的样式
export interface TxtParagraph {
  id: string
  text: string
  isChapter: boolean
  isVolume: boolean 
}

export function useTxtCore() {
  const paragraphs = shallowRef<TxtParagraph[]>([])
  const toc = shallowRef<any[]>([])
  const isLoading = ref(true)

  const loadText = async (bookData: ArrayBuffer | null | undefined) => {
    isLoading.value = true
    if (!bookData) {
      isLoading.value = false
      return
    }

    try {
      // ✅ 1. 将 ArrayBuffer 转为 Uint8Array
      const uint8Array = new Uint8Array(bookData)
      
      // ✅ 2. 截取前 1000 个字节用于检测
      const detectSample = uint8Array.slice(0, 1000)
      
      // ✅ 3. 将 Uint8Array 转换为二进制字符串 (jschardet 需要的格式)
      let binaryString = ''
      for (let i = 0; i < detectSample.length; i++) {
        binaryString += String.fromCharCode(detectSample[i])
      }
      
      // ✅ 4. 传入字符串进行自动检测编码
      const detectResult = jschardet.detect(binaryString)
      
      // ✅ 5. 确定最终使用的编码，如果没有检测出来，默认用 utf-8
      let encoding = detectResult.encoding || 'utf-8'
      
      // 容错处理：有时候 GBK 会被错误识别为 windows-1252
      if (encoding.toLowerCase() === 'windows-1252') {
        encoding = 'gbk'
      }
      
      console.log(`检测到文件编码: ${encoding}, 置信度: ${detectResult.confidence}`)

      // ✅ 6. 使用检测到的编码进行动态解码
      const decoder = new TextDecoder(encoding)
      const text = decoder.decode(bookData)
      
      // ✅ 2. 双重正则表达式
      // 匹配卷：如“第一卷 xxx” 或 “卷一 xxx”
      const volumeRegex = /^(?:第[0-9一二三四五六七八九十百千万零]+卷|卷[0-9一二三四五六七八九十百千万零]+)/
      // 匹配章：如“第一章 xxx”
      const chapterRegex = /^第[0-9一二三四五六七八九十百千万零]+[章回节集幕]/
      
      const lines = text.split(/\r?\n/)
      const pArray: TxtParagraph[] = []
      const tocArray: any[] = []

      // ✅ 3. 定义一个指针，用来记住当前正在处理哪一卷
      let currentVolume: any = null

      // ✅ 引入分块处理（时间切片）逻辑
      const chunkSize = 10000 // 每处理 1 万行，歇一下
      
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim()
        
        // 核心：每到 10000 的整数倍，使用 Promise 暂停一下，让出主线程
        if (i > 0 && i % chunkSize === 0) {
          await new Promise(resolve => setTimeout(resolve, 0))
        }

        if (!line) continue 

        const isVolume = volumeRegex.test(line)
        const isChapter = chapterRegex.test(line)
        const id = `txt-p-${i}` 

        pArray.push({ 
          id, 
          text: line, 
          isChapter: isChapter, 
          isVolume: isVolume 
        })

        // ✅ 4. 树形目录组装核心逻辑
        if (isVolume) {
          // 发现一级目录（卷），创建一个带有 subitems 的新节点
          const newVolume = { label: line, href: id, subitems: [] }
          tocArray.push(newVolume)
          currentVolume = newVolume // 指针移动到最新的一卷
          
        } else if (isChapter) {
          // 发现二级目录（章）
          const newChapter = { label: line, href: id }
          
          if (currentVolume) {
            // 如果前面已经有“卷”了，就把“章”塞进这一卷的子节点里
            currentVolume.subitems.push(newChapter)
          } else {
            // 兼容性兜底：如果这本小说没有写“卷”，直接就是“第一章”，那就把它当做一级目录
            tocArray.push(newChapter)
          }
        }
      }

      paragraphs.value = pArray
      toc.value = tocArray
    } catch (error) {
      console.error('解析 TXT 失败:', error)
    } finally {
      isLoading.value = false
    }
  }

  const getDynamicStyles = (props: any) => { /* 保持你原本的样式逻辑一字不改 */
    const themeColors: Record<string, { bg: string, text: string }> = {
      light: { bg: '#ffffff', text: '#333333' },
      sepia: { bg: '#f4ecd8', text: '#5b4636' },
      dark:  { bg: '#1a1a1a', text: '#cccccc' },
      green: { bg: '#cce8cf', text: '#333333' },
      blue:  { bg: '#eef2fc', text: '#333333' },
    }
    const fontMap: Record<string, string> = {
      default: 'inherit',
      hei: '"Microsoft YaHei", "PingFang SC", sans-serif',
      kai: '"Kaiti", "STKaiti", serif',
      song: '"SimSun", "STSong", serif'
    }
    const currentTheme = themeColors[props.theme] || themeColors.light

    return {
      fontSize: (props.fontSize || 16) + 'px',
      lineHeight: props.lineHeight || 1.8,
      fontFamily: fontMap[props.fontFamily] || props.fontFamily || 'inherit',
      fontWeight: props.fontWeight || 400,
      backgroundColor: currentTheme.bg,
      color: currentTheme.text,
      maxWidth: props.viewMode === 'double' ? '1200px' : '800px',
      padding: props.viewMode === 'double' ? '40px 60px' : '20px 40px',
      margin: '0 auto', 
      transition: 'all 0.3s ease'
    }
  }

  // 在 useTxtCore.ts 的 return 之前添加
  const doSearch = (q: string) => {
    const results: any[] = []
    if (!q) return results

    paragraphs.value.forEach((p) => {
      if (p.text.includes(q)) {
        results.push({
          cfi: p.id,           // TXT 的跳转标识就是段落 ID
          excerpt: p.text,     // 整个段落作为摘要
          label: '正文片段'     // 统一标签
        })
      }
    })
    return results
  }

  return { paragraphs, toc, isLoading, loadText, getDynamicStyles, doSearch }

}