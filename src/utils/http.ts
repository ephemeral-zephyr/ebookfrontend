// src/utils/http.ts
import axios from 'axios'

const http = axios.create({
  // ✅ 改成这样
  baseURL: '', 
  timeout: 10000,
  withCredentials: true // 👈 【核心修复】必须加这一行，允许跨域携带 Cookie
})

http.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    // ✅ 【新增调试日志】
    // 打印完整的请求地址，方便排查 404/405 问题
    // 如果 config.url 已经是完整的（包含 http），就直接显示；否则拼接 baseURL
    const fullUrl = (config.baseURL || '') + config.url
    console.log(`%c[Request] ${config.method?.toUpperCase()} -> ${fullUrl}`, 'color: blue; font-weight: bold;', config.data)
    return config
  },
  (error) => Promise.reject(error)
)

http.interceptors.response.use(
  (response) => {
    // 【修改核心】：适配后端的 Result<T> 结构
    const res = response.data
    // ✅ 【新增响应日志】查看后端到底返回了什么
    console.log(`%c[Response] ${response.config.url}`, 'color: green; font-weight: bold;', res)

    // 如果后端返回 code 0，说明业务失败（比如密码错误），手动抛出错误进入 catch
    if (res.code === 0) {
      // 抛出一个带 message 的错误对象
      return Promise.reject(new Error(res.msg || '操作失败'))
    }
    
    // 如果成功 (code 1)，返回整个 body，方便组件里获取 data
    return res 
  },
  (error) => {
    // ✅ 【新增错误日志】详细打印错误对象
    console.error('❌ [Request Error]', error.toJSON ? error.toJSON() : error)
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('token')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export default http