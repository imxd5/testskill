<script setup lang="ts">
type UserRole = 'admin' | 'teacher' | 'committee'

interface User {
  id: number
  username: string
  fullName: string
  email: string
  role: UserRole
  mustChangePassword: boolean
}

interface Assessment {
  id: number
  title: string
  department: string
  ownerEmail: string
  teacherId: number
  teacherName: string
  committeeId: number
  committeeName: string
  status: string
  score: number | null
  periodStart: string | null
  periodEnd: string | null
  createdAt: string
  updatedAt: string
}

interface ApiResponse<T> {
  status: 'success' | 'error'
  message: string
  data: T
}

const assessments = ref<Assessment[]>([])
const currentUser = ref<User | null>(null)
const teachers = ref<User[]>([])
const committees = ref<User[]>([])
const isAuthenticated = ref(false)
const isLoading = ref(false)
const isSaving = ref(false)
const isUploading = ref(false)
const deletingAssessmentId = ref<number | null>(null)
const showForm = ref(false)
const passwordChangeRequired = ref(false)
const editingId = ref<number | null>(null)
const search = ref('')
const filterStatus = ref('')
const notice = ref('')
const noticeType = ref<'success' | 'error'>('success')
const selectedFile = ref<File | null>(null)
const uploadAssessmentId = ref('')
const api = useApi()
const username = computed(() => currentUser.value?.fullName || currentUser.value?.username || '')
const userRole = computed(() => currentUser.value?.role || 'teacher')
const roleLabel = computed(() => ({
  admin: 'ผู้ดูแลระบบ',
  teacher: 'ครูผู้รับการประเมิน',
  committee: 'กรรมการประเมิน'
}[userRole.value]))

const loginForm = reactive({ username: '', password: '' })
const passwordForm = reactive({ password: '', confirm: '' })
const form = reactive({
  title: '',
  department: '',
  teacherId: '',
  committeeId: '',
  status: 'รอดำเนินการ',
  score: '',
  periodStart: '',
  periodEnd: ''
})

const totals = computed(() => ({
  all: assessments.value.length,
  completed: assessments.value.filter((item) => item.status === 'เสร็จสิ้น').length,
  inProgress: assessments.value.filter((item) => item.status === 'กำลังประเมิน').length,
  waiting: assessments.value.filter((item) => item.status === 'รอดำเนินการ').length
}))

const averageScore = computed(() => {
  const scored = assessments.value.filter((item) => item.score !== null)
  if (!scored.length) return '—'
  return Math.round(scored.reduce((sum, item) => sum + Number(item.score), 0) / scored.length)
})

const latestAssessments = computed(() => assessments.value.slice(0, 4))
const today = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium' }).format(new Date())

function showNotice(message: string, type: 'success' | 'error' = 'success') {
  notice.value = message
  noticeType.value = type
  window.setTimeout(() => {
    if (notice.value === message) notice.value = ''
  }, 4000)
}

function getErrorMessage(error: unknown) {
  const response = error as { data?: { message?: string } }
  return response.data?.message || 'ไม่สามารถเชื่อมต่อระบบได้ กรุณาลองอีกครั้ง'
}

async function loadAssessments() {
  if (!isAuthenticated.value) return
  isLoading.value = true
  try {
    const response = await api<ApiResponse<Assessment[]>>('/assessments', {
      query: { search: search.value.trim(), status: filterStatus.value }
    })
    assessments.value = response.data
  } catch (error) {
    showNotice(getErrorMessage(error), 'error')
  } finally {
    isLoading.value = false
  }
}

async function loadAssignees() {
  if (userRole.value !== 'admin') return
  try {
    const response = await api<ApiResponse<{ teachers: User[]; committees: User[] }>>('/users/assignees')
    teachers.value = response.data.teachers
    committees.value = response.data.committees
  } catch (error) {
    showNotice(getErrorMessage(error), 'error')
  }
}

async function loadDashboard() {
  await loadAssignees()
  await loadAssessments()
}

