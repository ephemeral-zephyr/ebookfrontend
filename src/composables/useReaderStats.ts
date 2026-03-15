import { ref, onUnmounted } from 'vue'
import * as echarts from 'echarts'

// 接收两个 ref：柱状图和环形图
export function useReaderStats(barChartRef: any, pieChartRef: any) {
  const loading = ref(false)
  
  // 维护两个图表实例
  let barChartInstance: echarts.ECharts | null = null
  let pieChartInstance: echarts.ECharts | null = null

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

  // ================= 1. 初始化柱状图 (原 initChart) =================
  const initBarChart = (data: any[]) => {
    if (!barChartRef.value) return

    // 销毁旧实例
    if (barChartInstance) {
      barChartInstance.dispose()
    }

    barChartInstance = echarts.init(barChartRef.value)

    // 数据处理逻辑优化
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
      title: { text: '', left: 'center' },
      tooltip: {
        trigger: 'axis',
        formatter: (params: any) => {
          const item = params[0]
          return `${item.name}<br/>
                  ${item.marker} 阅读时长: <b>${item.value}</b> 分钟`
        }
      },
      grid: {
        left: '3%', right: '4%', bottom: '3%', top: '15%', containLabel: true
      },
      xAxis: {
        type: 'category',
        data: dates,
        axisTick: { alignWithLabel: true },
        axisLine: { lineStyle: { color: '#999' } }
      },
      yAxis: {
        type: 'value',
        name: '时长 (分钟)', 
        nameTextStyle: {
          color: '#666',
          padding: [0, 0, 0, 20]
        },
        splitLine: {
          lineStyle: { type: 'dashed', color: '#eee' }
        }
      },
      series: [
        {
          name: '阅读时长',
          type: 'bar',
          barWidth: '40%',
          data: durations,
          showBackground: true,
          backgroundStyle: {
            color: 'rgba(180, 180, 180, 0.1)',
            borderRadius: 4
          },
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#409EFF' },
              { offset: 1, color: '#79bbff' } 
            ]),
            borderRadius: [4, 4, 0, 0]
          },
          label: {
            show: true, position: 'top', color: '#666',
            formatter: (params: any) => params.value
          }
        }
      ]
    }

    barChartInstance.setOption(option)
  }

  // ================= 2. 初始化环形图 (新功能) =================
  const initPieChart = (data: any[]) => {
    if (!pieChartRef.value) return

    if (pieChartInstance) {
      pieChartInstance.dispose()
    }

    pieChartInstance = echarts.init(pieChartRef.value)

    // 数据处理：如果没有数据，给一个默认的灰色占位
    const pieData = data && data.length > 0 
      ? data 
      : [{ name: '暂无阅读数据', value: 0, itemStyle: { color: '#e4e7ed' } }]

    const option = {
      tooltip: {
        trigger: 'item',
        formatter: (params: any) => {
          // 如果是暂无数据，不显示具体数值的 tooltip
          if (params.name === '暂无阅读数据') return params.name
          return `${params.marker} ${params.name}<br/>时长: <b>${params.value}</b> 分钟 (${params.percent}%)`
        }
      },
      legend: {
        bottom: '0%',  // 图例放在底部
        left: 'center',
        icon: 'circle',
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { color: '#666' }
      },
      series: [
        {
          name: '阅读时间分配',
          type: 'pie',
          radius: ['45%', '70%'], // 环形图的内外半径
          center: ['50%', '45%'], // 中心点向上偏移一点，给底部的 legend 留空间
          avoidLabelOverlap: false,
          itemStyle: {
            borderRadius: 8,      // 扇区圆角，更现代的设计
            borderColor: '#fff',  // 扇区之间的白边
            borderWidth: 2
          },
          label: {
            show: false,
            position: 'center'
          },
          // 鼠标悬浮在扇区上时，中心显示文字
          emphasis: {
            label: {
              show: true,
              fontSize: '16',
              fontWeight: 'bold',
              formatter: '{b}' // 仅显示书名
            }
          },
          labelLine: {
            show: false
          },
          data: pieData
        }
      ]
    }

    pieChartInstance.setOption(option)
  }

  // ================= 3. 统一处理图表重绘与销毁 =================
  const resizeHandler = () => {
    barChartInstance?.resize()
    pieChartInstance?.resize()
  }
  
  window.addEventListener('resize', resizeHandler)

  onUnmounted(() => {
    window.removeEventListener('resize', resizeHandler)
    barChartInstance?.dispose()
    pieChartInstance?.dispose()
  })

  return {
    loading,
    initBarChart,
    initPieChart
  }
}