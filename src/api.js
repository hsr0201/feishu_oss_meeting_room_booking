const BASE_URL = '/api'

const auth = {
  // 飞书登录回调
  feishuCallback: (code) => fetch(`${BASE_URL}/auth/feishu/callback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code })
  }).then(res => res.json()),

  // 首次注册
  register: (data) => fetch(`${BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(res => res.json())
}

const api = {
  getToken: () => localStorage.getItem('token'),
  
  setToken: (token) => localStorage.setItem('token', token),
  
  clearToken: () => localStorage.removeItem('token'),

  // 通用请求方法
  request: async (url, options = {}) => {
    const token = api.getToken()
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers
    }
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }
    
    const res = await fetch(url, { ...options, headers })
    const data = await res.json()
    
    if (!res.ok) {
      throw new Error(data.error || '请求失败')
    }
    return data
  },

  // 用户相关
  user: {
    me: () => api.request(`${BASE_URL}/user/me`),
    update: (data) => api.request(`${BASE_URL}/user/me`, {
      method: 'PUT',
      body: JSON.stringify(data)
    })
  },

  // 会议室相关
  rooms: {
    list: () => api.request(`${BASE_URL}/rooms`),
    get: (id) => api.request(`${BASE_URL}/rooms/${id}`),
    create: (data) => api.request(`${BASE_URL}/rooms`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),
    update: (id, data) => api.request(`${BASE_URL}/rooms/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
    delete: (id) => api.request(`${BASE_URL}/rooms/${id}`, {
      method: 'DELETE'
    }),
    availability: (id, date) => api.request(`${BASE_URL}/rooms/${id}/availability?date=${date}`),
    availabilityBatch: (roomIds, date) => api.request(`${BASE_URL}/rooms/availability/batch`, {
      method: 'POST',
      body: JSON.stringify({ roomIds, date })
    }),
    recommend: (data) => api.request(`${BASE_URL}/rooms/recommend`, {
      method: 'POST',
      body: JSON.stringify(data)
    })
  },

  // 预约相关
  bookings: {
    create: (data) => api.request(`${BASE_URL}/bookings`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),
    my: (params = {}) => {
      const query = new URLSearchParams(params).toString()
      return api.request(`${BASE_URL}/bookings/my${query ? '?' + query : ''}`)
    },
    get: (id) => api.request(`${BASE_URL}/bookings/${id}`),
    cancel: (id) => api.request(`${BASE_URL}/bookings/${id}`, {
      method: 'DELETE'
    }),
    // 管理员获取所有预约
    all: (params = {}) => {
      const query = new URLSearchParams(params).toString()
      return api.request(`${BASE_URL}/bookings/all${query ? '?' + query : ''}`)
    },
    // 获取指定日期的所有预约（用于日历视图显示忙碌状态）
    byDate: (date) => api.request(`${BASE_URL}/bookings/by-date?date=${date}`)
  },

  // 枚举相关
  enums: {
    devices: () => api.request(`${BASE_URL}/enums/devices`),
    timeSlots: () => api.request(`${BASE_URL}/enums/time-slots`),
    bookingStatus: () => api.request(`${BASE_URL}/enums/booking-status`)
  }
}

export { api, auth }
export default api
