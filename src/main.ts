// src/main.ts
import { createApp } from 'vue'
import { createPinia } from 'pinia' // 1. 引入
// 👇 新增这两行引入样式和组件
import 'vue-virtual-scroller/dist/vue-virtual-scroller.css'
import VueVirtualScroller from 'vue-virtual-scroller'
import './style.css'
import App from './App.vue'
import router from './router'

const app = createApp(App)
app.use(VueVirtualScroller)
app.use(createPinia()) // 2. 挂载
app.use(router)
app.mount('#app')