// src/db.ts
import Dexie, { type Table } from 'dexie';

// 1. 定义更宽泛的主题类型
type ThemeKey = 'light' | 'sepia' | 'dark' | 'green' | 'blue' | string

export interface BookDB {
  id?: number;
  title: string;
  author: string;
  cover: string | Blob;
  data: Blob;
  addTime: number;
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
  id: number; // 固定为 1
  theme?: ThemeKey;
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
    
    // 【修改】：在 version(1) 中直接加入 settings 表
    this.version(1).stores({
      books: '++id, title, author, addTime',
      progress: 'bookId, updatedAt',
      annotations: 'id, bookId, createdAt',
      settings: 'id' // 只需主键
    });

    // 【新增】：初始化时自动插入一条默认设置
    this.on('populate', () => {
      this.settings.add({ id: 1 });
    });
  }
}

export const db = new MyDatabase();