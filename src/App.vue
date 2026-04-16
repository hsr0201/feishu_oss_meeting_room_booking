<template>
  <div class="page">
    <!-- 首次使用填写姓名页 -->
    <div v-if="showNameSetup" class="login-page">
      <div class="login-box name-setup-box">
        <div class="login-logo">
          <div class="icon name-setup-icon">
            <span style="font-size: 32px;">👋</span>
          </div>
          <h1>欢迎首次使用</h1>
          <p>请填写您的姓名，方便预约会议室时使用</p>
        </div>
        <div class="name-form">
          <input 
            type="text" 
            v-model="tempUsername" 
            placeholder="请输入您的姓名"
            @keyup.enter="handleNameSubmit"
            class="name-input"
          />
          <button type="button" class="btn btn-primary" @click="handleNameSubmit" :disabled="!tempUsername.trim()">
            确认进入
          </button>
        </div>
      </div>
    </div>

    <!-- 登录页 -->
    <div v-else-if="!isLoggedIn && !isAdmin" class="login-page">
      <div class="login-box">
        <div class="login-logo">
          <div class="icon">
            <span style="font-size: 32px;">🏢</span>
          </div>
          <h1>飞书会议室预约</h1>
          <p>高效便捷的会议管理</p>
        </div>
        <button type="button" class="btn btn-feishu" @click="handleFeishuLogin">
          <span class="feishu-icon">🦯</span>
          飞书授权登录
        </button>
      </div>
    </div>

    <!-- 管理员登录页 -->
    <div v-else-if="!isLoggedIn && isAdmin" class="login-page">
      <div class="login-box">
        <div class="login-logo">
          <div class="icon">
            <span style="font-size: 32px;">🔧</span>
          </div>
          <h1>管理员登录</h1>
          <p>后台管理系统</p>
        </div>
        <button type="button" class="btn btn-feishu" @click="handleAdminLogin">
          <span class="feishu-icon">🔐</span>
          管理员登录
        </button>
        <button class="back-user-btn" @click="isAdmin = false">
          ← 返回用户登录
        </button>
      </div>
    </div>

    <!-- 主应用 -->
    <div v-else class="app-page">
      <header class="header">
        <div class="header-content">
          <h1 class="app-title" @click="handleTitleClick">🏢 会议室预约</h1>
          <div class="header-actions">
            <button class="location-btn" @click="showFloorMap = true" title="查看会议室位置">
              📍 会议室位置
            </button>
            <div v-if="showAdminHint && !isAdminMode" class="admin-hint">{{ 5 - titleClickCount }}次</div>
            <transition name="fade">
              <div v-if="isAdminMode" class="admin-badge">管理员模式</div>
            </transition>
          </div>
        </div>
      </header>

      <!-- 全屏会议室位置图 -->
      <div v-if="showFloorMap" class="fullscreen-overlay" @click.self="showFloorMap = false">
        <button class="fullscreen-close" @click="showFloorMap = false">✕</button>
        <img src="/floor-plan.png" alt="楼层平面图" class="fullscreen-image" />
      </div>

      <div class="content">
        <!-- 日历视图首页 -->
        <div v-show="activeTab === 'rooms'">
          <div class="week-switcher">
            <div class="week-header">
              <button class="week-nav-btn" :disabled="!canPrevWeek" @click="prevWeek">◀</button>
              <span class="week-label">{{ weekLabel }}</span>
              <button class="week-nav-btn" @click="nextWeek">▶</button>
            </div>
            <div class="week-days">
              <button
                v-for="date in currentWeekDates"
                :key="date.full"
                :class="['day-btn', { active: selectedDate === date.full, past: date.isPast, today: date.isToday }]"
                :disabled="date.isPast"
                @click="selectDate(date.full)"
              >
                <span class="day-name">{{ date.dayName }}</span>
                <span class="day-num">{{ date.day }}</span>
              </button>
            </div>
          </div>

          <div class="calendar-legend">
            <span class="legend-item"><span class="legend-dot free"></span>空闲</span>
            <span class="legend-item"><span class="legend-dot mine"></span>我的预约</span>
            <span class="legend-item"><span class="legend-dot busy"></span>忙碌</span>
          </div>

          <div class="calendar-wrapper">
            <div class="calendar-scroll" ref="calendarScroll" @scroll="syncScroll">
              <!-- 表头 -->
              <div class="calendar-header-row">
                <div class="time-col-header frozen-col">时间</div>
                <div
                  v-for="room in meetingRooms"
                  :key="room.id"
                  class="room-col-header"
                >
                  <span class="room-col-icon">{{ room.icon }}</span>
                  <span class="room-col-name">{{ room.name }}</span>
                </div>
              </div>

              <!-- 时间行 -->
              <div
                v-for="hour in timeSlots"
                :key="hour"
                class="calendar-row"
              >
                <div class="time-col frozen-col">{{ hour }}</div>
                <div
                  v-for="room in meetingRooms"
                  :key="room.id"
                  :class="[
                    'slot-col',
                    getSlotStatus(room.id, hour)
                  ]"
                  @click="handleSlotClick(room, hour)"
                >
                  <span v-if="getSlotStatus(room.id, hour) === 'mine'" class="slot-text">我的</span>
                  <span v-else-if="getSlotStatus(room.id, hour) === 'busy'" class="slot-text">忙碌</span>
                  <span v-else-if="getSlotStatus(room.id, hour) === 'expired'" class="slot-text"></span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 智能分配预约页面 -->
        <div v-show="activeTab === 'smart-booking'">
          <div v-if="!showRecommendResult">
            <div class="smart-booking-header">
              <h2>智能分配会议室</h2>
              <p>填写需求，系统为您推荐最合适的会议室</p>
            </div>

            <div class="smart-booking-form">
              <div class="form-section">
                <div class="form-label">👥 参会人数</div>
                <div class="people-counter">
                  <button @click="smartPeopleCount = Math.max(1, smartPeopleCount - 1)">-</button>
                  <span class="people-num">{{ smartPeopleCount }}</span>
                  <button @click="smartPeopleCount++">+</button>
                </div>
              </div>

              <div class="form-section">
                <div class="form-label">📅 预约日期</div>
                <div class="week-switcher mini">
                  <div class="week-header">
                    <button class="week-nav-btn" :disabled="!smartCanPrevWeek" @click="smartPrevWeek">◀</button>
                    <span class="week-label">{{ smartWeekLabel }}</span>
                    <button class="week-nav-btn" @click="smartNextWeek">▶</button>
                  </div>
                  <div class="week-days">
                    <button
                      v-for="date in smartWeekDates"
                      :key="date.full"
                      :class="['day-btn', { active: smartDate === date.full, past: date.isPast, today: date.isToday }]"
                      :disabled="date.isPast"
                      @click="smartDate = date.full"
                    >
                      <span class="day-name">{{ date.dayName }}</span>
                      <span class="day-num">{{ date.day }}</span>
                    </button>
                  </div>
                </div>
              </div>

              <div class="form-section">
                <div class="form-label">⏰ 预约时间</div>
                <div class="time-picker">
                  <select v-model="smartStartTime" class="time-select" @change="smartEndTime = ''">
                    <option value="">开始时间</option>
                    <option v-for="time in availableHalfHourSlots" :key="time" :value="time">{{ time }}</option>
                  </select>
                  <span class="time-separator">至</span>
                  <select v-model="smartEndTime" class="time-select" :disabled="!smartStartTime">
                    <option value="">结束时间</option>
                    <option v-for="time in filteredEndTimes" :key="time" :value="time">{{ time }}</option>
                  </select>
                </div>
              </div>

              <button class="btn btn-primary btn-recommend" @click="smartRecommend">
                🔍 智能分配会议室
              </button>
            </div>
          </div>

          <!-- 推荐结果 -->
          <div v-else class="recommend-result">
            <button class="back-btn" @click="showRecommendResult = false">
              ← 重新筛选
            </button>
            
            <div class="recommend-header">
              <h3>为您推荐 {{ recommendedRooms.length }} 个可用会议室</h3>
              <p>{{ smartDate }} {{ smartStartTime }} - {{ smartEndTime }}</p>
            </div>

            <div v-if="recommendedRooms.length === 0" class="empty-state">
              <div class="empty-icon">😢</div>
              <p>暂无可用会议室</p>
              <p style="font-size: 12px; color: #999;">请尝试调整时间或减少参会人数</p>
            </div>

            <div v-else class="recommend-list">
              <div 
                v-for="(room, index) in recommendedRooms" 
                :key="room.id"
                class="recommend-card"
                @click="selectRecommendedRoom(room)"
              >
                <div class="recommend-rank" v-if="index === 0">最适合</div>
                <div class="recommend-rank recommend-rank-2" v-else-if="index === 1">推荐</div>
                <div class="recommend-content">
                  <div class="recommend-icon">{{ room.icon }}</div>
                  <div class="recommend-info">
                    <div class="recommend-name">{{ room.name }}</div>
                    <div class="recommend-capacity">可容纳 {{ room.capacity }} 人</div>
                  </div>
                </div>
                <div class="recommend-arrow">→</div>
              </div>
            </div>
          </div>
        </div>

        <!-- 直接预约确认页面（从日历进入） -->
        <div v-show="activeTab === 'booking'">
          <button class="back-btn" @click="backToSmartBooking">
            ← {{ bookingFromSource === 'calendar' ? '返回日历视图' : '返回智能分配' }}
          </button>

          <div class="booking-form">
            <div class="booking-room-title">
              {{ selectedRoom?.icon }} {{ selectedRoom?.name }}
              <span class="room-capacity-tag">{{ selectedRoom?.capacity }}人</span>
            </div>

            <div class="form-section">
              <div class="form-label">📅 预约日期</div>
              <div class="week-switcher mini">
                <div class="week-header">
                  <button class="week-nav-btn" :disabled="!bookingCanPrevWeek" @click="bookingPrevWeek">◀</button>
                  <span class="week-label">{{ bookingWeekLabel }}</span>
                  <button class="week-nav-btn" @click="bookingNextWeek">▶</button>
                </div>
                <div class="week-days">
                  <button
                    v-for="date in bookingWeekDates"
                    :key="date.full"
                    :class="['day-btn', { active: selectedDate === date.full, past: date.isPast, today: date.isToday }]"
                    :disabled="date.isPast"
                    @click="selectBookingDate(date.full)"
                  >
                    <span class="day-name">{{ date.dayName }}</span>
                    <span class="day-num">{{ date.day }}</span>
                  </button>
                </div>
              </div>
            </div>

            <div class="form-section">
              <div class="form-label">⏰ 预约时间</div>
              <div class="time-picker">
                <select v-model="selectedStartTime" class="time-select" @change="selectedEndTime = ''">
                  <option value="">开始时间</option>
                  <option v-for="time in availableHalfHourSlots" :key="time" :value="time">{{ time }}</option>
                </select>
                <span class="time-separator">至</span>
                <select v-model="selectedEndTime" class="time-select" :disabled="!selectedStartTime">
                  <option value="">结束时间</option>
                  <option v-for="time in bookingFilteredEndTimes" :key="time" :value="time">{{ time }}</option>
                </select>
              </div>
            </div>

            <div class="form-section">
              <div class="form-label">📝 会议主题</div>
              <input
                type="text"
                class="theme-input"
                v-model="meetingTheme"
                placeholder="请输入会议主题"
              />
            </div>

            <button class="btn btn-primary" @click="submitBooking">
              确认预约
            </button>
          </div>
        </div>

        <!-- 我的预约 -->
        <div v-show="activeTab === 'my'">
          <div v-if="myBookings.length === 0" class="empty-state">
            <div class="empty-icon">📅</div>
            <p>暂无预约记录</p>
          </div>
          <div v-else class="booking-list">
            <div v-for="booking in myBookings" :key="booking.id" class="booking-card">
              <div class="booking-card-header">
                <span class="booking-room">{{ booking.roomName }}</span>
                <span :class="['booking-status', getStatusClass(booking)]">
                  {{ getStatusText(booking) }}
                </span>
              </div>
              <div class="booking-info">
                <span class="booking-info-item">📅 {{ booking.date }}</span>
                <span class="booking-info-item">⏰ {{ booking.startTime }} - {{ booking.endTime }}</span>
              </div>
              <div style="font-size: 14px; color: #333; margin-bottom: 12px;">
                📝 {{ booking.title }}
              </div>
              <button
                v-if="canCancel(booking)"
                class="cancel-btn"
                @click="showCancelModal(booking)"
              >
                取消预约
              </button>
            </div>
          </div>
        </div>

        <!-- 管理员视图 - 全部预约记录 -->
        <div v-show="activeTab === 'admin-bookings'">
          <div class="admin-header">
            <h2>📋 全局预约记录</h2>
          </div>

          <div class="admin-filters">
            <select v-model="adminFilterRoom" class="admin-select">
              <option value="">全部会议室</option>
              <option v-for="room in meetingRooms" :key="room.id" :value="room.id">{{ room.icon }} {{ room.name }}</option>
            </select>
            <input type="date" v-model="adminFilterDate" class="admin-date-input" />
          </div>

          <div v-if="filteredAllBookings.length === 0" class="empty-state">
            <div class="empty-icon">📭</div>
            <p>暂无预约记录</p>
          </div>
          <div v-else class="booking-list">
            <div v-for="booking in filteredAllBookings" :key="booking.id" class="booking-card admin-booking-card">
              <div class="booking-card-header">
                <span class="booking-room">{{ booking.roomName }}</span>
                <span :class="['booking-status', getStatusClass(booking)]">
                  {{ getStatusText(booking) }}
                </span>
              </div>
              <div class="booking-info">
                <span class="booking-info-item">👤 {{ getDisplayName(booking) }}</span>
                <span class="booking-info-item">📅 {{ booking.date }}</span>
                <span class="booking-info-item">⏰ {{ booking.startTime }} - {{ booking.endTime }}</span>
              </div>
              <div style="font-size: 14px; color: #333;">
                📝 {{ booking.title }}
              </div>
              <button
                v-if="canCancel(booking)"
                class="cancel-btn"
                @click="showCancelModal(booking)"
              >
                取消预约
              </button>
            </div>
          </div>
        </div>

        <!-- 管理员视图 - 会议室管理 -->
        <div v-show="activeTab === 'admin-rooms'">
          <div class="admin-header">
            <h2>🏢 会议室管理</h2>
            <button class="btn btn-primary" @click="showAddRoomModal = true">+ 添加会议室</button>
          </div>

          <div class="room-management-list">
            <div v-for="room in meetingRooms" :key="room.id" class="room-manage-card">
              <div class="room-manage-header">
                <div class="room-manage-info">
                  <span class="room-manage-icon">{{ room.icon }}</span>
                  <div>
                    <div class="room-manage-name">{{ room.name }}</div>
                    <div class="room-manage-meta">{{ room.location }} | 可容纳 {{ room.capacity }} 人</div>
                  </div>
                </div>
                <div class="room-manage-actions">
                  <span :class="['status-tag', room.enabled ? 'status-enabled' : 'status-disabled']">
                    {{ room.enabled ? '启用' : '禁用' }}
                  </span>
                  <button class="edit-btn" @click="editRoom(room)">编辑</button>
                  <button class="delete-btn" @click="deleteRoom(room)">删除</button>
                </div>
              </div>
              <div class="room-manage-devices">
                <span v-for="device in room.devices" :key="device" class="device-tag">{{ device }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 用户底部导航 -->
      <div class="tab-bar" v-if="!isAdminMode">
        <button :class="['tab-item', { active: activeTab === 'rooms' }]" @click="switchToCalendar">
          <span class="icon">📅</span>
          <span>会议室</span>
        </button>
        <button :class="['tab-item', { active: activeTab === 'smart-booking' }]" @click="activeTab = 'smart-booking'">
          <span class="icon">✨</span>
          <span>智能分配</span>
        </button>
        <button :class="['tab-item', { active: activeTab === 'my' }]" @click="activeTab = 'my'">
          <span class="icon">📋</span>
          <span>我的预约</span>
        </button>
      </div>

      <!-- 管理员底部导航 -->
      <div class="tab-bar admin-tab-bar" v-else>
        <button :class="['tab-item', { active: activeTab === 'admin-bookings' }]" @click="activeTab = 'admin-bookings'">
          <span class="icon">📋</span>
          <span>预约</span>
        </button>
        <button :class="['tab-item', { active: activeTab === 'admin-rooms' }]" @click="activeTab = 'admin-rooms'">
          <span class="icon">🏢</span>
          <span>会议室</span>
        </button>
      </div>
    </div>

    <!-- 确认取消弹窗 -->
    <div v-if="showModal" class="modal" @click.self="showModal = false">
      <div class="modal-content">
        <h3>确认取消预约</h3>
        <p>确定要取消 {{ cancelTarget?.roomName }} 的预约吗？</p>
        <div class="modal-btns">
          <button class="btn-cancel" @click="showModal = false">取消</button>
          <button class="btn-confirm" @click="confirmCancel">确认</button>
        </div>
      </div>
    </div>

    <!-- 添加/编辑会议室弹窗 -->
    <div v-if="showAddRoomModal" class="modal" @click.self="closeRoomModal">
      <div class="modal-content room-modal">
        <h3>{{ editingRoom?.id ? '编辑会议室' : '添加会议室' }}</h3>
        <div class="room-form">
          <div class="form-group">
            <label>会议室名称</label>
            <input type="text" v-model="roomForm.name" placeholder="如：星光会议室" />
          </div>
          <div class="form-group">
            <label>位置</label>
            <input type="text" v-model="roomForm.location" placeholder="如：3楼301室" />
          </div>
          <div class="form-group">
            <label>最大容纳人数</label>
            <input type="number" v-model="roomForm.capacity" min="1" placeholder="如：10" />
          </div>
          <div class="form-group">
            <label>图标</label>
            <div class="icon-picker">
              <button
                v-for="icon in roomIcons"
                :key="icon"
                :class="['icon-option', { selected: roomForm.icon === icon }]"
                @click="roomForm.icon = icon"
              >
                {{ icon }}
              </button>
            </div>
          </div>
          <div class="form-group">
            <label>设备</label>
            <div class="device-checkboxes">
              <label v-for="device in availableDevices" :key="device" class="device-checkbox">
                <input type="checkbox" :value="device" v-model="roomForm.devices" />
                {{ device }}
              </label>
            </div>
          </div>
          <div class="form-group">
            <label class="switch-label">
              <span>启用状态</span>
              <div class="switch" :class="{ active: roomForm.enabled }" @click="roomForm.enabled = !roomForm.enabled">
                <div class="switch-ball"></div>
              </div>
            </label>
          </div>
        </div>
        <div class="modal-btns">
          <button class="btn-cancel" @click="closeRoomModal">取消</button>
          <button class="btn-confirm" @click="saveRoom">保存</button>
        </div>
      </div>
    </div>

    <!-- 提示 -->
    <div v-if="toast" class="toast">{{ toast }}</div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import api, { auth } from './api.js'

// 状态
const isLoggedIn = ref(false)
const username = ref('')
const activeTab = ref('rooms')
const currentUnionId = ref('') // 当前登录用户的 unionId

// 新增：首次使用填写姓名相关
const showNameSetup = ref(false)
const tempUsername = ref('')
const pendingUnionId = ref('')

// 预约来源：'calendar' 从日历视图来，'smart' 从智能分配来
const bookingFromSource = ref('')

const selectedRoom = ref(null)
const selectedDate = ref('')
const selectedStartTime = ref('')
const selectedEndTime = ref('')
const meetingTheme = ref('')
const bookings = ref([])
// 存储当天所有预约（用于日历显示忙碌状态）
const allDayBookings = ref([])
const showModal = ref(false)
const cancelTarget = ref(null)
const showFloorMap = ref(false) // 会议室位置弹窗
const toast = ref('')
const calendarScroll = ref(null)
const weekOffset = ref(0)

// 智能分配相关
const smartPeopleCount = ref(5)
const smartDate = ref('')
const smartStartTime = ref('')
const smartEndTime = ref('')
const recommendedRooms = ref([])
const showRecommendResult = ref(false)

// 过滤结束时间选项（不能早于开始时间，使用半小时时间槽）
const filteredEndTimes = computed(() => {
  if (!smartStartTime.value) return availableHalfHourSlots.value
  const startIndex = availableHalfHourSlots.value.indexOf(smartStartTime.value)
  return availableHalfHourSlots.value.filter((_, index) => index > startIndex)
})

// Booking表单页面周切换
const bookingWeekOffset = ref(0)
const bookingWeekDates = computed(() => getWeekDates(bookingWeekOffset.value))
const bookingCanPrevWeek = computed(() => bookingWeekOffset.value > 0)
const bookingWeekLabel = computed(() => {
  const dates = bookingWeekDates.value
  if (dates.length === 0) return ''
  const start = dates[0], end = dates[6]
  return `${start.month}月${start.day}日 - ${end.month}月${end.day}日`
})

function bookingPrevWeek() {
  if (bookingCanPrevWeek.value) bookingWeekOffset.value--
}

function bookingNextWeek() {
  bookingWeekOffset.value++
}

function selectBookingDate(date) {
  selectedDate.value = date
  loadDayAllBookings(date)
  // 如果当前时间不再有效，清空选择
  if (!availableHalfHourSlots.value.includes(selectedStartTime.value)) {
    selectedStartTime.value = ''
    selectedEndTime.value = ''
  }
}

// Booking表单过滤结束时间
const bookingFilteredEndTimes = computed(() => {
  if (!selectedStartTime.value) return availableHalfHourSlots.value
  const startIndex = availableHalfHourSlots.value.indexOf(selectedStartTime.value)
  return availableHalfHourSlots.value.filter((_, index) => index > startIndex)
})

// 智能分配页面周切换
const smartWeekOffset = ref(0)
const smartWeekDates = computed(() => getWeekDates(smartWeekOffset.value))
const smartCanPrevWeek = computed(() => smartWeekOffset.value > 0)
const smartWeekLabel = computed(() => {
  const dates = smartWeekDates.value
  if (dates.length === 0) return ''
  const start = dates[0], end = dates[6]
  return `${start.month}月${start.day}日 - ${end.month}月${end.day}日`
})

function smartPrevWeek() {
  if (smartCanPrevWeek.value) smartWeekOffset.value--
}

function smartNextWeek() {
  smartWeekOffset.value++
}

// 从后端加载数据
async function loadRooms() {
  try {
    const result = await api.rooms.list()
    if (result.data) {
      meetingRooms.value = result.data.map(room => {
        // 处理 devices 字段：可能是逗号分隔字符串或 JSON 数组
        let devices = []
        if (room.devices) {
          if (typeof room.devices === 'string') {
            // 尝试解析为 JSON，如果失败则按逗号分隔
            try {
              devices = JSON.parse(room.devices)
            } catch {
              devices = room.devices.split(',').map(d => d.trim()).filter(d => d)
            }
          } else if (Array.isArray(room.devices)) {
            devices = room.devices
          }
        }
        return {
          id: room.id,
          name: room.name,
          capacity: room.capacity,
          floor: room.floor || 1,
          location: room.location || '',
          devices,
          icon: getRoomIcon(room.name),
          enabled: room.status === 'active'
        }
      })
    }
  } catch (err) {
    console.error('加载会议室失败:', err)
    showToast('加载会议室失败')
  }
}

async function loadBookings() {
  try {
    const result = await api.bookings.my({ status: 'upcoming' })
    if (result.data) {
      bookings.value = result.data.map(b => ({
        id: b.id,
        userId: b.user_id,
        roomId: b.room_id,
        roomName: b.room_name,
        date: b.date,
        startTime: b.time_slot.split('-')[0],
        endTime: b.time_slot.split('-')[1],
        title: b.topic,
        status: b.status,
        createdAt: b.created_at
      }))
    }
  } catch (err) {
    console.error('加载预约失败:', err)
  }
}

// 加载指定日期的所有预约（用于日历显示忙碌状态）
async function loadDayAllBookings(date) {
  if (!date) return
  try {
    const result = await api.bookings.byDate(date)
    if (result.data) {
      allDayBookings.value = result.data.map(b => ({
        id: b.id,
        userId: b.user_id,
        roomId: b.room_id,
        roomName: b.room_name,
        date: b.date,
        startTime: b.time_slot.split('-')[0],
        endTime: b.time_slot.split('-')[1],
        title: b.topic,
        status: b.status
      }))
    }
  } catch (err) {
    console.error('加载当天预约失败:', err)
  }
}

// 管理员加载所有预约
async function loadAllBookings() {
  try {
    console.log('正在加载所有预约...')
    const result = await api.bookings.all()
    console.log('API返回数据:', result)
    if (result.data) {
      bookings.value = result.data.map(b => ({
        id: b.id,
        userId: b.user_id,
        roomId: b.room_id,
        roomName: b.room_name,
        date: b.date,
        startTime: b.time_slot.split('-')[0],
        endTime: b.time_slot.split('-')[1],
        title: b.topic,
        status: b.status,
        createdAt: b.created_at,
        userName: b.user_name
      }))
      console.log('处理后的预约数据:', bookings.value)
    } else {
      console.log('没有返回数据')
    }
  } catch (err) {
    console.error('加载所有预约失败:', err)
    showToast('加载预约失败: ' + err.message)
  }
}

function getRoomIcon(name) {
  const icons = ['🏢', '🌟', '🌌', '☁️', '💡', '🏭', '🚀', '🌊', '🌲', '🌋']
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = ((hash << 5) - hash) + name.charCodeAt(i)
    hash = hash & hash
  }
  return icons[Math.abs(hash) % icons.length]
}

