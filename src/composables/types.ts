export interface TocItem {
  label: string
  href: string
  subitems?: TocItem[]
}

export interface EpubLocation {
  start: {
    cfi: string
  }
}


