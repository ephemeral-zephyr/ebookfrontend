// src/db.ts
import Dexie, { type Table } from 'dexie';

// 1. 定义更宽泛的主题类型
type ThemeKey = 'light' | 'sepia' | 'dark' | 'green' | 'blue' | string

export interface BookDB {
  id?: number;
  userId: number
  title: string;
  author: string;
  cover: string | Blob;
  data?: Blob;
  addTime: number;
  // ✅ 新增这一行
  filePath?: string; // 用于存储云端文件的下载路径
  progress?: number; 
  cloudId?: number; // 【新增】必须加上这一行，告诉 TS 这个字段是可选的
  md5?: string;     // (可选) 如果你以后想做MD5匹配，也可以先加上
}

export interface ProgressDB {
  bookId: number;    
  cfi: string;       
  percentage: number;
  updatedAt: number; 
}

export interface AnnotationDB {
  id: string;        
  bookId: number;    
  cfi: string;       
  text: string;      
  color: string;     
  comment?: string;  
  chapterTitle: string; 
  createdAt: number;
}

// 【新增】设置表接口
export interface SettingsDB {
  id?: number; // 固定为 1
  theme?: ThemeKey;
  userId: number
  fontFamily?: string;
  fontSize?: number;
  lineHeight?: number;
  fontWeight?: number;
  brightness?: number    // 👈 新增这里：支持亮度
  customBackgroundColor?: string
  customTextColor?: string
  viewMode?: 'single' | 'double';
}

export class MyDatabase extends Dexie {
  books!: Table<BookDB>;
  progress!: Table<ProgressDB>;
  annotations!: Table<AnnotationDB>;
  settings!: Table<SettingsDB>; // 新增表

  constructor() {
    super('MyEbookReaderDB');
    this.version(2).stores({ // 👈 注意：每次修改结构建议升级版本号 (例如从 1 改为 2, 3...)
      // 3. 在索引中添加 userId
      books: '++id, userId, title', 
      // settings 表我们直接用 userId 作为唯一标识查找，或者加索引
      settings: '++id, userId' 
    })
    // 【修改】：在 version(1) 中直接加入 settings 表
    this.version(1).stores({
      books: '++id, title, author, addTime',
      progress: 'bookId, updatedAt',
      annotations: 'id, bookId, createdAt',
      settings: 'id' // 只需主键
    });
  }
}

export const db = new MyDatabase();