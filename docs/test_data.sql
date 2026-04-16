-- 测试数据

-- 用户数据
INSERT INTO users (union_id, name, avatar, department, is_admin, created_at) VALUES
('test_union_001', '张三', '', '技术部', FALSE, NOW()),
('test_union_002', '李四', '', '产品部', FALSE, NOW()),
('test_union_003', '王五', '', '行政部', TRUE, NOW()),
('test_union_004', '赵六', '', '市场部', FALSE, NOW());

-- 会议室数据
INSERT INTO meeting_rooms (name, capacity, floor, location, devices, status, created_at) VALUES
('豆包会议室', 8, 3, '3楼301室', '["投影仪", "白板"]', 'active', NOW()),
('Kimi会议室', 6, 3, '3楼302室', '["电视", "视频会议"]', 'active', NOW()),
('ChatGPT会议室', 10, 3, '3楼303室', '["投影仪", "白板", "音响"]', 'active', NOW()),
('Midjourney会议室', 4, 3, '3楼304室', '["电视"]', 'active', NOW()),
('Claude会议室', 12, 4, '4楼401室', '["投影仪", "视频会议", "麦克风"]', 'active', NOW()),
('Gemini会议室', 8, 4, '4楼402室', '["投影仪", "白板", "空调"]', 'active', NOW()),
('Copilot会议室', 6, 4, '4楼403室', '["电视", "白板"]', 'active', NOW()),
('StableDiffusion会议室', 4, 4, '4楼404室', '["投影仪"]', 'active', NOW()),
('Llama会议室', 8, 5, '5楼501室', '["视频会议", "麦克风", "音响"]', 'active', NOW()),
('Grok会议室', 10, 5, '5楼502室', '["投影仪", "白板", "视频会议"]', 'active', NOW());

-- 预约数据（今天及未来7天）
INSERT INTO bookings (user_id, room_id, date, time_slot, topic, attendee_count, status, created_at) VALUES
(1, 1, CURDATE(), '09:00-10:00', '产品评审会', 5, 'confirmed', NOW()),
(2, 3, CURDATE(), '14:00-16:00', '技术方案讨论', 8, 'confirmed', NOW()),
(1, 5, DATE_ADD(CURDATE(), INTERVAL 1 DAY), '10:00-12:00', '周会', 10, 'confirmed', NOW()),
(3, 2, CURDATE(), '15:00-17:00', '客户沟通', 4, 'confirmed', NOW()),
(4, 7, DATE_ADD(CURDATE(), INTERVAL 2 DAY), '09:00-11:00', '培训', 6, 'confirmed', NOW()),
(2, 9, DATE_ADD(CURDATE(), INTERVAL 3 DAY), '14:00-15:00', '一对一', 2, 'confirmed', NOW()),
(1, 4, CURDATE(), '11:00-12:00', '快速会议', 3, 'confirmed', NOW());