async function login() {
  isSaving.value = true
  try {
    const response = await api<ApiResponse<User>>('/auth/login', {
      method: 'POST',
      body: loginForm
    })
    currentUser.value = response.data
    isAuthenticated.value = true
    passwordChangeRequired.value = response.data.mustChangePassword
    if (!passwordChangeRequired.value) await loadDashboard()
  } catch (error) {
    showNotice(getErrorMessage(error), 'error')
  } finally {
    isSaving.value = false
  }
}

async function changeInitialPassword() {
  if (passwordForm.password !== passwordForm.confirm) {
    showNotice('รหัสผ่านใหม่และการยืนยันไม่ตรงกัน', 'error')
    return
  }
  isSaving.value = true
  try {
    const response = await api<ApiResponse<User>>('/auth/change-password', {
      method: 'POST',
      body: { password: passwordForm.password }
    })
    currentUser.value = response.data
    passwordChangeRequired.value = false
    passwordForm.password = ''
    passwordForm.confirm = ''
    showNotice(response.message)
    await loadDashboard()
  } catch (error) {
    showNotice(getErrorMessage(error), 'error')
  } finally {
    isSaving.value = false
  }
}

async function logout() {
  try {
    await api('/auth/logout', { method: 'POST' })
  } finally {
    isAuthenticated.value = false
    currentUser.value = null
    passwordChangeRequired.value = false
    assessments.value = []
    teachers.value = []
    committees.value = []
    loginForm.password = ''
  }
}

function openCreateForm() {
  if (!teachers.value.length || !committees.value.length) {
    showNotice('ต้องมีบัญชีครูและกรรมการที่ใช้งานได้ก่อนสร้างแบบประเมิน', 'error')
    return
  }
  editingId.value = null
  Object.assign(form, {
    title: '',
    department: '',
    teacherId: String(teachers.value[0].id),
    committeeId: String(committees.value[0].id),
    status: 'รอดำเนินการ',
    score: '',
    periodStart: new Date().toISOString().slice(0, 10),
    periodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  })
  showForm.value = true
}

function openEditForm(item: Assessment) {
  editingId.value = item.id
  Object.assign(form, {
    title: item.title,
    department: item.department,
    teacherId: String(item.teacherId),
    committeeId: String(item.committeeId),
    status: item.status,
    score: item.score === null ? '' : String(item.score),
    periodStart: item.periodStart || '',
    periodEnd: item.periodEnd || ''
  })
  showForm.value = true
}

async function saveAssessment() {
  isSaving.value = true
  try {
    const payload = {
      title: form.title,
      department: form.department,
      teacherId: Number(form.teacherId),
      committeeId: Number(form.committeeId),
      periodStart: form.periodStart,
      periodEnd: form.periodEnd,
      status: form.status,
      score: form.score === '' ? null : Number(form.score)
    }
    const path = editingId.value ? `/assessments/${editingId.value}` : '/assessments'
    const method = editingId.value ? 'PUT' : 'POST'
    const response = await api<ApiResponse<Assessment>>(path, { method, body: payload })
    showForm.value = false
    showNotice(response.message)
    await loadAssessments()
  } catch (error) {
    showNotice(getErrorMessage(error), 'error')
  } finally {
    isSaving.value = false
  }
}

async function deleteAssessment(item: Assessment) {
  const confirmed = window.confirm(
    `ยืนยันลบแบบประเมิน "${item.title}" หรือไม่? ข้อมูลผลประเมินที่เกี่ยวข้องจะถูกลบและไม่สามารถกู้คืนได้`
  )
  if (!confirmed) return

  deletingAssessmentId.value = item.id
  try {
    const response = await api<ApiResponse<null>>(`/assessments/${item.id}`, { method: 'DELETE' })
    showNotice(response.message)
    await loadAssessments()
  } catch (error) {
    showNotice(getErrorMessage(error), 'error')
  } finally {
    deletingAssessmentId.value = null
  }
}