// 管理员相关
const isAdmin = ref(false)
const isAdminMode = ref(false)
const adminFilterRoom = ref('')
const adminFilterDate = ref('')
const showAddRoomModal = ref(false)
const editingRoom = ref(null)
const titleClickCount = ref(0)
const showAdminHint = ref(false)
const roomForm = ref({
  name: '',
  location: '',
  capacity: 10,
  icon: '🏢',
  devices: [],
  enabled: true
})

const roomIcons = ['🏢', '🌟', '🌌', '☁️', '💡', '🏭', '🚀', '🌊', '🌲', '🌋', '✨', '🎯', '📺', '💼', '🎨']
const availableDevices = ['投影仪', '白板', '电视', '视频会议', '音响', '空调', 'WiFi', '电源']

// 日期相关计算
const dayNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

function getWeekDates(offset) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const currentDay = today.getDay()
  
  // 获取本周一
  const monday = new Date(today)
  monday.setDate(today.getDate() - (currentDay === 0 ? 6 : currentDay - 1) + offset * 7)
  
  const dates = []
  for (let i = 0; i < 7; i++) {
    const date = new Date(monday)
    date.setDate(monday.getDate() + i)
    
    const full = formatDate(date)
    dates.push({
      full,
      day: date.getDate(),
      month: date.getMonth() + 1,
      dayName: dayNames[date.getDay()],
      isPast: date < today,
      isToday: date.getTime() === today.getTime()
    })
  }
  return dates
}

