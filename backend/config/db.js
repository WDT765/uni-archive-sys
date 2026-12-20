// MySQL 数据库连接配置
// 支持环境变量覆盖；未设置时沿用原默认值，避免覆盖本机已有配置
// 启动示例（PowerShell）：$env:DB_PASSWORD='你的密码'; node app.js
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '123456',
  database: process.env.DB_NAME || 'uni_archive_sys',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  // DATETIME 直接返回 'YYYY-MM-DD HH:mm:ss' 字符串，避免 ISO 格式影响前端展示与快照还原
  dateStrings: true
});

// 统一执行SQL的方法，业务代码中直接调用 query(sql, params)
function query(sql, params = []) {
  return pool.execute(sql, params);
}

module.exports = { pool, query };
