const express = require('express');
const path = require('path');
const router = express.Router();
const pool = require(path.join(__dirname, '..', 'db'));
const authMiddleware = require(path.join(__dirname, '..', 'middleware', 'auth'));

/**
 * 获取当前用户信息
 * GET /api/user/me
 */
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    
    const [users] = await pool.execute(
      'SELECT id, name, avatar, department, created_at FROM users WHERE id = ?',
      [userId]
    );
    
    if (users.length === 0) {
      return res.status(404).json({ error: '用户不存在' });
    }
    
    return res.json({ data: users[0] });
  } catch (err) {
    console.error('获取用户信息错误:', err);
    return res.status(500).json({ error: '服务器错误' });
  }
});

/**
 * 更新用户信息
 * PUT /api/user/me
 */
router.put('/me', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { name, avatar, department } = req.body;
    
    const updates = [];
    const params = [];
    
    if (name !== undefined) {
      updates.push('name = ?');
      params.push(name);
    }
    if (avatar !== undefined) {
      updates.push('avatar = ?');
      params.push(avatar);
    }
    if (department !== undefined) {
      updates.push('department = ?');
      params.push(department);
    }
    
    if (updates.length === 0) {
      return res.status(400).json({ error: '没有需要更新的字段' });
    }
    
    params.push(userId);
    
    await pool.execute(
      `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
      params
    );
    
    return res.json({ message: '更新成功' });
  } catch (err) {
    console.error('更新用户信息错误:', err);
    return res.status(500).json({ error: '服务器错误' });
  }
});

module.exports = router;
