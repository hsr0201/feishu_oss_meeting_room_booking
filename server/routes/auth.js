const express = require('express');
const jwt = require('jsonwebtoken');
const path = require('path');
const router = express.Router();
const pool = require(path.join(__dirname, '..', 'db'));
const config = require(path.join(__dirname, '..', 'config'));

/**
 * 飞书 OAuth 回调
 * POST /api/auth/feishu/callback
 * 
 * 本地开发模式下，使用模拟数据
 * 生产环境需要对接飞书 OAuth2.0
 */
router.post('/feishu/callback', async (req, res) => {
  try {
    const { code } = req.body;
    
    if (!code) {
      return res.status(400).json({ error: '缺少 code 参数' });
    }
    
    // 本地开发：模拟飞书返回的用户信息
    // 生产环境：使用 code 调用飞书 API 获取 unionId
    let unionId, name, avatar;
    
    if (process.env.NODE_ENV === 'production') {
      // TODO: 调用飞书 API 获取真实用户信息
      // const feishuUser = await getFeishuUserByCode(code);
      // unionId = feishuUser.union_id;
      // name = feishuUser.name;
      // avatar = feishuUser.avatar_url;
      throw new Error('生产环境需要配置飞书 OAuth');
    } else {
      // 本地开发模式：使用 code 作为 unionId 的一部分来模拟不同用户
      unionId = `dev_user_${code || 'default'}`;
      name = `测试用户${code || '1'}`;
      avatar = '';
    }
    
    // 查询用户是否已存在
    const [users] = await pool.execute(
      'SELECT * FROM users WHERE union_id = ?',
      [unionId]
    );
    
    if (users.length === 0) {
      // 新用户：返回需要注册
      return res.json({
        needRegister: true,
        unionId: unionId,
        name: name,
        avatar: avatar,
        message: '首次登录，请填写姓名'
      });
    }
    
    // 老用户：生成 token
    const user = users[0];
    const token = jwt.sign(
      { id: user.id, unionId: user.union_id, name: user.name },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );
    
    return res.json({
      needRegister: false,
      token: token,
      user: {
        id: user.id,
        name: user.name,
        avatar: user.avatar || '',
        department: user.department || '',
        createdAt: user.created_at
      }
    });
    
  } catch (err) {
    console.error('登录错误:', err);
    return res.status(500).json({ error: '服务器错误' });
  }
});

/**
 * 首次注册
 * POST /api/auth/register
 */
router.post('/register', async (req, res) => {
  try {
    const { unionId, name, avatar, department } = req.body;
    
    if (!unionId || !name) {
      return res.status(400).json({ error: '缺少必要参数' });
    }
    
    // 检查用户是否已存在
    const [existing] = await pool.execute(
      'SELECT id FROM users WHERE union_id = ?',
      [unionId]
    );
    
    if (existing.length > 0) {
      return res.status(400).json({ error: '用户已存在' });
    }
    
    // 创建新用户
    const [result] = await pool.execute(
      'INSERT INTO users (union_id, name, avatar, department) VALUES (?, ?, ?, ?)',
      [unionId, name, avatar || '', department || '']
    );
    
    const userId = result.insertId;
    
    // 生成 token
    const token = jwt.sign(
      { id: userId, unionId: unionId, name: name },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );
    
    return res.json({
      token: token,
      user: {
        id: userId,
        name: name,
        avatar: avatar || '',
        department: department || '',
        createdAt: new Date().toISOString()
      }
    });
    
  } catch (err) {
    console.error('注册错误:', err);
    return res.status(500).json({ error: '服务器错误' });
  }
});

module.exports = router;
