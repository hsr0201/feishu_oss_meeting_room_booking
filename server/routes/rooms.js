const express = require('express');
const path = require('path');
const router = express.Router();
const pool = require(path.join(__dirname, '..', 'db'));
const authMiddleware = require(path.join(__dirname, '..', 'middleware', 'auth'));

/**
 * 获取会议室列表
 * GET /api/rooms
 */
router.get('/', authMiddleware, async (req, res) => {
  try {
    const [rooms] = await pool.execute(
      `SELECT id, name, capacity, floor, location, devices, status, created_at 
       FROM meeting_rooms WHERE status = 'active' ORDER BY floor, name`
    );
    
    return res.json({ data: rooms });
  } catch (err) {
    console.error('获取会议室列表错误:', err);
    return res.status(500).json({ error: '服务器错误' });
  }
});

/**
 * 获取单个会议室详情
 * GET /api/rooms/:id
 */
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    
    const [rooms] = await pool.execute(
      `SELECT id, name, capacity, floor, location, devices, status, created_at 
       FROM meeting_rooms WHERE id = ?`,
      [id]
    );
    
    if (rooms.length === 0) {
      return res.status(404).json({ error: '会议室不存在' });
    }
    
    return res.json({ data: rooms[0] });
  } catch (err) {
    console.error('获取会议室详情错误:', err);
    return res.status(500).json({ error: '服务器错误' });
  }
});

/**
 * 获取会议室可用性（日历视图）
 * GET /api/rooms/:id/availability?date=2024-01-15
 */
router.get('/:id/availability', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { date } = req.query;
    
    if (!date) {
      return res.status(400).json({ error: '缺少 date 参数' });
    }
    
    // 查询该会议室指定日期的预约
    const [bookings] = await pool.execute(
      `SELECT id, user_id, room_id, date, time_slot, status 
       FROM bookings 
       WHERE room_id = ? AND date = ? AND status != 'cancelled'
       ORDER BY time_slot`,
      [id, date]
    );
    
    // 已预约的时间段
    const bookedSlots = bookings.map(b => b.time_slot);
    
    return res.json({ data: { bookedSlots, bookings } });
  } catch (err) {
    console.error('获取可用性错误:', err);
    return res.status(500).json({ error: '服务器错误' });
  }
});

/**
 * 批量获取会议室可用性
 * POST /api/rooms/availability/batch
 * body: { roomIds: [1,2,3], date: '2024-01-15' }
 */
router.post('/availability/batch', authMiddleware, async (req, res) => {
  try {
    const { roomIds, date } = req.body;
    
    if (!roomIds || !date) {
      return res.status(400).json({ error: '缺少必要参数' });
    }
    
    const placeholders = roomIds.map(() => '?').join(',');
    const [bookings] = await pool.execute(
      `SELECT room_id, date, time_slot 
       FROM bookings 
       WHERE room_id IN (${placeholders}) AND date = ? AND status != 'cancelled'`,
      [...roomIds, date]
    );
    
    // 按会议室分组
    const availability = {};
    roomIds.forEach(roomId => {
      availability[roomId] = bookings
        .filter(b => b.room_id === roomId)
        .map(b => b.time_slot);
    });
    
    return res.json({ data: availability });
  } catch (err) {
    console.error('批量获取可用性错误:', err);
    return res.status(500).json({ error: '服务器错误' });
  }
});

/**
 * 创建会议室
 * POST /api/rooms
 */
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { name, capacity, floor, location, devices } = req.body;
    
    if (!name || !capacity) {
      return res.status(400).json({ error: '缺少必要参数' });
    }
    
    const [result] = await pool.execute(
      `INSERT INTO meeting_rooms (name, capacity, floor, location, devices, status) 
       VALUES (?, ?, ?, ?, ?, 'active')`,
      [name, capacity, floor || 1, location || '', JSON.stringify(devices || [])]
    );
    
    return res.json({
      data: {
        id: result.insertId,
        name,
        capacity,
        floor: floor || 1,
        location: location || '',
        devices: devices || [],
        status: 'active'
      }
    });
  } catch (err) {
    console.error('创建会议室错误:', err);
    return res.status(500).json({ error: '服务器错误' });
  }
});

