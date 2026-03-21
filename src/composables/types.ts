import type { Ref } from 'vue'

export interface TocItem {
  label: string
  href: string
  subitems?: TocItem[]
}

// types.ts
export interface EpubLocation {
  start: {
    cfi: string;
    displayed: { page: number; total: number };
    href: string; // 补上这个
    index: number; // 补上这个
    location: number;
    percentage: number;
  };
  end: {
    cfi: string;
    displayed: { page: number; total: number };
    href: string; // 补上这个
    index: number; // 补上这个1
    location: number;
    percentage: number;
  };
  atStart: boolean;
  atEnd: boolean;
}

export interface Annotation {
  id: string         // 唯一标识 (uuid 或 时间戳)
  cfi: string        // 标注在书中的位置 (EpubCFI)
  text: string       // 选中的文字内容
  color: string      // 高亮颜色 (如 '#ffeb3b')
  comment?: string   // (可选) 用户的笔记/感想
  createdAt: number  // 创建时间
  chapterTitle: string
}

// 定义字体选项的类型
export type FontFamilyVal = 'default' | 'hei' | 'kai' | 'song'| string
// 允许 string 是为了兼容未来更多主题，或者显式列出所有
export type Theme = 'light' | 'sepia' | 'dark' | 'green' | 'blue' | 'custom' | string
// 定义书籍列表数据的接口 (和 Bookshelf 里展示用的类似)
export interface SidebarBook {
  id: number
  title: string
  author?: string
  cover?: string
  isDownloaded?: boolean
}

// ✅ 1. 定义一个接口，确保 currentBook 里有我们需要这两个 ID
export interface CurrentBookContext {
  id: number       // 本地 IndexedDB ID
  cloudId?: number // 云端 MySQL ID
}

// --- 原有的代码保持不变 ---

// 🌟 新增：成就勋章的类型定义
export interface Badge {
  name: string
  description: string
  unlocked: boolean
  icon: string
  color: string
}

// 🌟 新增：阅读概览数据的类型定义
export interface OverviewStatsData {
  totalHours: number
  continuousDays: number
  finishedBooks: number
  badges: Badge[] // 明确告诉 TypeScript 这里有一个 badges 数组
}

// src/composables/types.ts

// 定义统一的目录项结构
export interface ITocItem {
  id: string;
  label: string;
  href: string;
  subitems?: ITocItem[];
}

// 定义统一的阅读器核心接口
export interface IReaderCore {
  // 状态
  progress: Ref<number>;       // 阅读进度 (0-100)
  toc: Ref<ITocItem[]>;        // 目录
  currentChapter: Ref<string>; // 当前章节名
  
  // 方法
  initBook: (fileData: ArrayBuffer | Blob) => Promise<void>; // 初始化书籍
  nextPage: () => void;        // 下一页
  prevPage: () => void;        // 上一页
  jumpTo: (href: string | number) => void; // 跳转到指定位置
  destroy: () => void;         // 销毁实例，释放内存
}

// 1. 新增 TXT 专属的标记接口
export interface TxtAnnotation {
  id: string
  paragraphId: string // 划线所在的段落 ID (如 txt-p-15)
  startOffset: number // 划线起点在段落中的字符索引
  endOffset: number   // 划线终点在段落中的字符索引
  text: string        // 划线的纯文本内容
  color: string       // 高亮颜色
}