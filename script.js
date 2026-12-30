/* ═══════════════════════════════════════════════════════════
   لرمارکت — نسخه کامل (خرید مهمان + Supabase + حالت محلی)
   ═══════════════════════════════════════════════════════════ */

var CONFIG = {
  brandName: 'لرمارکت',
  slogan: 'تازه، سریع، به‌صرفه',
  defaultAdminPass: 'mehrshop123',
  imageBucket: 'products',
  imageMaxSize: 800,
  imageQuality: 0.8,
  defaultShipCost: 30000,
  defaultFreeShipOver: 500000
};
var ADMIN_EMAILS = ['admin@larmarket.ir', 'heradmmk@gmail.com', 'afsungar60@gmail.com'];

var sb = null, dbConnected = false, supabaseReachable = false;
var products = [], orders = [], coupons = [], categories = [], reviews = [], reviewsByProduct = {}, addresses = [], notifications = [];
var cart = loadLS('mehr_cart', {});
var wishlist = loadLS('mehr_wish_guest', []);
var user = null, userProfile = null;
var adminAuth = sessionStorage.getItem('mehr_admin') === '1';
var adminPass = loadLS('mehr_adminpass', CONFIG.defaultAdminPass);
var aiCfg = loadLS('mehr_ai', { key: '', model: 'gemini-2.0-flash' });
var pexelsKey = loadLS('mehr_pexels', '');
var shipCfg = loadLS('mehr_shipping', { cost: CONFIG.defaultShipCost, freeOver: CONFIG.defaultFreeShipOver });
var banner = loadLS('mehr_banner', { url: '🌿', text: '' });
var shopInfo = loadLS('mehr_shopinfo', {
  brand: 'لرمارکت', slogan: 'تازه، سریع، به‌صرفه', phone: '', email: '', address: '',
  topBar: '🌿 لرمارکت | تازه، سریع، به‌صرفه',
  story: 'لرمارکت با هدف ساده‌ای شروع شد: خرید روزمره باید سریع، ساده و به‌صرفه باشه.'
});
var supabaseCfg = loadLS('mehr_supabase', { url: '', key: '' });

var activeCat = 'همه', searchQuery = '', currentProduct = null, activeCoupon = null;
var pendingImages = [], editingId = null, isLoading = true;
var ordersFilter = 'all', reviewsFilter = 'pending';
var sortBy = 'new', filterInStock = false, filterDiscount = false, filterMinPrice = '', filterMaxPrice = '';
var currentPage = 1, itemsPerPage = 12, infiniteScrollMode = true;
var salesChartInstance = null, viewsChartInstance = null;
var aiGenData = { images: [], selectedImages: [] };
var currentViewingOrder = null;
var checkoutMode = false;

/* ───────── ابزارها ───────── */
function $(id) { return document.getElementById(id); }
function safeSet(id, prop, val) { var el = $(id); if (el) el[prop] = val; }
function safeText(id, txt) { var el = $(id); if (el) el.textContent = txt; }
function fmt(n) { return Number(n || 0).toLocaleString('fa-IR'); }
function loadLS(k, d) { try { var v = localStorage.getItem(k); return v !== null ? JSON.parse(v) : d; } catch (e) { return d; } }
function saveLS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
var _lastUid = 0;
function uid() { var now = Date.now(); if (now <= _lastUid) now = _lastUid + 1; _lastUid = now; return now * 100 + Math.floor(Math.random() * 90 + 10); }
function sameId(a, b) { return String(a) === String(b); }
function trackOf(o) { return String(o.id).slice(-8); }

function normalizeText(s) {
  if (!s) return '';
  return String(s).toLowerCase().replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[ةۀ]/g, 'ه').replace(/[أإآا]/g, 'ا').replace(/[ؤو]/g, 'و').replace(/[ئ]/g, 'ی').replace(/[\u064B-\u0652]/g, '').replace(/[\u200C\u200F\u200E]/g, ' ').replace(/\s+/g, ' ').trim();
}
function matchesSearch(name, q) {
  if (!q) return true;
  var n = normalizeText(name), qq = normalizeText(q);
  if (!qq) return true;
  return qq.split(' ').filter(Boolean).every(function (w) { return n.indexOf(w) > -1; });
}

function showToast(msg, type) {
  type = type || 'info';
  var c = $('toastContainer');
  if (!c) { console.log(msg); return; }
  var t = document.createElement('div');
  t.className = 'toast ' + type;
  var icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  t.innerHTML = '<span>' + (icons[type] || '') + '</span><span>' + esc(msg) + '</span>';
  c.appendChild(t);
  setTimeout(function () { t.classList.add('hide'); setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 300); }, 3500);
}

