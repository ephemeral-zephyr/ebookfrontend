// src/api/reader.ts
import http from '@/utils/http'

export function saveProgress(data: {
  bookId: number
  cfi: string
  percentage: number
}) {
  return http.post('/api/reader/progress', data)
}

export function loadProgress(bookId: number) {
  return http.get('/api/reader/progress', {
    params: { bookId }
  })
}
