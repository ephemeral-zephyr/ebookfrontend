<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useReaderStats } from '@/composables/useReaderStats'
import { getWeeklyStatistics, getOverviewStats, getBookDistribution } from '@/api/statistics'
// 🌟 1. 引入刚刚在 type.ts 里定义的类型 (注意你的实际引入路径)
import type { OverviewStatsData } from '@/composables/types' // 如果你的 type.ts 在其他文件夹，请修改路径，比如 '@/composables/types'

const emit = defineEmits(['close'])
const barChartRef = ref<HTMLElement | null>(null)
const pieChartRef = ref<HTMLElement | null>(null)
const { loading, initBarChart, initPieChart } = useReaderStats(barChartRef, pieChartRef)

// 🌟 2. 给 overviewData 加上类型，并初始化 badges 为空数组
const overviewData = ref<OverviewStatsData>({
  totalHours: 0,
  continuousDays: 0,
  finishedBooks: 0,
  badges: [] // 初始为一个空数组，防止模板里 v-for 报错
})

const loadAllData = async () => {
  try {
    loading.value = true
    const [weeklyRes, overviewRes, distRes] = await Promise.all([
      getWeeklyStatistics(),
      getOverviewStats(),
      getBookDistribution()
    ])

    const weeklyData = (weeklyRes as any).data ? (weeklyRes as any).data : weeklyRes
    if (weeklyData) initBarChart(weeklyData)

    // 🌟 3. 在这里把后端传来的 badges 赋值给 overviewData
    const overview = (overviewRes as any).data ? (overviewRes as any).data : overviewRes
    if (overview) {
      overviewData.value = {
        totalHours: overview.totalHours || 0,
        continuousDays: overview.continuousDays || 0,
        finishedBooks: overview.finishedBooks || 0,
        badges: overview.badges || [] // 接住后端传来的勋章数组
      }
    }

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
      <div class="scroll-content">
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

        <div class="badges-section" v-if="overviewData && overviewData.badges">
            <h3>🏆 我的阅读成就</h3>
            <div class="badges-grid">
              <div 
                v-for="(badge, index) in overviewData.badges" 
                :key="index"
                class="badge-card"
                :class="{ 'is-unlocked': badge.unlocked }"
                :style="badge.unlocked ? `--badge-color: ${badge.color}` : ''"
              >
                <div class="badge-icon-wrapper">
                  <span class="badge-emoji">{{ badge.icon }}</span>
                </div>
                <div class="badge-info">
                  <div class="badge-name">{{ badge.name }}</div>
                  <div class="badge-desc">{{ badge.description }}</div>
                </div>
                <div class="status-tag">
                  {{ badge.unlocked ? '已获得' : '未解锁' }}
                </div>
              </div>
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
/* 修改现有的 .stats-card */
.stats-card {
  flex: 1;
  width: 100%;
  background: var(--surface-bg);
  border-radius: 12px;
  border: 1px solid var(--border-color);
  box-shadow: 0 4px 12px rgba(0,0,0,0.05);
  display: flex;
  flex-direction: column;
  /* 移除 padding，我们把 padding 转移到内部去 */
  /* padding: 24px; <-- 删除这行 */
  box-sizing: border-box;
  overflow: hidden;
}

/* 头部样式 */
/* 修改现有的 .header */
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  /* margin-bottom: 24px; <-- 删除，改用 padding 控制 */
  padding: 24px 24px 16px 24px; /* 增加内边距 */
  border-bottom: 1px solid var(--border-color); /* 加一条优雅的分割线 */
  flex-shrink: 0;
  background: var(--surface-bg); /* 确保背景色，防止被内容透出 */
  z-index: 10;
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
  min-height: 250px; /* 🌟 加上这个，保证图表有足够空间渲染 */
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

/* --- 🏆 勋章墙样式 --- */
.badges-section {
  margin-bottom: 32px;
}

.badges-section h3 {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  margin: 0 0 16px 0;
}

.badges-grid {
  display: flex;
  gap: 16px;
  flex-wrap: nowrap;
  overflow-x: auto; /* 如果勋章多可以横向滚动 */
  padding-bottom: 8px; /* 给阴影留出空间 */
}

/* 基础卡片样式 (默认为未解锁状态) */
.badge-card {
  flex: 1;
  min-width: 140px;
  background: var(--surface-bg);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 16px 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  position: relative;
  transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
  
  /* 🌟 未解锁的核心魔法：全灰度 + 半透明 */
  filter: grayscale(100%);
  opacity: 0.6;
}

.badge-icon-wrapper {
  width: 50px;
  height: 50px;
  border-radius: 50%;
  background: #f0f0f0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  margin-bottom: 12px;
  transition: all 0.3s;
}

.badge-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 4px;
}

.badge-desc {
  font-size: 11px;
  color: var(--text-secondary);
}

.status-tag {
  margin-top: 10px;
  font-size: 10px;
  padding: 2px 8px;
  border-radius: 10px;
  background: #f0f0f0;
  color: #999;
}

/* 🌟 已解锁状态：魔法解除，色彩绽放 */
.badge-card.is-unlocked {
  filter: grayscale(0%);
  opacity: 1;
  /* 边框和背景染上专属主题色 */
  border-color: color-mix(in srgb, var(--badge-color) 30%, transparent);
  background: color-mix(in srgb, var(--badge-color) 4%, transparent);
}

.badge-card.is-unlocked:hover {
  transform: translateY(-4px);
  /* 悬停时的微发光效果 */
  box-shadow: 0 8px 24px color-mix(in srgb, var(--badge-color) 15%, transparent);
}

.badge-card.is-unlocked .badge-icon-wrapper {
  background: color-mix(in srgb, var(--badge-color) 10%, transparent);
  box-shadow: 0 0 12px color-mix(in srgb, var(--badge-color) 20%, transparent);
}

.badge-card.is-unlocked .status-tag {
  background: var(--badge-color);
  color: #fff;
  font-weight: bold;
}
/* 🌟 新增的滚动容器样式 */
.scroll-content {
  flex: 1;
  overflow-y: auto; /* 核心：允许纵向滚动 */
  padding: 24px; /* 把原本给 stats-card 的 padding 加到这里 */
  display: flex;
  flex-direction: column;
  gap: 24px; /* 统一控制各区块的垂直间距 */
}

/* 顺手清理一下原来的 margin-bottom，因为现在用 gap 控制间距了 */
.overview-grid, .badges-section {
  margin-bottom: 0; 
}

/* 隐藏滚动条让界面更清爽 (可选，但推荐) */
.scroll-content::-webkit-scrollbar {
  width: 6px;
}
.scroll-content::-webkit-scrollbar-thumb {
  background: var(--border-color);
  border-radius: 4px;
}
</style>