var STATUS_LABELS = {
  pending: { label: 'در انتظار', icon: '⏳', cls: 'status-pending' },
  processing: { label: 'در حال پردازش', icon: '🔄', cls: 'status-processing' },
  shipped: { label: 'ارسال شده', icon: '🚚', cls: 'status-shipped' },
  delivered: { label: 'تحویل داده شده', icon: '✅', cls: 'status-delivered' },
  cancelled: { label: 'لغو شده', icon: '❌', cls: 'status-cancelled' }
};

/* ───────── Supabase ───────── */
function initSupabase() {
  sb = null; dbConnected = false; supabaseReachable = false;
  var url = (supabaseCfg.url || '').trim().replace(/\/+$/, '');
  var key = (supabaseCfg.key || '').trim();
  if (!url || !key) return false;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)) return false;
  if (!window.supabase) return false;
  try { sb = window.supabase.createClient(url, key); dbConnected = true; return true; } catch (e) { return false; }
}

async function checkSupabaseReachable() {
  if (!sb) { supabaseReachable = false; return false; }
  try {
    var res = await sb.from('products').select('id').limit(1);
    if (res && !res.error) { supabaseReachable = true; return true; }
    supabaseReachable = false; dbConnected = false; return false;
  } catch (e) { supabaseReachable = false; dbConnected = false; return false; }
}

/* ───────── دیتابیس محلی ───────── */
function loadLocalDB() {
  products = loadLS('mehr_local_products', []);
  orders = loadLS('mehr_local_orders', []);
  coupons = loadLS('mehr_local_coupons', []);
  reviews = loadLS('mehr_local_reviews', []);
  categories = loadLS('mehr_local_categories', []);
  if (!categories.length) {
    categories = [
      { id: 1, name: 'مواد غذایی', icon: '🥦', sort_order: 1 },
      { id: 2, name: 'خوراکی', icon: '🍫', sort_order: 2 },
      { id: 3, name: 'بهداشتی و شخصی', icon: '🧴', sort_order: 3 },
      { id: 4, name: 'نوشیدنی', icon: '🥤', sort_order: 4 }
    ];
    saveLS('mehr_local_categories', categories);
  }
  rebuildReviewsMap();
}
function saveLocalDB() {
  saveLS('mehr_local_products', products);
  saveLS('mehr_local_orders', orders);
  saveLS('mehr_local_coupons', coupons);
  saveLS('mehr_local_reviews', reviews);
  saveLS('mehr_local_categories', categories);
}
function rebuildReviewsMap() {
  reviewsByProduct = {};
  reviews.forEach(function (r) { var k = String(r.product_id); if (!reviewsByProduct[k]) reviewsByProduct[k] = []; reviewsByProduct[k].push(r); });
}

/* ───────── احراز هویت (برای ادمین/اعضا) ───────── */
function getLocalUsers() { return loadLS('mehr_local_users', []); }
function saveLocalUsers(u) { saveLS('mehr_local_users', u); }
function localHash(p) { var h = 0; for (var i = 0; i < p.length; i++) { h = ((h << 5) - h) + p.charCodeAt(i); h |= 0; } return 'h' + Math.abs(h); }
function isAdmin() { if (!user || !user.email) return false; var e = String(user.email).toLowerCase().trim(); return ADMIN_EMAILS.some(function (a) { return a.toLowerCase() === e; }); }

async function checkSession() {
  if (sb && dbConnected) {
    try {
      var r = await sb.auth.getSession();
      if (r && r.data && r.data.session && r.data.session.user) {
        user = r.data.session.user;
        await loadUserProfile(); await loadUserWishlist(); updateAuthUI(); return;
      }
    } catch (e) {}
  }
  var ls = loadLS('mehr_local_session', null);
  if (ls && ls.email) {
    var found = getLocalUsers().find(function (u) { return u.email === ls.email; });
    if (found) {
      user = { id: found.id, email: found.email, user_metadata: { name: found.name } };
      userProfile = { id: found.id, email: found.email, name: found.name, phone: found.phone || '' };
    }
  }
  updateAuthUI();
}

async function loadUserProfile() {
  if (!sb || !user) return;
  try {
    var r = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
    if (r.data) userProfile = r.data;
    else {
      var m = user.user_metadata || {}, n = m.name || (user.email ? user.email.split('@')[0] : 'کاربر');
      try { await sb.from('profiles').insert({ id: user.id, email: user.email, name: n }); } catch (e) {}
      userProfile = { id: user.id, email: user.email, name: n };
    }
  } catch (e) {}
}
async function loadUserWishlist() {
  if (!sb || !user) return;
  try {
    var r = await sb.from('user_wishlist').select('product_id').eq('user_id', user.id);
    (r.data || []).forEach(function (x) { if (!wishlist.some(function (id) { return sameId(id, x.product_id); })) wishlist.push(x.product_id); });
    updateWishCount();
  } catch (e) {}
}

