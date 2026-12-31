import express from 'express';
import session from 'express-session';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {query, transaction, initialize} from './db.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const production = Boolean(process.env.RENDER);
const secret = process.env.SESSION_SECRET || process.env.DJANGO_SECRET_KEY;
if (production && !secret) throw new Error('Set SESSION_SECRET in Render Environment.');
const sessionSecret = secret || crypto.randomBytes(48).toString('hex');
const photos = JSON.parse(fs.readFileSync(path.join(root, 'market-photos.json'), 'utf8'));
await initialize(photos);

class DatabaseSessions extends session.Store {
  get(sid, cb) {
    query('SELECT data FROM sessions WHERE sid=? AND expires>?', [sid, Date.now()])
      .then(r => cb(null, r.rows[0] ? JSON.parse(r.rows[0].data) : null)).catch(cb);
  }
  set(sid, value, cb = () => {}) {
    const expires = value.cookie?.expires ? new Date(value.cookie.expires).getTime() : Date.now() + 2592000000;
    query('INSERT INTO sessions (sid,data,expires) VALUES (?,?,?) ON CONFLICT (sid) DO UPDATE SET data=excluded.data, expires=excluded.expires',
      [sid, JSON.stringify(value), expires]).then(() => cb()).catch(cb);
  }
  destroy(sid, cb = () => {}) {
    query('DELETE FROM sessions WHERE sid=?', [sid]).then(() => cb()).catch(cb);
  }
}
app.set('view engine', 'ejs');
app.set('views', path.join(root, 'views'));
if (production) app.set('trust proxy', 1);
app.use('/static', express.static(path.join(root, 'static')));
app.use(express.urlencoded({extended: false, limit: '32kb'}));
app.use(session({store: new DatabaseSessions(), secret: sessionSecret, resave: false, saveUninitialized: false,
  cookie: {httpOnly: true, sameSite: 'lax', secure: production, maxAge: 2592000000}}));
