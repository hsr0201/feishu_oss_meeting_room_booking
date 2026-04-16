-- 会议室预约系统数据库表结构

-- 1. 用户表
CREATE TABLE IF NOT EXISTS users (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  union_id VARCHAR(64) NOT NULL UNIQUE COMMENT '飞书UnionID',
  name VARCHAR(50) NOT NULL COMMENT '用户姓名',
  avatar VARCHAR(255) DEFAULT '' COMMENT '头像URL',
  department VARCHAR(100) DEFAULT '' COMMENT '部门',
  is_admin BOOLEAN DEFAULT FALSE COMMENT '是否管理员',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 2. 会议室表
CREATE TABLE IF NOT EXISTS meeting_rooms (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(50) NOT NULL COMMENT '会议室名称',
  capacity INT NOT NULL COMMENT '最大容纳人数',
  floor INT DEFAULT 1 COMMENT '楼层',
  location VARCHAR(100) COMMENT '位置',
  devices JSON COMMENT '设备列表',
  status ENUM('active', 'inactive') DEFAULT 'active' COMMENT '状态',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 3. 预约表
CREATE TABLE IF NOT EXISTS bookings (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT NOT NULL COMMENT '用户ID',
  room_id BIGINT NOT NULL COMMENT '会议室ID',
  date DATE NOT NULL COMMENT '预约日期',
  time_slot VARCHAR(20) NOT NULL COMMENT '时间段，如 09:00-10:00',
  topic VARCHAR(200) COMMENT '会议主题',
  attendee_count INT DEFAULT 0 COMMENT '参会人数',
  status ENUM('confirmed', 'cancelled', 'completed') DEFAULT 'confirmed' COMMENT '状态',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (room_id) REFERENCES meeting_rooms(id)
);

-- 关键索引
CREATE INDEX idx_bookings_room_date ON bookings(room_id, date);
CREATE INDEX idx_bookings_user ON bookings(user_id);