async function signUp(email, password, name) {
  email = email.toLowerCase().trim();
  if (sb && dbConnected) {
    try {
      var r = await sb.auth.signUp({ email: email, password: password, options: { data: { name: name } } });
      if (r.error) {
        if (String(r.error.message).toLowerCase().indexOf('failed to fetch') > -1) throw new Error('NETWORK_FALLBACK');
        throw r.error;
      }
      if (r.data && r.data.session) {
        user = r.data.user;
        try { await sb.from('profiles').insert({ id: user.id, email: email, name: name }); } catch (e) {}
        userProfile = { id: user.id, email: email, name: name };
        updateAuthUI(); return { local: false };
      }
      return { local: false, needConfirm: true };
    } catch (err) { if (err.message !== 'NETWORK_FALLBACK') throw err; }
  }
  var users = getLocalUsers();
  if (users.some(function (u) { return u.email === email; })) throw new Error('این ایمیل قبلاً ثبت شده است');
  var nu = { id: 'local_' + uid(), email: email, name: name, pass: localHash(password), phone: '' };
  users.push(nu); saveLocalUsers(users);
  user = { id: nu.id, email: nu.email, user_metadata: { name: nu.name } };
  userProfile = { id: nu.id, email: nu.email, name: nu.name, phone: '' };
  saveLS('mehr_local_session', { email: nu.email });
  updateAuthUI(); return { local: true };
}

async function signIn(email, password) {
  email = email.toLowerCase().trim();
  if (sb && dbConnected) {
    try {
      var r = await sb.auth.signInWithPassword({ email: email, password: password });
      if (r.error) {
        if (String(r.error.message).toLowerCase().indexOf('failed to fetch') > -1) throw new Error('NETWORK_FALLBACK');
        throw r.error;
      }
      user = r.data.user;
      await loadUserProfile(); await loadUserWishlist(); updateAuthUI(); return { local: false };
    } catch (err) { if (err.message !== 'NETWORK_FALLBACK') throw err; }
  }
  var found = getLocalUsers().find(function (u) { return u.email === email; });
  if (!found || found.pass !== localHash(password)) throw new Error('ایمیل یا رمز عبور اشتباه است');
  user = { id: found.id, email: found.email, user_metadata: { name: found.name } };
  userProfile = { id: found.id, email: found.email, name: found.name, phone: found.phone || '' };
  saveLS('mehr_local_session', { email: found.email });
  updateAuthUI(); return { local: true };
}

async function doLogout() {
  if (!confirm('از حساب خارج می‌شوی؟')) return;
  try { if (sb) await sb.auth.signOut(); } catch (e) {}
  saveLS('mehr_local_session', null);
  user = null; userProfile = null; addresses = []; adminAuth = false;
  sessionStorage.removeItem('mehr_admin');
  wishlist = loadLS('mehr_wish_guest', []);
  updateAuthUI(); updateWishCount(); renderProducts(); go('home');
  showToast('خارج شدی 🌿', 'success');
}

function updateAuthUI() {
  var b = $('userBtn');
  if (b) {
    if (user) { var n = (userProfile && userProfile.name) || (user.email ? user.email.split('@')[0] : 'کاربر'); b.textContent = '👤 ' + n; }
    else b.textContent = 'ورود';
  }
  var l = $('adminFooterLink');
  if (l) l.style.display = isAdmin() ? '' : 'none';
}

/* ───────── اعلان‌ها ───────── */
function addNotif(text, type) {
  notifications.unshift({ text: text, type: type || 'info', date: new Date().toLocaleString('fa-IR'), read: false });
  if (notifications.length > 50) notifications = notifications.slice(0, 50);
  saveLS('mehr_notifs', notifications); renderNotifDot();
}
function renderNotifDot() {
  var unread = notifications.filter(function (n) { return !n.read; }).length;
  var d = $('notifDot');
  if (d) { if (unread > 0) { d.textContent = fmt(unread); d.classList.remove('hidden'); } else d.classList.add('hidden'); }
}
function toggleNotifs() {
  var m = $('notifModal'); if (!m) return;
  if (m.classList.contains('open')) { m.classList.remove('open'); return; }
  var l = $('notifList');
  if (l) {
    if (!notifications.length) l.innerHTML = '<p style="text-align:center;color:var(--muted);padding:20px;">اعلانی نیست</p>';
    else l.innerHTML = notifications.map(function (n) {
      return '<div style="padding:10px;border-bottom:1px solid var(--border);font-size:.85rem;' + (n.read ? '' : 'background:var(--input-bg);') + '"><div>' + esc(n.text) + '</div><div style="font-size:.72rem;color:var(--muted);margin-top:4px;">' + esc(n.date) + '</div></div>';
    }).join('');
  }
  m.classList.add('open');
  notifications.forEach(function (n) { n.read = true; });
  saveLS('mehr_notifs', notifications); renderNotifDot();
}
function closeNotifModal() { if ($('notifModal')) $('notifModal').classList.remove('open'); }

