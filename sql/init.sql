-- ============================================
-- 高校教学档案管理系统 建表SQL（完整版）
-- 数据库：uni_archive_sys
-- 说明：
--   1. 覆盖前端全部业务实体，避免后续联调反复改表
--   2. 不建物理外键，仅建索引；业务逻辑在后端校验，便于课程项目导入与维护
--   3. 时间字段统一 DATETIME；JSON 类字段用 TEXT 存储（兼容 MySQL 5.7 / 8.0）
--   4. 初始密码统一为 123456，后端 verifyPassword 同时兼容明文与 sha256 存储
-- ============================================

CREATE DATABASE IF NOT EXISTS uni_archive_sys DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE uni_archive_sys;

SET FOREIGN_KEY_CHECKS = 0;

-- ==================== 一、身份与权限 ====================

DROP TABLE IF EXISTS `user`;
CREATE TABLE `user` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `username` VARCHAR(30) NOT NULL COMMENT '登录账号（admin / teacher / 学号）',
  `password` VARCHAR(64) NOT NULL COMMENT '密码（明文123456或sha256哈希）',
  `real_name` VARCHAR(50) DEFAULT '' COMMENT '真实姓名（学生对应 owner，教师对应 teacherName）',
  `role` VARCHAR(20) NOT NULL DEFAULT 'user' COMMENT '角色：admin / teacher / user',
  `student_no` VARCHAR(30) DEFAULT '' COMMENT '学号（role=user）',
  `gender` VARCHAR(10) DEFAULT '' COMMENT '性别',
  `department` VARCHAR(50) DEFAULT '' COMMENT '学院',
  `major` VARCHAR(60) DEFAULT '' COMMENT '专业',
  `class_name` VARCHAR(50) DEFAULT '' COMMENT '班级（role=user）',
  `teacher_no` VARCHAR(30) DEFAULT '' COMMENT '工号（role=teacher）',
  `title` VARCHAR(30) DEFAULT '' COMMENT '职称（role=teacher）',
  `taught_classes` TEXT COMMENT '任教班级 JSON 数组（role=teacher）',
  `phone` VARCHAR(20) DEFAULT '' COMMENT '手机号',
  `email` VARCHAR(60) DEFAULT '' COMMENT '邮箱',
  `status` VARCHAR(20) NOT NULL DEFAULT 'enabled' COMMENT '状态：enabled / disabled',
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_username` (`username`),
  KEY `idx_user_role` (`role`),
  KEY `idx_user_student_no` (`student_no`),
  KEY `idx_user_class` (`class_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户表（三角色统一）';

DROP TABLE IF EXISTS `sys_role`;
CREATE TABLE `sys_role` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `name` VARCHAR(50) NOT NULL COMMENT '角色名称',
  `code` VARCHAR(50) NOT NULL COMMENT '角色编码',
  `desc` VARCHAR(200) DEFAULT '' COMMENT '描述',
  `user_count` INT NOT NULL DEFAULT 0 COMMENT '用户数',
  `enabled` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否启用',
  `perm_keys` TEXT COMMENT '权限键 JSON 数组',
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_role_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='系统角色表';

DROP TABLE IF EXISTS `sys_config`;
CREATE TABLE `sys_config` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `tab` VARCHAR(20) NOT NULL COMMENT '配置页签：basic / biz',
  `config_key` VARCHAR(60) NOT NULL COMMENT '配置键',
  `config_value` VARCHAR(255) DEFAULT '' COMMENT '配置值',
  `remark` VARCHAR(200) DEFAULT '' COMMENT '说明',
  `update_time` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_config` (`tab`, `config_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='系统配置表';

DROP TABLE IF EXISTS `sys_dict`;
CREATE TABLE `sys_dict` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `type` VARCHAR(40) NOT NULL COMMENT '字典类型：secret / retention / archive_status / approve_status / archive_type / borrow_purpose',
  `label` VARCHAR(60) NOT NULL COMMENT '显示名',
  `value` VARCHAR(60) NOT NULL COMMENT '值',
  `code` VARCHAR(60) NOT NULL COMMENT '编码',
  `sort` INT NOT NULL DEFAULT 0 COMMENT '排序',
  `enabled` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否启用',
  `remark` VARCHAR(200) DEFAULT '' COMMENT '备注',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_dict_code` (`type`, `code`),
  KEY `idx_dict_type` (`type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='数据字典表';

DROP TABLE IF EXISTS `backup_record`;
CREATE TABLE `backup_record` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `name` VARCHAR(100) NOT NULL COMMENT '备份文件名',
  `size` VARCHAR(30) DEFAULT '' COMMENT '大小',
  `type` VARCHAR(20) DEFAULT 'auto' COMMENT '类型：auto / manual',
  `creator` VARCHAR(30) DEFAULT '' COMMENT '创建人',
  `status` VARCHAR(20) DEFAULT 'success' COMMENT '状态：success / failed / expired',
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '备份时间',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='数据备份记录表';

DROP TABLE IF EXISTS `login_log`;
CREATE TABLE `login_log` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `user_no` VARCHAR(30) NOT NULL COMMENT '登录账号',
  `role` VARCHAR(20) DEFAULT '' COMMENT '角色',
  `device` VARCHAR(100) DEFAULT '' COMMENT '设备',
  `ip` VARCHAR(50) DEFAULT '' COMMENT 'IP',
  `status` VARCHAR(20) DEFAULT '成功' COMMENT '结果：成功 / 失败',
  `login_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '登录时间',
  PRIMARY KEY (`id`),
  KEY `idx_login_user` (`user_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='登录日志表';

