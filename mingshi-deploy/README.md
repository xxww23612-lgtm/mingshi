# 铭仕网站部署包

本项目包含会员网站、Supabase 邮箱注册/登录、会员积分展示、独立管理员后台。

## 重要安全说明
- 不要把 `.env` 上传到 GitHub。
- `SUPABASE_SERVICE_ROLE_KEY` / `sb_secret_` / `service_role` 是服务器私密密钥，只能放在 Render 环境变量。
- 管理员后台地址为 `/admin`。
- 会员只能读取自己的资料与积分流水；积分只能由服务器管理员接口调整。
- 此项目是可测试的第一版。正式运营前建议增加邮件模板、密码重置、审计日志、备份和监控。

## 1. Supabase 数据库
你此前已经建立 `profiles` 和 `point_ledger` 表。打开 Supabase -> SQL Editor，新建查询，把 `supabase-setup.sql` 全部粘贴并运行一次。这会创建安全的积分调整函数。

在 Supabase -> Authentication -> URL Configuration 中，部署后把网站地址添加到 Site URL / Redirect URLs，例如 `https://你的服务名.onrender.com/**`。

## 2. 管理员密码哈希
在本地安装 Node.js 20+，在项目目录运行：

```bash
npm install
npm run make-admin-hash -- "你的强管理员密码至少12位"
```

复制命令输出的 bcrypt 哈希，填入 Render 的 `ADMIN_PASSWORD_HASH`。不要把明文密码或哈希提交到 GitHub。管理员账号可在 `ADMIN_USERNAME` 设置。

## 3. Render 环境变量
在 Render 创建 Web Service，连接此 GitHub 仓库，Runtime 选 Node，Build Command 为 `npm install`，Start Command 为 `npm start`。添加以下环境变量：

- `NODE_ENV` = `production`
- `SUPABASE_URL` = Supabase 项目 URL
- `SUPABASE_ANON_KEY` = Supabase Publishable Key（或 anon 公钥）
- `SUPABASE_SERVICE_ROLE_KEY` = Supabase Secret Key（或 service_role 私钥）
- `ADMIN_USERNAME` = 管理员登录账号
- `ADMIN_PASSWORD_HASH` = 上一步生成的 bcrypt 哈希
- `SESSION_KEYS` = 两段长随机字符串，以英文逗号分隔

不要把密钥写进代码或 GitHub。

## 4. 功能
- `/`：会员注册、邮箱验证、登录、积分与积分流水查看。
- `/admin`：独立管理员登录、查看会员、启用/停用会员、增加/扣除积分。

注意：Render 免费服务会休眠，且不能依赖本地文件持久化；本项目数据保存在 Supabase，不依赖本地数据库文件。免费服务不承诺生产级可用性。