/* ───────── بارگذاری داده‌ها ───────── */
async function dbLoadAll() {
  if (sb && dbConnected && supabaseReachable) {
    try {
      var rs = await Promise.all([
        sb.from('products').select('*').order('created_at', { ascending: false }),
        sb.from('orders').select('*').order('created_at', { ascending: false }),
        sb.from('coupons').select('*').order('created_at', { ascending: false }),
        sb.from('reviews').select('*').order('created_at', { ascending: false }),
        sb.from('categories').select('*').order('sort_order', { ascending: true })
      ]);
      products = rs[0].data || []; orders = rs[1].data || [];
      coupons = rs[2].data || []; reviews = rs[3].data || []; categories = rs[4].data || [];
      var localOrders = loadLS('mehr_local_orders', []);
      var seen = {}; orders.forEach(function (o) { seen[String(o.id)] = 1; });
      var missing = [];
      localOrders.forEach(function (o) { if (!seen[String(o.id)]) { orders.push(o); missing.push(o); } });
      orders.sort(function (a, b) { var da = a.created_at || '', db = b.created_at || ''; if (da > db) return -1; if (da < db) return 1; return Number(b.id) - Number(a.id); });
      rebuildReviewsMap();
      missing.forEach(function (o) { Promise.resolve(sb.from('orders').insert(o)).catch(function () {}); });
      return;
    } catch (e) { console.warn('dbLoadAll fallback:', e); }
  }
  loadLocalDB();
  // در حالت محلی هم سفارش‌های مهمان را از localStorage بخوان
  var guestOrders = loadLS('mehr_guest_orders', []);
  if (guestOrders.length) {
    var seen2 = {}; orders.forEach(function (o) { seen2[String(o.id)] = 1; });
    guestOrders.forEach(function (o) { if (!seen2[String(o.id)]) orders.push(o); });
    orders.sort(function (a, b) { return Number(b.id) - Number(a.id); });
  }
}

async function loadAddresses() {
  if (!user) { addresses = []; return; }
  if (sb && dbConnected && user && String(user.id).indexOf('local_') !== 0) {
    try { var r = await sb.from('addresses').select('*').eq('user_id', user.id).order('created_at', { ascending: false }); addresses = r.data || []; return; } catch (e) {}
  }
  var all = loadLS('mehr_local_addresses', {}); addresses = all[user.id] || [];
}
async function loadUserOrders() {
  if (!user) return [];
  if (sb && dbConnected && String(user.id).indexOf('local_') !== 0) {
    try { var r = await sb.from('orders').select('*').eq('user_id', user.id).order('created_at', { ascending: false }); return r.data || []; } catch (e) {}
  }
  return orders.filter(function (o) { return sameId(o.user_id, user.id); });
}

