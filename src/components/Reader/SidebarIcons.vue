<script setup lang="ts">
import { useUserStore } from '@/stores/user'
import { useRouter } from 'vue-router'

// 1. 引入 store
const userStore = useUserStore()
const router = useRouter()
defineProps<{
  activeTab: string
  isReading: boolean // 接收这个新属性，判断是否高亮主页图标
  showProfile: boolean
}>()

const emit = defineEmits<{
  (e: 'update:activeTab', val: string): void
  (e: 'go-home'): void // 定义回主页事件
  (e: 'open-profile'): void // 新增事件
}>()

// 2. 处理退出逻辑
const handleLogout = () => {
  if (confirm('确定要退出登录吗？')) {
    userStore.logout()
    // logout 方法里通常已经包含了 router.push('/login')，如果没有，这里加上
  }
}
</script>

<template>
  <div class="sidebar-icons">
    
    <div 
      class="icon-item" 
      :class="{ active: activeTab === 'toc' }" 
      @click="emit('update:activeTab', 'toc')"
      title="目录"
    >
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
      </svg>
    </div>

    <div 
      class="icon-item" 
      :class="{ active: activeTab === 'search' }" 
      @click="emit('update:activeTab', 'search')"
      title="全文搜索"
    >
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="11" cy="11" r="8"></circle>
        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
      </svg>
    </div>

    <div 
      class="icon-item" 
      :class="{ active: activeTab === 'notes' }" 
      @click="emit('update:activeTab', 'notes')"
      title="标注与笔记"
    >
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
      </svg>
    </div>

    <div class="divider"></div>

    <div 
      class="icon-item" 
      :class="{ active: activeTab === 'color' }" 
      @click="emit('update:activeTab', 'color')"
      title="颜色主题"
    >
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"></path>
      </svg>
    </div>

    <div 
      class="icon-item" 
      :class="{ active: activeTab === 'font' }" 
      @click="emit('update:activeTab', 'font')"
      title="字体排版"
    >
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="4 7 4 4 20 4 20 7"></polyline>
        <line x1="9" y1="20" x2="15" y2="20"></line>
        <line x1="12" y1="4" x2="12" y2="20"></line>
      </svg>
    </div>

    <div 
      class="icon-item user-btn" 
      @click="emit('open-profile')"
      title="个人信息"
      :class="{ active: showProfile }" 
    >
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
    </div>

    <div 
      class="icon-item logout-btn" 
      @click="handleLogout"
      title="退出登录"
    >
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
        <polyline points="16 17 21 12 16 7"></polyline>
        <line x1="21" y1="12" x2="9" y2="12"></line>
      </svg>
    </div>

  </div>
</template>

<style scoped>
.sidebar-icons {
  height: 100%;
  background: #fff;
  border-right: 1px solid #eee;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 16px; /* 稍微增加顶部间距 */
  gap: 8px; /* 使用 gap 控制间距 */
}

.icon-item {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #888; /* 默认颜色浅一点，显高级 */
  cursor: pointer;
  border-radius: 8px;
  transition: all 0.2s ease;
}

.icon-item:hover {
  background: #f5f5f5;
  color: #333;
}

.icon-item.active {
  background: #e6f7ff;
  color: #1677ff;
}

/* 分割线，把功能区(目录/搜索/标注)和设置区(颜色/字体)分开 */
.divider {
  width: 20px;
  height: 1px;
  background: #eee;
  margin: 4px 0;
}

/* 退出按钮特殊样式 */
.logout-btn {
  margin-top: auto; /* 👈 核心 CSS：把它推到容器最底部 */
  color: #999;
}
.logout-btn:hover {
  background: #fff1f0; /* 悬停时显示淡红色 */
  color: #ff4d4f; /* 红色图标 */
}

.divider {
  width: 20px;
  height: 1px;
  background: #eee;
  margin: 4px 0;
  flex-shrink: 0;
}
/* ... */
.user-btn {
  margin-top: auto; /* 关键：把用户按钮推到底部 */
  margin-bottom: 10px; /* 和退出按钮保持一点距离 */
}
/* 修改 logout-btn，去掉 margin-top: auto，因为现在上面是 user-btn 在负责推 */
.logout-btn {
  margin-top: 0; 
}
</style>