<script setup lang="ts">
import { ref, onMounted } from 'vue'
// 注意：你需要按照前面的建议去修改 useReaderStats 支持两个图表
import { useReaderStats } from '@/composables/useReaderStats'
import { getWeeklyStatistics, getOverviewStats, getBookDistribution } from '@/api/statistics'
// 等后端写好后，取消下面这行的注释引入新接口
// import { getOverviewStats, getBookDistribution } from '@/api/statistics'

// 定义 emit 用于通知父组件关闭
const emit = defineEmits(['close'])

// 为两个图表分别定义 ref
const barChartRef = ref<HTMLElement | null>(null)
const pieChartRef = ref<HTMLElement | null>(null)

// 解构出 loading 状态和两个初始化图表的方法 (需先修改 useReaderStats.ts)
const { loading, initBarChart, initPieChart } = useReaderStats(barChartRef, pieChartRef)

// 定义概览数据
const overviewData = ref({
  totalHours: 0,
  continuousDays: 0,
  finishedBooks: 0
})

// 加载所有数据的方法
const loadAllData = async () => {
  try {
    loading.value = true
    
    // 使用 Promise.all 同时请求三个接口，加快渲染速度
    const [weeklyRes, overviewRes, distRes] = await Promise.all([
      getWeeklyStatistics(),
      getOverviewStats(),
      getBookDistribution()
    ])

    // 1. 渲染柱状图 (周统计)
    const weeklyData = (weeklyRes as any).data ? (weeklyRes as any).data : weeklyRes
    if (weeklyData) initBarChart(weeklyData)

    // 2. 渲染顶部概览数据
    const overview = (overviewRes as any).data ? (overviewRes as any).data : overviewRes
    if (overview) {
      overviewData.value = {
        totalHours: overview.totalHours || 0,
        continuousDays: overview.continuousDays || 0,
        finishedBooks: overview.finishedBooks || 0
      }
    }

    // 3. 渲染环形图 (书籍分布)
    const distData = (distRes as any).data ? (distRes as any).data : distRes
    if (initPieChart) {
      initPieChart(distData || [])
    }

  } catch (error) {
    console.error('加载统计数据失败:', error)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadAllData()
})
</script>

<template>
  <div class="stats-container">
    <div class="stats-card">
      <div class="header">
        <div class="title-group">
          <div class="title-wrapper">
            <div class="icon-box">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="20" x2="18" y2="10"></line>
                <line x1="12" y1="20" x2="12" y2="4"></line>
                <line x1="6" y1="20" x2="6" y2="14"></line>
              </svg>
            </div>
            <h2>阅读数据看板</h2>
          </div>
          <span class="subtitle">记录你的每一次阅读成长</span>
        </div>
        
        <div class="actions">
          <button class="refresh-btn" @click="loadAllData" :disabled="loading">
            {{ loading ? '加载中...' : '刷新数据' }}
          </button>
          
          <button class="close-btn" @click="emit('close')" title="关闭">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
      </div>
      
      <div class="overview-grid">
        <div class="overview-item">
          <span class="label">累计阅读</span>
          <span class="value">{{ overviewData.totalHours }} <small>小时</small></span>
        </div>
        <div class="overview-item">
          <span class="label">连续打卡</span>
          <span class="value">{{ overviewData.continuousDays }} <small>天</small></span>
        </div>
        <div class="overview-item">
          <span class="label">完读书籍</span>
          <span class="value">{{ overviewData.finishedBooks }} <small>本</small></span>
        </div>
      </div>

      <div class="charts-grid" v-loading="loading">
        <div class="chart-box">
          <h3>近 7 天阅读时长</h3>
          <div ref="barChartRef" class="echarts-box"></div>
          <div v-if="!loading && !barChartRef" class="empty-tip">暂无阅读数据</div>
        </div>
        
        <div class="chart-box">
          <h3>阅读时间分配</h3>
          <div ref="pieChartRef" class="echarts-box"></div>
          <div v-if="!loading && !pieChartRef" class="empty-tip">暂无分布数据</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 外层容器 */
.stats-container {
  width: 100%;
  height: 100%;
  padding: 20px;
  box-sizing: border-box;
  background-color: var(--app-bg);
  display: flex;
  flex-direction: column;
}

/* 卡片主体 */
.stats-card {
  flex: 1;
  width: 100%;
  background: var(--surface-bg);
  border-radius: 12px;
  border: 1px solid var(--border-color);
  box-shadow: 0 4px 12px rgba(0,0,0,0.05);
  display: flex;
  flex-direction: column;
  padding: 24px;
  box-sizing: border-box;
  overflow: hidden;
}

/* 头部样式 */
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  flex-shrink: 0;
}

/* 标题组整体布局 */
.title-group {
  display: flex;
  flex-direction: column;
  gap: 6px; /* 主副标题的呼吸间距 */
}

/* 主标题行：水平对齐 */
.title-wrapper {
  display: flex;
  align-items: center;
  gap: 12px; /* 图标和文字的间距 */
}

/* 🌟 精致的图标微标 (Badge) */
/* 🌟 极致扁平化的 SVG 图标微标 */
.icon-box {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  background: #e6f4ff; /* 极其清透的浅蓝色背景 */
  color: #1677ff;      /* 纯粹的扁平蓝 */
  border-radius: 10px;
  box-shadow: 0 4px 12px rgba(22, 119, 255, 0.12); /* 同色系的微弱弥散阴影 */
  flex-shrink: 0;
}

/* 主标题文字 */
.title-group h2 {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: 0.5px; /* 微调字间距，更显现代 */
}

/* 🌟 副标题：精准对齐主标题文字 */
.subtitle {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
  /* 这里的 48px = icon宽度(20) + padding(8*2) + gap(12) */
  margin-left: 48px; 
  opacity: 0.8;
  letter-spacing: 1px;
}

.actions {
  display: flex;
  align-items: center;
  gap: 16px;
}

/* 新增：数据概览网格 */
.overview-grid {
  display: flex;
  gap: 16px;
  margin-bottom: 24px;
  flex-shrink: 0;
}
.overview-item {
  flex: 1;
  background-color: var(--app-bg); /* 或者使用 var(--hover-bg) */
  padding: 16px 20px;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  border: 1px solid var(--border-color);
}
.overview-item .label {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 8px;
}
.overview-item .value {
  font-size: 28px;
  font-weight: bold;
  color: var(--text-primary);
}
.overview-item .value small {
  font-size: 14px;
  font-weight: normal;
  color: var(--text-secondary);
  margin-left: 4px;
}

/* 修改：多图表网格布局 */
.charts-grid {
  flex: 1;
  display: flex;
  gap: 20px;
  min-height: 0; /* 防止溢出 */
}

.chart-box {
  flex: 1;
  display: flex;
  flex-direction: column;
  position: relative;
  /* 如果你想让图表也有独立的卡片感，可以放开下面两行注释 */
  /* background: var(--app-bg); */
  /* border-radius: 8px; padding: 12px; border: 1px solid var(--border-color); */
}

.chart-box h3 {
  font-size: 14px;
  color: var(--text-secondary);
  margin: 0 0 12px 0;
  text-align: center;
  flex-shrink: 0;
}

.echarts-box {
  flex: 1;
  width: 100%;
  height: 100%;
}

/* 按钮与提示样式保持不变 */
.refresh-btn {
  padding: 8px 16px;
  background-color: var(--active-bg);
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