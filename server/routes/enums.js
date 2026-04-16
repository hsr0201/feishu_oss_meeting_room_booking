const express = require('express');
const path = require('path');
const router = express.Router();
const authMiddleware = require(path.join(__dirname, '..', 'middleware', 'auth'));

// 所有枚举接口都需要登录
router.use(authMiddleware);

/**
 * 获取设备枚举
 * GET /api/enums/devices
 */
router.get('/devices', (req, res) => {
  res.json({
    data: [
      { value: 'projector', label: '投影仪' },
      { value: 'whiteboard', label: '白板' },
      { value: 'video_conference', label: '视频会议' },
      { value: 'tv', label: '电视' },
      { value: 'air_conditioner', label: '空调' },
      { value: 'recording', label: '录播设备' },
      { value: 'phone', label: '电话' }
    ]
  });
});

/**
 * 获取时间段枚举
 * GET /api/enums/time-slots
 */
router.get('/time-slots', (req, res) => {
  const timeSlots = [];
  for (let hour = 8; hour <= 20; hour++) {
    const start = `${hour.toString().padStart(2, '0')}:00`;
    const end = `${(hour + 1).toString().padStart(2, '0')}:00`;
    timeSlots.push({
      value: `${start}-${end}`,
      label: `${start}-${end}`
    });
  }
  
  res.json({ data: timeSlots });
});

/**
 * 获取预约状态枚举
 * GET /api/enums/booking-status
 */
router.get('/booking-status', (req, res) => {
  res.json({
    data: [
      { value: 'confirmed', label: '已确认' },
      { value: 'cancelled', label: '已取消' },
      { value: 'completed', label: '已完成' }
    ]
  });
});

module.exports = router;
