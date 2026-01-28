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


