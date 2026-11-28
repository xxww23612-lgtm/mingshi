const bcrypt = require('bcryptjs');
const password = process.argv[2];
if (!password || password.length < 12) {
  console.error('用法：npm run make-admin-hash -- "至少12位的管理员密码"');
  process.exit(1);
}
console.log(bcrypt.hashSync(password, 12));
