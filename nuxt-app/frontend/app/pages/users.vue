<script setup lang="ts">
interface User {
  id: number
  username: string
  fullName: string
  email: string
  role: 'admin' | 'teacher' | 'committee'
  department: string | null
  jobTitle: string | null
  phone: string | null
  isActive: boolean
  mustChangePassword: boolean
}

interface ApiResponse<T> {
  status: 'success' | 'error'
  message: string
  data: T
}

const api = useApi()
const router = useRouter()
const users = ref<User[]>([])
const currentUser = ref<User | null>(null)
const message = ref('')
const errorMessage = ref('')
const temporaryPassword = ref('')
const isSaving = ref(false)
const deactivatingUserId = ref<number | null>(null)
const form = reactive({
  username: '',
  fullName: '',
  email: '',
  role: 'teacher' as 'teacher' | 'committee',
  department: '',
  jobTitle: '',
  phone: ''
})

async function loadUsers() {
  const response = await api<ApiResponse<User[]>>('/users')
  users.value = response.data
}

async function createUser() {
  errorMessage.value = ''
  temporaryPassword.value = ''
  isSaving.value = true
  try {
    const response = await api<ApiResponse<User & { temporaryPassword: string }>>('/users', {
      method: 'POST',
      body: form
    })
    temporaryPassword.value = response.data.temporaryPassword
    message.value = response.message
    Object.assign(form, { username: '', fullName: '', email: '', role: 'teacher', department: '', jobTitle: '', phone: '' })
    await loadUsers()
  } catch (error) {
    errorMessage.value = getErrorMessage(error)
  } finally {
    isSaving.value = false
  }
}

async function resetPassword(user: User) {
  errorMessage.value = ''
  temporaryPassword.value = ''
  try {
    const response = await api<ApiResponse<{ temporaryPassword: string }>>(`/users/${user.id}/reset-password`, {
      method: 'POST'
    })
    temporaryPassword.value = `${user.fullName}: ${response.data.temporaryPassword}`
    message.value = response.message
    await loadUsers()
  } catch (error) {
    errorMessage.value = getErrorMessage(error)
  }
}

async function deactivateUser(user: User) {
  const confirmed = window.confirm(
    `ยืนยันปิดบัญชี ${user.fullName} หรือไม่? ผู้ใช้จะเข้าสู่ระบบไม่ได้ แต่ประวัติการประเมินจะยังถูกเก็บไว้`
  )
  if (!confirmed) return

  errorMessage.value = ''
  deactivatingUserId.value = user.id
  try {
    const response = await api<ApiResponse<null>>(`/users/${user.id}`, { method: 'DELETE' })
    message.value = response.message
    await loadUsers()
  } catch (error) {
    errorMessage.value = getErrorMessage(error)
  } finally {
    deactivatingUserId.value = null
  }
}

function getErrorMessage(error: unknown) {
  const response = error as { data?: { message?: string } }
  return response.data?.message || 'ดำเนินการไม่สำเร็จ กรุณาลองอีกครั้ง'
}

onMounted(async () => {
  try {
    const response = await api<ApiResponse<User | null>>('/auth/me')
    if (!response.data || response.data.role !== 'admin' || response.data.mustChangePassword) {
      await router.replace('/')
      return
    }
    currentUser.value = response.data
    await loadUsers()
  } catch {
    await router.replace('/')
  }
})
</script>

