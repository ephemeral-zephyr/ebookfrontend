import { ref, onUnmounted } from 'vue'
import * as echarts from 'echarts'

export function useReaderStats(chartRef: any) {
  const loading = ref(false)
  let chartInstance: echarts.ECharts | null = null

  // 辅助函数：生成最近 7 天的日期字符串 (YYYY-MM-DD)
  const getLast7Days = () => {
    const dates = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      dates.push(d.toISOString().split('T')[0])
    }
    return dates
  }

  const initChart = (data: any[]) => {
    if (!chartRef.value) return

    // 销毁旧实例
    if (chartInstance) {
      chartInstance.dispose()
    }

    chartInstance = echarts.init(chartRef.value)

    // 🛡️ 1. 数据处理逻辑优化
    let dates: string[] = []
    let durations: number[] = []

    // 如果数据为空（新用户或没加载到），自动填充最近7天为0的数据
    if (!Array.isArray(data) || data.length === 0) {
      dates = getLast7Days()
      durations = new Array(7).fill(0)
    } else {
      // 正常提取数据
      dates = data.map((item: any) => item.readDate)
      durations = data.map((item: any) => item.durationMinutes || 0) // 确保 undefined 变成 0
    }

    const option = {
      // 标题留空，由外部组件控制
      title: { text: '', left: 'center' },
      
      tooltip: {
        trigger: 'axis',
        // 优化 Tooltip 样式，带上单位
        formatter: (params: any) => {
          const item = params[0]
          // 显示一个小圆点 + 日期 + 时长
          return `${item.name}<br/>
                  ${item.marker} 阅读时长: <b>${item.value}</b> 分钟`
        }
      },
      
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        // ✅ 修复点1：增加顶部距离，防止 Y 轴名称被遮挡
        top: '15%', 
        containLabel: true
      },
      
      xAxis: {
        type: 'category',
        data: dates,
        axisTick: { alignWithLabel: true },
        axisLine: { lineStyle: { color: '#999' } } // 轴线颜色变淡一点
      },
      
      yAxis: {
        type: 'value',
        // ✅ 修复点1补充：Y轴名称设置
        name: '时长 (分钟)', 
        nameTextStyle: {
          color: '#666',
          padding: [0, 0, 0, 20] // [上, 右, 下, 左] 微调位置，向右推一点
        },
        splitLine: {
          lineStyle: {
            type: 'dashed', // 虚线网格，更好看
            color: '#eee'
          }
        }
      },
      
      series: [
        {
          name: '阅读时长',
          type: 'bar',
          barWidth: '40%', // 柱子稍微细一点，更精致
          data: durations,
          // ✅ 修复点2：显示背景色，这样 0 值也能看到一个灰色的槽
          showBackground: true,
          backgroundStyle: {
            color: 'rgba(180, 180, 180, 0.1)', // 浅灰色背景
            borderRadius: 4
          },
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#409EFF' }, // 渐变色：上深
              { offset: 1, color: '#79bbff' }  // 渐变色：下浅
            ]),
            borderRadius: [4, 4, 0, 0] // 柱子顶部圆角
          },
          // ✅ 修复点2补充：强制显示数值标签，0 也会显示
          label: {
            show: true,
            position: 'top',
            color: '#666',
            formatter: (params: any) => {
              // 如果是 0，也显示，或者返回 '' 隐藏
              return params.value
            }
          }
        }
      ]
    }

    chartInstance.setOption(option)
  }

  const resizeHandler = () => {
    chartInstance?.resize()
  }
  window.addEventListener('resize', resizeHandler)

  onUnmounted(() => {
    window.removeEventListener('resize', resizeHandler)
    chartInstance?.dispose()
  })

  return {
    loading,
    initChart
  }
}