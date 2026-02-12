<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useReaderStats } from '@/composables/useReaderStats'
import { getWeeklyStatistics } from '@/api/statistics'

// 定义 emit 用于通知父组件关闭
const emit = defineEmits(['close'])

const chartRef = ref<HTMLElement | null>(null)
// 解构出 loading 状态和 初始化图表方法
const { loading, initChart } = useReaderStats(chartRef)

// 定义获取数据的方法（刷新按钮也用这个）
const loadData = async () => {
  try {
    loading.value = true
    // 1. 调用 API
    const res = await getWeeklyStatistics()
    console.log('📊 统计数据:', res)

    // 2. 处理数据格式 (兼容 res.data 或者直接是 res 的情况)
    // 假设后端返回 Result<List>，数据在 res.data 里；如果拦截器处理过，可能直接是 res
    const data = (res as any).data ? (res as any).data : res

    // 3. 渲染图表
    if (data) {
      initChart(data)
    }
  } catch (error) {
    console.error('加载统计失败:', error)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadData()
})
</script>

<template>
  <div class="stats-container">
    <div class="stats-card">
      <div class="header">
        <div class="title-group">
          <h2>📊 阅读数据分析</h2>
          <span class="subtitle">近 7 天阅读时长统计</span>
        </div>
        
        <div class="actions">
          <button class="refresh-btn" @click="loadData" :disabled="loading">
            {{ loading ? '加载中...' : '刷新数据' }}
          </button>
          
          <button class="close-btn" @click="emit('close')" title="关闭">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
      </div>
      
      <div class="chart-wrapper" v-loading="loading">
        <div ref="chartRef" class="echarts-box"></div>
        
        <div v-if="!loading && (!chartRef)" class="empty-tip">
          暂无阅读数据
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 1. 外层容器：占满 ReaderView 的 layout-content */
.stats-container {
  width: 100%;
  height: 100%;
  padding: 20px;       /* 留一点内边距，不要贴边 */
  box-sizing: border-box;
  background-color: var(--app-bg);
  display: flex;       /* 使用 Flex 让卡片居中或拉伸 */
  flex-direction: column;
}

/* 2. 卡片主体：自动拉伸填满空间 */
.stats-card {
  flex: 1;             /* 关键：自动占满剩余高度 */
  width: 100%;         /* 占满宽度 */
  background: var(--surface-bg);
  border-radius: 12px;
  border: 1px solid var(--border-color);
  box-shadow: 0 4px 12px rgba(0,0,0,0.05);
  display: flex;       /* 卡片内部也用 Flex */
  flex-direction: column; /* 上下布局：头部在上，图表在下 */
  padding: 24px;
  box-sizing: border-box;
  overflow: hidden;    /* 防止内容溢出 */
}

/* 头部样式 */
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  flex-shrink: 0;      /* 防止头部被压缩 */
}

.title-group h2 {
  margin: 0;
  color: var(--text-primary);
  font-size: 20px;
}
.subtitle {
  font-size: 13px;
  color: var(--text-secondary);
  margin-top: 4px;
  display: block;
}

.actions {
  display: flex;
  align-items: center;
  gap: 16px;
}

/* 3. 图表容器：占满卡片剩余空间 */
.chart-wrapper {
  flex: 1;             /* 关键：占满剩余高度 */
  width: 100%;
  min-height: 0;       /* 关键：防止 Flex 子元素溢出问题 */
  position: relative;
}

.echarts-box {
  width: 100%;
  height: 100%;        /* 跟随 wrapper 的高度 */
}

/* 按钮样式 */
.refresh-btn {
  padding: 8px 16px;
  background-color: var(--active-bg); /* 使用你的主题色变量 */
  color: var(--active-text);
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  transition: opacity 0.2s;
}
.refresh-btn:hover { opacity: 0.8; }
.refresh-btn:disabled { opacity: 0.5; cursor: not-allowed; }

.close-btn {
  background: none;
  border: none;
  cursor: pointer;
  color: var(--text-secondary);
  padding: 4px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.close-btn:hover {
  background-color: var(--hover-bg);
  color: var(--text-primary);
}

.empty-tip {
  position: absolute;
  top: 50%; left: 50%;
  transform: translate(-50%, -50%);
  color: var(--text-secondary);
}
</style>