const express = require('express');
const cors = require('cors');
const config = require('./config');

// 导入路由
const authRoutes = require('./routes/auth');
const roomsRoutes = require('./routes/rooms');
const bookingsRoutes = require('./routes/bookings');
const userRoutes = require('./routes/user');
const enumsRoutes = require('./routes/enums');

const app = express();

// 中间件
app.use(cors({
  origin: config.server.corsOrigin,
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 请求日志
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
  next();
});

// 路由
app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomsRoutes);
app.use('/api/bookings', bookingsRoutes);
app.use('/api/user', userRoutes);
app.use('/api/enums', enumsRoutes);

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 404 处理
app.use((req, res) => {
  res.status(404).json({ error: '接口不存在' });
});

// 错误处理
app.use((err, req, res, next) => {
  console.error('服务器错误:', err);
  res.status(500).json({ error: '服务器内部错误' });
});

// 启动服务器
const PORT = config.server.port;
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════╗
║     飞书会议预约系统 - 后端服务已启动              ║
╠════════════════════════════════════════════════════╣
║  端口: http://localhost:${PORT}                      ║
║  环境: ${process.env.NODE_ENV || 'development'}                            ║
╚════════════════════════════════════════════════════╝
  `);
});

module.exports = app;