const currentWeekDates = computed(() => getWeekDates(weekOffset.value))

const canPrevWeek = computed(() => {
  // 只有当前周和未来几周才能切到上一周
  return weekOffset.value > 0
})

const weekLabel = computed(() => {
  const dates = currentWeekDates.value
  if (dates.length === 0) return ''
  const start = dates[0]
  const end = dates[6]
  if (start.day === end.day) return `${start.month}月${start.day}日`
  return `${start.month}月${start.day}日 - ${end.month}月${end.day}日`
})

function selectDate(date) {
  selectedDate.value = date
  loadDayAllBookings(date)
}

function prevWeek() {
  if (canPrevWeek.value) {
    weekOffset.value--
  }
}

function nextWeek() {
  weekOffset.value++
}

// 同步滚动
function syncScroll() {
  if (calendarScroll.value) {
    const header = calendarScroll.value.querySelector('.calendar-header-row')
    if (header) {
      header.scrollLeft = calendarScroll.value.scrollLeft
    }
  }
}

// 会议室数据 - 10个（AI/大模型主题命名）
const meetingRooms = ref([
  { id: 1, name: '豆包会议室', location: '3楼301室', capacity: 10, icon: '🥟', devices: ['投影仪', '白板', 'WiFi'], enabled: true },
  { id: 2, name: 'Kimi会议室', location: '3楼302室', capacity: 20, icon: '🐱', devices: ['投影仪', '白板', '电视', 'WiFi'], enabled: true },
  { id: 3, name: 'ChatGPT会议室', location: '4楼401室', capacity: 8, icon: '🤖', devices: ['电视', 'WiFi'], enabled: true },
  { id: 4, name: 'Midjourney会议室', location: '4楼402室', capacity: 15, icon: '🎨', devices: ['投影仪', '白板', '视频会议', 'WiFi'], enabled: true },
  { id: 5, name: 'Claude会议室', location: '5楼501室', capacity: 30, icon: '🧠', devices: ['投影仪', '音响', '电视', 'WiFi'], enabled: true },
  { id: 6, name: 'Gemini会议室', location: '2楼201室', capacity: 6, icon: '💎', devices: ['电视', 'WiFi'], enabled: true },
  { id: 7, name: 'Copilot会议室', location: '2楼202室', capacity: 12, icon: '✈️', devices: ['投影仪', '白板', 'WiFi'], enabled: true },
  { id: 8, name: 'StableDiffusion会议室', location: '2楼203室', capacity: 8, icon: '🎭', devices: ['白板', 'WiFi'], enabled: true },
  { id: 9, name: 'Llama会议室', location: '5楼502室', capacity: 25, icon: '🦙', devices: ['投影仪', '白板', '音响', '视频会议', 'WiFi'], enabled: true },
  { id: 10, name: 'Grok会议室', location: '5楼503室', capacity: 16, icon: '🔥', devices: ['投影仪', '电视', 'WiFi'], enabled: true }
])