/* ───────── عملیات DB ───────── */
async function dbInsertProduct(p) {
  if (sb && dbConnected && supabaseReachable) {
    try {
      var r = await sb.from('products').insert(p).select();
      if (!r.error && r.data && r.data[0]) { products.unshift(r.data[0]); saveLocalDB(); return true; }
    } catch (e) {}
  }
  products.unshift(p); saveLocalDB(); return true;
}
async function dbDeleteProduct(id) {
  if (sb && dbConnected && supabaseReachable) {
    try {
      var p = products.find(function (x) { return sameId(x.id, id); });
      if (p) {
        var urls = Array.isArray(p.images) ? p.images : (p.image ? [p.image] : []);
        var fs = urls.filter(function (u) { return u && u.indexOf('/storage/v1/object/public/' + CONFIG.imageBucket + '/') > -1; }).map(function (u) { return u.split('/').pop(); });
        if (fs.length) { try { await sb.storage.from(CONFIG.imageBucket).remove(fs); } catch (e) {} }
      }
      await sb.from('products').delete().eq('id', id);
    } catch (e) {}
  }
  products = products.filter(function (x) { return !sameId(x.id, id); }); saveLocalDB();
}
async function dbUpdateProduct(id, up) {
  var idx = products.findIndex(function (x) { return sameId(x.id, id); });
  if (idx > -1) { Object.keys(up).forEach(function (k) { products[idx][k] = up[k]; }); saveLocalDB(); }
  if (sb && dbConnected && supabaseReachable) { try { await sb.from('products').update(up).eq('id', id); } catch (e) {} }
}
async function dbInsertOrder(o) {
  if (sb && dbConnected && supabaseReachable && (o.user_id === null || String(o.user_id).indexOf('local_') !== 0)) {
    try {
      var r = await sb.from('orders').insert(o).select();
      if (r.error) throw r.error;
      if (r.data && r.data[0]) { orders.unshift(r.data[0]); saveLocalDB(); return true; }
    } catch (e) { console.warn('order insert fallback:', e); }
  }
  orders.unshift(o); saveLocalDB();
  // نگه‌داشتن سفارش مهمان در حافظه مخصوص
  if (!o.user_id) {
    var g = loadLS('mehr_guest_orders', []); g.unshift(o);
    if (g.length > 200) g = g.slice(0, 200);
    saveLS('mehr_guest_orders', g);
  }
  return true;
}
async function dbInsertCoupon(c) {
  if (sb && dbConnected && supabaseReachable) {
    try { var r = await sb.from('coupons').insert(c).select(); if (!r.error && r.data && r.data[0]) { coupons.unshift(r.data[0]); saveLocalDB(); return true; } } catch (e) {}
  }
  coupons.unshift(c); saveLocalDB(); return true;
}
async function dbDeleteCoupon(id) {
  if (sb && dbConnected && supabaseReachable) { try { await sb.from('coupons').delete().eq('id', id); } catch (e) {} }
  coupons = coupons.filter(function (c) { return !sameId(c.id, id); }); saveLocalDB();
}
async function dbInsertCategory(c) {
  if (sb && dbConnected && supabaseReachable) {
    try { var r = await sb.from('categories').insert(c).select(); if (!r.error && r.data && r.data[0]) { categories.push(r.data[0]); saveLocalDB(); return true; } } catch (e) {}
  }
  categories.push(c); saveLocalDB(); return true;
}
async function dbDeleteCategory(id) {
  if (sb && dbConnected && supabaseReachable) { try { await sb.from('categories').delete().eq('id', id); } catch (e) {} }
  categories = categories.filter(function (c) { return !sameId(c.id, id); }); saveLocalDB();
}

