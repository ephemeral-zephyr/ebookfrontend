import { ref, reactive,onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useUserStore } from '@/stores/user'

export function useLogin() {
  const userStore = useUserStore()
  const router = useRouter()
  const route = useRoute()

  const loading = ref(false)
  const errorMsg = ref('')
  const showPassword = ref(false)

  const form = reactive({
    username: '',
    password: '',
    code: '' // 新增 code
  })

  const captchaUrl = ref('')

  // 刷新图形验证码
  const refreshCaptcha = () => {
    captchaUrl.value = `/api/auth/login/captcha?t=${Date.now()}`
  }
  
  // 初始化加载
  onMounted(() => refreshCaptcha())

  // 校验逻辑
  const validate = () => {
    if (!form.username.trim()) return '请输入用户名'
    if (!form.password) return '请输入密码'
    if (!form.code) return '请输入验证码'
    return ''
  }

  // 登录核心动作
  const handleLogin = async () => {
    const err = validate()
    if (err) {
      errorMsg.value = err
      return
    }

    loading.value = true
    errorMsg.value = ''

    try {
        // 这里传递参数需要注意，如果后端是用 DTO 接收 body，
        // 确保 userStore.login 方法支持传 3 个参数，或者把 code 塞进对象里
        await userStore.login(form.username, form.password, form.code)
      
        // 登录成功跳转
        const redirect = route.query.redirect as string || '/'
        router.push(redirect)
    } catch (e: any) {
      errorMsg.value = e.response?.data?.msg || e.message || '登录失败'
      refreshCaptcha() // 失败刷新
    } finally {
      loading.value = false
    }
  }

  return {
    form,
    loading,
    errorMsg,
    showPassword,
    handleLogin,
    // 👇 解构新增的两个
    captchaUrl,
    refreshCaptcha
  }
}