// 时间槽 8:00-24:00（整点，用于日历视图）
const timeSlots = computed(() => {
  const slots = []
  for (let i = 8; i < 24; i++) {
    slots.push(`${String(i).padStart(2, '0')}:00`)
  }
  return slots
})

// 半小时时间槽 8:00-23:30（用于预约选择）
const halfHourSlots = computed(() => {
  const slots = []
  for (let hour = 8; hour < 24; hour++) {
    slots.push(`${String(hour).padStart(2, '0')}:00`)
    slots.push(`${String(hour).padStart(2, '0')}:30`)
  }
  return slots
})

// 可用的半小时时间槽（当日早于当前时间的时间段不可选）
const availableHalfHourSlots = computed(() => {
  const today = formatDate(new Date())
  const now = new Date()
  const currentHour = now.getHours()
  const currentMinute = now.getMinutes()
  
  // 根据预约来源确定目标日期
  const targetDate = bookingFromSource.value === 'calendar' ? selectedDate.value : smartDate.value
  
  // 如果选择的是今天，过滤掉早于当前时间的时间段
  if (targetDate === today) {
    return halfHourSlots.value.filter(slot => {
      const [hour, minute] = slot.split(':').map(Number)
      // 如果是当前小时，只有 >= 当前分钟的后半小时可用
      if (hour === currentHour) {
        // 当前分钟 < 30 时，:30 可选；当前分钟 >= 30 时，都不可选（因为已经过了）
        return minute > currentMinute && minute - currentMinute >= 30
      }
      // 其他小时，只要大于当前小时都可选
      return hour > currentHour
    })
  }
  
  // 非今天，返回所有时间段
  return halfHourSlots.value
})