/* ───────── عکس‌ها ───────── */
function compressImageToDataURL(file) {
  return new Promise(function (res, rej) {
    if (!file.type || file.type.indexOf('image/') !== 0) { rej(new Error('فایل عکس نیست')); return; }
    var rd = new FileReader();
    rd.onload = function (e) {
      var img = new Image();
      img.onload = function () {
        var c = document.createElement('canvas');
        var w = img.width, h = img.height, mx = CONFIG.imageMaxSize;
        if (w > h) { if (w > mx) { h = Math.round(h * mx / w); w = mx; } }
        else { if (h > mx) { w = Math.round(w * mx / h); h = mx; } }
        c.width = w; c.height = h;
        var ct = c.getContext('2d'); ct.fillStyle = '#fff'; ct.fillRect(0, 0, w, h); ct.drawImage(img, 0, 0, w, h);
        res(c.toDataURL('image/jpeg', CONFIG.imageQuality));
      };
      img.onerror = function () { rej(new Error('خطا در خواندن عکس')); };
      img.src = e.target.result;
    };
    rd.onerror = function () { rej(new Error('خطا در خواندن فایل')); };
    rd.readAsDataURL(file);
  });
}
async function uploadOneImage(file) {
  var dataUrl = await compressImageToDataURL(file);
  if (sb && dbConnected && supabaseReachable) {
    try {
      var res = await fetch(dataUrl); var blob = await res.blob();
      var n = 'product_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8) + '.jpg';
      var r = await sb.storage.from(CONFIG.imageBucket).upload(n, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false });
      if (!r.error) return sb.storage.from(CONFIG.imageBucket).getPublicUrl(n).data.publicUrl;
    } catch (e) {}
  }
  return dataUrl;
}
async function handleImagesSelect(e) {
  var fs = Array.from(e.target.files || []);
  if (!fs.length) return;
  var st = $('imageStatus'), pr = $('uploadProgress'), prb = $('uploadProgressBar');
  if (pr) pr.classList.add('show');
  var ok = 0, fl = 0;
  for (var i = 0; i < fs.length; i++) {
    if (st) st.textContent = '⏳ آپلود ' + (i + 1) + ' از ' + fs.length + '...';
    if (prb) prb.style.width = Math.round((i / fs.length) * 100) + '%';
    var f = fs[i], t = URL.createObjectURL(f);
    pendingImages.push({ url: t, uploading: true, tempUrl: t });
    renderImagesGrid();
    try {
      var ru = await uploadOneImage(f);
      var idx = pendingImages.findIndex(function (x) { return x.tempUrl === t; });
      if (idx > -1) pendingImages[idx] = { url: ru, uploading: false };
      ok++;
    } catch (err) { pendingImages = pendingImages.filter(function (x) { return x.tempUrl !== t; }); fl++; }
    renderImagesGrid();
  }
  if (prb) prb.style.width = '100%';
  if (st) st.textContent = '✅ ' + ok + ' موفق' + (fl ? '، ❌ ' + fl + ' ناموفق' : '');
  setTimeout(function () { if (pr) pr.classList.remove('show'); if (prb) prb.style.width = '0%'; }, 1500);
  e.target.value = '';
}
function removePendingImage(i) { pendingImages.splice(i, 1); renderImagesGrid(); }
function setMainImage(i) { if (i <= 0) return; var x = pendingImages.splice(i, 1)[0]; pendingImages.unshift(x); renderImagesGrid(); }
function renderImagesGrid() {
  var g = $('imagesGrid'); if (!g) return;
  if (!pendingImages.length) { g.innerHTML = ''; return; }
  g.innerHTML = pendingImages.map(function (im, i) {
    return '<div class="image-thumb-item"><img src="' + esc(im.url) + '" ' + (im.uploading ? 'style="opacity:.5;"' : '') + '>' +
      '<button type="button" class="remove-btn" onclick="removePendingImage(' + i + ')">×</button>' +
      (i === 0 ? '<span class="main-tag">اصلی</span>' : '') +
      (i !== 0 && !im.uploading ? '<button type="button" style="position:absolute;top:4px;right:4px;background:var(--primary);color:#fff;border:none;border-radius:6px;padding:2px 6px;font-size:.65rem;cursor:pointer;" onclick="setMainImage(' + i + ')">اصلی</button>' : '') +
      '</div>';
  }).join('');
}
function resetImageUploader() { pendingImages = []; renderImagesGrid(); safeText('imageStatus', ''); }
function addImageByUrl() {
  var url = prompt('آدرس عکس (URL):'); if (!url) return;
  if (url.indexOf('http') !== 0) { showToast('آدرس معتبر نیست', 'error'); return; }
  pendingImages.push({ url: url, uploading: false }); renderImagesGrid();
}

/* ───────── تنظیمات فروشگاه ───────── */
function applyShopInfo() {
  var s = shopInfo;
  safeText('brandName', s.brand || 'فروشگاه');
  document.title = (s.brand || 'فروشگاه') + ' | ' + (s.slogan || '');
  if (s.topBar && $('topBar')) { var sp = $('topBar').querySelector('.top-bar-text'); if (sp) sp.textContent = s.topBar; }
  safeText('heroTitle', (banner.text || s.slogan || 'خرید آسان') + ' ' + (banner.url || '🌿'));
  safeText('ftBrand', '🌿 ' + (s.brand || 'فروشگاه'));
  safeText('ftSlogan', (s.slogan || '') + '.');
  safeText('ftPhone', s.phone || ''); safeText('ftEmail', s.email || '');
  safeText('ftCopyBrand', s.brand || '');
  safeText('ctPhone', s.phone || ''); safeText('ctEmail', s.email || '');
  safeText('abTitle', '🌿 درباره ' + (s.brand || ''));
  safeText('abSlogan', s.slogan || ''); safeText('abStory', s.story || '');
}
function saveShopInfo() {
  shopInfo = {
    brand: ($('siBrand') && $('siBrand').value.trim()) || 'فروشگاه',
    slogan: ($('siSlogan') && $('siSlogan').value.trim()) || '',
    phone: ($('siPhone') && $('siPhone').value.trim()) || '',
    email: ($('siEmail') && $('siEmail').value.trim()) || '',
    address: ($('siAddress') && $('siAddress').value.trim()) || '',
    topBar: ($('siTopBar') && $('siTopBar').value.trim()) || '',
    story: ($('siStory') && $('siStory').value.trim()) || ''
  };
  saveLS('mehr_shopinfo', shopInfo); applyShopInfo(); safeText('siStatus', '✅ ذخیره شد.'); showToast('تنظیمات ذخیره شد', 'success');
}
function saveShipping() {
  shipCfg = { cost: Number($('shipCost') && $('shipCost').value) || 0, freeOver: Number($('freeShipOver') && $('freeShipOver').value) || 0 };
  saveLS('mehr_shipping', shipCfg); safeText('shipStatus', '✅ ذخیره شد.'); showToast('تنظیمات ارسال ذخیره شد', 'success'); updateCart();
}
function saveBanner() {
  banner = { url: ($('bannerUrl') && $('bannerUrl').value.trim()) || '🌿', text: ($('bannerText') && $('bannerText').value.trim()) || '' };
  saveLS('mehr_banner', banner); applyShopInfo(); showToast('بنر ذخیره شد', 'success');
}

