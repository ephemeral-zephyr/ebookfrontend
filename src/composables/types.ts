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
    // ... 同上
  };
  atStart: boolean;
  atEnd: boolean;
}


