// 密码工具：兼容种子数据的明文密码与新增用户的 sha256 哈希
// 无需额外依赖，使用 Node 内置 crypto
const crypto = require('crypto');

const SALT = 'uni_archive_sys_2026';

function hashPassword(password) {
  return crypto.createHash('sha256').update(SALT + String(password)).digest('hex');
}

// 数据库存的是 64 位十六进制 → 按哈希校验；否则按明文校验（兼容初始化数据）
function verifyPassword(input, stored) {
  if (!input || !stored) return false;
  if (/^[a-f0-9]{64}$/i.test(String(stored))) {
    return hashPassword(input) === String(stored).toLowerCase();
  }
  return String(input) === String(stored);
}

module.exports = { hashPassword, verifyPassword };