/* ───────── ناوبری ───────── */
function go(page) {
  if ((page === 'account' || page === 'addresses' || page === 'my-orders') && !user) { openAuth(); return; }
  if (page === 'adminLogin' || page === 'admin') {
    if (!isAdmin()) { showToast('دسترسی ندارید', 'error'); page = 'home'; }
    else if (page === 'admin' && !adminAuth) page = 'adminLogin';
  }
  var ps = document.querySelectorAll('.page');
  for (var i = 0; i < ps.length; i++) ps[i].classList.remove('active');
  var el = $('page-' + page);
  if (!el) { console.error('page not found: page-' + page); showToast('صفحه یافت نشد', 'error'); return; }
  el.classList.add('active');
  if (window.scrollTo) window.scrollTo({ top: 0, behavior: 'smooth' });
  try {
    if (page === 'admin') renderAdmin();
    if (page === 'wish') renderWishlist();
    if (page === 'account') renderAccount();
    if (page === 'addresses') renderAddresses();
    if (page === 'my-orders') renderMyOrders();
    if (page === 'gallery') renderGallery();
  } catch (e) { console.error('render error:', e); }
}
function scrollToProducts() { var s = $('productsSection'); if (s) s.scrollIntoView({ behavior: 'smooth' }); }

function renderGallery() {
  var g = $('galleryGrid'); if (!g) return;
  var imgs = [];
  products.forEach(function (p) { getProductImages(p).forEach(function (u) { if (imgs.indexOf(u) === -1) imgs.push(u); }); });
  if (!imgs.length) { g.innerHTML = '<p style="color:var(--muted);grid-column:1/-1;text-align:center;">عکسی موجود نیست</p>'; return; }
  g.innerHTML = imgs.slice(0, 30).map(function (u) { return '<img src="' + esc(u) + '" loading="lazy" onclick="window.open(this.src, \'_blank\')">'; }).join('');
}

