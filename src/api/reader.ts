import http from '@/utils/http'

// 定义接口数据的类型
export interface CloudProgress {
  bookId: number
  cfi: string
  percentage: number
  updatedAt: number
}

// 1. 上传进度
export const saveProgressToCloud = (data: CloudProgress) => {
  return http.post('/api/reader/progress', data)
}

// 2. 获取进度
export const getProgressFromCloud = (bookId: number) => {
  return http.get('/api/reader/progress', {
    params: { bookId }
  })
}

// 1. 获取云端标注
export const getAnnotationsFromCloud = (bookId: number) => {
  return http.get('/api/annotations', {
    params: { bookId }
  })
}

// 2. 保存/更新标注
// data 的结构要和你后端的 UserBookAnnotation 对应
export const saveAnnotationToCloud = (data: any) => {
  return http.post('/api/annotations', data)
}

// 3. 删除标注
export const deleteAnnotationFromCloud = (id: string) => {
  return http.delete(`/api/annotations/${id}`)
}

// 【新增】设置相关接口
export const getSettingsFromCloud = () => {
  return http.get('/api/settings')
}

export const saveSettingsToCloud = (data: any) => {
  return http.post('/api/settings', data)
}

// 1. 获取云端书架列表
export const getBooksFromCloud = () => {
  return http.get('/api/books/list')
}

// 2. 上传图书 (注意这里传的是 FormData)
export const uploadBookToCloud = (formData: FormData) => {
  return http.post('/api/books/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  })
}

// 【新增】删除云端书籍接口
export const deleteBookFromCloud = (id: number) => {
  return http.delete(`/api/books/${id}`)
}

// ✅ 新增：调用后端的网络导入接口
export const importBookFromUrl = (url: string) => {
  return http.post('/api/books/import-url', { url })
}