async function uploadDocument() {
  if (!selectedFile.value || !uploadAssessmentId.value) {
    showNotice('เลือกแบบประเมินและไฟล์ก่อนอัปโหลด', 'error')
    return
  }
  const body = new FormData()
  body.append('assessmentId', uploadAssessmentId.value)
  body.append('file', selectedFile.value)
  isUploading.value = true
  try {
    const response = await api<ApiResponse<{ originalName: string }>>('/uploads', {
      method: 'POST',
      body
    })
    showNotice(`อัปโหลด ${response.data.originalName} สำเร็จ`)
    selectedFile.value = null
    const input = document.querySelector<HTMLInputElement>('#document-file')
    if (input) input.value = ''
  } catch (error) {
    showNotice(getErrorMessage(error), 'error')
  } finally {
    isUploading.value = false
  }
}

function statusClass(status: string) {
  if (status === 'เสร็จสิ้น') return 'complete'
  if (status === 'กำลังประเมิน') return 'progress'
  return 'waiting'
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value))
}

onMounted(async () => {
  try {
    const response = await api<ApiResponse<User | null>>('/auth/me')
    if (response.data) {
      currentUser.value = response.data
      isAuthenticated.value = true
      passwordChangeRequired.value = response.data.mustChangePassword
      if (!passwordChangeRequired.value) await loadDashboard()
    }
  } catch {
    isAuthenticated.value = false
  }
})
</script>

