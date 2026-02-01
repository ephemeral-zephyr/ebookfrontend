import { ref, reactive, computed } from 'vue'
import { useUserStore } from '@/stores/user'

export function useUserProfile() {
  const userStore = useUserStore()
  
  // 是否正在编辑
  const isEditing = ref(false)
  
  // 表单数据
  const form = reactive({
    username: '',
    email: ''
  })

  // 获取当前展示的信息
  const userInfo = computed(() => userStore.userInfo)

  // 初始化表单数据
  const initForm = () => {
    form.username = userInfo.value.username || ''
    form.email = userInfo.value.email || ''
  }

  // 保存修改 (目前只模拟，后续对接后端接口)
  const handleSave = async () => {
    console.log('保存用户信息...', form)
    // TODO: 调用 API 修改后端数据
    // await userStore.updateProfile(form) 
    isEditing.value = false
  }

  // 切换编辑状态
  const toggleEdit = () => {
    if (!isEditing.value) {
      initForm() // 进入编辑模式时，填入当前值
    }
    isEditing.value = !isEditing.value
  }

  return {
    userInfo,
    form,
    isEditing,
    toggleEdit,
    handleSave,
    initForm
  }
}