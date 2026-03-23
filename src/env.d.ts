/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<{}, {}, any>
  export default component
}

// 👇 你加的第三方库忽略声明
declare module 'jschardet';
declare module 'vue-virtual-scroller';
