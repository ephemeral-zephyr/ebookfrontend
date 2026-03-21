<script setup lang="ts">
import { computed } from 'vue'
import { useUserStore } from '@/stores/user'
import { useRouter } from 'vue-router'
import { useReader } from '@/composables/useReader' // 1. 引入 reader

// 1. 引入 store
const userStore = useUserStore()
const router = useRouter()
const reader = useReader() // 获取 reader 实例
defineProps<{
  activeTab: string
  isReading: boolean // 接收这个新属性，判断是否高亮主页图标
  showProfile: boolean
  showStats: boolean // 新增：是否处于统计视图
}>()

const emit = defineEmits<{
  (e: 'update:activeTab', val: string): void
  (e: 'go-home'): void // 定义回主页事件
  (e: 'open-profile'): void // 新增事件
  (e: 'open-stats'): void // ✅ 新增事件
}>()

// 2. 计算当前是否为深色模式 (dark 或 blue 都算深色)
const isDark = computed(() => ['dark', 'blue'].includes(reader.theme.value))

// 3. 切换逻辑
const toggleTheme = () => {
  // 如果是深色，切回 light；如果是浅色，切去 dark
  reader.theme.value = isDark.value ? 'light' : 'dark'
}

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
      :class="{ active: activeTab === 'images' }" 
      @click="emit('update:activeTab', 'images')"
      title="插图画廊"
    >
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
        <circle cx="8.5" cy="8.5" r="1.5"></circle>
        <polyline points="21 15 16 10 5 21"></polyline>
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

    <div 
      class="icon-item" 
      :class="{ active: activeTab === 'tts' }" 
      @click="emit('update:activeTab', 'tts')"
      title="听书模式"
    >
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3 18v-6a9 9 0 0 1 18 0v6"></path>
        <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"></path>
      </svg>
    </div>

    <div 
      class="icon-item" 
      :class="{ active: showStats }"
      @click="emit('open-stats')"
      title="阅读统计"
    >
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
        <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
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
      class="icon-item theme-btn" 
      @click="toggleTheme"
      :title="isDark ? '切换到日间模式' : '切换到夜间模式'"
    >
      <svg v-if="isDark" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
      
      <svg v-else xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>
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
  /* background: #fff; <-- 删除 */
  background: var(--surface-bg); /* ✅ 跟随主题 */
  /* border-right: 1px solid #eee; <-- 删除 */
  border-right: 1px solid var(--border-color); /* ✅ */
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 16px;
  gap: 8px;
  box-sizing: border-box; /* 建议加上，防止 padding 撑大宽度 */
}

.icon-item {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  /* color: #888; <-- 删除 */
  color: var(--text-secondary); /* ✅ 默认图标颜色 */
  cursor: pointer;
  border-radius: 8px;
  transition: all 0.2s ease;
  flex-shrink: 0;
}

.icon-item:hover {
  /* background: #f5f5f5; <-- 删除 */
  background: var(--hover-bg); /* ✅ */
  /* color: #333; <-- 删除 */
  color: var(--text-primary); /* ✅ */
}

.icon-item.active {
  /* background: #e6f7ff; <-- 删除 */
  background: var(--active-bg); /* ✅ 激活背景色 */
  /* color: #1677ff; <-- 删除 */
  color: var(--active-text); /* ✅ 激活图标色 */
}

/* 分割线 */
.divider {
  width: 20px;
  height: 1px;
  /* background: #eee; <-- 删除 */
  background: var(--border-color); /* ✅ */
  margin: 4px 0;
  flex-shrink: 0;
}

.icon-emoji {
  font-size: 24px;
  cursor: pointer;
}

/* 日夜切换按钮 */
.theme-btn {
  margin-top: auto; /* 核心布局：推到底部 */
  color: #faad14; /* 金色 (太阳/月亮)，这个颜色在深色背景也清晰，可以保留 */
}
.theme-btn:hover {
  /* background: #fffbe6; */
  background: rgba(250, 173, 20, 0.1); /* ✅ 改为透明度背景，适应深色模式 */
  color: #d48806;
}

/* 个人中心按钮 */
.user-btn {
  margin-top: 0;
  margin-bottom: 0px; 
}

/* 退出按钮 */
.logout-btn {
  margin-top: 0;
  /* color: #999; */
  color: var(--text-secondary); /* ✅ */
  margin-bottom: 8px;
}
.logout-btn:hover {
  /* background: #fff1f0; */
  background: rgba(255, 77, 79, 0.1); /* ✅ 改为透明度背景，适应深色模式 */
  color: #ff4d4f; /* 红色图标保持不变 */
}
</style>