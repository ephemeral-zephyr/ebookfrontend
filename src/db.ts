// src/db.ts
import Dexie, { type Table } from 'dexie';

export interface BookDB {
  id?: number;
  title: string;
  author: string;
  cover: string | Blob;
  data: Blob;
  addTime: number;
  progress?: number; // 这个字段仅用于书架显示，实时进度存 progress 表
}

// 【新增】进度表接口
export interface ProgressDB {
  bookId: number;    // 主键 (也就是书籍 ID)
  cfi: string;       // 阅读位置 CFI
  percentage: number;// 百分比 (0-1)
  updatedAt: number; // 更新时间
}

// 【新增】标注表接口
export interface AnnotationDB {
  id: string;        // UUID
  bookId: number;    // 外键：属于哪本书
  cfi: string;       // 范围 CFI
  text: string;      // 选中的文字
  color: string;     // 颜色
  comment?: string;  // 笔记
  chapterTitle: string; 
  createdAt: number;
}

export class MyDatabase extends Dexie {
  books!: Table<BookDB>;
  progress!: Table<ProgressDB>;       // 新增
  annotations!: Table<AnnotationDB>;  // 新增

  constructor() {
    super('MyEbookReaderDB');
    
    // 【修改点】：定义新表结构
    // progress: bookId 是主键
    // annotations: id 是主键，bookId 建索引方便查询
    this.version(1).stores({
      books: '++id, title, author, addTime',
      progress: 'bookId, updatedAt',
      annotations: 'id, bookId, createdAt'
    });
  }
}

export const db = new MyDatabase();