/**
 * 更新会议室
 * PUT /api/rooms/:id
 */
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, capacity, floor, location, devices, status } = req.body;
    
    // 检查会议室是否存在
    const [rooms] = await pool.execute(
      'SELECT id FROM meeting_rooms WHERE id = ?',
      [id]
    );
    
    if (rooms.length === 0) {
      return res.status(404).json({ error: '会议室不存在' });
    }
    
    // 更新字段
    const updates = [];
    const params = [];
    
    if (name !== undefined) { updates.push('name = ?'); params.push(name); }
    if (capacity !== undefined) { updates.push('capacity = ?'); params.push(capacity); }
    if (floor !== undefined) { updates.push('floor = ?'); params.push(floor); }
    if (location !== undefined) { updates.push('location = ?'); params.push(location); }
    if (devices !== undefined) { updates.push('devices = ?'); params.push(JSON.stringify(devices)); }
    if (status !== undefined) { updates.push('status = ?'); params.push(status); }
    
    if (updates.length === 0) {
      return res.status(400).json({ error: '没有需要更新的字段' });
    }
    
    params.push(id);
    
    await pool.execute(
      `UPDATE meeting_rooms SET ${updates.join(', ')} WHERE id = ?`,
      params
    );
    
    return res.json({ message: '更新成功' });
  } catch (err) {
    console.error('更新会议室错误:', err);
    return res.status(500).json({ error: '服务器错误' });
  }
});

/**
 * 删除会议室（软删除）
 * DELETE /api/rooms/:id
 */
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    
    const [rooms] = await pool.execute(
      'SELECT id FROM meeting_rooms WHERE id = ?',
      [id]
    );
    
    if (rooms.length === 0) {
      return res.status(404).json({ error: '会议室不存在' });
    }
    
    // 软删除：更新状态
    await pool.execute(
      'UPDATE meeting_rooms SET status = ? WHERE id = ?',
      ['inactive', id]
    );
    
    return res.json({ message: '删除成功' });
  } catch (err) {
    console.error('删除会议室错误:', err);
    return res.status(500).json({ error: '服务器错误' });
  }
});

/**
 * 智能推荐会议室
 * POST /api/rooms/recommend
 * body: { date: '2024-01-15', timeSlot: '09:00-10:00', peopleCount: 5 }
 */
router.post('/recommend', authMiddleware, async (req, res) => {
  try {
    const { date, timeSlot, peopleCount } = req.body;
    
    if (!date || !timeSlot) {
      return res.status(400).json({ error: '缺少必要参数' });
    }
    
    // 查询符合条件的会议室
    const capacity = peopleCount || 1;
    const [rooms] = await pool.execute(
      `SELECT id, name, capacity, floor, location, devices 
       FROM meeting_rooms 
       WHERE status = 'active' AND capacity >= ?
       ORDER BY capacity ASC`,
      [capacity]
    );
    
    // 查询该时间段已被预约的会议室
    const roomIds = rooms.map(r => r.id);
    if (roomIds.length === 0) {
      return res.json({ data: [] });
    }
    
    const placeholders = roomIds.map(() => '?').join(',');
    const [bookings] = await pool.execute(
      `SELECT room_id FROM bookings 
       WHERE room_id IN (${placeholders}) AND date = ? AND time_slot = ? AND status != 'cancelled'`,
      [...roomIds, date, timeSlot]
    );
    
    const bookedRoomIds = new Set(bookings.map(b => b.room_id));
    const availableRooms = rooms.filter(r => !bookedRoomIds.has(r.id));
    
    return res.json({ data: availableRooms });
  } catch (err) {
    console.error('推荐会议室错误:', err);
    return res.status(500).json({ error: '服务器错误' });
  }
});

module.exports = router;