DROP TABLE IF EXISTS `operation_log`;
CREATE TABLE `operation_log` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `user_name` VARCHAR(30) DEFAULT '' COMMENT '操作人账号',
  `role` VARCHAR(20) DEFAULT '' COMMENT '操作人角色',
  `type` VARCHAR(40) DEFAULT '' COMMENT '操作类型：登录/退出/新增档案/编辑档案/删除档案/还原档案/彻底删除/批量操作/借阅审批/查看档案',
  `content` VARCHAR(500) DEFAULT '' COMMENT '操作内容',
  `ip` VARCHAR(50) DEFAULT '' COMMENT 'IP',
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '操作时间',
  PRIMARY KEY (`id`),
  KEY `idx_oplog_time` (`create_time`),
  KEY `idx_oplog_user` (`user_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='操作日志表';

-- ==================== 二、档案主流程 ====================

DROP TABLE IF EXISTS `archive`;
CREATE TABLE `archive` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `archive_no` VARCHAR(40) NOT NULL COMMENT '档案编号（DA2026001）',
  `archive_name` VARCHAR(100) NOT NULL COMMENT '档案名称',
  `archive_type` VARCHAR(40) NOT NULL COMMENT '档案类型：学籍档案/成绩档案/奖惩档案/党团档案/体检档案',
  `owner` VARCHAR(50) NOT NULL COMMENT '归属人姓名',
  `student_no` VARCHAR(30) NOT NULL COMMENT '归属学号（行级权限依据）',
  `gender` VARCHAR(10) DEFAULT '' COMMENT '性别',
  `department` VARCHAR(50) DEFAULT '' COMMENT '学院',
  `major` VARCHAR(60) DEFAULT '' COMMENT '专业',
  `class_name` VARCHAR(50) DEFAULT '' COMMENT '班级（教师可见范围依据）',
  `secret_level` VARCHAR(20) DEFAULT '内部' COMMENT '密级：公开/内部/秘密/机密',
  `retention` VARCHAR(20) DEFAULT '永久' COMMENT '保管期限：永久/30年/10年',
  `open_flag` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否开放（学生查询过滤）',
  `status` VARCHAR(20) NOT NULL DEFAULT '已归档' COMMENT '状态：已归档/待审核/借出中',
  `create_user` VARCHAR(30) DEFAULT '' COMMENT '创建人账号',
  `remark` VARCHAR(500) DEFAULT '' COMMENT '备注',
  `file_url` VARCHAR(255) DEFAULT '' COMMENT '附件地址',
  `warehouse_key` VARCHAR(40) DEFAULT '' COMMENT '库房位置 key',
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `update_time` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_archive_no` (`archive_no`),
  KEY `idx_archive_student` (`student_no`),
  KEY `idx_archive_class` (`class_name`),
  KEY `idx_archive_type` (`archive_type`),
  KEY `idx_archive_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='教学档案表';

DROP TABLE IF EXISTS `recycle_bin`;
CREATE TABLE `recycle_bin` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `archive_id` INT NOT NULL COMMENT '原档案 id',
  `archive_no` VARCHAR(40) NOT NULL COMMENT '档案编号',
  `archive_snapshot` TEXT COMMENT '档案完整快照 JSON（用于还原）',
  `deleted_by` VARCHAR(30) DEFAULT '' COMMENT '删除人',
  `deleted_at` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '删除时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_recycle_archive` (`archive_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='档案回收站表';

DROP TABLE IF EXISTS `borrow`;
CREATE TABLE `borrow` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `no` VARCHAR(40) NOT NULL COMMENT '借阅单号（JY-2026-00001）',
  `archive_no` VARCHAR(40) NOT NULL COMMENT '档案编号',
  `archive_name` VARCHAR(100) DEFAULT '' COMMENT '档案名称',
  `archive_type` VARCHAR(40) DEFAULT '' COMMENT '档案类型',
  `applicant` VARCHAR(30) NOT NULL COMMENT '申请人账号（学号）',
  `applicant_name` VARCHAR(50) DEFAULT '' COMMENT '申请人姓名',
  `class_name` VARCHAR(50) DEFAULT '' COMMENT '班级',
  `reason` VARCHAR(500) DEFAULT '' COMMENT '借阅事由',
  `purpose` VARCHAR(30) DEFAULT '' COMMENT '用途分类',
  `apply_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '申请时间',
  `approve_time` DATETIME DEFAULT NULL COMMENT '审批时间',
  `due_time` DATETIME DEFAULT NULL COMMENT '应还时间',
  `return_time` DATETIME DEFAULT NULL COMMENT '实际归还时间',
  `status` VARCHAR(20) NOT NULL DEFAULT '待审批' COMMENT '状态：待审批/借出中/已归还/已驳回（组件另有 pending/passed/overdue，由后端统一映射）',
  `opinion` VARCHAR(500) DEFAULT '' COMMENT '审批意见',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_borrow_no` (`no`),
  KEY `idx_borrow_applicant` (`applicant`),
  KEY `idx_borrow_status` (`status`),
  KEY `idx_borrow_archive` (`archive_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='档案借阅表';

DROP TABLE IF EXISTS `favorite`;
CREATE TABLE `favorite` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `user_no` VARCHAR(30) NOT NULL COMMENT '收藏人账号',
  `archive_no` VARCHAR(40) NOT NULL COMMENT '档案编号',
  `favorite_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '收藏时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_favorite` (`user_no`, `archive_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='档案收藏表';

DROP TABLE IF EXISTS `alert`;
CREATE TABLE `alert` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `alert_key` VARCHAR(80) NOT NULL COMMENT '预警业务键（如 borrow-overdue-1）',
  `archive_no` VARCHAR(40) DEFAULT '' COMMENT '关联档案编号',
  `archive_name` VARCHAR(100) DEFAULT '' COMMENT '档案名称',
  `type` VARCHAR(40) DEFAULT '' COMMENT '类型：借阅超期/即将到期/待审核超期/长期未归档',
  `level` VARCHAR(10) DEFAULT '中' COMMENT '级别：高/中/低',
  `content` VARCHAR(500) DEFAULT '' COMMENT '预警内容',
  `source` VARCHAR(30) DEFAULT '' COMMENT '来源：borrow / archive',
  `handled` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否已处置',
  `alert_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '产生时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_alert_key` (`alert_key`),
  KEY `idx_alert_level` (`level`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='预警中心表';

DROP TABLE IF EXISTS `notice`;
CREATE TABLE `notice` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `type` VARCHAR(30) DEFAULT '系统公告' COMMENT '类型：审核提醒/借阅审批/系统公告',
  `title` VARCHAR(100) NOT NULL COMMENT '标题',
  `content` VARCHAR(1000) DEFAULT '' COMMENT '内容',
  `publisher` VARCHAR(30) DEFAULT '' COMMENT '发布人',
  `is_top` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否置顶',
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '发布时间',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='公告通知表';

DROP TABLE IF EXISTS `notice_read`;
CREATE TABLE `notice_read` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `notice_id` INT NOT NULL COMMENT '公告 id',
  `user_no` VARCHAR(30) NOT NULL COMMENT '阅读人账号',
  `read_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '阅读时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_notice_read` (`notice_id`, `user_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='公告已读表';

DROP TABLE IF EXISTS `message`;
CREATE TABLE `message` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `msg_key` VARCHAR(60) NOT NULL COMMENT '消息业务键（TM-001）',
  `category` VARCHAR(30) DEFAULT 'notice' COMMENT '分类：feedback/approval/notice/todo/remind/overdue/appeal/material/borrow',
  `title` VARCHAR(100) NOT NULL COMMENT '标题',
  `content` VARCHAR(1000) DEFAULT '' COMMENT '内容',
  `owner` VARCHAR(50) DEFAULT '' COMMENT '接收人姓名；all 表示全员公告',
  `student_no` VARCHAR(30) DEFAULT '' COMMENT '接收学号（行级过滤）',
  `class_name` VARCHAR(50) DEFAULT '' COMMENT '接收班级（教师可见范围）',
  `important` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否重要',
  `is_read` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否已读',
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_msg_key` (`msg_key`),
  KEY `idx_msg_student` (`student_no`),
  KEY `idx_msg_read` (`is_read`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='站内消息表';

-- ==================== 三、档案编目 ====================

DROP TABLE IF EXISTS `category`;
CREATE TABLE `category` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `parent_id` INT NOT NULL DEFAULT 0 COMMENT '父节点 id，0 为根',
  `name` VARCHAR(60) NOT NULL COMMENT '分类名称',
  `code` VARCHAR(40) NOT NULL COMMENT '分类编码',
  `archive_type` VARCHAR(40) DEFAULT '' COMMENT '对应档案类型',
  `retention` VARCHAR(20) DEFAULT '' COMMENT '保管期限',
  `secret_level` VARCHAR(20) DEFAULT '' COMMENT '密级',
  `enabled` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否启用',
  `description` VARCHAR(300) DEFAULT '' COMMENT '描述',
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_category_code` (`code`),
  KEY `idx_category_parent` (`parent_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='档案分类树表';

DROP TABLE IF EXISTS `number_rule`;
CREATE TABLE `number_rule` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `name` VARCHAR(60) NOT NULL COMMENT '规则名称',
  `code` VARCHAR(40) NOT NULL COMMENT '规则编码',
  `segments` VARCHAR(255) DEFAULT '' COMMENT '编号段（用 - 连接的 JSON 或字符串）',
  `example` VARCHAR(100) DEFAULT '' COMMENT '示例编号',
  `enabled` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否启用',
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_rule_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='档案编号规则表';

DROP TABLE IF EXISTS `volume_file`;
DROP TABLE IF EXISTS `volume`;
CREATE TABLE `volume` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `no` VARCHAR(40) NOT NULL COMMENT '案卷号',
  `name` VARCHAR(100) NOT NULL COMMENT '案卷名称',
  `category` VARCHAR(60) DEFAULT '' COMMENT '分类',
  `department` VARCHAR(50) DEFAULT '' COMMENT '部门',
  `creator` VARCHAR(30) DEFAULT '' COMMENT '创建人',
  `file_count` INT NOT NULL DEFAULT 0 COMMENT '文件数',
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_volume_no` (`no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='案卷表';

CREATE TABLE `volume_file` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `volume_id` INT NOT NULL COMMENT '案卷 id',
  `title` VARCHAR(120) NOT NULL COMMENT '文件标题',
  `file_date` VARCHAR(30) DEFAULT '' COMMENT '文件日期',
  `pages` INT NOT NULL DEFAULT 0 COMMENT '页数',
  PRIMARY KEY (`id`),
  KEY `idx_volume_file` (`volume_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='案卷内文件表';

-- ==================== 四、库房与销毁 ====================

DROP TABLE IF EXISTS `warehouse`;
CREATE TABLE `warehouse` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `parent_id` INT NOT NULL DEFAULT 0 COMMENT '父节点 id，0 为根',
  `node_key` VARCHAR(40) NOT NULL COMMENT '节点 key（如 A-01-02）',
  `name` VARCHAR(80) NOT NULL COMMENT '节点名称',
  `count` INT NOT NULL DEFAULT 0 COMMENT '存放档案数',
  `sort` INT NOT NULL DEFAULT 0 COMMENT '排序',
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_warehouse_key` (`node_key`),
  KEY `idx_warehouse_parent` (`parent_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='库房架构树表';

DROP TABLE IF EXISTS `stock_record`;
CREATE TABLE `stock_record` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `record_no` VARCHAR(40) NOT NULL COMMENT '记录单号（RK-2026-00001）',
  `kind` VARCHAR(10) NOT NULL COMMENT '类型：in 入库 / out 出库',
  `archive_no` VARCHAR(40) DEFAULT '' COMMENT '档案编号',
  `archive_name` VARCHAR(100) DEFAULT '' COMMENT '档案名称',
  `type` VARCHAR(40) DEFAULT '' COMMENT '档案类型',
  `location` VARCHAR(80) DEFAULT '' COMMENT '库位',
  `operator` VARCHAR(30) DEFAULT '' COMMENT '操作人',
  `remark` VARCHAR(300) DEFAULT '' COMMENT '备注',
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '操作时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_stock_no` (`record_no`),
  KEY `idx_stock_kind` (`kind`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='出入库记录表';

DROP TABLE IF EXISTS `stock_check`;
CREATE TABLE `stock_check` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `check_no` VARCHAR(40) NOT NULL COMMENT '盘点单号',
  `check_type` VARCHAR(20) DEFAULT '人工盘点' COMMENT '类型：自动盘点 / 人工盘点',
  `warehouse` VARCHAR(80) DEFAULT '' COMMENT '库房',
  `system_count` INT NOT NULL DEFAULT 0 COMMENT '系统数量',
  `actual_count` INT NOT NULL DEFAULT 0 COMMENT '实盘数量',
  `diff_count` INT NOT NULL DEFAULT 0 COMMENT '差异数量',
  `result` VARCHAR(20) DEFAULT '一致' COMMENT '结果：一致 / 有差异',
  `operator` VARCHAR(30) DEFAULT '' COMMENT '盘点人',
  `check_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '盘点时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_check_no` (`check_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='库存盘点表';

DROP TABLE IF EXISTS `destroy_apply`;
CREATE TABLE `destroy_apply` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `no` VARCHAR(40) NOT NULL COMMENT '销毁单号',
  `archive_no` VARCHAR(40) DEFAULT '' COMMENT '档案编号',
  `name` VARCHAR(100) DEFAULT '' COMMENT '档案名称',
  `type` VARCHAR(40) DEFAULT '' COMMENT '档案类型',
  `department` VARCHAR(50) DEFAULT '' COMMENT '部门',
  `secret_level` VARCHAR(20) DEFAULT '' COMMENT '密级',
  `retention` VARCHAR(20) DEFAULT '' COMMENT '保管期限',
  `expire_date` VARCHAR(20) DEFAULT '' COMMENT '到期日期',
  `status` VARCHAR(20) DEFAULT '即将到期' COMMENT '状态：已到期 / 即将到期 / 销毁中 / 已销毁',
  `applicant` VARCHAR(30) DEFAULT '' COMMENT '申请人',
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_destroy_no` (`no`),
  KEY `idx_destroy_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='档案销毁表';

-- ==================== 五、学生与教师业务 ====================

DROP TABLE IF EXISTS `material`;
CREATE TABLE `material` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `no` VARCHAR(40) NOT NULL COMMENT '材料单号（CL…）',
  `student_no` VARCHAR(30) NOT NULL COMMENT '学生学号',
  `owner` VARCHAR(50) DEFAULT '' COMMENT '学生姓名',
  `class_name` VARCHAR(50) DEFAULT '' COMMENT '班级',
  `type` VARCHAR(40) NOT NULL COMMENT '类型：竞赛证书/实践报告/志愿证明/实习证明',
  `name` VARCHAR(120) DEFAULT '' COMMENT '材料名称',
  `file_name` VARCHAR(255) DEFAULT '' COMMENT '文件名',
  `preview_url` VARCHAR(255) DEFAULT '' COMMENT '预览地址',
  `note` VARCHAR(500) DEFAULT '' COMMENT '说明',
  `status` VARCHAR(20) NOT NULL DEFAULT '待审核' COMMENT '状态：待审核/通过/驳回',
  `reject_reason` VARCHAR(500) DEFAULT '' COMMENT '驳回理由',
  `reviewer` VARCHAR(30) DEFAULT '' COMMENT '审核人',
  `submit_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '提交时间',
  `reviewed_time` DATETIME DEFAULT NULL COMMENT '审核时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_material_no` (`no`),
  KEY `idx_material_student` (`student_no`),
  KEY `idx_material_status` (`status`),
  KEY `idx_material_class` (`class_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='学生补充材料表';

DROP TABLE IF EXISTS `material_draft`;
CREATE TABLE `material_draft` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `draft_key` VARCHAR(60) NOT NULL COMMENT '草稿业务键',
  `student_no` VARCHAR(30) NOT NULL COMMENT '学生学号',
  `type` VARCHAR(40) DEFAULT '' COMMENT '类型',
  `name` VARCHAR(120) DEFAULT '' COMMENT '名称',
  `file_name` VARCHAR(255) DEFAULT '' COMMENT '文件名',
  `preview_url` VARCHAR(255) DEFAULT '' COMMENT '预览地址',
  `note` VARCHAR(500) DEFAULT '' COMMENT '说明',
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '保存时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_draft_key` (`draft_key`),
  KEY `idx_draft_student` (`student_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='材料草稿表';

DROP TABLE IF EXISTS `application`;
CREATE TABLE `application` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `no` VARCHAR(40) NOT NULL COMMENT '申请单号（SQ…）',
  `student_no` VARCHAR(30) NOT NULL COMMENT '学生学号',
  `owner` VARCHAR(50) DEFAULT '' COMMENT '学生姓名',
  `class_name` VARCHAR(50) DEFAULT '' COMMENT '班级',
  `type` VARCHAR(40) NOT NULL COMMENT '类型：档案查阅/档案导出/在校证明/档案借阅/档案转出',
  `archive_name` VARCHAR(120) DEFAULT '' COMMENT '关联档案名称',
  `reason` VARCHAR(500) DEFAULT '' COMMENT '申请事由',
  `status` VARCHAR(20) NOT NULL DEFAULT '待审核' COMMENT '状态：待审核/审核中/通过/驳回/已办结',
  `remark` VARCHAR(500) DEFAULT '' COMMENT '审核意见',
  `attachments` TEXT COMMENT '附件 JSON 数组 [{name,previewUrl}]',
  `reviewer` VARCHAR(30) DEFAULT '' COMMENT '审核人',
  `submit_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '提交时间',
  `reviewed_time` DATETIME DEFAULT NULL COMMENT '审核时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_application_no` (`no`),
  KEY `idx_app_student` (`student_no`),
  KEY `idx_app_status` (`status`),
  KEY `idx_app_class` (`class_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='档案申请表';

DROP TABLE IF EXISTS `appeal`;
CREATE TABLE `appeal` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `no` VARCHAR(40) NOT NULL COMMENT '申诉单号（SS…）',
  `student_no` VARCHAR(30) NOT NULL COMMENT '学生学号',
  `owner` VARCHAR(50) DEFAULT '' COMMENT '学生姓名',
  `class_name` VARCHAR(50) DEFAULT '' COMMENT '班级',
  `course` VARCHAR(80) DEFAULT '' COMMENT '课程',
  `score` VARCHAR(20) DEFAULT '' COMMENT '原分数',
  `reason` VARCHAR(500) DEFAULT '' COMMENT '申诉理由',
  `status` VARCHAR(20) NOT NULL DEFAULT '待处理' COMMENT '状态：待处理/已回复/驳回',
  `teacher_remark` VARCHAR(500) DEFAULT '' COMMENT '教师回复',
  `reviewer` VARCHAR(30) DEFAULT '' COMMENT '处理教师',
  `submit_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '提交时间',
  `reviewed_time` DATETIME DEFAULT NULL COMMENT '处理时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_appeal_no` (`no`),
  KEY `idx_appeal_student` (`student_no`),
  KEY `idx_appeal_status` (`status`),
  KEY `idx_appeal_class` (`class_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='成绩申诉表';

DROP TABLE IF EXISTS `score`;
CREATE TABLE `score` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `course_no` VARCHAR(40) NOT NULL COMMENT '课程编号',
  `student_no` VARCHAR(30) NOT NULL COMMENT '学生学号',
  `owner` VARCHAR(50) DEFAULT '' COMMENT '学生姓名',
  `class_name` VARCHAR(50) DEFAULT '' COMMENT '班级',
  `semester` VARCHAR(30) DEFAULT '' COMMENT '学期',
  `course` VARCHAR(80) NOT NULL COMMENT '课程名称',
  `credit` DECIMAL(4,1) NOT NULL DEFAULT 0 COMMENT '学分',
  `score` DECIMAL(5,1) NOT NULL DEFAULT 0 COMMENT '分数',
  `graded_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '录入时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_score` (`student_no`, `course_no`),
  KEY `idx_score_class` (`class_name`),
  KEY `idx_score_student` (`student_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='学生成绩表';

DROP TABLE IF EXISTS `honor`;
CREATE TABLE `honor` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `no` VARCHAR(40) NOT NULL COMMENT '荣誉单号',
  `student_no` VARCHAR(30) NOT NULL COMMENT '学生学号',
  `owner` VARCHAR(50) DEFAULT '' COMMENT '学生姓名',
  `class_name` VARCHAR(50) DEFAULT '' COMMENT '班级',
  `type` VARCHAR(40) DEFAULT '' COMMENT '荣誉类型',
  `title` VARCHAR(120) DEFAULT '' COMMENT '荣誉名称',
  `org` VARCHAR(100) DEFAULT '' COMMENT '颁发单位',
  `award_time` VARCHAR(30) DEFAULT '' COMMENT '获奖时间',
  `reason` VARCHAR(500) DEFAULT '' COMMENT '说明',
  `attachments` TEXT COMMENT '附件 JSON',
  `status` VARCHAR(20) NOT NULL DEFAULT '待审核' COMMENT '状态：待审核/通过/驳回',
  `remark` VARCHAR(500) DEFAULT '' COMMENT '审核意见',
  `reviewer` VARCHAR(30) DEFAULT '' COMMENT '审核人',
  `submit_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '提交时间',
  `reviewed_time` DATETIME DEFAULT NULL COMMENT '审核时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_honor_no` (`no`),
  KEY `idx_honor_student` (`student_no`),
  KEY `idx_honor_class` (`class_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='学生荣誉表';

DROP TABLE IF EXISTS `practice`;
CREATE TABLE `practice` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `no` VARCHAR(40) NOT NULL COMMENT '实践单号',
  `student_no` VARCHAR(30) NOT NULL COMMENT '学生学号',
  `owner` VARCHAR(50) DEFAULT '' COMMENT '学生姓名',
  `class_name` VARCHAR(50) DEFAULT '' COMMENT '班级',
  `type` VARCHAR(40) DEFAULT '' COMMENT '类型：企业实习/志愿服务/社会实践',
  `title` VARCHAR(120) DEFAULT '' COMMENT '实践名称',
  `company` VARCHAR(120) DEFAULT '' COMMENT '单位',
  `duration` VARCHAR(60) DEFAULT '' COMMENT '起止时间',
  `hours` INT NOT NULL DEFAULT 0 COMMENT '时长（小时）',
  `reason` VARCHAR(500) DEFAULT '' COMMENT '说明',
  `attachments` TEXT COMMENT '附件 JSON',
  `status` VARCHAR(20) NOT NULL DEFAULT '待审核' COMMENT '状态：待审核/通过/驳回',
  `remark` VARCHAR(500) DEFAULT '' COMMENT '审核意见',
  `reviewer` VARCHAR(30) DEFAULT '' COMMENT '审核人',
  `submit_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '提交时间',
  `reviewed_time` DATETIME DEFAULT NULL COMMENT '审核时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_practice_no` (`no`),
  KEY `idx_practice_student` (`student_no`),
  KEY `idx_practice_class` (`class_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='学生实践表';

DROP TABLE IF EXISTS `course_note`;
CREATE TABLE `course_note` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `student_no` VARCHAR(30) NOT NULL COMMENT '学生学号',
  `course_no` VARCHAR(40) NOT NULL COMMENT '课程编号',
  `text` VARCHAR(1000) DEFAULT '' COMMENT '笔记内容',
  `update_time` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_note` (`student_no`, `course_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='课程笔记表';

DROP TABLE IF EXISTS `student_setting`;
CREATE TABLE `student_setting` (
  `id` INT NOT NULL AUTO_INCREMENT COMMENT '主键',
  `student_no` VARCHAR(30) NOT NULL COMMENT '学生学号',
  `avatar` TEXT COMMENT '头像 DataURL 或地址',
  `message_enabled` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否接收重要消息弹窗',
  `update_time` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_setting_student` (`student_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='学生个性化设置表';

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================
-- 初始化种子数据
-- ============================================

-- 三类基础账号
INSERT INTO `user` (`username`, `password`, `real_name`, `role`, `department`, `status`) VALUES
('admin', '123456', '系统管理员', 'admin', '档案馆', 'enabled'),
('teacher', '123456', '李建国', 'teacher', '计算机学院', 'enabled');

UPDATE `user` SET `teacher_no` = 'T2022001', `title` = '讲师',
  `taught_classes` = JSON_ARRAY('计科2201班', '计科2403班') WHERE `username` = 'teacher';

-- 学生账号（与前端行级过滤字段对齐）
INSERT INTO `user` (`username`, `password`, `real_name`, `role`, `student_no`, `gender`, `department`, `major`, `class_name`, `status`) VALUES
('guoyatong',   '123456', '郭雅彤', 'user', '2022001001', '女', '计算机学院', '计算机科学与技术', '计科2201班', 'enabled'),
('2022010001',  '123456', '王浩轩', 'user', '2022010001', '男', '计算机学院', '计算机科学与技术', '计科2201班', 'enabled'),
('2022010002',  '123456', '李思远', 'user', '2022010002', '男', '计算机学院', '计算机科学与技术', '计科2201班', 'enabled'),
('2022010003',  '123456', '张雨欣', 'user', '2022010003', '女', '计算机学院', '计算机科学与技术', '计科2201班', 'enabled'),
('2022010004',  '123456', '陈子涵', 'user', '2022010004', '女', '计算机学院', '软件工程',       '计科2201班', 'enabled'),
('2022010005',  '123456', '刘泽宇', 'user', '2022010005', '男', '计算机学院', '软件工程',       '计科2201班', 'enabled'),
('2022010006',  '123456', '赵一鸣', 'user', '2022010006', '男', '计算机学院', '计算机科学与技术', '计科2403班', 'enabled'),
('2022010007',  '123456', '孙嘉怡', 'user', '2022010007', '女', '计算机学院', '计算机科学与技术', '计科2403班', 'enabled'),
('2022010008',  '123456', '周浩然', 'user', '2022010008', '男', '计算机学院', '软件工程',       '计科2403班', 'enabled'),
('2022010009',  '123456', '吴梦琪', 'user', '2022010009', '女', '计算机学院', '软件工程',       '计科2403班', 'enabled'),
('2022010010',  '123456', '郑文博', 'user', '2022010010', '男', '计算机学院', '计算机科学与技术', '软件2201班', 'enabled'),
('2022010011',  '123456', '冯晓彤', 'user', '2022010011', '女', '计算机学院', '计算机科学与技术', '软件2201班', 'enabled'),
('2022010012',  '123456', '蒋天佑', 'user', '2022010012', '男', '计算机学院', '软件工程',       '软件2201班', 'enabled');

-- 档案种子数据（覆盖 5 类档案、3 种状态、多个班级）
INSERT INTO `archive`
(`archive_no`, `archive_name`, `archive_type`, `owner`, `student_no`, `gender`, `department`, `major`, `class_name`, `secret_level`, `retention`, `status`, `create_user`, `remark`, `file_url`, `warehouse_key`) VALUES
('DA2026001', '郭雅彤-学籍档案', '学籍档案', '郭雅彤', '2022001001', '女', '计算机学院', '计算机科学与技术', '计科2201班', '内部', '永久', '已归档', 'admin', '学籍信息登记表、入学材料齐全', '/static/archive/sample1.jpg', 'A-01-01'),
('DA2026002', '郭雅彤-成绩档案', '成绩档案', '郭雅彤', '2022001001', '女', '计算机学院', '计算机科学与技术', '计科2201班', '内部', '30年',  '已归档', 'admin', '在校成绩单汇总', '/static/archive/sample2.jpg', 'A-01-01'),
('DA2026003', '郭雅彤-奖惩档案', '奖惩档案', '郭雅彤', '2022001001', '女', '计算机学院', '计算机科学与技术', '计科2201班', '秘密', '30年',  '待审核', 'admin', '校级奖学金材料待核验', '/static/archive/sample3.jpg', 'A-01-01'),
('DA2026004', '王浩轩-学籍档案', '学籍档案', '王浩轩', '2022010001', '男', '计算机学院', '计算机科学与技术', '计科2201班', '内部', '永久', '已归档', 'admin', '学籍信息完整', '/static/archive/sample1.jpg', 'A-01-02'),
('DA2026005', '王浩轩-成绩档案', '成绩档案', '王浩轩', '2022010001', '男', '计算机学院', '计算机科学与技术', '计科2201班', '内部', '30年',  '借出中', 'admin', '评奖借阅中', '/static/archive/sample2.jpg', 'A-01-02'),
('DA2026006', '李思远-党团档案', '党团档案', '李思远', '2022010002', '男', '计算机学院', '计算机科学与技术', '计科2201班', '机密', '永久', '已归档', 'admin', '团员材料完整', '/static/archive/sample4.jpg', 'A-01-02'),
('DA2026007', '张雨欣-体检档案', '体检档案', '张雨欣', '2022010003', '女', '计算机学院', '计算机科学与技术', '计科2201班', '秘密', '10年',  '已归档', 'admin', '入学体检表', '/static/archive/sample5.jpg', 'A-01-03'),
('DA2026008', '陈子涵-学籍档案', '学籍档案', '陈子涵', '2022010004', '女', '计算机学院', '软件工程', '计科2201班', '内部', '永久', '已归档', 'admin', '转专业材料齐备', '/static/archive/sample1.jpg', 'A-01-03'),
('DA2026009', '刘泽宇-奖惩档案', '奖惩档案', '刘泽宇', '2022010005', '男', '计算机学院', '软件工程', '计科2201班', '内部', '30年',  '待审核', 'admin', '竞赛获奖证书待归档', '/static/archive/sample3.jpg', 'A-01-03'),
('DA2026010', '赵一鸣-学籍档案', '学籍档案', '赵一鸣', '2022010006', '男', '计算机学院', '计算机科学与技术', '计科2403班', '内部', '永久', '已归档', 'admin', '学籍信息完整', '/static/archive/sample1.jpg', 'A-02-01'),
('DA2026011', '孙嘉怡-成绩档案', '成绩档案', '孙嘉怡', '2022010007', '女', '计算机学院', '计算机科学与技术', '计科2403班', '内部', '30年',  '已归档', 'admin', '成绩单汇总', '/static/archive/sample2.jpg', 'A-02-01'),
('DA2026012', '周浩然-党团档案', '党团档案', '周浩然', '2022010008', '男', '计算机学院', '软件工程', '计科2403班', '机密', '永久', '已归档', 'admin', '党团关系材料', '/static/archive/sample4.jpg', 'A-02-02'),
('DA2026013', '吴梦琪-体检档案', '体检档案', '吴梦琪', '2022010009', '女', '计算机学院', '软件工程', '计科2403班', '秘密', '10年',  '待审核', 'admin', '体检报告待归档', '/static/archive/sample5.jpg', 'A-02-02'),
('DA2026014', '郑文博-学籍档案', '学籍档案', '郑文博', '2022010010', '男', '计算机学院', '计算机科学与技术', '软件2201班', '内部', '永久', '已归档', 'admin', '学籍信息完整', '/static/archive/sample1.jpg', 'B-01-01'),
('DA2026015', '冯晓彤-成绩档案', '成绩档案', '冯晓彤', '2022010011', '女', '计算机学院', '计算机科学与技术', '软件2201班', '内部', '30年',  '已归档', 'admin', '成绩单汇总', '/static/archive/sample2.jpg', 'B-01-01'),
('DA2026016', '蒋天佑-奖惩档案', '奖惩档案', '蒋天佑', '2022010012', '男', '计算机学院', '软件工程', '软件2201班', '公开', '30年',  '已归档', 'admin', '三好学生材料', '/static/archive/sample3.jpg', 'B-01-02'),
('DA2026017', '郭雅彤-实践档案', '党团档案', '郭雅彤', '2022001001', '女', '计算机学院', '计算机科学与技术', '计科2201班', '公开', '10年',  '已归档', 'admin', '社会实践材料', '/static/archive/sample4.jpg', 'A-01-01'),
('DA2026018', '王浩轩-体检档案', '体检档案', '王浩轩', '2022010001', '男', '计算机学院', '计算机科学与技术', '计科2201班', '秘密', '10年',  '已归档', 'admin', '年度体检表', '/static/archive/sample5.jpg', 'A-01-02'),
('DA2026019', '李思远-成绩档案', '成绩档案', '李思远', '2022010002', '男', '计算机学院', '计算机科学与技术', '计科2201班', '内部', '30年',  '借出中', 'admin', '教师借阅中', '/static/archive/sample2.jpg', 'A-01-02'),
('DA2026020', '张雨欣-奖惩档案', '奖惩档案', '张雨欣', '2022010003', '女', '计算机学院', '计算机科学与技术', '计科2201班', '内部', '30年',  '待审核', 'admin', '优秀团员材料待归档', '/static/archive/sample3.jpg', 'A-01-03');

-- 公开开放档案（供学生端档案查询页演示，仅公开+开放可见）
INSERT INTO `archive`
(`archive_no`, `archive_name`, `archive_type`, `owner`, `student_no`, `gender`, `department`, `major`, `class_name`, `secret_level`, `retention`, `open_flag`, `status`, `create_user`, `remark`, `file_url`) VALUES
('DA2026021', '2026级新生入学登记表汇编', '学籍档案', '档案馆', '', '', '教务处', '', '', '公开', '永久', 1, '已归档', 'admin', '2026级新生入学登记表归档材料，凭学生证可在线申请查阅', '/static/archive/sample1.jpg'),
('DA2026022', '2026年课程教学大纲汇编', '教学档案', '教务处', '', '', '教务处', '', '', '公开', '30年', 1, '已归档', 'admin', '本校2026学年各专业课程教学大纲汇编，可用于课程学习参考', '/static/archive/sample2.jpg'),
('DA2026023', '科研立项批复文件汇编', '科研档案', '科研处', '', '', '科研处', '', '', '公开', '30年', 1, '已归档', 'admin', '近年校级科研立项批复文件汇编，供科研学习参考', '/static/archive/sample3.jpg'),
('DA2026024', '校园文化活动照片集', '奖惩档案', '档案馆', '', '', '档案馆', '', '', '公开', '10年', 1, '已归档', 'admin', '校园文化节、运动会等活动照片档案集锦', '/static/archive/sample4.jpg'),
('DA2026025', '专业建设规划文件', '学籍档案', '教务处', '', '', '教务处', '', '', '公开', '永久', 1, '已归档', 'admin', '学校各专业建设规划文件，含培养方案与课程体系说明', '/static/archive/sample5.jpg');

-- 学生收藏种子数据
INSERT INTO `favorite` (`user_no`, `archive_no`, `favorite_time`) VALUES
('2022001001', 'DA2026021', '2026-12-10 09:24:00'),
('2022001001', 'DA2026022', '2026-12-08 15:42:00'),
('2022001001', 'DA2026024', '2026-12-01 11:05:00'),
('admin', 'DA2026021', '2026-12-12 10:15:00'),
('admin', 'DA2026023', '2026-12-11 16:40:00');

-- 预警中心种子数据
INSERT INTO `alert` (`alert_key`, `archive_no`, `archive_name`, `type`, `level`, `content`, `source`, `handled`, `alert_time`) VALUES
('borrow-overdue-seed-1', 'DA2026019', '李思远-成绩档案', '借阅超期', '高', '该档案借阅已超过应归还时间，请尽快联系借阅人办理归还。', 'borrow', 0, '2026-12-16 09:30:00'),
('archive-review-seed-1', 'DA2026009', '刘泽宇-奖惩档案', '待审核超期', '中', '档案提交审核已超过 7 天未处理，请及时审核。', 'archive', 0, '2026-12-15 14:20:00'),
('archive-stale-seed-1', 'DA2026013', '吴梦琪-体检档案', '长期未归档', '低', '档案长期处于待审核状态，请督促经办人补齐材料。', 'archive', 1, '2026-12-10 11:05:00'),
('archive-review-seed-2', 'DA2026003', '郭雅彤-奖惩档案', '待审核超期', '中', '您提交的校级奖学金材料待核验已超过 7 天，请关注审核进度。', 'archive', 0, '2026-12-14 15:10:00');

-- 操作日志种子数据
INSERT INTO `operation_log` (`user_name`, `role`, `type`, `content`, `ip`, `create_time`) VALUES
('admin', 'admin', '登录', '管理员 admin 登录系统', '192.168.1.100', '2026-12-16 08:30:12'),
('admin', 'admin', '新增档案', '新增档案【DA2026025 / 专业建设规划文件】', '192.168.1.100', '2026-12-16 09:12:35'),
('admin', 'admin', '编辑账号', '编辑账号【teacher / 李建国】', '192.168.1.100', '2026-12-16 09:40:08'),
('admin', 'admin', '借阅审批', '通过借阅申请【JY-2026-00003 / 郭雅彤】', '192.168.1.100', '2026-12-16 10:05:21'),
('teacher', 'teacher', '材料审核', '审核通过材料【竞赛证书 / 郭雅彤】', '192.168.1.201', '2026-12-16 10:28:44'),
('admin', 'admin', '预警处置', '处置预警【DA2026019 / 借阅超期】', '192.168.1.100', '2026-12-16 11:02:19');

-- 成绩种子数据（郭雅彤 6 条，用于学生端成绩/GPA 页面）
INSERT INTO `score` (`course_no`, `student_no`, `owner`, `class_name`, `semester`, `course`, `credit`, `score`) VALUES
('CS1001', '2022001001', '郭雅彤', '计科2201班', '2025-2026-1', '高等数学',     5.0, 92),
('CS1002', '2022001001', '郭雅彤', '计科2201班', '2025-2026-1', '大学英语',     3.0, 88),
('CS1003', '2022001001', '郭雅彤', '计科2201班', '2025-2026-1', '数据结构',     4.0, 85),
('CS1004', '2022001001', '郭雅彤', '计科2201班', '2025-2026-2', '操作系统',     4.0, 79),
('CS1005', '2022001001', '郭雅彤', '计科2201班', '2025-2026-2', '数据库原理',   3.5, 95),
('CS1006', '2022001001', '郭雅彤', '计科2201班', '2025-2026-2', '计算机网络',   3.5, 83),
('CS1001', '2022010001', '王浩轩', '计科2201班', '2025-2026-1', '高等数学',     5.0, 76),
('CS1002', '2022010001', '王浩轩', '计科2201班', '2025-2026-1', '大学英语',     3.0, 81),
('CS1003', '2022010001', '王浩轩', '计科2201班', '2025-2026-1', '数据结构',     4.0, 68),
('CS1004', '2022010006', '赵一鸣', '计科2403班', '2025-2026-2', '操作系统',     4.0, 90),
('CS1005', '2022010006', '赵一鸣', '计科2403班', '2025-2026-2', '数据库原理',   3.5, 87),
('CS1006', '2022010006', '赵一鸣', '计科2403班', '2025-2026-2', '计算机网络',   3.5, 72);

-- 档案申请种子数据（覆盖各状态）
INSERT INTO `application`
(`no`, `student_no`, `owner`, `class_name`, `type`, `archive_name`, `reason`, `status`, `remark`) VALUES
('SQ-2026-00001', '2022001001', '郭雅彤', '计科2201班', '在校证明', '', '申请办理在读证明，用于实习材料提交', '待审核', ''),
('SQ-2026-00002', '2022001001', '郭雅彤', '计科2201班', '档案导出', '郭雅彤-成绩档案', '申请导出本人成绩单用于升学', '通过', '材料齐全，同意导出'),
('SQ-2026-00003', '2022001001', '郭雅彤', '计科2201班', '档案借阅', '郭雅彤-奖惩档案', '借阅奖惩档案用于评奖复核', '驳回', '请先补充辅导员签字说明'),
('SQ-2026-00004', '2022010001', '王浩轩', '计科2201班', '档案查阅', '王浩轩-学籍档案', '核对本人学籍信息', '待审核', ''),
('SQ-2026-00005', '2022010006', '赵一鸣', '计科2403班', '档案转出', '赵一鸣-学籍档案', '因学籍异动申请转出', '待审核', '');

-- 成绩申诉种子数据
INSERT INTO `appeal`
(`no`, `student_no`, `owner`, `class_name`, `course`, `score`, `reason`, `status`, `teacher_remark`) VALUES
('SS-2026-00001', '2022001001', '郭雅彤', '计科2201班', '古代汉语', '85', '平时作业评分与课堂记录不一致，申请复核', '待处理', ''),
('SS-2026-00002', '2022001001', '郭雅彤', '计科2201班', '高等数学', '92', '期末卷面分数疑似漏加，申请核对', '已回复', '已复核卷面与平时成绩，总分无误'),
('SS-2026-00003', '2022010001', '王浩轩', '计科2201班', '数据结构', '68', '申请重新核定平时表现分', '待处理', '');

-- 补充材料种子数据（覆盖各状态）
INSERT INTO `material`
(`no`, `student_no`, `owner`, `class_name`, `type`, `name`, `file_name`, `preview_url`, `note`, `status`, `reject_reason`, `reviewer`) VALUES
('CL-2026-00001', '2022001001', '郭雅彤', '计科2201班', '竞赛证书', '蓝桥杯省赛二等奖', 'lanqiao.pdf', '', '校级竞赛获奖材料', '通过', '', 'teacher'),
('CL-2026-00002', '2022001001', '郭雅彤', '计科2201班', '实践报告', '暑期社会实践报告', 'practice.docx', '', '社区志愿服务实践', '待审核', '', ''),
('CL-2026-00003', '2022001001', '郭雅彤', '计科2201班', '志愿证明', '青年志愿者服务证明', 'volunteer.pdf', '', '累计服务40小时', '驳回', '材料缺少组织盖章', 'teacher'),
('CL-2026-00004', '2022010001', '王浩轩', '计科2201班', '实习证明', '企业实习证明', 'internship.pdf', '', '软件公司实习', '待审核', '', ''),
('CL-2026-00005', '2022010006', '赵一鸣', '计科2403班', '竞赛证书', '数学建模竞赛获奖', 'math.pdf', '', '省级一等奖', '待审核', '', '');

-- 借阅种子数据（覆盖各状态，供学生端与教师审批端演示）
INSERT INTO `borrow`
(`no`, `archive_no`, `archive_name`, `archive_type`, `applicant`, `applicant_name`, `class_name`, `reason`, `apply_time`, `approve_time`, `due_time`, `return_time`, `status`, `opinion`) VALUES
('JY-2026-00001', 'DA2026001', '郭雅彤-学籍档案', '学籍档案', '2022001001', '郭雅彤', '计科2201班', '核对本人入学信息', '2026-12-10 09:24:10', NULL, '2026-12-25 00:00:00', NULL, '待审批', ''),
('JY-2026-00002', 'DA2026002', '郭雅彤-成绩档案', '成绩档案', '2022001001', '郭雅彤', '计科2201班', '奖学金评审材料核验', '2026-12-08 14:36:22', '2026-12-08 16:02:00', '2026-12-18 00:00:00', NULL, '通过', '同意借阅，请按期归还'),
('JY-2026-00003', 'DA2026003', '郭雅彤-奖惩档案', '奖惩档案', '2022001001', '郭雅彤', '计科2201班', '评奖材料复核', '2026-12-05 10:12:05', '2026-12-05 11:30:00', '2026-12-12 00:00:00', NULL, '驳回', '请补充辅导员签字说明后重新提交'),
('JY-2026-00004', 'DA2026017', '郭雅彤-实践档案', '党团档案', '2022001001', '郭雅彤', '计科2201班', '社会实践材料核对', '2026-11-28 15:20:00', '2026-11-28 16:40:00', '2026-12-06 00:00:00', '2026-12-05 10:00:00', '已归还', '已按期归还'),
('JY-2026-00005', 'DA2026004', '王浩轩-学籍档案', '学籍档案', '2022010001', '王浩轩', '计科2201班', '学籍信息核对', '2026-12-12 08:40:19', NULL, '2026-12-27 00:00:00', NULL, '待审批', ''),
('JY-2026-00006', 'DA2026005', '王浩轩-成绩档案', '成绩档案', '2022010001', '王浩轩', '计科2201班', '成绩复核', '2026-12-02 16:48:31', '2026-12-02 18:55:00', '2026-12-16 00:00:00', NULL, '通过', '同意借阅，仅限馆内查阅'),
('JY-2026-00007', 'DA2026010', '赵一鸣-学籍档案', '学籍档案', '2022010006', '赵一鸣', '计科2403班', '档案转接核验', '2026-12-14 11:05:42', NULL, '2026-12-29 00:00:00', NULL, '待审批', ''),
('JY-2026-00008', 'DA2026012', '周浩然-党团档案', '党团档案', '2022010008', '周浩然', '计科2403班', '团关系转接', '2026-12-01 09:18:00', '2026-12-01 10:30:00', '2026-12-15 00:00:00', NULL, '驳回', '请补充学院证明材料');

-- 分类树
INSERT INTO `category` (`id`, `parent_id`, `name`, `code`, `archive_type`, `retention`, `secret_level`, `enabled`, `description`) VALUES
(1, 0, '教学档案', 'JX-01', '', '', '', 1, '教学类档案根分类'),
(2, 1, '学籍档案', 'JX-01-01', '学籍档案', '永久', '内部', 1, '学生学籍材料'),
(3, 1, '成绩档案', 'JX-01-02', '成绩档案', '30年', '内部', 1, '学生成绩材料'),
(4, 0, '党群档案', 'DQ-02', '', '', '', 1, '党群类档案根分类'),
(5, 4, '党团档案', 'DQ-02-01', '党团档案', '永久', '机密', 1, '党团关系材料'),
(6, 4, '奖惩档案', 'JX-03', '奖惩档案', '30年', '秘密', 0, '奖惩材料（暂停用）');

-- 编号规则
INSERT INTO `number_rule` (`name`, `code`, `segments`, `example`, `enabled`) VALUES
('通用档案编号', 'RULE-COMMON',  'DA-年份-序号',     'DA2026001', 1),
('学生档案编号', 'RULE-STUDENT', 'DA-学号-类型码',   'DA-2022001001-01', 1),
('科研档案编号', 'RULE-RESEARCH','KY-年份-部门-序号','KY2026-01-001', 0);

-- 案卷与卷内文件
INSERT INTO `volume` (`no`, `name`, `category`, `department`, `creator`, `file_count`, `create_time`) VALUES
('AJ-2026-001', '2026级新生学籍档案卷', '教学类', '教务处', '王浩轩', 32, '2026-11-28 09:20:00'),
('AJ-2026-002', '期末考试成绩汇总卷（计科2201班）', '教学类', '计算机学院', '李思远', 18, '2026-11-26 14:05:00'),
('AJ-2026-003', '奖学金评审材料卷', '行政类', '学生工作处', '陈晓萌', 25, '2026-11-24 10:40:00'),
('AJ-2026-004', '党员发展对象考察材料卷', '党群类', '党委办公室', '赵子墨', 12, '2026-11-22 16:30:00'),
('AJ-2026-005', '重点实验室项目申报卷', '科研类', '计算机学院', '孙悦宁', 15, '2026-11-20 11:15:00'),
('AJ-2026-006', '校园基建维修工程档案卷', '基建类', '档案馆', '周子航', 21, '2026-11-18 15:50:00');

INSERT INTO `volume_file` (`volume_id`, `title`, `file_date`, `pages`) VALUES
(1, '新生入学登记表', '2026-09-01', 2), (1, '学籍卡（计算机学院）', '2026-09-05', 1), (1, '体检复查记录表', '2026-09-12', 3),
(2, '数据结构期末成绩单', '2026-11-20', 2), (2, '操作系统期末成绩单', '2026-11-21', 2),
(3, '奖学金评审办法', '2026-10-15', 4), (3, '获奖学生汇总表', '2026-11-10', 5),
(4, '入党申请书汇编', '2026-09-20', 30), (4, '思想汇报材料', '2026-10-08', 24),
(5, '项目申报书（AI方向）', '2026-11-01', 18), (5, '可行性论证报告', '2026-11-05', 12),
(6, '维修工程立项审批表', '2026-10-20', 3), (6, '竣工验收报告', '2026-11-12', 8);

-- 库房架构树
INSERT INTO `warehouse` (`id`, `parent_id`, `node_key`, `name`, `count`, `sort`) VALUES
(111, 0, 'A',    'A区档案库房', 45230, 1),
(112, 111, 'A-01', 'A区-01排',  12000, 1),
(113, 111, 'A-02', 'A区-02排',  11500, 2),
(114, 112, 'A-01-01', 'A区-01排-01柜', 3000, 1),
(115, 112, 'A-01-02', 'A区-01排-02柜', 3000, 2);

-- 角色
INSERT INTO `sys_role` (`name`, `code`, `desc`, `user_count`, `enabled`, `perm_keys`) VALUES
('超级管理员', 'ROLE_SUPER', '系统最高权限', 1, 1, JSON_ARRAY('dashboard','archive','category','recycle','query','borrow','warehouse','stock','check','destroy','statistics','system','account','role','config','dict','backup')),
('档案管理员', 'ROLE_ARCHIVE', '档案管理权限', 2, 1, JSON_ARRAY('dashboard','archive','category','recycle','query','borrow','warehouse','statistics')),
('教师',       'ROLE_TEACHER', '任教班级管理', 12, 1, JSON_ARRAY('dashboard','query','borrow','students')),
('学生',       'ROLE_STUDENT', '本人档案查询', 100, 1, JSON_ARRAY('studentHome','studentQuery','studentBorrow','studentArchive'));

-- 系统配置
INSERT INTO `sys_config` (`tab`, `config_key`, `config_value`, `remark`) VALUES
('basic', 'schoolName', '延安大学', '学校名称'),
('basic', 'systemName', '高校教学档案管理系统', '系统名称'),
('basic', 'copyright',  '©2026 软件工程课程设计', '版权信息'),
('biz',   'borrowDays', '30',  '默认借阅天数'),
('biz',   'renewLimit', '2',   '最大续借次数'),
('biz',   'remindDays', '15',  '到期提醒天数'),
('biz',   'renewEnabled', '1', '是否允许续借');

-- 数据字典
INSERT INTO `sys_dict` (`type`, `label`, `value`, `code`, `sort`, `enabled`) VALUES
('secret','公开','公开','1',1,1), ('secret','内部','内部','2',2,1), ('secret','秘密','秘密','3',3,1), ('secret','机密','机密','4',4,1),
('retention','永久','永久','P',1,1), ('retention','30年','30年','Y30',2,1), ('retention','10年','10年','Y10',3,1),
('archive_status','草稿','草稿','draft',1,1), ('archive_status','待审核','待审核','pending',2,1), ('archive_status','已归档','已归档','archived',3,1), ('archive_status','借出中','借出中','borrowed',4,1), ('archive_status','已销毁','已销毁','destroyed',5,1),
('approve_status','待审批','待审批','0',1,1), ('approve_status','已通过','已通过','1',2,1), ('approve_status','已驳回','已驳回','2',3,1),
('archive_type','学籍档案','学籍档案','teach',1,1), ('archive_type','成绩档案','成绩档案','admin',2,1), ('archive_type','奖惩档案','奖惩档案','research',3,1), ('archive_type','党团档案','党团档案','hr',4,1), ('archive_type','体检档案','体检档案','finance',5,1),
('borrow_purpose','工作','工作','work',1,1), ('borrow_purpose','教学','教学','teach',2,1), ('borrow_purpose','科研','科研','research',3,1), ('borrow_purpose','历史沿革','历史沿革','history',4,1), ('borrow_purpose','其他','其他','other',5,1);

-- 到期档案 / 销毁申请
INSERT INTO `destroy_apply` (`no`, `archive_no`, `name`, `type`, `department`, `secret_level`, `retention`, `expire_date`, `status`, `applicant`) VALUES
('XH-2026-00001', 'DA-10-00001', '过期档案1 - 教学文件', '教学档案', '教务处', '公开', '10年', '2011-01-01', '已到期', 'admin'),
('XH-2026-00002', 'DA-11-00002', '过期档案2 - 行政文件', '行政档案', '学生处', '内部', '5年', '2012-02-01', '已到期', 'admin'),
('XH-2026-00003', 'DA-12-00003', '过期档案3 - 科研文件', '科研档案', '科研处', '公开', '3年', '2013-03-01', '已到期', 'admin'),
('XH-2026-00004', 'DA-13-00004', '过期档案4 - 财务文件', '财务档案', '财务处', '内部', '10年', '2014-04-01', '已到期', 'admin'),
('XH-2026-00005', 'DA-14-00005', '过期档案5 - 教学文件', '教学档案', '教务处', '公开', '5年', '2015-05-01', '已到期', 'admin'),
('XH-2026-00006', 'DA-15-00006', '过期档案6 - 行政文件', '行政档案', '学生处', '内部', '3年', '2011-06-01', '已到期', 'admin'),
('XH-2026-00007', 'DA-16-00007', '过期档案7 - 科研立项材料', '科研档案', '科研处', '机密', '10年', '2012-08-10', '已到期', 'admin'),
('XH-2026-00008', 'DA-17-00008', '过期档案8 - 招生名册', '教学档案', '招生办', '内部', '5年', '2013-09-15', '已到期', 'admin'),
('XH-2026-00009', 'DA-18-00009', '过期档案9 - 经费报销单', '财务档案', '财务处', '内部', '15年', '2010-12-20', '已到期', 'admin'),
('XH-2026-00010', 'DA-19-00010', '过期档案10 - 会议纪要', '行政档案', '校办', '公开', '3年', '2027-05-06', '即将到期', 'admin'),
('XH-2026-00011', 'DA-20-00011', '过期档案11 - 课程评估表', '教学档案', '教务处', '公开', '5年', '2027-06-18', '即将到期', 'admin'),
('XH-2026-00012', 'DA-21-00012', '过期档案12 - 项目结题报告', '科研档案', '科研处', '秘密', '10年', '2027-07-22', '即将到期', 'admin'),
('XH-2026-00013', 'DA-22-00013', '过期档案13 - 资产登记台账', '行政档案', '国资处', '内部', '10年', '2012-03-08', '已到期', 'admin'),
('XH-2026-00014', 'DA-23-00014', '过期档案14 - 学生处分材料', '教学档案', '学生处', '秘密', '5年', '2014-11-09', '已到期', 'admin'),
('XH-2026-00015', 'DA-24-00015', '过期档案15 - 采购合同附件', '财务档案', '采购中心', '内部', '15年', '2009-04-12', '已到期', 'admin');

-- 出入库记录
INSERT INTO `stock_record` (`record_no`, `kind`, `archive_no`, `archive_name`, `type`, `location`, `operator`, `remark`, `create_time`) VALUES
('RK-2026-00001', 'in', 'DA-23-01001', '学生档案材料_001', '学生档案', 'A区-01柜-1层', '张管理', '常规入库登记', '2026-05-12 09:00:00'),
('RK-2026-00002', 'in', 'DA-24-01002', '教职工人事档案材料', '教职工人事档案', 'B区-03柜-2层', '李档案', '人事处移交批量入库', '2026-05-13 10:00:00'),
('RK-2026-00003', 'in', 'DA-23-01003', '教学档案材料_003', '教学档案', 'A区-02柜-1层', '王资料', '常规入库登记', '2026-05-14 11:00:00'),
('RK-2026-00004', 'in', 'DA-24-01004', '科研档案材料_004', '科研档案', 'C区-01柜-3层', '赵主管', '涉密柜单独存放', '2026-05-15 14:00:00'),
('RK-2026-00005', 'in', 'DA-23-01005', '行政公文材料_005', '行政公文', 'B区-01柜-1层', '陈老师', '校办移交', '2026-05-16 09:30:00'),
('RK-2026-00006', 'in', 'DA-24-01006', '基建档案材料_006', '基建档案', 'A区-01柜-1层', '张管理', '基建处移交', '2026-05-17 15:00:00'),
('RK-2026-00007', 'in', 'DA-23-01007', '财务凭证材料_007', '财务档案', 'B区-02柜-2层', '刘会计', '财务处年度凭证入库', '2026-05-18 10:00:00'),
('RK-2026-00008', 'in', 'DA-24-01008', '招生录取名册', '学生档案', 'A区-03柜-2层', '招办李老师', '2026 级录取名册入库', '2026-05-19 08:30:00'),
('CK-2026-00001', 'out', 'DA-23-01001', '学生档案材料_001', '学生档案', 'A区-01柜-1层', '张管理', '借阅出库，预计归还日 2026-05-27', '2026-05-20 09:00:00'),
('CK-2026-00002', 'out', 'DA-24-01004', '科研档案材料_004', '科研档案', 'C区-01柜-3层', '赵主管', '科研处调阅出库', '2026-05-21 10:00:00'),
('CK-2026-00003', 'out', 'DA-23-01003', '教学档案材料_003', '教学档案', 'A区-02柜-1层', '王资料', '教学评估调阅出库', '2026-05-22 11:00:00'),
('CK-2026-00004', 'out', 'DA-24-01008', '招生录取名册', '学生档案', 'A区-03柜-2层', '招办李老师', '核验出库', '2026-05-23 14:00:00');

-- 库存盘点
INSERT INTO `stock_check` (`check_no`, `check_type`, `warehouse`, `system_count`, `actual_count`, `diff_count`, `result`, `operator`, `check_time`) VALUES
('PD-2024-00001', '自动盘点', 'A区档案库房', 45230, 45230, 0, '一致', '管理员', '2024-07-01 08:00:00'),
('PD-2024-00002', '人工盘点', 'B区档案库房', 38210, 38208, -2, '有差异', '档案管理员', '2024-06-15 14:30:00'),
('PD-2025-00001', '自动盘点', 'C区电子档案库', 102180, 102180, 0, '一致', '管理员', '2025-07-02 09:10:00'),
('PD-2025-00002', '人工盘点', 'A区档案库房', 45230, 45227, -3, '有差异', '档案管理员', '2025-12-20 10:20:00');

-- 备份配置
INSERT INTO `sys_config` (`tab`, `config_key`, `config_value`, `remark`) VALUES
('backup', 'autoBackup', '1', '自动备份开关'),
('backup', 'cycle', 'daily', '备份周期'),
('backup', 'time', '02:00', '备份时间'),
('backup', 'keepCount', '7', '备份保留份数'),
('backup', 'storage', 'local', '存储位置');

-- 备份记录
INSERT INTO `backup_record` (`name`, `size`, `type`, `creator`, `status`, `create_time`) VALUES
('auto_backup_20260701_0200', '1.82 GB', 'auto', '系统自动', 'success', '2026-07-01 02:00:00'),
('manual_backup_20260628_full', '1.80 GB', 'manual', '管理员', 'success', '2026-06-28 15:42:10'),
('auto_backup_20260628_0200', '1.79 GB', 'auto', '系统自动', 'success', '2026-06-28 02:00:00'),
('auto_backup_20260627_0200', '1.78 GB', 'auto', '系统自动', 'success', '2026-06-27 02:00:00'),
('manual_backup_20260625_pre_upgrade', '1.75 GB', 'manual', '管理员', 'success', '2026-06-25 10:18:33'),
('auto_backup_20260621_0200', '1.72 GB', 'auto', '系统自动', 'failed', '2026-06-21 02:00:00'),
('manual_backup_20260615_monthly', '1.68 GB', 'manual', '档案管理员', 'success', '2026-06-15 09:05:47'),
('auto_backup_20260614_0200', '1.65 GB', 'auto', '系统自动', 'expired', '2026-06-14 02:00:00');

-- 荣誉申报
INSERT INTO `honor` (`no`, `student_no`, `owner`, `class_name`, `type`, `title`, `org`, `award_time`, `reason`, `attachments`, `status`, `remark`, `reviewer`, `submit_time`, `reviewed_time`) VALUES
('RY20261105001', '2022010001', '王浩轩', '计科2201班', '学科竞赛', '蓝桥杯全国软件和信息技术专业人才大赛 · 省级一等奖', '蓝桥杯大赛组委会', '2026-05', '申请评优材料补充，佐证学科竞赛成绩', '[{"name":"蓝桥杯省级一等奖证书.pdf","previewUrl":"/static/archive/sample1.jpg"},{"name":"获奖公示截图.jpg","previewUrl":"/static/archive/sample2.jpg"}]', '待审核', '', '', '2026-11-05 10:25:00', NULL),
('RY20261103001', '2022010070', '陈思琪', '计科2201班', '奖学金', '国家励志奖学金（2025-2026学年）', '教育部', '2026-09', '奖学金档案归档补充', '[{"name":"国家励志奖学金证书.jpg","previewUrl":"/static/archive/sample3.jpg"}]', '待审核', '', '', '2026-11-03 16:40:00', NULL),
('RY20261102001', '2022010040', '林晓彤', '计科2201班', '荣誉称号', '校级优秀学生干部', '学校党委学生工作部', '2026-09', '综合测评加分项补充', '[{"name":"优秀学生干部证书.pdf","previewUrl":"/static/archive/sample1.jpg"}]', '待审核', '', '', '2026-11-02 14:15:00', NULL),
('RY20261028001', '2022010055', '张子轩', '计科2201班', '学科竞赛', 'ACM-ICPC 亚洲区域赛 · 铜奖', 'ACM-ICPC 组委会', '2025-11', '', '[{"name":"ICPC铜奖证书.pdf","previewUrl":"/static/archive/sample2.jpg"}]', '通过', '证书真实有效，已归入奖惩档案', 'teacher', '2026-10-28 09:30:00', '2026-10-29 11:00:00'),
('RY20261018001', '2022010085', '刘子豪', '计科2201班', '文体活动', '校运动会男子800米第三名', '校体育运动委员会', '2026-04', '', '[{"name":"运动会证书.jpg","previewUrl":"/static/archive/sample3.jpg"}]', '驳回', '证书颁发单位公章不清晰，请重新上传清晰版本', 'teacher', '2026-10-18 13:50:00', '2026-10-19 09:15:00'),
('RY20261106001', '2024310031', '姜磊', '计科2403班', '学科竞赛', '新生程序设计大赛一等奖', '学校计算机学院', '2026-10', '大一新生程序设计竞赛获奖归档', '[{"name":"新生赛获奖证书.jpg","previewUrl":"/static/archive/sample1.jpg"}]', '待审核', '', '', '2026-11-06 11:00:00', NULL),
('RY20261104001', '2024310075', '郑欣怡', '计科2403班', '奖学金', '校级一等奖学金（2025-2026学年第二学期）', '学校教务处', '2026-07', '', '[{"name":"一等奖学金证书.pdf","previewUrl":"/static/archive/sample2.jpg"}]', '待审核', '', '', '2026-11-04 08:40:00', NULL),
('RY20261025001', '2024310048', '孙悦', '计科2403班', '荣誉称号', '优秀共青团员', '共青团学校委员会', '2026-05', '', '[{"name":"优秀团员证书.jpg","previewUrl":"/static/archive/sample3.jpg"}]', '通过', '已审核通过', 'teacher', '2026-10-25 15:20:00', '2026-10-26 10:30:00');

-- 实践实习
INSERT INTO `practice` (`no`, `student_no`, `owner`, `class_name`, `type`, `title`, `company`, `duration`, `hours`, `reason`, `attachments`, `status`, `remark`, `reviewer`, `submit_time`, `reviewed_time`) VALUES
('SJ20261105001', '2022010001', '王浩轩', '计科2201班', '企业实习', '字节跳动 · 后端开发实习生', '北京字节跳动科技有限公司', '2026-07-01 ~ 2026-08-25', 440, '暑期实习认定学分材料', '[{"name":"实习证明.pdf","previewUrl":"/static/archive/sample1.jpg"},{"name":"实习鉴定表.pdf","previewUrl":"/static/archive/sample2.jpg"}]', '待审核', '', '', '2026-11-05 10:30:00', NULL),
('SJ20261102001', '2022010070', '陈思琪', '计科2201班', '社会实践', '乡村振兴数据调研实践团', '暑假社会实践团', '2026-07-15 ~ 2026-08-05', 160, '思政课社会实践学分认定', '[{"name":"实践证明材料.jpg","previewUrl":"/static/archive/sample3.jpg"}]', '待审核', '', '', '2026-11-02 09:50:00', NULL),
('SJ20261101001', '2022010040', '林晓彤', '计科2201班', '志愿服务', '校图书馆志愿整理活动', '学校图书馆', '2026-03-20 ~ 2026-06-10', 60, '志愿服务时长认定', '[{"name":"图书馆志愿证明.pdf","previewUrl":"/static/archive/sample1.jpg"}]', '待审核', '', '', '2026-11-01 16:25:00', NULL),
('SJ20261020001', '2022010055', '张子轩', '计科2201班', '企业实习', '腾讯 · 游戏开发方向实习', '深圳市腾讯计算机系统有限公司', '2026-06-15 ~ 2026-08-31', 520, '', '[{"name":"腾讯实习证明.pdf","previewUrl":"/static/archive/sample2.jpg"}]', '通过', '实习单位及岗位真实，学时充足', 'teacher', '2026-10-20 11:15:00', '2026-10-21 14:00:00'),
('SJ20261012001', '2022010085', '刘子豪', '计科2201班', '志愿服务', '校运会志愿者', '校体育运动委员会', '2026-04-18 ~ 2026-04-20', 24, '', '[{"name":"志愿证明.jpg","previewUrl":"/static/archive/sample3.jpg"}]', '驳回', '志愿时长不足 40 小时，未达到认定标准', 'teacher', '2026-10-12 14:40:00', '2026-10-13 09:30:00'),
('SJ20261106001', '2024310031', '姜磊', '计科2403班', '企业实习', '美团 · 前端开发实习生', '北京美团网技术有限公司', '2026-07-05 ~ 2026-08-28', 430, '', '[{"name":"美团实习证明.pdf","previewUrl":"/static/archive/sample1.jpg"}]', '待审核', '', '', '2026-11-06 10:55:00', NULL),
('SJ20261103001', '2024310075', '郑欣怡', '计科2403班', '志愿服务', '社区防疫志愿服务', 'XX街道社区居委会', '2026-01-15 ~ 2026-02-20', 180, '大一新生志愿服务时长补充', '[{"name":"社区证明.jpg","previewUrl":"/static/archive/sample2.jpg"}]', '待审核', '', '', '2026-11-03 11:20:00', NULL),
('SJ20261015001', '2024310048', '孙悦', '计科2403班', '社会实践', '"三下乡"支教实践活动', '暑期社会实践团', '2026-07-20 ~ 2026-08-10', 120, '', '[{"name":"支教证明.pdf","previewUrl":"/static/archive/sample3.jpg"}]', '通过', '实践报告和照片材料齐全，学时认定通过', 'teacher', '2026-10-15 09:10:00', '2026-10-16 10:00:00');

-- 公告
INSERT INTO `notice` (`type`, `title`, `content`, `publisher`, `is_top`) VALUES
('系统公告', '系统上线通知', '高校教学档案管理系统已上线，请各位师生及时完善个人档案材料。', 'admin', 1),
('审核提醒', '档案待审核提醒', '当前有若干档案处于待审核状态，请管理员及时处理。', 'admin', 0),
('借阅审批', '借阅审批流程说明', '借阅申请需经教师或管理员审批通过后方可取档。', 'admin', 0);

-- 消息（学生 + 教师）
INSERT INTO `message` (`msg_key`, `category`, `title`, `content`, `owner`, `student_no`, `class_name`, `important`, `is_read`) VALUES
('TM-001', 'material', '材料审核结果', '您提交的竞赛证书材料已通过审核。', '郭雅彤', '2022001001', '计科2201班', 1, 0),
('TM-002', 'appeal',   '申诉处理回复', '您的成绩申诉已回复，请查看。',       '郭雅彤', '2022001001', '计科2201班', 0, 0),
('TM-003', 'notice',   '系统公告',     '请于本月内完成学籍档案自查。',       'all',    '',          '',           0, 0),
('TM-004', 'borrow',   '借阅待审批',   '王浩轩提交了档案借阅申请，请审批。', '',       '',          '计科2201班', 0, 0);

-- 学生设置
INSERT INTO `student_setting` (`student_no`, `avatar`, `message_enabled`) VALUES
('2022001001', '', 1);

SELECT '数据库初始化完成' AS result;
