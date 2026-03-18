// src/db.ts
import Dexie, { type Table } from 'dexie';

type ThemeKey = 'light' | 'sepia' | 'dark' | 'green' | 'blue' | string

export interface BookDB {
  id?: number;
  userId: number;
  title: string;
  author: string;
  cover: string | Blob;
  data?: Blob;
  addTime: number;
  filePath?: string; 
  progress?: number; 
  cloudId?: number; 
  md5?: string;     
  // ✅ 在这里加上 format 字段
  format?: 'epub' | 'pdf' | 'txt'; 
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

export interface SettingsDB {
  id?: number;
  theme?: ThemeKey;
  userId: number;
  fontFamily?: string;
  fontSize?: number;
  lineHeight?: number;
  fontWeight?: number;
  brightness?: number;   
  customBackgroundColor?: string;
  customTextColor?: string;
  viewMode?: 'single' | 'double';
}

export class MyDatabase extends Dexie {
  books!: Table<BookDB>;
  progress!: Table<ProgressDB>;
  annotations!: Table<AnnotationDB>;
  settings!: Table<SettingsDB>;

  constructor() {
    super('MyEbookReaderDB');
    this.version(2).stores({ 
      books: '++id, userId, title', 
      settings: '++id, userId' 
    });
    this.version(1).stores({
      books: '++id, title, author, addTime',
      progress: 'bookId, updatedAt',
      annotations: 'id, bookId, createdAt',
      settings: 'id' 
    });
  }
}

export const db = new MyDatabase();