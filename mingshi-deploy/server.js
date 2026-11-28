require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cookieSession = require('cookie-session');
const bcrypt = require('bcryptjs');
const { createClient } = require('@supabase/supabase-js');
const { rateLimit } = require('express-rate-limit');

const required = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'ADMIN_USERNAME', 'ADMIN_PASSWORD_HASH', 'SESSION_KEYS'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`Missing required environment variables: ${missing.join(', ')}`);
  process.exit(1);
}

const app = express();
const isProduction = process.env.NODE_ENV === 'production';
const supabaseAdmin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false }
});

app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '20kb' }));
app.use(cookieSession({
  name: 'mingshi_admin',
  keys: process.env.SESSION_KEYS.split(',').map((v) => v.trim()).filter(Boolean),
  httpOnly: true,
  secure: isProduction,
  sameSite: 'strict',
  maxAge: 8 * 60 * 60 * 1000
}));

const adminLoginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: 'draft-7', legacyHeaders: false });

app.get('/api/config', (_req, res) => {
  res.json({ supabaseUrl: process.env.SUPABASE_URL, supabaseAnonKey: process.env.SUPABASE_ANON_KEY });
});

function requireAdmin(req, res, next) {
  if (!req.session || req.session.admin !== process.env.ADMIN_USERNAME) {
    return res.status(401).json({ error: '请先登录管理员后台' });
  }
  next();
}

app.post('/api/admin/login', adminLoginLimiter, async (req, res) => {
  const username = String(req.body.username || '');
  const password = String(req.body.password || '');
  const validUser = username === process.env.ADMIN_USERNAME;
  const validPassword = await bcrypt.compare(password, process.env.ADMIN_PASSWORD_HASH).catch(() => false);
  if (!validUser || !validPassword) return res.status(401).json({ error: '管理员账号或密码不正确' });
  req.session = { admin: process.env.ADMIN_USERNAME };
  res.json({ ok: true });
});

app.post('/api/admin/logout', requireAdmin, (req, res) => {
  req.session = null;
  res.json({ ok: true });
});

app.get('/api/admin/me', requireAdmin, (_req, res) => res.json({ username: process.env.ADMIN_USERNAME }));

app.get('/api/admin/members', requireAdmin, async (_req, res) => {
  const { data, error } = await supabaseAdmin
    .from('profiles')
    .select('id,email,display_name,points,status,created_at')
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) return res.status(500).json({ error: '读取会员失败：' + error.message });
  res.json({ members: data || [] });
});

app.post('/api/admin/points', requireAdmin, async (req, res) => {
  const userId = String(req.body.userId || '');
  const delta = Number(req.body.delta);
  const reason = String(req.body.reason || '').trim();
  if (!userId || !Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 1000000 || !reason || reason.length > 200) {
    return res.status(400).json({ error: '请填写有效的会员、积分数量和原因（1至200字）' });
  }
  const { data, error } = await supabaseAdmin.rpc('admin_adjust_points', {
    p_user_id: userId,
    p_delta: delta,
    p_reason: reason,
    p_operator_email: process.env.ADMIN_USERNAME
  });
  if (error) return res.status(400).json({ error: '积分调整失败：' + error.message });
  res.json({ ok: true, points: data });
});

app.post('/api/admin/member-status', requireAdmin, async (req, res) => {
  const userId = String(req.body.userId || '');
  const status = String(req.body.status || '');
  if (!userId || !['active', 'disabled'].includes(status)) return res.status(400).json({ error: '参数不正确' });
  const { error } = await supabaseAdmin.from('profiles').update({ status }).eq('id', userId);
  if (error) return res.status(400).json({ error: '修改会员状态失败：' + error.message });
  res.json({ ok: true });
});

app.use(express.static('public'));
app.get('/admin', (_req, res) => res.sendFile(require('path').join(__dirname, 'public', 'admin.html')));
app.get('*', (_req, res) => res.sendFile(require('path').join(__dirname, 'public', 'index.html')));

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`铭仕网站运行于端口 ${port}`));
