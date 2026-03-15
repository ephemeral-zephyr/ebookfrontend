// src/api/statistics.ts
import request from '@/utils/http'

/**
 * 获取周阅读统计数据
 */
export function getWeeklyStatistics() {
  return request.get('/api/statistics/weekly')
}

/** * 上报阅读时长 (打点)
 * @param bookId 书籍ID
 * @param durationMinutes 时长(分钟)
 */
export function recordReadingTick(bookId: number, durationMinutes: number) {
  return request.post('/api/statistics/tick', {
    bookId,
    durationMinutes
  })
}

/**
 * 新增：获取数据看板概览 (总时长、连续天数、完读书籍)
 */
export function getOverviewStats() {
  return request.get('/api/statistics/overview')
}

/**
 * 新增：获取阅读书籍分布 (用于环形图)
 */
export function getBookDistribution() {
  return request.get('/api/statistics/distribution')
}