// 计算属性
const userInitial = computed(() => {
  return username.value ? username.value.charAt(0).toUpperCase() : 'U'
})

const myBookings = computed(() => {
  return bookings.value
    .filter(b => b.userId === currentUnionId.value)
    .sort((a, b) => new Date(b.date) - new Date(a.date))
})

// 方法
function formatDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// 用户表管理
function getUserTable() {
  const saved = localStorage.getItem('userTable')
  return saved ? JSON.parse(saved) : []
}

function saveUserTable(table) {
  localStorage.setItem('userTable', JSON.stringify(table))
}

function findUserByUnionId(unionId) {
  const table = getUserTable()
  return table.find(u => u.unionId === unionId)
}

function saveUser(unionId, name) {
  const table = getUserTable()
  const existing = table.findIndex(u => u.unionId === unionId)
  const user = {
    unionId,
    name,
    createdAt: existing >= 0 ? table[existing].createdAt : new Date().toISOString()
  }
  if (existing >= 0) {
    table[existing] = user
  } else {
    table.push(user)
  }
  saveUserTable(table)
  return user
}

// 生成模拟的飞书 UnionID
function generateMockUnionId() {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
  let id = 'ou_'
  for (let i = 0; i < 24; i++) {
    id += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return id
}

// 获取用户显示名
function getDisplayName(booking) {
  // 如果预约数据中有 userName，直接使用
  if (booking.userName) return booking.userName
  // 否则尝试查找
  const user = findUserByUnionId(booking.userId)
  return user ? user.name : (booking.userId || '未知用户')
}

async function handleFeishuLogin() {
  try {
    // 调用后端登录接口
    const code = localStorage.getItem('currentUnionId') || 'default'
    const result = await auth.feishuCallback(code)
    
    if (result.needRegister) {
      // 新用户：显示填写姓名页面
      pendingUnionId.value = result.unionId
      tempUsername.value = ''
      showNameSetup.value = true
    } else {
      // 老用户：直接登录
      api.setToken(result.token)
      localStorage.setItem('currentUnionId', result.user.unionId || code)
      
      username.value = result.user.name
      currentUnionId.value = result.user.unionId
      isLoggedIn.value = true
      isAdminMode.value = false
      activeTab.value = 'smart-booking'
      localStorage.setItem('user', JSON.stringify({ 
        username: result.user.name, 
        unionId: result.user.unionId,
        isAdmin: false 
      }))
      
      // 加载会议室和预约数据
      await loadRooms()
      await loadBookings()
      await loadDayAllBookings(selectedDate.value)
      
      showToast('欢迎回来，' + result.user.name)
    }
  } catch (err) {
    showToast('登录失败: ' + err.message)
  }
}

async function handleNameSubmit() {
  const name = tempUsername.value.trim()
  if (!name) return
  
  try {
    // 调用后端注册接口
    const result = await auth.register({
      unionId: pendingUnionId.value,
      name: name
    })
    
    api.setToken(result.token)
    
    username.value = name
    currentUnionId.value = pendingUnionId.value
    isLoggedIn.value = true
    isAdminMode.value = false
    showNameSetup.value = false
    activeTab.value = 'smart-booking'
    
    localStorage.setItem('user', JSON.stringify({ 
      username: name, 
      unionId: pendingUnionId.value,
      isAdmin: false 
    }))
    
    // 加载会议室和预约数据
    await loadRooms()
    await loadBookings()
    await loadDayAllBookings(selectedDate.value)
    
    showToast('登录成功，欢迎 ' + name)
  } catch (err) {
    showToast('注册失败: ' + err.message)
  }
}

function handleAdminLogin() {
  username.value = '管理员'
  isLoggedIn.value = true
  isAdminMode.value = true
  activeTab.value = 'admin-bookings'
  adminFilterDate.value = formatDate(new Date())
  localStorage.setItem('user', JSON.stringify({ username: username.value, isAdmin: true }))
  
  showToast('管理员登录成功')
}

// 获取会议室的可用时间段（排除已有预约）
async function getRoomAvailability(roomId, date) {
  try {
    const result = await api.rooms.availability(roomId, date)
    return result.data?.bookedSlots || []
  } catch (err) {
    console.error('获取可用性失败:', err)
    return []
  }
}
function handleTitleClick() {
  titleClickCount.value++
  showAdminHint.value = true
  
  if (titleClickCount.value >= 5) {
    isAdminMode.value = !isAdminMode.value
    titleClickCount.value = 0
    showAdminHint.value = false
    // 切换时更新底部导航
    if (isAdminMode.value) {
      activeTab.value = 'admin-bookings'
      adminFilterDate.value = ''  // 清空日期过滤，显示所有预约
      // 管理员模式下加载所有预约
      loadAllBookings()
    } else {
      activeTab.value = 'rooms'
      // 退出管理员模式时重新加载自己的预约
      loadBookings()
      // 同时更新日历的忙碌状态
      loadDayAllBookings(selectedDate.value)
    }
  } else {
    setTimeout(() => {
      showAdminHint.value = false
    }, 2000)
  }
}

function logout() {
  isLoggedIn.value = false
  isAdmin.value = false
  isAdminMode.value = false
  username.value = ''
  activeTab.value = 'rooms'
  localStorage.removeItem('user')
}

// 管理员相关方法
const filteredAllBookings = computed(() => {
  let result = bookings.value.filter(b => b.status !== 'cancelled')
  
  if (adminFilterRoom.value) {
    result = result.filter(b => b.roomId === adminFilterRoom.value)
  }
  
  if (adminFilterDate.value) {
    // 标准化日期格式进行比对
    const filterDate = adminFilterDate.value
    result = result.filter(b => {
      const bookingDate = b.date ? String(b.date).split('T')[0] : ''
      return bookingDate === filterDate
    })
  }
  
  return result.sort((a, b) => new Date(b.date + ' ' + b.startTime) - new Date(a.date + ' ' + a.startTime))
})

function editRoom(room) {
  editingRoom.value = room
  roomForm.value = {
    name: room.name,
    location: room.location,
    capacity: room.capacity,
    icon: room.icon,
    devices: [...room.devices],
    enabled: room.enabled
  }
  showAddRoomModal.value = true
}

async function deleteRoom(room) {
  if (confirm(`确定要删除 ${room.name} 吗？`)) {
    try {
      await api.rooms.delete(room.id)
      const index = meetingRooms.value.findIndex(r => r.id === room.id)
      if (index > -1) {
        meetingRooms.value.splice(index, 1)
        showToast('删除成功')
      }
    } catch (err) {
      showToast('删除失败: ' + err.message)
    }
  }
}

function closeRoomModal() {
  showAddRoomModal.value = false
  editingRoom.value = null
  roomForm.value = {
    name: '',
    location: '',
    capacity: 10,
    icon: '🏢',
    devices: [],
    enabled: true
  }
}

async function saveRoom() {
  if (!roomForm.value.name) {
    showToast('请输入会议室名称')
    return
  }
  if (!roomForm.value.location) {
    showToast('请输入会议室位置')
    return
  }
  if (!roomForm.value.capacity || roomForm.value.capacity < 1) {
    showToast('请输入有效容纳人数')
    return
  }
  
  try {
    if (editingRoom.value) {
      // 编辑 - 调用后端接口
      await api.rooms.update(editingRoom.value.id, {
        name: roomForm.value.name,
        location: roomForm.value.location,
        capacity: roomForm.value.capacity,
        devices: roomForm.value.devices,
        status: roomForm.value.enabled ? 'active' : 'inactive'
      })
      
      // 更新前端数据
      const index = meetingRooms.value.findIndex(r => r.id === editingRoom.value.id)
      if (index > -1) {
        meetingRooms.value[index] = {
          ...meetingRooms.value[index],
          name: roomForm.value.name,
          location: roomForm.value.location,
          capacity: roomForm.value.capacity,
          icon: roomForm.value.icon,
          devices: roomForm.value.devices,
          enabled: roomForm.value.enabled
        }
      }
      showToast('修改成功')
    } else {
      // 新增 - 调用后端接口
      const result = await api.rooms.create({
        name: roomForm.value.name,
        location: roomForm.value.location,
        capacity: roomForm.value.capacity,
        devices: roomForm.value.devices
      })
      
      if (result.data) {
        meetingRooms.value.push({
          id: result.data.id,
          name: roomForm.value.name,
          location: roomForm.value.location,
          capacity: roomForm.value.capacity,
          icon: roomForm.value.icon,
          devices: roomForm.value.devices,
          enabled: true
        })
      }
      showToast('添加成功')
    }
  } catch (err) {
    showToast('保存失败: ' + err.message)
  }
  
  closeRoomModal()
}

function getSlotStatus(roomId, hour) {
  const today = formatDate(new Date())
  
  // 如果是今天，检查是否已过期
  if (selectedDate.value === today) {
    const now = new Date()
    const currentHour = now.getHours()
    const slotHour = parseInt(hour)
    
    // 如果格子时间早于当前时间，标记为过期
    if (slotHour < currentHour) {
      return 'expired'
    }
    // 如果是当前小时，检查是否已过
    if (slotHour === currentHour && now.getMinutes() >= 30) {
      return 'expired'
    }
  }
  
  // 使用 allDayBookings 来判断该时段是否被预约（包含所有用户的预约）
  const slotBookings = allDayBookings.value.filter(b => 
    b.roomId === roomId && 
    b.status !== 'cancelled'
  )
  
  const slotHour = parseInt(hour)
  
  for (const booking of slotBookings) {
    const startHour = parseInt(booking.startTime)
    const endHour = parseInt(booking.endTime)
    
    if (slotHour >= startHour && slotHour < endHour) {
      return booking.userId === currentUnionId.value ? 'mine' : 'busy'
    }
  }
  
  return 'free'
}

function handleSlotClick(room, hour) {
  const status = getSlotStatus(room.id, hour)
  
  if (status === 'expired') {
    return // 过期时间不可点击
  }
  
  if (status !== 'free') {
    showToast('该时段已被预约')
    return
  }
  
  selectedRoom.value = room
  selectedStartTime.value = hour
  const hourIndex = timeSlots.value.indexOf(hour)
  selectedEndTime.value = timeSlots.value[Math.min(hourIndex + 1, timeSlots.value.length - 1)]
  meetingTheme.value = ''
  smartPeopleCount.value = 1 // 重置参会人数为最小值
  bookingFromSource.value = 'calendar' // 标记来源为日历视图
  activeTab.value = 'booking'
}

function goToBooking() {
  // 重置智能分配表单
  smartPeopleCount.value = 5
  smartDate.value = formatDate(new Date())
  smartStartTime.value = ''
  smartEndTime.value = ''
  recommendedRooms.value = []
  showRecommendResult.value = false
  // 重置确认预约表单
  selectedRoom.value = null
  selectedStartTime.value = ''
  selectedEndTime.value = ''
  meetingTheme.value = ''
  activeTab.value = 'smart-booking'
}

// 智能分配推荐会议室
function smartRecommend() {
  if (!smartDate.value) {
    showToast('请选择日期')
    return
  }
  if (!smartStartTime.value) {
    showToast('请选择开始时间')
    return
  }
  if (!smartEndTime.value) {
    showToast('请选择结束时间')
    return
  }
  if (smartStartTime.value >= smartEndTime.value) {
    showToast('结束时间必须晚于开始时间')
    return
  }
  
  // 筛选符合人数且空闲的会议室
  const availableRooms = meetingRooms.value.filter(room => {
    // 人数符合（取>=人数的最接近的）
    if (room.capacity < smartPeopleCount.value) return false
    
    // 检查时间冲突
    const hasConflict = bookings.value.some(b => 
      b.roomId === room.id && 
      b.date === smartDate.value && 
      b.status !== 'cancelled' &&
      !((smartEndTime.value <= b.startTime) || (smartStartTime.value >= b.endTime))
    )
    
    return !hasConflict
  })
  
  // 按容量从接近到大的顺序排序
  availableRooms.sort((a, b) => a.capacity - b.capacity)
  
  recommendedRooms.value = availableRooms
  showRecommendResult.value = true
  
  if (availableRooms.length === 0) {
    showToast('暂无可用会议室')
  }
}

// 选择推荐会议室
function selectRecommendedRoom(room) {
  selectedRoom.value = room
  selectedDate.value = smartDate.value
  selectedStartTime.value = smartStartTime.value
  selectedEndTime.value = smartEndTime.value
  meetingTheme.value = ''
  bookingFromSource.value = 'smart' // 标记来源为智能分配
  activeTab.value = 'booking'
}

// 返回上一页（根据来源）
function backToSmartBooking() {
  if (bookingFromSource.value === 'calendar') {
    // 从日历视图来的，返回日历视图
    activeTab.value = 'rooms'
  } else {
    // 从其他地方来的，返回智能分配
    activeTab.value = 'smart-booking'
  }
}

// 切换到日历视图
function switchToCalendar() {
  activeTab.value = 'rooms'
  loadDayAllBookings(selectedDate.value)
}

async function submitBooking() {
  if (!selectedRoom.value) {
    showToast('请先选择会议室')
    return
  }
  if (!selectedStartTime.value || !selectedEndTime.value) {
    showToast('请选择预约时间')
    return
  }
  if (!meetingTheme.value) {
    showToast('请输入会议主题')
    return
  }

  try {
    const timeSlot = `${selectedStartTime.value}-${selectedEndTime.value}`
    const result = await api.bookings.create({
      roomId: selectedRoom.value.id,
      date: selectedDate.value,
      timeSlot: timeSlot,
      topic: meetingTheme.value,
      attendeeCount: smartPeopleCount.value
    })
    
    // 添加到本地列表
    bookings.value.push({
      id: result.data.id,
      userId: currentUnionId.value,
      roomId: selectedRoom.value.id,
      roomName: selectedRoom.value.name,
      date: selectedDate.value,
      startTime: selectedStartTime.value,
      endTime: selectedEndTime.value,
      title: meetingTheme.value,
      status: 'confirmed',
      createdAt: result.data.createdAt
    })
    
    showToast('预约成功')
    activeTab.value = 'my'
  } catch (err) {
    showToast('预约失败: ' + err.message)
  }
}

function getStatusClass(booking) {
  if (booking.status === 'cancelled') return 'status-cancelled'
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const bookingDate = new Date(booking.date)
  if (bookingDate < today) return 'status-completed'
  return 'status-confirmed'
}

function getStatusText(booking) {
  if (booking.status === 'cancelled') return '已取消'
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const bookingDate = new Date(booking.date)
  if (bookingDate < today) return '已完成'
  return '待使用'
}

function canCancel(booking) {
  if (booking.status === 'cancelled') return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const bookingDate = new Date(booking.date)
  return bookingDate >= today
}

function showCancelModal(booking) {
  cancelTarget.value = booking
  showModal.value = true
}

async function confirmCancel() {
  if (cancelTarget.value) {
    try {
      await api.bookings.cancel(cancelTarget.value.id)
      
      const booking = bookings.value.find(b => b.id === cancelTarget.value.id)
      if (booking) {
        booking.status = 'cancelled'
      }
      showToast('预约已取消')
    } catch (err) {
      showToast('取消失败: ' + err.message)
    }
  }
  showModal.value = false
  cancelTarget.value = null
}

function showToast(message) {
  toast.value = message
  setTimeout(() => {
    toast.value = ''
  }, 2500)
}

onMounted(async () => {
  const savedUser = localStorage.getItem('user')
  const savedBookings = localStorage.getItem('bookings')
  const savedRooms = localStorage.getItem('meetingRooms')
  
  // 初始化日期（需要在加载数据之前）
  selectedDate.value = formatDate(new Date())
  smartDate.value = formatDate(new Date())
  adminFilterDate.value = formatDate(new Date())
  
  // 优先从后端加载数据
  if (api.getToken()) {
    await loadRooms()
    await loadBookings()
    await loadDayAllBookings(selectedDate.value)
  } else {
    // 降级：使用本地数据
    if (savedBookings) {
      bookings.value = JSON.parse(savedBookings)
    }
    if (savedRooms) {
      meetingRooms.value = JSON.parse(savedRooms)
    }
  }
  
  if (savedUser) {
    const user = JSON.parse(savedUser)
    username.value = user.username
    currentUnionId.value = user.unionId || ''
    isLoggedIn.value = true
    isAdminMode.value = user.isAdmin || false
  }
})
</script>

<style scoped>
/* 管理员入口 */
.back-user-btn {
  margin-top: 12px;
  padding: 10px;
  border: none;
  background: none;
  color: #667eea;
  cursor: pointer;
  font-size: 14px;
}

.back-user-btn:hover {
  text-decoration: underline;
}

/* 管理员视图 */
.admin-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: white;
  padding: 16px;
  border-radius: 16px;
  margin-bottom: 12px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
}

