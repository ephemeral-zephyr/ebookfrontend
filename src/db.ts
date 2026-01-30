// src/db.ts
import Dexie, { type Table } from 'dexie';

// 1. 定义书籍接口
export interface BookDB {
  id?: number;      // 自增主键
  title: string;    // 书名
  author: string;   // 作者
  cover: string| Blob;    // 封面 (Base64 或 Blob URL，这里暂时存字符串)
  data: Blob;       // EPUB 文件本体 (二进制)
  addTime: number;  // 添加时间 (用于排序)
  progress?: number;// 阅读进度百分比 (0-1)
}

// 2. 定义数据库类
export class MyDatabase extends Dexie {
  books!: Table<BookDB>; 

  constructor() {
    super('MyEbookReaderDB');
    
    // 3. 定义表结构
    // ++id 表示自增主键
    // data 字段不需要在这里声明，因为它不参与索引，但存取时依然会有
    this.version(1).stores({
      books: '++id, title, author, addTime' 
    });
  }
}

export const db = new MyDatabase();