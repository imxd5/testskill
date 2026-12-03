<script setup lang="ts">
interface User {
  id: number
  username: string
  fullName: string
  email: string
  role: string
  phone: string | null
  jobTitle: string | null
  department: string | null
  mustChangePassword: boolean
}

interface ApiResponse<T> {
  status: 'success' | 'error'
  message: string
  data: T
}

const api = useApi()
const router = useRouter()
const currentUser = ref<User | null>(null)
const message = ref('')
const errorMessage = ref('')
const isSaving = ref(false)
const profile = reactive({ fullName: '', email: '', phone: '', jobTitle: '', department: '' })
const passwords = reactive({ password: '', confirm: '' })

async function loadProfile() {
  const response = await api<ApiResponse<User | null>>('/auth/me')
  if (!response.data) {
    await router.replace('/')
    return
  }
  currentUser.value = response.data
  Object.assign(profile, {
    fullName: response.data.fullName,
    email: response.data.email,
    phone: response.data.phone || '',
    jobTitle: response.data.jobTitle || '',
    department: response.data.department || ''
  })
}

async function saveProfile() {
  errorMessage.value = ''
  isSaving.value = true
  try {
    const response = await api<ApiResponse<User>>('/users/me', { method: 'PUT', body: profile })
    currentUser.value = response.data
    message.value = response.message
  } catch (error) {
    errorMessage.value = getErrorMessage(error)
  } finally {
    isSaving.value = false
  }
}

async function changePassword() {
  errorMessage.value = ''
  if (passwords.password !== passwords.confirm) {
    errorMessage.value = 'รหัสผ่านใหม่และการยืนยันไม่ตรงกัน'
    return
  }
  isSaving.value = true
  try {
    const response = await api<ApiResponse<User>>('/auth/change-password', {
      method: 'POST',
      body: { password: passwords.password }
    })
    currentUser.value = response.data
    passwords.password = ''
    passwords.confirm = ''
    message.value = response.message
  } catch (error) {
    errorMessage.value = getErrorMessage(error)
  } finally {
    isSaving.value = false
  }
}

function getErrorMessage(error: unknown) {
  const response = error as { data?: { message?: string } }
  return response.data?.message || 'ดำเนินการไม่สำเร็จ กรุณาลองอีกครั้ง'
}

onMounted(() => loadProfile().catch(() => router.replace('/')))
</script>

<template>
  <main class="profile-page">
    <header><div><p>Assessment Hub</p><h1>ข้อมูลส่วนตัว</h1></div><NuxtLink to="/">กลับหน้าหลัก</NuxtLink></header>
    <p v-if="message" class="notice" role="status">{{ message }}</p>
    <p v-if="errorMessage" class="error" role="alert">{{ errorMessage }}</p>
    <section v-if="currentUser?.mustChangePassword" class="profile-card password-required">
      <h2>ตั้งรหัสผ่านใหม่ก่อนเริ่มใช้งาน</h2>
      <p>บัญชีนี้ใช้รหัสผ่านชั่วคราว กรุณากำหนดรหัสผ่านใหม่อย่างน้อย 12 ตัวอักษร</p>
      <form @submit.prevent="changePassword">
        <label>รหัสผ่านใหม่<input v-model="passwords.password" type="password" minlength="12" maxlength="200" autocomplete="new-password" required></label>
        <label>ยืนยันรหัสผ่านใหม่<input v-model="passwords.confirm" type="password" minlength="12" maxlength="200" autocomplete="new-password" required></label>
        <button :disabled="isSaving" type="submit">เปลี่ยนรหัสผ่าน</button>
      </form>
    </section>
    <section v-if="currentUser && !currentUser.mustChangePassword" class="profile-card">
      <h2>แก้ไขข้อมูลพื้นฐาน</h2>
      <form @submit.prevent="saveProfile">
        <label>ชื่อ-นามสกุล<input v-model.trim="profile.fullName" minlength="2" maxlength="120" required></label>
        <label>อีเมล<input v-model.trim="profile.email" type="email" maxlength="254" required></label>
        <label>โทรศัพท์<input v-model.trim="profile.phone" maxlength="30"></label>
        <label>ตำแหน่ง<input v-model.trim="profile.jobTitle" maxlength="120"></label>
        <label>หน่วยงาน<input v-model.trim="profile.department" maxlength="100"></label>
        <button :disabled="isSaving" type="submit">บันทึกข้อมูล</button>
      </form>
    </section>
    <section v-if="currentUser && !currentUser.mustChangePassword" class="profile-card">
      <h2>เปลี่ยนรหัสผ่าน</h2>
      <form @submit.prevent="changePassword">
        <label>รหัสผ่านใหม่<input v-model="passwords.password" type="password" minlength="12" maxlength="200" autocomplete="new-password" required></label>
        <label>ยืนยันรหัสผ่านใหม่<input v-model="passwords.confirm" type="password" minlength="12" maxlength="200" autocomplete="new-password" required></label>
        <button :disabled="isSaving" type="submit">เปลี่ยนรหัสผ่าน</button>
      </form>
    </section>
  </main>
</template>

<style scoped>
.profile-page{max-width:780px;margin:0 auto;padding:32px 20px 60px;color:#182238}.profile-page header{display:flex;justify-content:space-between;align-items:center;margin-bottom:24px}.profile-page header p{color:#69758a;margin:0}.profile-page h1{margin:4px 0}.profile-page a{color:#2858b8}.profile-card{background:#fff;border:1px solid #e4e9f1;border-radius:16px;padding:24px;margin:20px 0}.profile-card h2{margin-top:0}.profile-card form{display:grid;gap:14px}.profile-card label{display:grid;gap:6px;font-weight:600}.profile-card input{padding:11px 12px;border:1px solid #d5dce7;border-radius:9px;font:inherit}.profile-card button{justify-self:start;background:#2858b8;color:#fff;border:0;border-radius:9px;padding:11px 18px;font-weight:700;cursor:pointer}.notice,.error{padding:12px 16px;border-radius:10px;background:#eff8f2}.error{background:#fff0f0;color:#a52a2a}.password-required{border-color:#e4b243;background:#fffdf6}@media(max-width:600px){.profile-page{padding:20px 12px 40px}}
</style>
