// src/main.ts
import { createApp } from 'vue'
import { createPinia } from 'pinia' // 1. 引入
import './style.css'
import App from './App.vue'
import router from './router'

const app = createApp(App)

app.use(createPinia()) // 2. 挂载
app.use(router)
app.mount('#app')