.admin-header h2 {
  font-size: 18px;
  color: #333;
  margin: 0;
}

.admin-filters {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
}

.admin-select {
  flex: 1;
  padding: 10px 12px;
  border: 1.5px solid #e8e8e8;
  border-radius: 10px;
  font-size: 14px;
  background: white;
}

.admin-date-input {
  padding: 10px 12px;
  border: 1.5px solid #e8e8e8;
  border-radius: 10px;
  font-size: 14px;
}

.admin-booking-card {
  border-left: 4px solid #667eea;
}

.admin-tab-bar {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

/* 会议室管理 */
.room-management-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.room-manage-card {
  background: white;
  border-radius: 16px;
  padding: 16px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
}

.room-manage-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.room-manage-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.room-manage-icon {
  font-size: 28px;
}

.room-manage-name {
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.room-manage-meta {
  font-size: 13px;
  color: #999;
}

.room-manage-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.status-tag {
  padding: 4px 10px;
  border-radius: 12px;
  font-size: 12px;
}

.status-enabled {
  background: #f6ffed;
  color: #52c41a;
}

.status-disabled {
  background: #fff1f0;
  color: #ff4d4f;
}

.edit-btn, .delete-btn {
  padding: 6px 12px;
  border: none;
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
}

.edit-btn {
  background: #f0f5ff;
  color: #597ef7;
}

.delete-btn {
  background: #fff1f0;
  color: #ff4d4f;
}

.room-manage-devices {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.device-tag {
  padding: 4px 10px;
  background: #f5f5f5;
  border-radius: 12px;
  font-size: 12px;
  color: #666;
}

/* 会议室弹窗 */
.room-modal {
  max-width: 90vw;
  max-height: 80vh;
  overflow-y: auto;
}

.room-form {
  margin: 16px 0;
}

.form-group {
  margin-bottom: 16px;
}

.form-group label {
  display: block;
  font-size: 14px;
  color: #666;
  margin-bottom: 8px;
}

.form-group input[type="text"],
.form-group input[type="number"] {
  width: 100%;
  padding: 10px 12px;
  border: 1.5px solid #e8e8e8;
  border-radius: 10px;
  font-size: 14px;
}

.form-group input:focus {
  outline: none;
  border-color: #667eea;
}

.icon-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.icon-option {
  width: 40px;
  height: 40px;
  border: 2px solid #f0f0f0;
  border-radius: 8px;
  background: white;
  font-size: 20px;
  cursor: pointer;
  transition: all 0.2s;
}

.icon-option:hover {
  border-color: #667eea;
}

.icon-option.selected {
  border-color: #667eea;
  background: #f0f5ff;
}

.device-checkboxes {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.device-checkbox {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  cursor: pointer;
}

.device-checkbox input {
  width: 18px;
  height: 18px;
}

.switch-label {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.switch {
  width: 48px;
  height: 26px;
  border-radius: 13px;
  background: #ccc;
  cursor: pointer;
  position: relative;
  transition: all 0.2s;
}

.switch.active {
  background: #52c41a;
}

.switch-ball {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: white;
  position: absolute;
  top: 2px;
  left: 2px;
  transition: all 0.2s;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

.switch.active .switch-ball {
  left: 24px;
}

/* 周切换器 */
.week-switcher {
  background: white;
  padding: 12px;
  border-radius: 16px;
  margin-bottom: 12px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
}

.week-switcher.mini {
  padding: 8px;
}

.week-switcher.mini .week-header {
  margin-bottom: 8px;
}

.week-switcher.mini .week-nav-btn {
  padding: 4px 10px;
  font-size: 12px;
}

.week-switcher.mini .week-label {
  font-size: 13px;
}

.week-switcher.mini .week-days {
  gap: 4px;
}

.week-header {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 16px;
  margin-bottom: 12px;
}

.week-nav-btn {
  padding: 8px 16px;
  border: none;
  border-radius: 8px;
  background: #f5f5f5;
  cursor: pointer;
  font-size: 14px;
  transition: all 0.2s;
}

.week-nav-btn:hover:not(:disabled) {
  background: #667eea;
  color: white;
}

.week-nav-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.week-switcher .week-label {
  font-size: 15px;
  font-weight: 600;
  color: #333;
  margin-bottom: 0;
  padding: 0;
}

.week-days {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  padding-bottom: 4px;
}

.week-days::-webkit-scrollbar {
  display: none;
}

.day-btn {
  flex-shrink: 0;
  min-width: 48px;
  padding: 10px 8px;
  border: 2px solid #f0f0f0;
  border-radius: 12px;
  background: white;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  transition: all 0.2s;
}

.day-btn:not(:disabled):hover {
  border-color: #667eea;
}

.day-btn.active {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-color: transparent;
  color: white;
}

.day-btn.today:not(.active) {
  border-color: #667eea;
}

.day-btn.today:not(.active) .day-num {
  color: #667eea;
  font-weight: 600;
}

.day-btn.past {
  background: #f5f5f5;
  border-color: #f0f0f0;
  cursor: not-allowed;
  opacity: 0.5;
}

.day-btn.past .day-name,
.day-btn.past .day-num {
  color: #ccc;
}

.day-name {
  font-size: 11px;
  color: #999;
}

.day-num {
  font-size: 16px;
  font-weight: 500;
  color: #333;
}

.day-btn.active .day-name,
.day-btn.active .day-num {
  color: white;
}

.calendar-legend {
  display: flex;
  gap: 20px;
  background: white;
  padding: 12px 16px;
  border-radius: 12px;
  margin-bottom: 12px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #666;
}

.legend-dot {
  width: 16px;
  height: 16px;
  border-radius: 4px;
}

.legend-dot.free {
  background: #f5f5f5;
  border: 1px solid #e8e8e8;
}

.legend-dot.mine {
  background: #1890ff;
}

.legend-dot.busy {
  background: #ffa39e;
}

.calendar-wrapper {
  background: white;
  border-radius: 16px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
  overflow: hidden;
  position: relative;
}

.calendar-scroll {
  overflow: auto;
  -webkit-overflow-scrolling: touch;
  max-height: 70vh;
}

.calendar-header-row {
  display: flex;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  min-width: fit-content;
  position: sticky;
  top: 0;
  z-index: 10;
}

.frozen-col {
  width: 56px;
  flex-shrink: 0;
  position: sticky;
  left: 0;
  z-index: 5;
  background: inherit;
}

.calendar-header-row .frozen-col {
  background: rgba(102, 126, 234, 0.98);
  z-index: 15;
}

.time-col-header {
  padding: 12px 4px;
  text-align: center;
  font-size: 12px;
  font-weight: 500;
  color: white;
}

.room-col-header {
  width: 70px;
  flex-shrink: 0;
  padding: 12px 4px;
  text-align: center;
  border-left: 1px solid rgba(255, 255, 255, 0.2);
  min-width: 70px;
}

.room-col-icon {
  display: block;
  font-size: 18px;
  margin-bottom: 4px;
}

.room-col-name {
  display: block;
  font-size: 12px;
  color: white;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.calendar-row {
  display: flex;
  border-bottom: 1px solid #f0f0f0;
  min-width: fit-content;
}

.calendar-row:last-child {
  border-bottom: none;
}

.time-col {
  padding: 12px 4px;
  text-align: center;
  font-size: 11px;
  color: #999;
  background: #fafafa;
  border-right: 1px solid #f0f0f0;
}

.slot-col {
  width: 70px;
  flex-shrink: 0;
  min-width: 70px;
  height: 44px;
  border-left: 1px solid #f0f0f0;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s;
}

.slot-col:hover {
  background: rgba(102, 126, 234, 0.1);
}

.slot-col.free {
  background: #fafafa;
}

.slot-col.mine {
  background: #e6f4ff;
}

.slot-col.busy {
  background: #fff1f0;
}

.slot-col.expired {
  background: #f5f5f5;
  cursor: not-allowed;
  opacity: 0.5;
}

.slot-text {
  font-size: 12px;
  font-weight: 500;
}

.slot-col.mine .slot-text {
  color: #1890ff;
}

.slot-col.busy .slot-text {
  color: #ff4d4f;
}

/* 预约表单 */
.booking-room-title {
  font-size: 20px;
  font-weight: 600;
  color: #333;
  margin-bottom: 20px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.room-capacity-tag {
  font-size: 12px;
  background: #f0f5ff;
  color: #597ef7;
  padding: 4px 10px;
  border-radius: 12px;
  font-weight: normal;
}

.form-section {
  margin-bottom: 20px;
}

.form-label {
  font-size: 14px;
  color: #666;
  margin-bottom: 10px;
}

.selected-value {
  font-size: 16px;
  color: #333;
  font-weight: 500;
  padding: 12px 0;
}

.time-picker {
  display: flex;
  align-items: center;
  gap: 12px;
}

.time-select {
  flex: 1;
  padding: 12px;
  border: 1.5px solid #e8e8e8;
  border-radius: 10px;
  font-size: 14px;
  background: white;
}

.time-separator {
  color: #999;
  font-size: 14px;
}

/* 智能分配页面 */
.smart-booking-header {
  background: white;
  border-radius: 16px;
  padding: 24px 20px;
  margin-bottom: 16px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
  text-align: center;
}

.smart-booking-header h2 {
  font-size: 20px;
  color: #333;
  margin-bottom: 8px;
}

.smart-booking-header p {
  font-size: 14px;
  color: #999;
}

.smart-booking-form {
  background: white;
  border-radius: 16px;
  padding: 20px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
}

.people-counter {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 20px;
  background: #f5f5f5;
  border-radius: 12px;
  padding: 12px 20px;
}

.people-counter button {
  width: 40px;
  height: 40px;
  border: none;
  border-radius: 50%;
  background: white;
  font-size: 20px;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  transition: all 0.2s;
}

.people-counter button:hover {
  background: #667eea;
  color: white;
}

.people-num {
  font-size: 32px;
  font-weight: 700;
  color: #333;
  min-width: 60px;
  text-align: center;
}

.btn-recommend {
  margin-top: 24px;
  width: 100%;
  padding: 16px;
  font-size: 16px;
}

/* 推荐结果 */
.recommend-result {
  background: white;
  border-radius: 16px;
  padding: 20px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
}

.recommend-header {
  text-align: center;
  margin: 20px 0;
}

.recommend-header h3 {
  font-size: 18px;
  color: #333;
  margin-bottom: 8px;
}

.recommend-header p {
  font-size: 14px;
  color: #999;
}

.recommend-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.recommend-card {
  display: flex;
  align-items: center;
  padding: 16px;
  border: 2px solid #f0f0f0;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;
  position: relative;
  overflow: hidden;
}

.recommend-card:hover {
  border-color: #667eea;
  background: #f8f8ff;
}

.recommend-rank {
  position: absolute;
  top: 0;
  right: 0;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  font-size: 11px;
  padding: 4px 10px;
  border-radius: 0 10px 0 10px;
}

.recommend-rank-2 {
  background: linear-gradient(135deg, #52c41a 0%, #237804 100%);
}

.recommend-content {
  display: flex;
  align-items: center;
  gap: 14px;
  flex: 1;
}

.recommend-icon {
  font-size: 32px;
}

.recommend-info {
  flex: 1;
}

.recommend-name {
  font-size: 16px;
  font-weight: 600;
  color: #333;
  margin-bottom: 4px;
}

.recommend-capacity {
  font-size: 13px;
  color: #999;
}

.recommend-arrow {
  font-size: 20px;
  color: #ccc;
}

.booking-form {
  background: white;
  border-radius: 16px;
  padding: 20px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
}

.theme-input {
  width: 100%;
  padding: 12px 14px;
  border: 1.5px solid #e8e8e8;
  border-radius: 10px;
  font-size: 14px;
}

.theme-input:focus {
  outline: none;
  border-color: #667eea;
}

/* 预约列表 */
.booking-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.booking-card {
  background: white;
  border-radius: 16px;
  padding: 18px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
}

.booking-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14px;
}

.booking-room {
  font-size: 16px;
  font-weight: 600;
  color: #1a1a1a;
}

.booking-status {
  padding: 4px 12px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 500;
}

.status-confirmed {
  background: #e6f4ff;
  color: #1890ff;
}

.status-completed {
  background: #f6ffed;
  color: #52c41a;
}

.status-cancelled {
  background: #f5f5f5;
  color: #999;
}

.booking-info {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 12px;
}

.booking-info-item {
  font-size: 14px;
  color: #666;
}

.cancel-btn {
  width: 100%;
  padding: 10px;
  border: none;
  border-radius: 10px;
  background: linear-gradient(135deg, #ff7875 0%, #ffa39e 100%);
  color: white;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
}

/* 空状态 */
.empty-state {
  text-align: center;
  padding: 80px 20px;
  color: #999;
}

.empty-icon {
  font-size: 64px;
  margin-bottom: 20px;
  opacity: 0.5;
}

.empty-state p {
  font-size: 15px;
}

/* 提示 */
.toast {
  position: fixed;
  top: 60px;
  left: 50%;
  transform: translateX(-50%);
  padding: 12px 28px;
  background: #333;
  color: white;
  border-radius: 24px;
  font-size: 14px;
  z-index: 1000;
  animation: fadeIn 0.3s ease;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateX(-50%) translateY(-10px); }
  to { opacity: 1; transform: translateX(-50%) translateY(0); }
}

/* 确认弹窗 */
.modal {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 20px;
}

.modal-content {
  background: white;
  border-radius: 20px;
  padding: 28px;
  max-width: 320px;
  width: 100%;
  text-align: center;
}

.modal-content h3 {
  font-size: 18px;
  color: #1a1a1a;
  margin-bottom: 10px;
}

.modal-content p {
  color: #666;
  font-size: 14px;
  margin-bottom: 24px;
}

.modal-btns {
  display: flex;
  gap: 12px;
}

.modal-btns button {
  flex: 1;
  padding: 12px;
  border: none;
  border-radius: 10px;
  font-size: 14px;
  cursor: pointer;
}

.btn-cancel {
  background: #f5f5f5;
  color: #666;
}

.btn-confirm {
  background: linear-gradient(135deg, #ff7875 0%, #ffa39e 100%);
  color: white;
}

/* 返回按钮 */
.back-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  background: white;
  border: none;
  border-radius: 12px;
  cursor: pointer;
  font-size: 14px;
  color: #333;
  margin-bottom: 16px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
}

/* 响应式 */
@media (max-width: 768px) {
  .calendar-header {
    flex-direction: column;
    gap: 12px;
  }
  
  .time-col-header,
  .time-col {
    width: 50px;
    font-size: 11px;
  }
  
  .room-col-header {
    width: 80px;
  }
  
  .slot-col {
    width: 80px;
  }
  
  .room-col-name {
    font-size: 10px;
  }
  
  .slot-text {
    font-size: 10px;
  }
}
</style>
