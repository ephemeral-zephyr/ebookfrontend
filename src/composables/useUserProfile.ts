import { ref, reactive, computed } from 'vue'
import { useUserStore } from '@/stores/user'

export function useUserProfile() {
  const userStore = useUserStore()
  const isEditing = ref(false)
  const isSaving = ref(false) // 新增：保存加载状态

  // 表单数据
  const form = reactive({
    username: '',
    email: ''
  })

  // 获取当前展示的信息
  const userInfo = computed(() => userStore.userInfo)

  // 初始化表单数据
  const initForm = () => {
    // 如果 Store 还没加载完（刷新网页瞬间），可能需要在 watch 里处理，或者依赖 Store 的 fetch
    form.username = userInfo.value.username || ''
    form.email = userInfo.value.email || ''
  }

  // 保存修改
  const handleSave = async () => {
    if (isSaving.value) return
    isSaving.value = true
    try {
      console.log('正在保存...', form)
      // 调用 Store 的更新方法
      await userStore.updateProfile({
        username: form.username,
        email: form.email
      })
      isEditing.value = false
      alert('修改成功') // 或者用你的全局 Message 组件
    } catch (e:any) {
      const msg = e.message || '修改失败，请稍后重试'
      alert(msg)
    } finally {
      isSaving.value = false
    }
  }

  // 切换编辑状态
  const toggleEdit = () => {
    if (!isEditing.value) {
      initForm() // 进入编辑模式时，重置为当前最新数据
    }
    isEditing.value = !isEditing.value
  }

  // 新增：处理头像上传
  const handleAvatarChange = async (event: Event) => {
    const input = event.target as HTMLInputElement
    if (input.files && input.files[0]) {
      const file = input.files[0]
      try {
        await userStore.updateAvatar(file)
        // alert('头像更新成功')
      } catch (e) {
        alert('头像上传失败')
      }
    }
  }

  // --- 新增：密码修改相关逻辑 ---
  const showPwdModal = ref(false)
  const pwdForm = reactive({
    old_pwd: '',
    new_pwd: '',
    re_pwd: ''
  })

  const openPwdModal = () => {
    pwdForm.old_pwd = ''
    pwdForm.new_pwd = ''
    pwdForm.re_pwd = ''
    showPwdModal.value = true
  }

  const closePwdModal = () => {
    showPwdModal.value = false
  }

  const handleUpdatePwd = async () => {
    // 前端校验
    if (!pwdForm.old_pwd || !pwdForm.new_pwd || !pwdForm.re_pwd) {
      alert('请填写完整信息')
      return
    }
    if (pwdForm.new_pwd !== pwdForm.re_pwd) {
      alert('两次新密码输入不一致')
      return
    }
    
    try {
      await userStore.updatePassword(pwdForm)
      alert('密码修改成功，请重新登录')
      userStore.logout() // 修改密码后通常强制重新登录
      closePwdModal()
    } catch (e: any) {
      const msg = e.message || '修改失败'
      alert(msg)
    }
  }

  return {
    userInfo,
    form,
    isEditing,
    isSaving,
    showPwdModal,
    pwdForm,
    toggleEdit,
    handleSave,
    initForm,
    handleAvatarChange, // 导出给组件用
    openPwdModal,
    closePwdModal,
    handleUpdatePwd
  }
}