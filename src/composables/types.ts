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