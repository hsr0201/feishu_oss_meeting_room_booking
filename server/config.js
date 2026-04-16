module.exports = {
  // 数据库配置
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'root123',
    database: process.env.DB_NAME || 'feishu_meeting',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  },
  // JWT密钥
  jwt: {
    secret: process.env.JWT_SECRET || 'feishu-meeting-secret-key-2024',
    expiresIn: '7d'
  },
  // 服务器配置
  server: {
    port: process.env.PORT || 3001,
    corsOrigin: process.env.CORS_ORIGIN || '*'
  }
};
