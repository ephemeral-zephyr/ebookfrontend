import { ref, reactive, onUnmounted } from 'vue'
import http from '@/utils/http'

export function usePasswordReset() {
  // --- 状态定义 ---
  const showResetModal = ref(false)
  const cooldown = ref(0)
  let timer: any = null // 定时器引用，方便清除

  const resetForm = reactive({
    email: '',
    code: '',
    newPassword: ''
  })

  // --- 内部辅助：清理定时器 ---
  const clearTimer = () => {
    if (timer) {
      clearInterval(timer)
      timer = null
    }
  }

  // --- 方法：打开/关闭弹窗 ---
  const openModal = () => {
    resetForm.email = ''
    resetForm.code = ''
    resetForm.newPassword = ''
    showResetModal.value = true
  }

  const closeModal = () => {
    showResetModal.value = false
    // 弹窗关闭时，倒计时不一定要停，看你需求，这里选择不停
  }

  // --- 方法：发送验证码 ---
  const sendEmailCode = async () => {
    if (!resetForm.email) {
      alert('请输入邮箱')
      return
    }
    if (cooldown.value > 0) return

    try {
      await http.post(`/api/auth/send-code?email=${resetForm.email}`)
      alert('验证码已发送！')
      
      // 开始倒计时
      cooldown.value = 60
      clearTimer() // 防止重复开启
      timer = setInterval(() => {
        cooldown.value--
        if (cooldown.value <= 0) {
          clearTimer()
        }
      }, 1000)
    } catch (e: any) {
      alert(e.message || '发送失败')
    }
  }

  // --- 方法：提交重置 ---
  const handleResetSubmit = async () => {
    if (!resetForm.email || !resetForm.code || !resetForm.newPassword) {
      alert('请填写完整')
      return
    }

    try {
      await http.post('/api/auth/reset-password', resetForm)
      alert('密码重置成功，请使用新密码登录')
      closeModal()
    } catch (e: any) {
      alert(e.message || '重置失败')
    }
  }

  // 组件销毁时，记得清理定时器，防止内存泄漏
  onUnmounted(() => {
    clearTimer()
  })

  // --- 导出 ---
  return {
    showResetModal,
    cooldown,
    resetForm,
    openModal,
    closeModal,
    sendEmailCode,
    handleResetSubmit
  }
}