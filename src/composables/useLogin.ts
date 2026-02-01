import { ref, reactive } from 'vue'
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
    password: ''
  })

  // 校验逻辑
  const validate = () => {
    if (!form.username.trim()) return '请输入用户名'
    if (!form.password) return '请输入密码'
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
      await userStore.login(form.username, form.password)
      
      // 登录成功跳转
      const redirect = route.query.redirect as string || '/'
      router.push(redirect)
    } catch (e: any) {
      errorMsg.value = e.response?.data?.msg || e.message || '登录失败'
    } finally {
      loading.value = false
    }
  }

  return {
    form,
    loading,
    errorMsg,
    showPassword,
    handleLogin
  }
}