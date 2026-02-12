// src/api/statistics.ts
import request from '@/utils/http'

/**
 * 获取周阅读统计数据
 */
export function getWeeklyStatistics() {
  return request.get('/api/statistics/weekly')
}

/** 
 * 上报阅读时长 (打点)
 * @param bookId 书籍ID
 * @param durationMinutes 时长(分钟)
 */
export function recordReadingTick(bookId: number, durationMinutes: number) {
  return request.post('/api/statistics/tick', {
    bookId,
    durationMinutes
  })
}