<template>
  <main class="manage-page">
    <header class="manage-header">
      <div>
        <p>Assessment Hub · ผู้ดูแลระบบ</p>
        <h1>จัดการบัญชีผู้ใช้</h1>
      </div>
      <NuxtLink class="manage-link" to="/">กลับหน้าหลัก</NuxtLink>
    </header>

    <p v-if="message" class="manage-notice" role="status">{{ message }}</p>
    <p v-if="temporaryPassword" class="temporary-password" role="alert">
      รหัสผ่านชั่วคราว (แสดงครั้งเดียว): <strong>{{ temporaryPassword }}</strong>
    </p>
    <p v-if="errorMessage" class="manage-error" role="alert">{{ errorMessage }}</p>

    <section class="manage-card">
      <h2>เพิ่มครูหรือกรรมการ</h2>
      <form class="manage-form" @submit.prevent="createUser">
        <label>ชื่อผู้ใช้<input v-model.trim="form.username" pattern="[A-Za-z0-9._-]{3,80}" required></label>
        <label>ชื่อ-นามสกุล<input v-model.trim="form.fullName" minlength="2" maxlength="120" required></label>
        <label>อีเมล<input v-model.trim="form.email" type="email" maxlength="254" required></label>
        <label>บทบาท<select v-model="form.role"><option value="teacher">ครูผู้รับการประเมิน</option><option value="committee">กรรมการผู้ประเมิน</option></select></label>
        <label>หน่วยงาน<input v-model.trim="form.department" maxlength="100"></label>
        <label>ตำแหน่ง<input v-model.trim="form.jobTitle" maxlength="120"></label>
        <label>โทรศัพท์<input v-model.trim="form.phone" maxlength="30"></label>
        <button class="manage-button" type="submit" :disabled="isSaving">{{ isSaving ? 'กำลังบันทึก…' : 'สร้างบัญชีและออกรหัสชั่วคราว' }}</button>
      </form>
      <p class="manage-hint">ผู้ใช้ต้องเปลี่ยนรหัสผ่านชั่วคราวในการเข้าสู่ระบบครั้งแรก</p>
    </section>

    <section class="manage-card">
      <h2>รายชื่อผู้ใช้</h2>
      <div class="manage-table-wrap">
        <table class="manage-table">
          <thead><tr><th>ชื่อ</th><th>บัญชี / อีเมล</th><th>บทบาท</th><th>หน่วยงาน</th><th>สถานะ</th><th>การจัดการ</th></tr></thead>
          <tbody>
            <tr v-for="user in users" :key="user.id">
              <td>{{ user.fullName }}</td>
              <td>{{ user.username }}<small>{{ user.email }}</small></td>
              <td>{{ user.role === 'teacher' ? 'ครู' : user.role === 'committee' ? 'กรรมการ' : 'ผู้ดูแลระบบ' }}</td>
              <td>{{ user.department || '—' }}</td>
              <td><span :class="user.isActive ? 'account-status active' : 'account-status inactive'">{{ user.isActive ? 'ใช้งาน' : 'ปิดใช้งาน' }}</span></td>
              <td class="manage-actions">
                <button v-if="user.role !== 'admin' && user.isActive" class="manage-button secondary" type="button" @click="resetPassword(user)">รีเซ็ตรหัสผ่าน</button>
                <button
                  v-if="user.role !== 'admin' && user.isActive"
                  class="manage-button danger"
                  type="button"
                  :disabled="deactivatingUserId === user.id"
                  @click="deactivateUser(user)"
                >{{ deactivatingUserId === user.id ? 'กำลังปิดบัญชี…' : 'ปิดบัญชี' }}</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </main>
</template>

<style scoped>
.manage-page{max-width:1100px;margin:0 auto;padding:32px 20px 60px;color:#182238}.manage-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:24px}.manage-header p,.manage-hint{color:#69758a}.manage-header h1{margin:4px 0}.manage-link{color:#2858b8}.manage-card{background:#fff;border:1px solid #e4e9f1;border-radius:16px;padding:24px;margin:20px 0;box-shadow:0 10px 28px #1d37600a}.manage-card h2{margin:0 0 18px;font-size:20px}.manage-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.manage-form label{display:grid;gap:6px;font-weight:600}.manage-form input,.manage-form select{min-width:0;padding:11px 12px;border:1px solid #d5dce7;border-radius:9px;font:inherit}.manage-button{background:#2858b8;color:#fff;border:0;border-radius:9px;padding:11px 16px;font-weight:700;cursor:pointer}.manage-button:disabled{opacity:.6}.manage-button.secondary{background:#eef2fa;color:#233b69}.manage-hint{margin-bottom:0}.manage-notice,.temporary-password,.manage-error{padding:12px 16px;border-radius:10px;background:#eff8f2}.temporary-password{background:#fff8df}.manage-error{background:#fff0f0;color:#a52a2a}.manage-table-wrap{overflow:auto}.manage-table{width:100%;border-collapse:collapse}.manage-table th,.manage-table td{text-align:left;padding:12px;border-bottom:1px solid #edf0f5}.manage-table small{display:block;color:#69758a;margin-top:3px}@media(max-width:650px){.manage-page{padding:20px 12px 40px}.manage-form{grid-template-columns:1fr}.manage-header{align-items:flex-start;gap:12px}.manage-table{min-width:650px}}
.manage-button.danger{background:#a52a2a;color:#fff}.manage-button.danger:hover:not(:disabled){background:#861f1f}.manage-actions{display:flex;flex-wrap:wrap;gap:8px}.account-status{display:inline-block;padding:4px 8px;border-radius:999px;font-size:12px;font-weight:700}.account-status.active{background:#e8f6ed;color:#26703d}.account-status.inactive{background:#f1f2f5;color:#687080}
</style>