app.use((req, res, next) => {
  req.session.cart ||= {};
  req.session.csrf ||= crypto.randomBytes(24).toString('hex');
  res.locals.csrf = req.session.csrf;
  res.locals.user = req.session.user || null;
  res.locals.cartCount = Object.values(req.session.cart).reduce((a,b) => a + b, 0);
  res.locals.money = cents => '₹' + (Number(cents) / 100).toLocaleString('en-IN', {maximumFractionDigits: 2});
  res.locals.notice = req.session.notice || '';
  delete req.session.notice;
  if (req.method === 'POST' && req.body.csrf !== req.session.csrf) return res.status(403).send('Please refresh the page and try again.');
  next();
});
const requireUser = (req, res, next) => req.session.user ? next() : res.redirect('/login?checkout=1');
async function lines(req, run = query) {
  const cart = req.session.cart || {};
  const result = [];
  for (const [id, quantity] of Object.entries(cart)) {
    const {rows} = await run('SELECT * FROM products WHERE id=?', [Number(id)]);
    if (rows[0] && quantity > 0) result.push({...rows[0], quantity, subtotal: Number(rows[0].price) * quantity});
  }
  return {items: result, total: result.reduce((sum, p) => sum + p.subtotal, 0)};
}
app.get('/', async (req, res) => {
  const {rows} = await query('SELECT * FROM products ORDER BY id');
  const categories = [...new Set(rows.map(p => p.category))];
  const q = String(req.query.q || '').toLowerCase().trim(), category = String(req.query.category || '');
  const products = rows.filter(p => (!category || p.category === category) && (!q || (p.name + ' ' + p.category).toLowerCase().includes(q)));
  res.render('catalog', {products, categories, category, q});
});
app.get('/product/:slug', async (req, res) => {
  const {rows} = await query('SELECT * FROM products WHERE slug=?', [req.params.slug]);
  if (!rows[0]) return res.sendStatus(404);
  res.render('detail', {p: rows[0]});
});
app.post('/cart/add', async (req, res) => {
  const id = Number(req.body.id), quantity = Math.max(1, Math.min(99, Math.floor(Number(req.body.quantity) || 1)));
  const {rows} = await query('SELECT * FROM products WHERE id=?', [id]);
  if (!rows[0]) return res.sendStatus(404);
  const count = Math.min(rows[0].stock, (req.session.cart[id] || 0) + quantity);
  if (count) req.session.cart[id] = count;
  req.session.notice = count ? 'Product saved to your bag.' : 'This product is out of stock.';
  res.redirect('/cart');
});
app.get('/cart', async (req, res) => res.render('cart', await lines(req)));
app.post('/cart/update', async (req, res) => {
  const id = Number(req.body.id), quantity = Math.max(0, Math.floor(Number(req.body.quantity) || 0));
  const {rows} = await query('SELECT stock FROM products WHERE id=?', [id]);
  if (!rows[0]) return res.sendStatus(404);
  if (quantity) req.session.cart[id] = Math.min(quantity, rows[0].stock);
  else delete req.session.cart[id];
  res.redirect('/cart');
});
app.get('/register', (req, res) => res.render('auth', {register: true, error: '', checkout: false}));
app.get('/login', (req, res) => res.render('auth', {register: false, error: '', checkout: req.query.checkout === '1'}));
app.post('/register', async (req, res) => {
  const username = String(req.body.username || '').trim(), password = String(req.body.password || '');
  const fail = error => res.status(400).render('auth', {register: true, error, checkout: false});
  if (username.length < 3 || username.length > 100 || password.length < 8 || Buffer.byteLength(password) > 72) return fail('Use a username of 3–100 characters and a password of at least 8 characters.');
  const found = await query('SELECT id FROM users WHERE username=?', [username]);
  if (found.rows.length) return fail('That username is already in use.');
  const hash = await bcrypt.hash(password, 12);
  try {
    const {rows} = await query('INSERT INTO users (username,password) VALUES (?,?) RETURNING id', [username, hash]);
    req.session.user = {id: rows[0].id, username};
    res.redirect('/');
  } catch (e) { if (e.code === '23505' || String(e.message).includes('UNIQUE')) return fail('That username is already in use.'); throw e; }
});
app.post('/login', async (req, res) => {
  const username = String(req.body.username || '').trim(), password = String(req.body.password || '');
  const {rows} = await query('SELECT * FROM users WHERE username=?', [username]);
  if (!rows[0] || !await bcrypt.compare(password, rows[0].password))
    return res.status(400).render('auth', {register: false, error: 'Invalid username or password.', checkout: req.body.checkout === '1'});
  req.session.user = {id: rows[0].id, username};
  res.redirect(req.body.checkout === '1' ? '/checkout' : '/');
});
app.post('/logout', (req, res) => { delete req.session.user; res.redirect('/'); });
app.get('/checkout', requireUser, async (req, res) => {
  const data = await lines(req);
  if (!data.items.length) return res.redirect('/cart');
  res.render('checkout', {...data, error: ''});
});
app.post('/checkout', requireUser, async (req, res) => {
  const fullName = String(req.body.full_name || '').trim().slice(0,120);
  const address = String(req.body.address || '').trim().slice(0,1000);
  const data = await lines(req);
  if (!data.items.length) return res.redirect('/cart');
  if (!fullName || !address) return res.status(400).render('checkout', {...data, error: 'Enter your name and address.'});
  try {
    await transaction(async run => {
      let total = 0;
      const current = [];
      for (const item of data.items) {
        const changed = await run('UPDATE products SET stock=stock-? WHERE id=? AND stock>=?', [item.quantity, item.id, item.quantity]);
        if (!changed.rowCount) throw new Error('Insufficient stock');
        const {rows} = await run('SELECT * FROM products WHERE id=?', [item.id]);
        total += Number(rows[0].price) * item.quantity;
        current.push({...rows[0], quantity: item.quantity});
      }
      const {rows} = await run('INSERT INTO orders (user_id,full_name,address,total,created) VALUES (?,?,?,?,?) RETURNING id',
        [req.session.user.id, fullName, address, total, new Date().toISOString()]);
      for (const item of current) await run('INSERT INTO order_items (order_id,product_id,name,price,quantity) VALUES (?,?,?,?,?)',
        [rows[0].id, item.id, item.name, item.price, item.quantity]);
    });
  } catch (e) {
    if (e.message === 'Insufficient stock') return res.status(400).render('checkout', {...data, error: 'An item is out of stock. Update your bag.'});
    throw e;
  }
  req.session.cart = {};
  req.session.notice = 'Your order was placed.';
  res.redirect('/orders');
});
app.get('/orders', requireUser, async (req, res) => {
  const {rows} = await query('SELECT * FROM orders WHERE user_id=? ORDER BY id DESC', [req.session.user.id]);
  res.render('orders', {orders: rows});
});
app.use((err, req, res, next) => {
  console.error(err.message);
  res.status(500).send('Something went wrong. Please try again.');
});
app.listen(Number(process.env.PORT || 8000), '0.0.0.0', () => console.log('Aural Store is running.'));
