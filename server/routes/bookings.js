const express = require('express');
const path = require('path');
const router = express.Router();
const pool = require(path.join(__dirname, '..', 'db'));
const authMiddleware = require(path.join(__dirname, '..', 'middleware', 'auth'));

/**
 * 创建预约
 * POST /api/bookings
 */
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { roomId, date, timeSlot, topic, attendeeCount } = req.body;
    const userId = req.user.id;
    
    if (!roomId || !date || !timeSlot) {
      return res.status(400).json({ error: '缺少必要参数' });
    }
    
    // 检查会议室是否存在
    const [rooms] = await pool.execute(
      'SELECT id, name, capacity FROM meeting_rooms WHERE id = ? AND status = ?',
      [roomId, 'active']
    );
    
    if (rooms.length === 0) {
      return res.status(404).json({ error: '会议室不存在或已停用' });
    }
    
    // 检查容量
    if (attendeeCount && attendeeCount > rooms[0].capacity) {
      return res.status(400).json({ error: `参会人数超过会议室容量（${rooms[0].capacity}人）` });
    }
    
    // 检查时间冲突
    const [conflicts] = await pool.execute(
      `SELECT id FROM bookings 
       WHERE room_id = ? AND date = ? AND time_slot = ? AND status != 'cancelled'`,
      [roomId, date, timeSlot]
    );
    
    if (conflicts.length > 0) {
      return res.status(409).json({ error: '该时间段已被预约' });
    }
    
    // 创建预约
    const [result] = await pool.execute(
      `INSERT INTO bookings (user_id, room_id, date, time_slot, topic, attendee_count) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, roomId, date, timeSlot, topic || '', attendeeCount || 0]
    );
    
    return res.json({
      data: {
        id: result.insertId,
        roomId,
        roomName: rooms[0].name,
        date,
        timeSlot,
        topic,
        attendeeCount,
        status: 'confirmed',
        createdAt: new Date().toISOString()
      }
    });
    
  } catch (err) {
    console.error('创建预约错误:', err);
    return res.status(500).json({ error: '服务器错误' });
  }
});

/**
 * 获取我的预约
 * GET /api/bookings/my
 * query: ?status=upcoming&page=1&pageSize=10
 */
router.get('/my', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { status, page = 1, pageSize = 10 } = req.query;
    
    let whereClause = 'WHERE b.user_id = ?';
    const params = [userId];
    
    if (status === 'upcoming') {
      whereClause += ` AND b.date >= CURDATE() AND b.status = 'confirmed'`;
    } else if (status === 'past') {
      whereClause += ` AND (b.date < CURDATE() OR b.status != 'confirmed')`;
    } else if (status === 'cancelled') {
      whereClause += ` AND b.status = 'cancelled'`;
    }
    
    // 获取总数
    const [countResult] = await pool.execute(
      `SELECT COUNT(*) as total FROM bookings b ${whereClause}`,
      params
    );
    const total = countResult[0].total;
    
    // 分页参数
    const pageNum = parseInt(page) || 1;
    const sizeNum = parseInt(pageSize) || 10;
    const offset = (pageNum - 1) * sizeNum;
    const limit = sizeNum;
    
    // 查询预约列表（带 JOIN）
    const [bookings] = await pool.execute(
      `SELECT b.id, b.room_id, b.date, b.time_slot, b.topic, b.attendee_count, 
              b.status, b.created_at,
              r.name as room_name, r.capacity, r.floor, r.location
       FROM bookings b
       JOIN meeting_rooms r ON b.room_id = r.id
       ${whereClause}
       ORDER BY b.date DESC, b.time_slot DESC
       LIMIT ${limit} OFFSET ${offset}`,
      params
    );
    
    return res.json({
      data: bookings,
      pagination: {
        total,
        page: pageNum,
        pageSize: sizeNum,
        totalPages: Math.ceil(total / sizeNum)
      }
    });
  } catch (err) {
    return res.status(500).json({ error: err.message, stack: err.stack });
  }
});

/**
 * 获取指定日期的所有预约（用于日历视图显示忙碌状态）
 * GET /api/bookings/by-date?date=2024-01-15
 */
router.get('/by-date', authMiddleware, async (req, res) => {
  try {
    const { date } = req.query;
    
    if (!date) {
      return res.status(400).json({ error: '缺少日期参数' });
    }
    
    const [bookings] = await pool.execute(
      `SELECT b.id, b.user_id, b.room_id, b.date, b.time_slot, b.topic, b.status,
              r.name as room_name
       FROM bookings b
       JOIN meeting_rooms r ON b.room_id = r.id
       WHERE b.date = ? AND b.status != 'cancelled'
       ORDER BY b.time_slot`,
      [date]
    );
    
    return res.json({ data: bookings });
  } catch (err) {
    console.error('获取日期预约错误:', err);
    return res.status(500).json({ error: '服务器错误' });
  }
});

/**
 * 获取所有预约（管理员）- 必须放在 /:id 之前
 * GET /api/bookings/all
 * query: ?date=2024-01-15&roomId=1
 */
router.get('/all', authMiddleware, async (req, res) => {
  try {
    const { date, roomId } = req.query;
    
    let whereClause = 'WHERE 1=1';
    const params = [];
    
    if (date) {
      whereClause += ' AND b.date = ?';
      params.push(date);
    }
    if (roomId) {
      whereClause += ' AND b.room_id = ?';
      params.push(roomId);
    }
    
    const [bookings] = await pool.execute(
      `SELECT b.id, b.user_id, b.room_id, b.date, b.time_slot, b.topic, b.attendee_count,
              b.status, b.created_at,
              r.name as room_name, r.capacity, r.floor, r.location,
              u.name as user_name
       FROM bookings b
       JOIN meeting_rooms r ON b.room_id = r.id
       JOIN users u ON b.user_id = u.id
       ${whereClause}
       ORDER BY b.date DESC, b.time_slot DESC`,
      params
    );
    
    return res.json({ data: bookings });
  } catch (err) {
    console.error('获取全部预约错误:', err);
    return res.status(500).json({ error: '服务器错误' });
  }
});

/**
 * 取消预约
 * DELETE /api/bookings/:id
 */
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    // 检查预约是否存在且属于当前用户
    const [bookings] = await pool.execute(
      'SELECT id, user_id, status FROM bookings WHERE id = ?',
      [id]
    );
    
    if (bookings.length === 0) {
      return res.status(404).json({ error: '预约不存在' });
    }
    
    if (bookings[0].user_id !== userId) {
      return res.status(403).json({ error: '无权取消该预约' });
    }
    
    if (bookings[0].status === 'cancelled') {
      return res.status(400).json({ error: '预约已被取消' });
    }
    
    // 软删除：更新状态
    await pool.execute(
      'UPDATE bookings SET status = ? WHERE id = ?',
      ['cancelled', id]
    );
    
    return res.json({ message: '预约已取消' });
    
  } catch (err) {
    console.error('取消预约错误:', err);
    return res.status(500).json({ error: '服务器错误' });
  }
});

/**
 * 获取预约详情
 * GET /api/bookings/:id
 */
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    const [bookings] = await pool.execute(
      `SELECT b.id, b.room_id, b.date, b.time_slot, b.topic, b.attendee_count,
              b.status, b.created_at,
              r.name as room_name, r.capacity, r.floor, r.location, r.devices
       FROM bookings b
       JOIN meeting_rooms r ON b.room_id = r.id
       WHERE b.id = ?`,
      [id]
    );
    
    if (bookings.length === 0) {
      return res.status(404).json({ error: '预约不存在' });
    }
    
    // 检查权限（创建者或参与者）
    if (bookings[0].user_id !== userId) {
      return res.status(403).json({ error: '无权查看该预约' });
    }
    
    return res.json({ data: bookings[0] });
    
  } catch (err) {
    console.error('获取预约详情错误:', err);
    return res.status(500).json({ error: '服务器错误' });
  }
});

module.exports = router;
