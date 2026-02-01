import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'

export function useRegister() {
  const userStore = useUserStore()
  const router = useRouter()

  const loading = ref(false)
  const errorMsg = ref('')
  const showPassword = ref(false)
  
  // 专门用于预览的图片 URL
  const avatarPreview = ref('')
  // 实际要上传的文件对象
  const avatarFile = ref<File | null>(null)

  const form = reactive({
    username: '',
    email: '',
    password: ''
  })

  // 处理文件选择
  const handleFileChange = (e: Event) => {
    const input = e.target as HTMLInputElement
    if (input.files && input.files[0]) {
      const file = input.files[0]
      if (file.size > 2 * 1024 * 1024) {
        alert('图片大小不能超过 2MB')
        return
      }
      avatarFile.value = file
      // 生成本地预览地址
      avatarPreview.value = URL.createObjectURL(file)
    }
  }

  const validate = () => {
    if (!form.username.trim()) return '请输入用户名'
    if (!form.email.includes('@')) return '请输入有效的邮箱'
    if (form.password.length < 6) return '密码长度不能少于6位'
    return ''
  }

  const handleRegister = async () => {
    const err = validate()
    if (err) {
      errorMsg.value = err
      return
    }

    loading.value = true
    errorMsg.value = ''

    try {
      await userStore.register(
        form.username, 
        form.password, 
        form.email, 
        avatarFile.value
      )
      alert('注册成功！请登录')
      router.push('/login')
    } catch (e: any) {
      errorMsg.value = e.response?.data?.msg || e.message || '注册失败'
    } finally {
      loading.value = false
    }
  }

  return {
    form,
    loading,
    errorMsg,
    showPassword,
    avatarPreview,
    handleFileChange,
    handleRegister
  }
}