function renderCategories() {
  var c = $('categories'); if (!c) return;
  var h = '<button class="' + (activeCat === 'همه' ? 'active' : '') + '" data-cat="همه">🌐 همه</button>';
  categories.forEach(function (x) { h += '<button class="' + (activeCat === x.name ? 'active' : '') + '" data-cat="' + esc(x.name) + '">' + (x.icon || '📦') + ' ' + esc(x.name) + '</button>'; });
  c.innerHTML = h;
  var b = c.querySelectorAll('button');
  for (var i = 0; i < b.length; i++) b[i].onclick = (function (x) { return function () { activeCat = x.dataset.cat; currentPage = 1; renderCategories(); renderProducts(); go('home'); }; })(b[i]);
}
function renderFooterCategories() {
  var fc = $('footerCats'); if (!fc) return;
  fc.innerHTML = categories.map(function (c) { return '<li onclick="setCat(\'' + esc(c.name).replace(/'/g, "\\'") + '\')">' + (c.icon || '📦') + ' ' + esc(c.name) + '</li>'; }).join('');
}
function setCat(c) { activeCat = c; currentPage = 1; renderCategories(); renderProducts(); go('home'); }
function renderProductCatOptions() {
  var s = $('pCat'); if (!s) return;
  s.innerHTML = categories.map(function (c) { return '<option value="' + esc(c.name) + '">' + (c.icon || '📦') + ' ' + esc(c.name) + '</option>'; }).join('');
}

/* ───────── محصولات ───────── */
function getProductImages(p) { if (Array.isArray(p.images) && p.images.length) return p.images.filter(Boolean); if (p.image) return [p.image]; return []; }
function productThumbHTML(p) { var i = getProductImages(p); if (i.length) return '<img src="' + esc(i[0]) + '" loading="lazy">'; return '<div style="display:grid;place-items:center;width:100%;height:100%;font-size:2.6rem;">' + (p.emoji || '📦') + '</div>'; }
function productGalleryHTML(p) {
  var im = getProductImages(p);
  if (!im.length) return '<div class="thumb" style="display:grid;place-items:center;font-size:6rem;">' + (p.emoji || '📦') + '</div>';
  var h = '<div class="product-gallery"><img class="main-img" id="mainProductImg" src="' + esc(im[0]) + '">';
  if (im.length > 1) h += '<div class="thumbs">' + im.map(function (x, i) { return '<img src="' + esc(x) + '" class="' + (i === 0 ? 'active' : '') + '" onclick="switchMainImg(this.src,this)">'; }).join('') + '</div>';
  return h + '</div>';
}
function switchMainImg(u, el) {
  var m = $('mainProductImg'); if (m) m.src = u;
  var is = document.querySelectorAll('.product-gallery .thumbs img');
  for (var i = 0; i < is.length; i++) is[i].classList.remove('active');
  if (el) el.classList.add('active');
}
function productAvgStars(id) {
  var l = (reviewsByProduct[String(id)] || []).filter(function (r) { return r.approved !== false; });
  if (!l.length) return 0;
  return l.reduce(function (s, r) { return s + (r.stars || 0); }, 0) / l.length;
}
function getDiscountPercent(p) {
  if (p.discount_price === null || p.discount_price === undefined || p.discount_price === '') return 0;
  var dp = Number(p.discount_price); if (!dp || dp >= Number(p.price)) return 0;
  return Math.round((1 - dp / Number(p.price)) * 100);
}
function getFinalPrice(p) {
  if (p.discount_price !== null && p.discount_price !== undefined && p.discount_price !== '') {
    var dp = Number(p.discount_price); if (dp >= 0 && dp < Number(p.price)) return dp;
  }
  return Number(p.price) || 0;
}
function renderSkeleton(c) {
  c = c || 8; var g = $('products'); if (!g) return;
  if ($('emptyState')) $('emptyState').style.display = 'none';
  var h = '';
  for (var i = 0; i < c; i++) h += '<div class="skeleton-card"><div class="skeleton sq"></div><div class="skeleton line"></div><div class="skeleton line short"></div><div class="skeleton line" style="width:40%"></div></div>';
  g.innerHTML = h;
}
function sortAndFilterProducts() {
  var f = products.filter(function (p) {
    if (activeCat !== 'همه' && p.cat !== activeCat) return false;
    if (!matchesSearch(p.name, searchQuery)) return false;
    if (filterInStock && Number(p.stock || 0) <= 0) return false;
    if (filterDiscount && !getDiscountPercent(p)) return false;
    var pr = getFinalPrice(p);
    if (filterMinPrice !== '' && pr < Number(filterMinPrice)) return false;
    if (filterMaxPrice !== '' && pr > Number(filterMaxPrice)) return false;
    return true;
  });
  if (sortBy === 'bestseller') f.sort(function (a, b) { return (b.sold || 0) - (a.sold || 0); });
  else if (sortBy === 'cheap') f.sort(function (a, b) { return getFinalPrice(a) - getFinalPrice(b); });
  else if (sortBy === 'expensive') f.sort(function (a, b) { return getFinalPrice(b) - getFinalPrice(a); });
  else if (sortBy === 'popular') f.sort(function (a, b) { return (b.views || 0) - (a.views || 0); });
  else f.sort(function (a, b) { return Number(b.id) - Number(a.id); });
  return f;
}
function renderProducts() {
  if (isLoading) { renderSkeleton(8); return; }
  var g = $('products'); if (!g) return;
  var all = sortAndFilterProducts();
  if (!products.length) {
    g.innerHTML = ''; if ($('emptyState')) $('emptyState').style.display = 'block';
    safeText('resultCount', ''); safeSet('pagination', 'innerHTML', ''); if ($('loadMoreWrap')) $('loadMoreWrap').style.display = 'none';
    return;
  }
  if ($('emptyState')) $('emptyState').style.display = 'none';
  safeText('resultCount', fmt(all.length) + ' محصول');
  if (!all.length) {
    g.innerHTML = '<p style="color:var(--muted);grid-column:1/-1;text-align:center;padding:40px 0;">محصولی پیدا نشد 🤷</p>';
    safeSet('pagination', 'innerHTML', ''); if ($('loadMoreWrap')) $('loadMoreWrap').style.display = 'none'; return;
  }
  var showCount = infiniteScrollMode ? currentPage * itemsPerPage : itemsPerPage;
  var slice = all.slice(0, showCount);
  g.innerHTML = slice.map(function (p) {
    var a = productAvgStars(p.id); var st = a ? '⭐'.repeat(Math.round(a)) : '';
    var isW = wishlist.some(function (x) { return sameId(x, p.id); });
    var w = isW ? '❤️' : '🤍';
    var dp = getDiscountPercent(p); var fp = getFinalPrice(p);
    var tg = Number(p.stock || 0) <= 0 ? '<span class="tag warn">ناموجود</span>' : (Number(p.stock || 0) < 5 ? '<span
