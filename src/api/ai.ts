// src/api/ai.ts
import request from '@/utils/http'

/**
 * 提交文本给 AI 助手处理
 * @param text 选中的文本
 * @param action 动作类型: 'explain'(解释), 'summarize'(总结), 'translate'(翻译)
 */
export function askAiAssistant(text: string, action: string) {
  return request.post('/api/ai/ask', {
    text,
    action
  })
}