<template>
  <main v-if="passwordChangeRequired" class="login-page">
    <section class="login-card">
      <div class="brand-mark brand-mark-large">ป</div>
      <span class="eyebrow">ตั้งค่าความปลอดภัย</span>
      <h1>เปลี่ยนรหัสผ่านครั้งแรก</h1>
      <p class="login-copy">กำหนดรหัสผ่านใหม่อย่างน้อย 12 ตัวอักษรก่อนเริ่มใช้งาน</p>
      <form class="login-form" @submit.prevent="changeInitialPassword">
        <label for="initial-password">รหัสผ่านใหม่</label>
        <input id="initial-password" v-model="passwordForm.password" autocomplete="new-password" type="password" minlength="12" maxlength="200" required>
        <label for="initial-password-confirm">ยืนยันรหัสผ่านใหม่</label>
        <input id="initial-password-confirm" v-model="passwordForm.confirm" autocomplete="new-password" type="password" minlength="12" maxlength="200" required>
        <button class="button button-primary login-button" type="submit" :disabled="isSaving">{{ isSaving ? 'กำลังบันทึก…' : 'เปลี่ยนรหัสผ่าน' }}</button>
      </form>
    </section>
    <div v-if="notice" class="toast" :class="noticeType" role="status">{{ notice }}</div>
  </main>

  <main v-else-if="!isAuthenticated" class="login-page">
    <div class="login-orb orb-one" />
    <div class="login-orb orb-two" />
    <section class="login-card">
      <div class="brand-mark brand-mark-large">ป</div>
      <span class="eyebrow">ASSESSMENT WORKSPACE</span>
      <h1>ยินดีต้อนรับกลับมา</h1>
      <p class="login-copy">เข้าสู่ระบบเพื่อจัดการแบบประเมินและติดตามผลการดำเนินงาน</p>
      <form class="login-form" @submit.prevent="login">
        <label for="login-username">ชื่อผู้ใช้</label>
        <input id="login-username" v-model="loginForm.username" autocomplete="username" placeholder="กรอกชื่อผู้ใช้" required>
        <label for="login-password">รหัสผ่าน</label>
        <input id="login-password" v-model="loginForm.password" autocomplete="current-password" type="password" placeholder="กรอกรหัสผ่าน" required>
        <button class="button button-primary login-button" type="submit" :disabled="isSaving">
          {{ isSaving ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ' }}
          <span aria-hidden="true">→</span>
        </button>
      </form>
      <p class="login-hint">ใช้บัญชีที่ผู้ดูแลระบบกำหนด หากเข้าสู่ระบบไม่ได้ กรุณาติดต่อผู้ดูแลระบบ</p>
      <p class="login-foot">ระบบจัดการการประเมิน · เวอร์ชัน 1.0</p>
    </section>
    <div v-if="notice" class="toast" :class="noticeType" role="status">{{ notice }}</div>
  </main>

  <div v-else class="app-shell">
    <aside class="sidebar">
      <a class="brand" href="#" aria-label="หน้าหลัก">
        <span class="brand-mark">ป</span>
        <span class="brand-copy"><strong>ประเมิน</strong><small>ASSESSMENT HUB</small></span>
      </a>
      <div class="sidebar-label">เมนูหลัก</div>
      <a href="#overview" class="nav-link active"><span class="nav-icon">◫</span> ภาพรวม</a>
      <a href="#assessments" class="nav-link"><span class="nav-icon">▤</span> แบบประเมิน <span class="nav-count">{{ totals.all }}</span></a>
      <a href="#documents" class="nav-link"><span class="nav-icon">↥</span> เอกสารประกอบ</a>
      <NuxtLink v-if="userRole === 'admin'" to="/users" class="nav-link"><span class="nav-icon">♙</span> จัดการบัญชี</NuxtLink>
      <NuxtLink to="/profile" class="nav-link"><span class="nav-icon">⚙</span> ข้อมูลส่วนตัว</NuxtLink>
      <div class="sidebar-bottom">
        <div class="help-card">
          <div class="help-icon">✦</div>
          <strong>ต้องการความช่วยเหลือ?</strong>
          <p>ดูคู่มือการใช้งานระบบประเมิน</p>
          <a href="/api-docs.html">ดูรายละเอียด API <span>↗</span></a>
        </div>
        <div class="user-card">
          <div class="avatar">{{ username.slice(0, 1).toUpperCase() }}</div>
          <div class="user-meta"><strong>{{ username }}</strong><small>{{ roleLabel }}</small></div>
          <button class="icon-button logout-button" type="button" aria-label="ออกจากระบบ" title="ออกจากระบบ" @click="logout">↪</button>
        </div>
      </div>
    </aside>

    <main class="main-content" id="overview">
      <header class="topbar">
        <div class="breadcrumb"><span>พื้นที่ทำงาน</span><span class="crumb-separator">/</span><strong>ภาพรวม</strong></div>
        <div class="topbar-right">
          <span class="system-status"><i /> ระบบพร้อมใช้งาน</span>
          <span class="topbar-date">{{ today }}</span>
          <div class="avatar avatar-small">{{ username.slice(0, 1).toUpperCase() }}</div>
        </div>
      </header>

      <div class="page-wrap">
        <section class="welcome-row">
          <div>
            <div class="eyebrow">แดชบอร์ด</div>
            <h1>ภาพรวมการประเมิน <span class="wave">✦</span></h1>
            <p v-if="userRole === 'admin'">ติดตามผลและมอบหมายแบบประเมินให้ครูและกรรมการได้ในที่เดียว</p>
            <p v-else-if="userRole === 'teacher'">ติดตามแบบประเมินที่ได้รับมอบหมายและส่งเอกสารประกอบ</p>
            <p v-else>ตรวจรายการที่ได้รับมอบหมายและบันทึกผลการประเมิน</p>
          </div>
          <button v-if="userRole === 'admin'" class="button button-primary" type="button" @click="openCreateForm"><span class="plus">＋</span> สร้างแบบประเมิน</button>
        </section>

        <section class="stats-grid" aria-label="สถิติการประเมิน">
          <article class="stat-card">
            <div class="stat-top"><span>แบบประเมินทั้งหมด</span><span class="stat-icon lavender">▤</span></div>
            <div class="stat-value">{{ totals.all }}<small> รายการ</small></div>
            <div class="stat-foot"><span class="stat-dot lavender-dot" /> ข้อมูลในระบบทั้งหมด</div>
          </article>
          <article class="stat-card">
            <div class="stat-top"><span>เสร็จสิ้นแล้ว</span><span class="stat-icon mint">✓</span></div>
            <div class="stat-value">{{ totals.completed }}<small> รายการ</small></div>
            <div class="stat-foot"><span class="stat-dot mint-dot" /> ดำเนินการเรียบร้อย</div>
          </article>
          <article class="stat-card">
            <div class="stat-top"><span>กำลังดำเนินการ</span><span class="stat-icon peach">↗</span></div>
            <div class="stat-value">{{ totals.inProgress }}<small> รายการ</small></div>
            <div class="stat-foot"><span class="stat-dot peach-dot" /> อยู่ระหว่างการประเมิน</div>
          </article>
          <article class="stat-card">
            <div class="stat-top"><span>คะแนนเฉลี่ย</span><span class="stat-icon butter">☆</span></div>
            <div class="stat-value">{{ averageScore }}<small v-if="averageScore !== '—'"> / 100</small></div>
            <div class="stat-foot"><span class="stat-dot butter-dot" /> จากรายการที่มีคะแนน</div>
          </article>
        </section>

        <section class="overview-grid">
          <article class="panel status-panel">
            <div class="panel-heading">
              <div><h2>สถานะการประเมิน</h2><p>สรุปความคืบหน้าของรายการทั้งหมด</p></div>
              <span class="period-tag">ทั้งหมด <span>⌄</span></span>
            </div>
            <div class="status-chart">
              <div class="chart-summary"><strong>{{ totals.all }}</strong><span>รายการทั้งหมด</span></div>
              <div class="donut" :style="{ '--complete': `${totals.all ? totals.completed / totals.all * 100 : 0}%`, '--progress': `${totals.all ? (totals.completed + totals.inProgress) / totals.all * 100 : 0}%` }">
                <div class="donut-inner"><strong>{{ totals.all ? Math.round(totals.completed / totals.all * 100) : 0 }}<small>%</small></strong><span>เสร็จสิ้น</span></div>
              </div>
              <div class="chart-legend">
                <div><span class="legend-dot mint-dot" /><span>เสร็จสิ้น</span><strong>{{ totals.completed }}</strong></div>
                <div><span class="legend-dot peach-dot" /><span>กำลังประเมิน</span><strong>{{ totals.inProgress }}</strong></div>
                <div><span class="legend-dot lavender-dot" /><span>รอดำเนินการ</span><strong>{{ totals.waiting }}</strong></div>
              </div>
            </div>
            <div class="status-bar" aria-label="สัดส่วนสถานะ">
              <span class="bar-complete" :style="{ width: `${totals.all ? totals.completed / totals.all * 100 : 0}%` }" />
              <span class="bar-progress" :style="{ width: `${totals.all ? totals.inProgress / totals.all * 100 : 0}%` }" />
              <span class="bar-waiting" :style="{ width: `${totals.all ? totals.waiting / totals.all * 100 : 0}%` }" />
            </div>
          </article>

          <article class="panel activity-panel">
            <div class="panel-heading">
              <div><h2>อัปเดตล่าสุด</h2><p>รายการที่มีการเปลี่ยนแปลงล่าสุด</p></div>
              <a class="text-link" href="#assessments">ดูทั้งหมด <span>→</span></a>
            </div>
            <div v-if="latestAssessments.length" class="activity-list">
              <div v-for="item in latestAssessments" :key="item.id" class="activity-item">
                <span class="activity-mark" :class="statusClass(item.status)">{{ item.status === 'เสร็จสิ้น' ? '✓' : '↗' }}</span>
                <div class="activity-copy"><strong>{{ item.title }}</strong><span>{{ item.department }}</span></div>
                <time>{{ formatDate(item.updatedAt) }}</time>
              </div>
            </div>
            <div v-else class="empty-activity"><span>✦</span><p>ยังไม่มีรายการในระบบ</p><button v-if="userRole === 'admin'" class="text-link" type="button" @click="openCreateForm">สร้างรายการแรก →</button></div>
          </article>
        </section>

        <section id="assessments" class="panel table-panel">
          <div class="panel-heading table-heading">
            <div><h2>รายการแบบประเมิน</h2><p>จัดการและติดตามแบบประเมินทั้งหมดในระบบ</p></div>
            <button class="button button-outline" type="button" @click="loadAssessments"><span class="refresh-icon">↻</span> รีเฟรช</button>
          </div>
          <div class="toolbar">
            <label class="search-box">
              <span aria-hidden="true">⌕</span>
              <input v-model="search" placeholder="ค้นหาชื่อหรือหน่วยงาน..." @keyup.enter="loadAssessments">
            </label>
            <select v-model="filterStatus" aria-label="กรองตามสถานะ" @change="loadAssessments">
              <option value="">ทุกสถานะ</option>
              <option>รอดำเนินการ</option>
              <option>กำลังประเมิน</option>
              <option>เสร็จสิ้น</option>
            </select>
            <button class="button button-filter" type="button" @click="loadAssessments"><span>⌕</span> ค้นหา</button>
          </div>
          <div class="table-scroll">
            <table>
              <thead><tr><th>ชื่อแบบประเมิน</th><th>หน่วยงาน</th><th>ครูผู้รับการประเมิน</th><th>กรรมการ</th><th>สถานะ</th><th>คะแนน</th><th>อัปเดตล่าสุด</th><th aria-label="การจัดการ" /></tr></thead>
              <tbody>
                <tr v-for="item in assessments" :key="item.id">
                  <td><div class="assessment-name"><span class="document-icon">▤</span><strong>{{ item.title }}</strong></div></td>
                  <td>{{ item.department }}</td>
                  <td><div class="person-cell"><strong>{{ item.teacherName }}</strong><small>{{ item.ownerEmail }}</small></div></td>
                  <td>{{ item.committeeName }}</td>
                  <td><span class="status-pill" :class="statusClass(item.status)"><i />{{ item.status }}</span></td>
                  <td><span class="score-value">{{ item.score === null ? '—' : `${item.score}%` }}</span></td>
                  <td class="date-cell">{{ formatDate(item.updatedAt) }}</td>
                  <td>
                    <button v-if="userRole === 'admin'" class="icon-button edit-button" type="button" :aria-label="`แก้ไข ${item.title}`" title="แก้ไขรายการ" @click="openEditForm(item)">↗</button>
                    <button
                      v-if="userRole === 'admin'"
                      class="icon-button edit-button delete-button"
                      type="button"
                      :aria-label="`ลบ ${item.title}`"
                      :title="deletingAssessmentId === item.id ? 'กำลังลบแบบประเมิน' : 'ลบแบบประเมิน'"
                      :disabled="deletingAssessmentId === item.id"
                      @click="deleteAssessment(item)"
                    >{{ deletingAssessmentId === item.id ? '…' : '×' }}</button>
                    <NuxtLink class="button button-outline detail-link" :to="`/assessments/${item.id}`">รายละเอียด</NuxtLink>
                  </td>
                </tr>
                <tr v-if="!assessments.length && !isLoading"><td colspan="8" class="table-empty">ไม่พบข้อมูลแบบประเมิน</td></tr>
                <tr v-if="isLoading"><td colspan="8" class="table-empty">กำลังโหลดข้อมูล…</td></tr>
              </tbody>
            </table>
          </div>
          <div class="table-footer"><span>แสดง {{ assessments.length }} รายการ</span><span>ข้อมูลอัปเดตแบบเรียลไทม์ <i class="live-dot" /></span></div>
        </section>

        <section id="documents" class="panel upload-panel">
          <div class="upload-copy">
            <div class="upload-symbol">↥</div>
            <div><h2>เอกสารประกอบการประเมิน</h2><p>แนบไฟล์หลักฐานหรือเอกสารที่เกี่ยวข้องกับแบบประเมิน</p></div>
          </div>
          <form class="upload-form" @submit.prevent="uploadDocument">
            <select v-model="uploadAssessmentId" aria-label="เลือกแบบประเมิน" required>
              <option value="" disabled>เลือกแบบประเมิน</option>
              <option v-for="item in assessments" :key="item.id" :value="String(item.id)">{{ item.title }}</option>
            </select>
            <label class="file-picker" for="document-file"><span>＋</span>{{ selectedFile ? selectedFile.name : 'เลือกไฟล์' }}</label>
            <input id="document-file" class="visually-hidden" type="file" accept=".pdf,.png,.jpg,.jpeg,.docx" @change="selectedFile = ($event.target as HTMLInputElement).files?.[0] || null">
            <button class="button button-primary" type="submit" :disabled="isUploading">{{ isUploading ? 'กำลังอัปโหลด…' : 'อัปโหลดไฟล์' }}</button>
          </form>
          <p class="upload-note">รองรับ PDF, PNG, JPG, DOCX · ขนาดไม่เกิน 10 MB</p>
        </section>

        <footer class="page-footer"><span>© 2026 Assessment Hub</span><span>ระบบจัดการการประเมิน · <a href="/api-docs.html">คู่มือ API</a></span></footer>
      </div>
    </main>

    <div v-if="showForm" class="modal-backdrop" @click.self="showForm = false">
      <section class="form-modal" role="dialog" aria-modal="true" aria-labelledby="form-title">
        <div class="modal-heading"><div><span class="eyebrow">{{ editingId ? 'แก้ไขข้อมูล' : 'รายการใหม่' }}</span><h2 id="form-title">{{ editingId ? 'แก้ไขแบบประเมิน' : 'สร้างแบบประเมิน' }}</h2></div><button class="icon-button close-button" type="button" aria-label="ปิด" @click="showForm = false">×</button></div>
        <form class="assessment-form" @submit.prevent="saveAssessment">
          <label for="assessment-title">ชื่อแบบประเมิน <span>*</span></label>
          <input id="assessment-title" v-model.trim="form.title" minlength="3" maxlength="120" placeholder="เช่น การประเมินมาตรฐานประจำปี" required>
          <label for="assessment-department">หน่วยงาน <span>*</span></label>
          <input id="assessment-department" v-model.trim="form.department" minlength="2" maxlength="100" placeholder="ระบุชื่อหน่วยงาน" required>
          <label for="assessment-teacher">ครูผู้รับการประเมิน <span>*</span></label>
          <select id="assessment-teacher" v-model="form.teacherId" required>
            <option v-for="teacher in teachers" :key="teacher.id" :value="String(teacher.id)">{{ teacher.fullName }} ({{ teacher.email }})</option>
          </select>
          <label for="assessment-committee">ประธานกรรมการ <span>*</span></label>
          <select id="assessment-committee" v-model="form.committeeId" required>
            <option v-for="committee in committees" :key="committee.id" :value="String(committee.id)">{{ committee.fullName }}</option>
          </select>
          <label for="assessment-start">วันเริ่มประเมิน <span>*</span></label>
          <input id="assessment-start" v-model="form.periodStart" type="date" required>
          <label for="assessment-end">วันสิ้นสุดประเมิน <span>*</span></label>
          <input id="assessment-end" v-model="form.periodEnd" type="date" :min="form.periodStart" required>
          <div class="form-row">
            <div><label for="assessment-status">สถานะ</label><select id="assessment-status" v-model="form.status"><option>รอดำเนินการ</option><option>กำลังประเมิน</option><option>เสร็จสิ้น</option></select></div>
            <div><label for="assessment-score">คะแนน (0–100)</label><input id="assessment-score" v-model="form.score" type="number" min="0" max="100" placeholder="ยังไม่มีคะแนน"></div>
          </div>
          <div class="modal-actions"><button class="button button-outline" type="button" @click="showForm = false">ยกเลิก</button><button class="button button-primary" type="submit" :disabled="isSaving">{{ isSaving ? 'กำลังบันทึก…' : editingId ? 'บันทึกการแก้ไข' : 'สร้างแบบประเมิน' }}</button></div>
        </form>
      </section>
    </div>
    <div v-if="notice" class="toast" :class="noticeType" role="status">{{ notice }}<button type="button" aria-label="ปิดข้อความ" @click="notice = ''">×</button></div>
  </div>
</template>
