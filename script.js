/* لرمارکت v4 — خرید مهمان + Supabase + حالت محلی + پرداخت کارت بانکی + هدایت به صفحه پرداخت */
var CONFIG={brandName:'لرمارکت',slogan:'تازه، سریع، به‌صرفه',defaultAdminPass:'mehrshop123',imageBucket:'products',imageMaxSize:800,imageQuality:.8,defaultShipCost:30000,defaultFreeShipOver:500000};
var ADMIN_EMAILS=['admin@larmarket.ir','heradmmk@gmail.com','heradmmk@gmil.com','afsungar60@gmail.com'];
var sb=null,dbConnected=false,supabaseReachable=false;
var products=[],orders=[],coupons=[],categories=[],reviews=[],reviewsByProduct={},addresses=[],notifications=[];
var cart=loadLS('mehr_cart',{}),wishlist=loadLS('mehr_wish_guest',[]),user=null,userProfile=null;
var adminAuth=sessionStorage.getItem('mehr_admin')==='1',adminPass=loadLS('mehr_adminpass',CONFIG.defaultAdminPass);
var aiCfg=loadLS('mehr_ai',{key:'',model:'gemini-2.0-flash'}),pexelsKey=loadLS('mehr_pexels','');
var shipCfg=loadLS('mehr_shipping',{cost:CONFIG.defaultShipCost,freeOver:CONFIG.defaultFreeShipOver});
var banner=loadLS('mehr_banner',{url:'🌿',text:''});
var shopInfo=loadLS('mehr_shopinfo',{brand:'لرمارکت',slogan:'تازه، سریع، به‌صرفه',phone:'',email:'',address:'',topBar:'🌿 لرمارکت | تازه، سریع، به‌صرفه',story:'لرمارکت با هدف ساده‌ای شروع شد: خرید روزمره باید سریع، ساده و به‌صرفه باشه.',cardNumber:''});
var supabaseCfg=loadLS('mehr_supabase',{url:'',key:''});
var activeCat='همه',searchQuery='',currentProduct=null,activeCoupon=null,pendingImages=[],editingId=null,isLoading=true;
var ordersFilter='all',reviewsFilter='pending',sortBy='new',filterInStock=false,filterDiscount=false,filterMinPrice='',filterMaxPrice='';
var currentPage=1,itemsPerPage=12,infiniteScrollMode=true,salesChartInstance=null,viewsChartInstance=null;
var aiGenData={images:[],selectedImages:[]},currentViewingOrder=null,checkoutMode=false;
var selectedPayMethod='card',currentPayingOrder=null;

function $(id){return document.getElementById(id)}
function safeSet(id,p,v){var e=$(id);if(e)e[p]=v}
function safeText(id,t){var e=$(id);if(e)e.textContent=t}
function fmt(n){return Number(n||0).toLocaleString('fa-IR')}
function loadLS(k,d){try{var v=localStorage.getItem(k);return v!==null?JSON.parse(v):d}catch(e){return d}}
function saveLS(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
var _uid=0;
function uid(){var n=Date.now();if(n<=_uid)n=_uid+1;_uid=n;return n*100+Math.floor(Math.random()*90+10)}
function sameId(a,b){return String(a)===String(b)}
function trackOf(o){return String(o.id).slice(-8)}
function norm(s){return String(s||'').toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[ةۀ]/g,'ه').replace(/[أإآا]/g,'ا').replace(/[ؤو]/g,'و').replace(/[ئ]/g,'ی').replace(/[\u064B-\u0652]/g,'').replace(/[\u200C\u200F\u200E]/g,' ').replace(/\s+/g,' ').trim()}
function matchesSearch(n,q){if(!q)return true;n=norm(n);q=norm(q);if(!q)return true;return q.split(' ').filter(Boolean).every(function(w){return n.indexOf(w)>-1})}
function showToast(m,t){t=t||'info';var c=$('toastContainer');if(!c){console.log(m);return}var e=document.createElement('div');e.className='toast '+t;var ic={success:'✅',error:'❌',warning:'⚠️',info:'ℹ️'};e.innerHTML='<span>'+(ic[t]||'')+'</span><span>'+esc(m)+'</span>';c.appendChild(e);setTimeout(function(){e.classList.add('hide');setTimeout(function(){e.remove()},300)},3500)}
var STATUS_LABELS={pending:{label:'در انتظار',icon:'⏳',cls:'status-pending'},processing:{label:'در حال پردازش',icon:'🔄',cls:'status-processing'},shipped:{label:'ارسال شده',icon:'🚚',cls:'status-shipped'},delivered:{label:'تحویل داده شده',icon:'✅',cls:'status-delivered'},cancelled:{label:'لغو شده',icon:'❌',cls:'status-cancelled'}};

/* Supabase */
function initSupabase(){sb=null;dbConnected=false;supabaseReachable=false;var u=(supabaseCfg.url||'').trim().replace(/\/+$/,''),k=(supabaseCfg.key||'').trim();if(!u||!k||!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(u)||!window.supabase)return false;try{sb=window.supabase.createClient(u,k);dbConnected=true;return true}catch(e){return false}}
async function checkSupabaseReachable(){if(!sb){supabaseReachable=false;return false}try{var r=await sb.from('products').select('id').limit(1);if(r&&!r.error){supabaseReachable=true;return true}}catch(e){}supabaseReachable=false;dbConnected=false;return false}

/* Local DB */
function loadLocalDB(){products=loadLS('mehr_local_products',[]);orders=loadLS('mehr_local_orders',[]);coupons=loadLS('mehr_local_coupons',[]);reviews=loadLS('mehr_local_reviews',[]);categories=loadLS('mehr_local_categories',[]);if(!categories.length){categories=[{id:1,name:'مواد غذایی',icon:'🥦',sort_order:1},{id:2,name:'خوراکی',icon:'🍫',sort_order:2},{id:3,name:'بهداشتی و شخصی',icon:'🧴',sort_order:3},{id:4,name:'نوشیدنی',icon:'🥤',sort_order:4}];saveLS('mehr_local_categories',categories)}rebuildReviewsMap()}
function saveLocalDB(){saveLS('mehr_local_products',products);saveLS('mehr_local_orders',orders);saveLS('mehr_local_coupons',coupons);saveLS('mehr_local_reviews',reviews);saveLS('mehr_local_categories',categories)}
function rebuildReviewsMap(){reviewsByProduct={};reviews.forEach(function(r){var k=String(r.product_id);(reviewsByProduct[k]=reviewsByProduct[k]||[]).push(r)})}

/* Auth */
function getLocalUsers(){return loadLS('mehr_local_users',[])}
function saveLocalUsers(u){saveLS('mehr_local_users',u)}
function localHash(p){var h=0;for(var i=0;i<p.length;i++){h=((h<<5)-h)+p.charCodeAt(i);h|=0}return 'h'+Math.abs(h)}
function isAdmin(){if(!user||!user.email)return false;var e=String(user.email).toLowerCase().trim();return ADMIN_EMAILS.some(function(a){return a.toLowerCase()===e})}
async function checkSession(){
 if(sb&&dbConnected){try{var r=await sb.auth.getSession();if(r&&r.data&&r.data.session&&r.data.session.user){user=r.data.session.user;await loadUserProfile();await loadUserWishlist();updateAuthUI();return}}catch(e){}}
 var ls=loadLS('mehr_local_session',null);
 if(ls&&ls.email){var f=getLocalUsers().find(function(u){return u.email===ls.email});if(f){user={id:f.id,email:f.email,user_metadata:{name:f.name}};userProfile={id:f.id,email:f.email,name:f.name,phone:f.phone||''}}}
 updateAuthUI();
}
async function loadUserProfile(){if(!sb||!user)return;try{var r=await sb.from('profiles').select('*').eq('id',user.id).maybeSingle();if(r.data)userProfile=r.data;else{var m=user.user_metadata||{},n=m.name||(user.email?user.email.split('@')[0]:'کاربر');try{await sb.from('profiles').insert({id:user.id,email:user.email,name:n})}catch(e){}userProfile={id:user.id,email:user.email,name:n}}}catch(e){}}
async function loadUserWishlist(){if(!sb||!user)return;try{var r=await sb.from('user_wishlist').select('product_id').eq('user_id',user.id);(r.data||[]).forEach(function(x){if(!wishlist.some(function(w){return sameId(w,x.product_id)}))wishlist.push(x.product_id)});updateWishCount()}catch(e){}}
async function signUp(email,password,name){
 email=email.toLowerCase().trim();
 if(sb&&dbConnected){try{
  var r=await sb.auth.signUp({email:email,password:password,options:{data:{name:name}}});
  if(r.error){if(String(r.error.message).toLowerCase().indexOf('failed to fetch')>-1)throw new Error('NETWORK_FALLBACK');throw r.error}
  if(r.data&&r.data.session){user=r.data.user;try{await sb.from('profiles').insert({id:user.id,email:email,name:name})}catch(e){}userProfile={id:user.id,email:email,name:name};updateAuthUI();return{local:false}}
  return{local:false,needConfirm:true};
 }catch(err){if(err.message!=='NETWORK_FALLBACK')throw err}}
 var users=getLocalUsers();
 if(users.some(function(u){return u.email===email}))throw new Error('این ایمیل قبلاً ثبت شده است');
 var nu={id:'local_'+uid(),email:email,name:name,pass:localHash(password),phone:''};users.push(nu);saveLocalUsers(users);
 user={id:nu.id,email:email,user_metadata:{name:name}};userProfile={id:nu.id,email:email,name:name,phone:''};
 saveLS('mehr_local_session',{email:email});updateAuthUI();return{local:true};
}
async function signIn(email,password){
 email=email.toLowerCase().trim();
 if(sb&&dbConnected){try{
  var r=await sb.auth.signInWithPassword({email:email,password:password});
  if(r.error){if(String(r.error.message).toLowerCase().indexOf('failed to fetch')>-1)throw new Error('NETWORK_FALLBACK');throw r.error}
  user=r.data.user;await loadUserProfile();await loadUserWishlist();updateAuthUI();return{local:false};
 }catch(err){if(err.message!=='NETWORK_FALLBACK')throw err}}
 var f=getLocalUsers().find(function(u){return u.email===email});
 if(!f||f.pass!==localHash(password))throw new Error('ایمیل یا رمز عبور اشتباه است');
 user={id:f.id,email:email,user_metadata:{name:f.name}};userProfile={id:f.id,email:email,name:f.name,phone:f.phone||''};
 saveLS('mehr_local_session',{email:email});updateAuthUI();return{local:true};
}
async function doLogout(){if(!confirm('از حساب خارج می‌شوی؟'))return;try{if(sb)await sb.auth.signOut()}catch(e){}saveLS('mehr_local_session',null);user=null;userProfile=null;addresses=[];adminAuth=false;sessionStorage.removeItem('mehr_admin');wishlist=loadLS('mehr_wish_guest',[]);updateAuthUI();updateWishCount();renderProducts();go('home');showToast('خارج شدی 🌿','success')}
function updateAuthUI(){var b=$('userBtn');if(b){if(user){var n=(userProfile&&userProfile.name)||(user.email?user.email.split('@')[0]:'کاربر');b.textContent='👤 '+n}else b.textContent='ورود'}var l=$('adminFooterLink');if(l)l.style.display=isAdmin()?'':'none'}

/* Notifs */
function addNotif(text,type){notifications.unshift({text:text,type:type||'info',date:new Date().toLocaleString('fa-IR'),read:false});if(notifications.length>50)notifications=notifications.slice(0,50);saveLS('mehr_notifs',notifications);renderNotifDot()}
function renderNotifDot(){var u=notifications.filter(function(n){return !n.read}).length,d=$('notifDot');if(d){if(u>0){d.textContent=fmt(u);d.classList.remove('hidden')}else d.classList.add('hidden')}}
function toggleNotifs(){var m=$('notifModal');if(!m)return;if(m.classList.contains('open')){m.classList.remove('open');return}var l=$('notifList');if(l){l.innerHTML=notifications.length?notifications.map(function(n){return '<div style="padding:10px;border-bottom:1px solid var(--border);font-size:.85rem;'+(n.read?'':'background:var(--input-bg);')+'"><div>'+esc(n.text)+'</div><div style="font-size:.72rem;color:var(--muted);margin-top:4px;">'+esc(n.date)+'</div></div>'}).join(''):'<p style="text-align:center;color:var(--muted);padding:20px;">اعلانی نیست</p>'}m.classList.add('open');notifications.forEach(function(n){n.read=true});saveLS('mehr_notifs',notifications);renderNotifDot()}
function closeNotifModal(){if($('notifModal'))$('notifModal').classList.remove('open')}

/* Data load */
async function dbLoadAll(){
 if(sb&&dbConnected&&supabaseReachable){try{
  var rs=await Promise.all([sb.from('products').select('*').order('created_at',{ascending:false}),sb.from('orders').select('*').order('created_at',{ascending:false}),sb.from('coupons').select('*').order('created_at',{ascending:false}),sb.from('reviews').select('*').order('created_at',{ascending:false}),sb.from('categories').select('*').order('sort_order',{ascending:true})]);
  products=rs[0].data||[];orders=rs[1].data||[];coupons=rs[2].data||[];reviews=rs[3].data||[];categories=rs[4].data||[];
  var g=loadLS('mehr_guest_orders',[]),seen={};orders.forEach(function(o){seen[String(o.id)]=1});g.forEach(function(o){if(!seen[String(o.id)])orders.unshift(o)});
  rebuildReviewsMap();return;
 }catch(e){console.warn(e)}}
 loadLocalDB();
 var g2=loadLS('mehr_guest_orders',[]),seen2={};orders.forEach(function(o){seen2[String(o.id)]=1});g2.forEach(function(o){if(!seen2[String(o.id)])orders.push(o)});
 orders.sort(function(a,b){return Number(b.id)-Number(a.id)});
}
async function loadAddresses(){if(!user){addresses=[];return}if(sb&&dbConnected&&String(user.id).indexOf('local_')!==0){try{var r=await sb.from('addresses').select('*').eq('user_id',user.id).order('created_at',{ascending:false});addresses=r.data||[];return}catch(e){}}var all=loadLS('mehr_local_addresses',{});addresses=all[user.id]||[]}
async function loadUserOrders(){if(!user)return[];if(sb&&dbConnected&&String(user.id).indexOf('local_')!==0){try{var r=await sb.from('orders').select('*').eq('user_id',user.id).order('created_at',{ascending:false});return r.data||[]}catch(e){}}return orders.filter(function(o){return sameId(o.user_id,user.id)})}

/* DB ops */
async function dbInsertProduct(p){if(sb&&dbConnected&&supabaseReachable){try{var r=await sb.from('products').insert(p).select();if(!r.error&&r.data&&r.data[0]){products.unshift(r.data[0]);saveLocalDB();return true}}catch(e){}}products.unshift(p);saveLocalDB();return true}
async function dbDeleteProduct(id){if(sb&&dbConnected&&supabaseReachable){try{var p=products.find(function(x){return sameId(x.id,id)});if(p){var urls=Array.isArray(p.images)?p.images:(p.image?[p.image]:[]);var fs=urls.filter(function(u){return u&&u.indexOf('/storage/v1/object/public/'+CONFIG.imageBucket+'/')>-1}).map(function(u){return u.split('/').pop()});if(fs.length){try{await sb.storage.from(CONFIG.imageBucket).remove(fs)}catch(e){}}}await sb.from('products').delete().eq('id',id)}catch(e){}}products=products.filter(function(x){return !sameId(x.id,id)});saveLocalDB()}
async function dbUpdateProduct(id,up){var idx=products.findIndex(function(x){return sameId(x.id,id)});if(idx>-1){Object.keys(up).forEach(function(k){products[idx][k]=up[k]});saveLocalDB()}if(sb&&dbConnected&&supabaseReachable){try{await sb.from('products').update(up).eq('id',id)}catch(e){}}}
async function dbInsertOrder(o){
 if(sb&&dbConnected&&supabaseReachable&&(o.user_id===null||String(o.user_id).indexOf('local_')!==0)){try{var r=await sb.from('orders').insert(o).select();if(r.error)throw r.error;if(r.data&&r.data[0]){orders.unshift(r.data[0]);saveLocalDB();return true}}catch(e){console.warn('order fallback',e)}}
 orders.unshift(o);saveLocalDB();
 if(!o.user_id){var g=loadLS('mehr_guest_orders',[]);g.unshift(o);if(g.length>200)g=g.slice(0,200);saveLS('mehr_guest_orders',g)}
 return true;
}
async function dbInsertCoupon(c){if(sb&&dbConnected&&supabaseReachable){try{var r=await sb.from('coupons').insert(c).select();if(!r.error&&r.data&&r.data[0]){coupons.unshift(r.data[0]);saveLocalDB();return true}}catch(e){}}coupons.unshift(c);saveLocalDB();return true}
async function dbDeleteCoupon(id){if(sb&&dbConnected&&supabaseReachable){try{await sb.from('coupons').delete().eq('id',id)}catch(e){}}coupons=coupons.filter(function(c){return !sameId(c.id,id)});saveLocalDB()}
async function dbInsertCategory(c){if(sb&&dbConnected&&supabaseReachable){try{var r=await sb.from('categories').insert(c).select();if(!r.error&&r.data&&r.data[0]){categories.push(r.data[0]);saveLocalDB();return true}}catch(e){}}categories.push(c);saveLocalDB();return true}
async function dbDeleteCategory(id){if(sb&&dbConnected&&supabaseReachable){try{await sb.from('categories').delete().eq('id',id)}catch(e){}}categories=categories.filter(function(c){return !sameId(c.id,id)});saveLocalDB()}

/* Images */
function compressImg(file){return new Promise(function(res,rej){if(!file.type||file.type.indexOf('image/')!==0){rej(new Error('عکس نیست'));return}var rd=new FileReader();rd.onload=function(e){var img=new Image();img.onload=function(){var c=document.createElement('canvas'),w=img.width,h=img.height,mx=CONFIG.imageMaxSize;if(w>h){if(w>mx){h=Math.round(h*mx/w);w=mx}}else{if(h>mx){w=Math.round(w*mx/h);h=mx}}c.width=w;c.height=h;var ct=c.getContext('2d');ct.fillStyle='#fff';ct.fillRect(0,0,w,h);ct.drawImage(img,0,0,w,h);res(c.toDataURL('image/jpeg',CONFIG.imageQuality))};img.onerror=function(){rej(new Error('خطا'))};img.src=e.target.result};rd.onerror=function(){rej(new Error('خطا'))};rd.readAsDataURL(file)})}
async function uploadOneImage(file){var dataUrl=await compressImg(file);if(sb&&dbConnected&&supabaseReachable){try{var res=await fetch(dataUrl),blob=await res.blob();var n='product_'+Date.now()+'_'+Math.random().toString(36).slice(2,8)+'.jpg';var r=await sb.storage.from(CONFIG.imageBucket).upload(n,blob,{contentType:'image/jpeg',cacheControl:'31536000',upsert:false});if(!r.error)return sb.storage.from(CONFIG.imageBucket).getPublicUrl(n).data.publicUrl}catch(e){}}return dataUrl}
async function handleImagesSelect(e){var fs=Array.from(e.target.files||[]);if(!fs.length)return;var st=$('imageStatus'),pr=$('uploadProgress'),prb=$('uploadProgressBar');if(pr)pr.classList.add('show');var ok=0,fl=0;for(var i=0;i<fs.length;i++){if(st)st.textContent='⏳ آپلود '+(i+1)+' از '+fs.length+'...';if(prb)prb.style.width=Math.round((i/fs.length)*100)+'%';var f=fs[i],t=URL.createObjectURL(f);pendingImages.push({url:t,uploading:true,tempUrl:t});renderImagesGrid();try{var ru=await uploadOneImage(f);var idx=pendingImages.findIndex(function(x){return x.tempUrl===t});if(idx>-1)pendingImages[idx]={url:ru,uploading:false};ok++}catch(err){pendingImages=pendingImages.filter(function(x){return x.tempUrl!==t});fl++}renderImagesGrid()}if(prb)prb.style.width='100%';if(st)st.textContent='✅ '+ok+' موفق'+(fl?'، ❌ '+fl+' ناموفق':'');setTimeout(function(){if(pr)pr.classList.remove('show');if(prb)prb.style.width='0%'},1500);e.target.value=''}
function removePendingImage(i){pendingImages.splice(i,1);renderImagesGrid()}
function setMainImage(i){if(i<=0)return;var x=pendingImages.splice(i,1)[0];pendingImages.unshift(x);renderImagesGrid()}
function renderImagesGrid(){var g=$('imagesGrid');if(!g)return;if(!pendingImages.length){g.innerHTML='';return}g.innerHTML=pendingImages.map(function(im,i){return '<div class="image-thumb-item"><img src="'+esc(im.url)+'" '+(im.uploading?'style="opacity:.5;"':'')+'><button type="button" class="remove-btn" onclick="removePendingImage('+i+')">×</button>'+(i===0?'<span class="main-tag">اصلی</span>':'')+(i!==0&&!im.uploading?'<button type="button" style="position:absolute;top:4px;right:4px;background:var(--primary);color:#fff;border:none;border-radius:6px;padding:2px 6px;font-size:.65rem;cursor:pointer;" onclick="setMainImage('+i+')">اصلی</button>':'')+'</div>'}).join('')}
function resetImageUploader(){pendingImages=[];renderImagesGrid();safeText('imageStatus','')}
function addImageByUrl(){var url=prompt('آدرس عکس (URL):');if(!url)return;if(url.indexOf('http')!==0){showToast('آدرس معتبر نیست','error');return}pendingImages.push({url:url,uploading:false});renderImagesGrid()}

/* Shop settings */
function applyShopInfo(){var s=shopInfo;safeText('brandName',s.brand||'فروشگاه');document.title=(s.brand||'فروشگاه')+' | '+(s.slogan||'');if(s.topBar&&$('topBar')){var sp=$('topBar').querySelector('.top-bar-text');if(sp)sp.textContent=s.topBar}safeText('heroTitle',(banner.text||s.slogan||'خرید آسان')+' '+(banner.url||'🌿'));safeText('ftBrand','🌿 '+(s.brand||'فروشگاه'));safeText('ftSlogan',(s.slogan||'')+'.');safeText('ftPhone',s.phone||'');safeText('ftEmail',s.email||'');safeText('ftCopyBrand',s.brand||'');safeText('ctPhone',s.phone||'');safeText('ctEmail',s.email||'');safeText('abTitle','🌿 درباره '+(s.brand||''));safeText('abSlogan',s.slogan||'');safeText('abStory',s.story||'')}
function saveShopInfo(){shopInfo={brand:($('siBrand')&&$('siBrand').value.trim())||'فروشگاه',slogan:($('siSlogan')&&$('siSlogan').value.trim())||'',phone:($('siPhone')&&$('siPhone').value.trim())||'',email:($('siEmail')&&$('siEmail').value.trim())||'',address:($('siAddress')&&$('siAddress').value.trim())||'',topBar:($('siTopBar')&&$('siTopBar').value.trim())||'',story:($('siStory')&&$('siStory').value.trim())||'',cardNumber:($('siCardNumber')&&$('siCardNumber').value.trim())||''};saveLS('mehr_shopinfo',shopInfo);applyShopInfo();safeText('siStatus','✅ ذخیره شد.');showToast('تنظیمات ذخیره شد','success')}
function saveShipping(){shipCfg={cost:Number($('shipCost')&&$('shipCost').value)||0,freeOver:Number($('freeShipOver')&&$('freeShipOver').value)||0};saveLS('mehr_shipping',shipCfg);safeText('shipStatus','✅ ذخیره شد.');showToast('تنظیمات ارسال ذخیره شد','success');updateCart()}
function saveBanner(){banner={url:($('bannerUrl')&&$('bannerUrl').value.trim())||'🌿',text:($('bannerText')&&$('bannerText').value.trim())||''};saveLS('mehr_banner',banner);applyShopInfo();showToast('بنر ذخیره شد','success')}

/* Navigation */
function go(page){
 if((page==='account'||page==='addresses'||page==='my-orders')&&!user){openAuth();return}
 if(page==='adminLogin'||page==='admin'){if(!isAdmin()){showToast('دسترسی ندارید','error');page='home'}else if(page==='admin'&&!adminAuth)page='adminLogin'}
 var ps=document.querySelectorAll('.page');for(var i=0;i<ps.length;i++)ps[i].classList.remove('active');
 var el=$('page-'+page);if(!el){console.error('no page-'+page);showToast('صفحه یافت نشد','error');return}
 el.classList.add('active');if(window.scrollTo)window.scrollTo({top:0,behavior:'smooth'});
 try{if(page==='admin')renderAdmin();if(page==='wish')renderWishlist();if(page==='account')renderAccount();if(page==='addresses')renderAddresses();if(page==='my-orders')renderMyOrders();if(page==='gallery')renderGallery();if(page==='payment')renderPaymentPage(currentPayingOrder)}catch(e){console.error(e)}
}
function scrollToProducts(){var s=$('productsSection');if(s)s.scrollIntoView({behavior:'smooth'})}
function renderGallery(){var g=$('galleryGrid');if(!g)return;var imgs=[];products.forEach(function(p){getProductImages(p).forEach(function(u){if(imgs.indexOf(u)===-1)imgs.push(u)})});if(!imgs.length){g.innerHTML='<p style="color:var(--muted);grid-column:1/-1;text-align:center;">عکسی موجود نیست</p>';return}g.innerHTML=imgs.slice(0,30).map(function(u){return '<img src="'+esc(u)+'" loading="lazy" onclick="window.open(this.src,\'_blank\')">'}).join('')}
function renderCategories(){var c=$('categories');if(!c)return;var h='<button class="'+(activeCat==='همه'?'active':'')+'" data-cat="همه">🌐 همه</button>';categories.forEach(function(x){h+='<button class="'+(activeCat===x.name?'active':'')+'" data-cat="'+esc(x.name)+'">'+(x.icon||'📦')+' '+esc(x.name)+'</button>'});c.innerHTML=h;var b=c.querySelectorAll('button');for(var i=0;i<b.length;i++)b[i].onclick=(function(x){return function(){activeCat=x.dataset.cat;currentPage=1;renderCategories();renderProducts();go('home')}})(b[i])}
function renderFooterCategories(){var fc=$('footerCats');if(!fc)return;fc.innerHTML=categories.map(function(c){return '<li onclick="setCat(\''+esc(c.name).replace(/'/g,"\\'")+'\')">'+(c.icon||'📦')+' '+esc(c.name)+'</li>'}).join('')}
function setCat(c){activeCat=c;currentPage=1;renderCategories();renderProducts();go('home')}
function renderProductCatOptions(){var s=$('pCat');if(!s)return;s.innerHTML=categories.map(function(c){return '<option value="'+esc(c.name)+'">'+(c.icon||'📦')+' '+esc(c.name)+'</option>'}).join('')}

/* Products */
function getProductImages(p){if(Array.isArray(p.images)&&p.images.length)return p.images.filter(Boolean);if(p.image)return[p.image];return[]}
function productThumbHTML(p){var i=getProductImages(p);if(i.length)return '<img src="'+esc(i[0])+'" loading="lazy">';return '<div style="display:grid;place-items:center;width:100%;height:100%;font-size:2.6rem;">'+(p.emoji||'📦')+'</div>'}
function productGalleryHTML(p){var im=getProductImages(p);if(!im.length)return '<div class="thumb" style="display:grid;place-items:center;font-size:6rem;">'+(p.emoji||'📦')+'</div>';var h='<div class="product-gallery"><img class="main-img" id="mainProductImg" src="'+esc(im[0])+'">';if(im.length>1)h+='<div class="thumbs">'+im.map(function(x,i){return '<img src="'+esc(x)+'" class="'+(i===0?'active':'')+'" onclick="switchMainImg(this.src,this)">'}).join('')+'</div>';return h+'</div>'}
function switchMainImg(u,el){var m=$('mainProductImg');if(m)m.src=u;var is=document.querySelectorAll('.product-gallery .thumbs img');for(var i=0;i<is.length;i++)is[i].classList.remove('active');if(el)el.classList.add('active')}
function productAvgStars(id){var l=(reviewsByProduct[String(id)]||[]).filter(function(r){return r.approved!==false});if(!l.length)return 0;return l.reduce(function(s,r){return s+(r.stars||0)},0)/l.length}
function getDiscountPercent(p){if(p.discount_price===null||p.discount_price===undefined||p.discount_price==='')return 0;var dp=Number(p.discount_price);if(!dp||dp>=Number(p.price))return 0;return Math.round((1-dp/Number(p.price))*100)}
function getFinalPrice(p){if(p.discount_price!==null&&p.discount_price!==undefined&&p.discount_price!==''){var dp=Number(p.discount_price);if(dp>=0&&dp<Number(p.price))return dp}return Number(p.price)||0}
function renderSkeleton(c){c=c||8;var g=$('products');if(!g)return;if($('emptyState'))$('emptyState').style.display='none';var h='';for(var i=0;i<c;i++)h+='<div class="skeleton-card"><div class="skeleton sq"></div><div class="skeleton line"></div><div class="skeleton line short"></div><div class="skeleton line" style="width:40%"></div></div>';g.innerHTML=h}
function sortAndFilterProducts(){
 var f=products.filter(function(p){if(activeCat!=='همه'&&p.cat!==activeCat)return false;if(!matchesSearch(p.name,searchQuery))return false;if(filterInStock&&Number(p.stock||0)<=0)return false;if(filterDiscount&&!getDiscountPercent(p))return false;var pr=getFinalPrice(p);if(filterMinPrice!==''&&pr<Number(filterMinPrice))return false;if(filterMaxPrice!==''&&pr>Number(filterMaxPrice))return false;return true});
 if(sortBy==='bestseller')f.sort(function(a,b){return(b.sold||0)-(a.sold||0)});else if(sortBy==='cheap')f.sort(function(a,b){return getFinalPrice(a)-getFinalPrice(b)});else if(sortBy==='expensive')f.sort(function(a,b){return getFinalPrice(b)-getFinalPrice(a)});else if(sortBy==='popular')f.sort(function(a,b){return(b.views||0)-(a.views||0)});else f.sort(function(a,b){return Number(b.id)-Number(a.id)});
 return f;
}
function renderProducts(){
 if(isLoading){renderSkeleton(8);return}
 var g=$('products');if(!g)return;var all=sortAndFilterProducts();
 if(!products.length){g.innerHTML='';if($('emptyState'))$('emptyState').style.display='block';safeText('resultCount','');safeSet('pagination','innerHTML','');if($('loadMoreWrap'))$('loadMoreWrap').style.display='none';return}
 if($('emptyState'))$('emptyState').style.display='none';safeText('resultCount',fmt(all.length)+' محصول');
 if(!all.length){g.innerHTML='<p style="color:var(--muted);grid-column:1/-1;text-align:center;padding:40px 0;">محصولی پیدا نشد 🤷</p>';safeSet('pagination','innerHTML','');if($('loadMoreWrap'))$('loadMoreWrap').style.display='none';return}
 var showCount=infiniteScrollMode?currentPage*itemsPerPage:itemsPerPage;var slice=all.slice(0,showCount);
 g.innerHTML=slice.map(function(p){
  var a=productAvgStars(p.id),st=a?'⭐'.repeat(Math.round(a)):'';
  var w=wishlist.some(function(x){return sameId(x,p.id)})?'❤️':'🤍';
  var dp=getDiscountPercent(p),fp=getFinalPrice(p);
  var tg=Number(p.stock||0)<=0?'<span class="tag warn">ناموجود</span>':(Number(p.stock||0)<5?'<span class="tag">آخرین موجودی</span>':'');
  return '<div class="card" data-id="'+esc(String(p.id))+'"><div class="thumb">'+productThumbHTML(p)+'<button class="wish" onclick="event.stopPropagation();toggleWish(\''+esc(String(p.id))+'\')">'+w+'</button>'+(dp?'<span class="discount-badge">٪'+fmt(dp)+' تخفیف</span>':'')+'</div><h4>'+esc(p.name)+'</h4><div class="cat">'+esc(p.cat)+' '+tg+'</div><div class="stars">'+st+'</div><div class="price">'+fmt(fp)+' تومان'+(dp?'<span class="old-price">'+fmt(p.price)+'</span>':'')+'</div><button class="add" onclick="event.stopPropagation();addToCart(\''+esc(String(p.id))+'\')">افزودن به سبد</button></div>';
 }).join('');
 g.querySelectorAll('.card').forEach(function(c){c.onclick=function(){showProduct(c.dataset.id)}});
 if(infiniteScrollMode){if($('loadMoreWrap'))$('loadMoreWrap').style.display=slice.length<all.length?'block':'none';safeSet('pagination','innerHTML','')}
 else{if($('loadMoreWrap'))$('loadMoreWrap').style.display='none';var tp=Math.ceil(all.length/itemsPerPage),ph='';for(var pp=1;pp<=tp;pp++)ph+='<button class="'+(pp===currentPage?'active':'')+'" onclick="goPage('+pp+')">'+fmt(pp)+'</button>';safeSet('pagination','innerHTML',ph)}
}
function goPage(p){currentPage=p;renderProducts();scrollToProducts()}
function loadMore(){currentPage++;renderProducts()}
function clearFilters(){sortBy='new';filterInStock=false;filterDiscount=false;filterMinPrice='';filterMaxPrice='';safeSet('sortSelect','value','new');safeSet('filterInStock','checked',false);safeSet('filterDiscount','checked',false);safeSet('filterMinPrice','value','');safeSet('filterMaxPrice','value','');currentPage=1;renderProducts()}
async function showProduct(id){
 var p=products.find(function(x){return sameId(x.id,id)});if(!p){showToast('محصول یافت نشد','warning');return}
 currentProduct=p.id;p.views=(Number(p.views)||0)+1;dbUpdateProduct(p.id,{views:p.views});
 var a=productAvgStars(p.id),st=a?'⭐'.repeat(Math.round(a))+' ('+a.toFixed(1)+')':'بدون امتیاز';
 var w=wishlist.some(function(x){return sameId(x,p.id)})?'❤️':'🤍';var dp=getDiscountPercent(p),fp=getFinalPrice(p);
 var pd=$('productDetail');if(!pd)return;
 pd.innerHTML='<div>'+productGalleryHTML(p)+'</div><div><h2>'+esc(p.name)+'</h2><div style="color:var(--muted);font-size:.85rem;margin-bottom:12px;">دسته: '+esc(p.cat)+' | موجودی: '+fmt(p.stock||0)+'</div><div class="stars">'+st+'</div><p>'+esc(p.desc||'')+'</p><div class="price">'+fmt(fp)+' تومان'+(dp?'<span class="old-price">'+fmt(p.price)+'</span> <span class="tag warn">٪'+fmt(dp)+' تخفیف</span>':'')+'</div><div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="btn" onclick="addToCart(\''+esc(String(p.id))+'\');openCart();">🛒 افزودن به سبد</button><button class="btn btn-outline" onclick="toggleWish(\''+esc(String(p.id))+'\');showProduct(\''+esc(String(p.id))+'\');">'+w+'</button><button class="btn btn-outline" onclick="shareProduct(\''+esc(String(p.id))+'\')">📤 اشتراک‌گذاری</button></div></div>';
 renderReviews(p.id);renderSimilarProducts(p);go('product');
}
function shareProduct(id){var p=products.find(function(x){return sameId(x.id,id)});if(!p)return;var url=window.location.href.split('#')[0]+'#product-'+id;if(navigator.share){navigator.share({title:p.name,text:'محصول '+p.name,url:url}).catch(function(){})}else if(navigator.clipboard){navigator.clipboard.writeText(url);showToast('لینک کپی شد','success')}}
function renderSimilarProducts(p){var el=$('similarProducts');if(!el)return;var similar=products.filter(function(x){return x.cat===p.cat&&!sameId(x.id,p.id)}).slice(0,4);if(!similar.length){el.innerHTML='<p style="color:var(--muted);grid-column:1/-1;text-align:center;padding:20px;">محصول مشابهی نیست</p>';return}el.innerHTML=similar.map(function(x){return '<div class="card" onclick="showProduct(\''+esc(String(x.id))+'\')"><div class="thumb">'+productThumbHTML(x)+'</div><h4>'+esc(x.name)+'</h4><div class="price">'+fmt(getFinalPrice(x))+' تومان</div></div>'}).join('')}

/* Reviews */
function renderReviews(id){var el=$('reviewsList');if(!el)return;var l=(reviewsByProduct[String(id)]||[]).filter(function(r){return r.approved!==false});if(!l.length){el.innerHTML='<p style="color:var(--muted);font-size:.85rem;">هنوز نظری ثبت نشده.</p>';return}el.innerHTML=l.map(function(r){return '<div style="border-bottom:1px solid var(--border);padding:8px 0;font-size:.85rem;"><div style="font-weight:bold;">'+esc(r.user_name||'کاربر')+' <span class="stars">'+'⭐'.repeat(r.stars||0)+'</span></div><div>'+esc(r.text)+'</div><div style="font-size:.72rem;color:var(--muted);">'+esc(r.date||'')+'</div></div>'}).join('')}
async function submitReview(){
 if(!currentProduct)return;var s=Number($('revStars')&&$('revStars').value)||5,t=($('revText')&&$('revText').value.trim())||'';
 if(!t){showToast('متن نظر لازمه','warning');return}
 var un='';if(user)un=(userProfile&&userProfile.name)||user.email;else{var gn=prompt('نام شما برای نمایش در نظر:');if(!gn){showToast('نام لازمه','warning');return}un=gn.trim().slice(0,40)}
 var r={id:uid(),product_id:currentProduct,user_name:un,stars:s,text:t,date:new Date().toLocaleDateString('fa-IR'),approved:false};
 if(sb&&dbConnected&&supabaseReachable&&user&&String(user.id).indexOf('local_')!==0){try{await sb.from('reviews').insert(r)}catch(e){}}
 var k=String(r.product_id);(reviewsByProduct[k]=reviewsByProduct[k]||[]).unshift(r);reviews.unshift(r);saveLocalDB();safeSet('revText','value','');showToast('نظر ثبت شد. بعد از تأیید ادمین نمایش داده می‌شه.','success');
}

/* Wishlist */
async function toggleWish(id){var i=wishlist.findIndex(function(x){return sameId(x,id)});if(!user){if(i>-1)wishlist.splice(i,1);else wishlist.push(id);saveLS('mehr_wish_guest',wishlist);updateWishCount();renderProducts();return}try{if(i>-1){if(sb&&dbConnected&&supabaseReachable&&String(user.id).indexOf('local_')!==0){await sb.from('user_wishlist').delete().eq('user_id',user.id).eq('product_id',id)}wishlist.splice(i,1)}else{if(sb&&dbConnected&&supabaseReachable&&String(user.id).indexOf('local_')!==0){await sb.from('user_wishlist').insert({id:uid(),user_id:user.id,product_id:id})}wishlist.push(id)}updateWishCount();renderProducts()}catch(e){showToast('خطا: '+e.message,'error')}}
function updateWishCount(){safeText('wishCount',fmt(wishlist.length))}
function renderWishlist(){var el=$('wishList');if(!el)return;var items=products.filter(function(p){return wishlist.some(function(id){return sameId(id,p.id)})});if(!items.length){el.innerHTML='<p style="color:var(--muted);">لیست خالی است.</p>';return}el.innerHTML=items.map(function(p){return '<div class="card" onclick="showProduct(\''+esc(String(p.id))+'\')"><div class="thumb">'+productThumbHTML(p)+'</div><h4>'+esc(p.name)+'</h4><div class="price">'+fmt(getFinalPrice(p))+' تومان</div></div>'}).join('')}

/* Cart */
function addToCart(id){var p=products.find(function(x){return sameId(x.id,id)});if(!p)return;if(Number(p.stock||0)<=0){showToast('ناموجود است','warning');return}var k=String(p.id);cart[k]=(cart[k]||0)+1;updateCart();showToast('به سبد اضافه شد ✅','success')}
function changeQty(id,d){var k=String(id);cart[k]=(cart[k]||0)+d;if(cart[k]<=0)delete cart[k];updateCart()}
function calculateShipping(payable){if(!shipCfg.freeOver)return shipCfg.cost||0;if(payable>=shipCfg.freeOver)return 0;return shipCfg.cost||0}
function getCartSubtotal(){var t=0;Object.keys(cart).forEach(function(id){var p=products.find(function(x){return sameId(x.id,id)});if(p)t+=getFinalPrice(p)*cart[id]});return t}
function isCouponValid(c,total){if(!c||!c.active)return{ok:false,msg:'کد غیرفعاله'};if(c.expire_date&&new Date(c.expire_date)<new Date())return{ok:false,msg:'کد منقضی شده'};if(Number(c.max_uses)>0&&Number(c.used_count||0)>=Number(c.max_uses))return{ok:false,msg:'ظرفیت پر شده'};if(Number(c.min_order)>0&&total<Number(c.min_order))return{ok:false,msg:'حداقل '+fmt(c.min_order)+' تومان لازمه'};return{ok:true}}
function updateCart(){
 var c=0,subtotal=0;
 Object.keys(cart).forEach(function(id){var p=products.find(function(x){return sameId(x.id,id)});if(!p){delete cart[id];return}c+=cart[id];subtotal+=getFinalPrice(p)*cart[id]});
 safeText('cartCount',fmt(c));
 var discount=0;
 if(activeCoupon){var v=isCouponValid(activeCoupon,subtotal);if(v.ok)discount=Math.round(subtotal*Number(activeCoupon.percent)/100);else activeCoupon=null}
 var after=Math.max(0,subtotal-discount),ship=c>0?calculateShipping(after):0,total=after+ship;
 safeText('cartTotal',fmt(total)+' تومان');
 var si=$('shipInfo');if(si){si.innerHTML=c>0?('<div class="row"><span>جمع کالاها:</span><span>'+fmt(subtotal)+' ت</span></div><div class="row"><span>هزینه ارسال:</span><span>'+(ship?fmt(ship)+' ت':'<span style="color:var(--accent)">رایگان</span>')+'</span></div>'+(shipCfg.freeOver&&after<shipCfg.freeOver?'<div style="font-size:.75rem;color:var(--warning);margin-top:4px;">'+fmt(shipCfg.freeOver-after)+' ت دیگه تا ارسال رایگان!</div>':'')):''}
 var dr=$('discountRow');if(dr){if(activeCoupon&&discount>0){dr.style.display='flex';safeText('discountVal',fmt(discount)+' تومان')}else dr.style.display='none'}
 saveLS('mehr_cart',cart);renderCartItems();
}
function renderCartItems(){var el=$('cartItems');if(!el)return;var ids=Object.keys(cart);if(!ids.length){el.innerHTML='<div class="empty-cart"><div style="font-size:3rem;">🛍️</div><p>خالی</p></div>';return}el.innerHTML=ids.map(function(id){var p=products.find(function(x){return sameId(x.id,id)});if(!p)return'';var im=getProductImages(p);var th=im.length?'<img src="'+esc(im[0])+'" style="width:44px;height:44px;border-radius:8px;object-fit:cover;">':'<div style="font-size:1.6rem;">'+(p.emoji||'📦')+'</div>';return '<div style="display:flex;gap:10px;align-items:center;border-bottom:1px solid var(--border);padding:10px 0;">'+th+'<div style="flex:1;"><div style="font-size:.88rem;font-weight:bold;">'+esc(p.name)+'</div><div style="display:flex;align-items:center;gap:6px;margin-top:6px;"><button onclick="changeQty(\''+esc(String(id))+'\',-1)" style="width:26px;height:26px;border:1px solid var(--border);background:var(--card);border-radius:6px;cursor:pointer;color:var(--text);">−</button><span>'+fmt(cart[id])+'</span><button onclick="changeQty(\''+esc(String(id))+'\',1)" style="width:26px;height:26px;border:1px solid var(--border);background:var(--card);border-radius:6px;cursor:pointer;color:var(--text);">+</button></div></div><div style="font-weight:bold;color:var(--primary-dark);">'+fmt(getFinalPrice(p)*cart[id])+'</div></div>'}).join('')}
function openCart(){if($('cartPanel'))$('cartPanel').classList.add('open');if($('overlay'))$('overlay').classList.add('show')}
function closeCart(){if($('cartPanel'))$('cartPanel').classList.remove('open');if($('overlay'))$('overlay').classList.remove('show')}
function applyCoupon(){var code=(($('couponInput')&&$('couponInput').value.trim())||'').toUpperCase();var c=coupons.find(function(x){return String(x.code||'').toUpperCase()===code});if(!c){showToast('کد معتبر نیست','error');return}var t=getCartSubtotal();var v=isCouponValid(c,t);if(!v.ok){showToast(v.msg,'warning');return}activeCoupon=c;updateCart();showToast('کد '+c.percent+'٪ اعمال شد ✅','success')}

/* Checkout مهمان + پرداخت کارت بانکی + هدایت به صفحه پرداخت */
function checkout(){
 if(!Object.keys(cart).length){showToast('سبد خالی است','warning');return}
 closeCart();openAddressModal(true);
}
function openAddressModal(isCheckout){
 checkoutMode=!!isCheckout;
 ['addrTitle','addrFullName','addrPhone','addrProvince','addrCity','addrAddress','addrPostal'].forEach(function(id){safeSet(id,'value','')});
 if(userProfile){safeSet('addrFullName','value',userProfile.name||'');safeSet('addrPhone','value',userProfile.phone||'')}
 selectedPayMethod='card';
 var pm=document.querySelector('input[name="payMethod"][value="card"]');if(pm)pm.checked=true;
 selectPayMethod('card');
 if($('addressModal'))$('addressModal').classList.add('open');
}
function closeAddressModal(){if($('addressModal'))$('addressModal').classList.remove('open')}
function selectPayMethod(m){
 selectedPayMethod=m;
 var info=$('cardPayInfo');
 if(info) info.style.display=(m==='card')?'block':'none';
}
async function saveAddress(){
 var fn=($('addrFullName')&&$('addrFullName').value.trim())||'',p=($('addrPhone')&&$('addrPhone').value.trim())||'',pr=($('addrProvince')&&$('addrProvince').value.trim())||'',c=($('addrCity')&&$('addrCity').value.trim())||'',a=($('addrAddress')&&$('addrAddress').value.trim())||'',pc=($('addrPostal')&&$('addrPostal').value.trim())||'',t=($('addrTitle')&&$('addrTitle').value.trim())||'آدرس';
 if(!fn||!p||!pr||!c||!a){showToast('نام، موبایل، استان، شهر و آدرس را کامل کن','warning');return}
 var pn=p.replace(/\D/g,'');if(!/^09\d{9}$/.test(pn)){showToast('شماره موبایل معتبر: 09xxxxxxxxx','warning');return}
 if(pc&&!/^\d{10}$/.test(pc.replace(/\D/g,''))){showToast('کد پستی باید ۱۰ رقم باشد','warning');return}
 var addr={id:uid(),user_id:user?user.id:null,title:t,full_name:fn,phone:pn,province:pr,city:c,address:a,postal_code:pc.replace(/\D/g,''),is_default:addresses.length===0};
 if(checkoutMode){checkoutMode=false;closeAddressModal();await completeOrder(addr);return}
 if(!user){showToast('ابتدا وارد شو','warning');openAuth();return}
 try{if(sb&&dbConnected&&supabaseReachable&&String(user.id).indexOf('local_')!==0){await sb.from('addresses').insert(addr)}else{var all=loadLS('mehr_local_addresses',{});(all[user.id]=all[user.id]||[]).push(addr);saveLS('mehr_local_addresses',all)}closeAddressModal();await renderAddresses();showToast('آدرس ذخیره شد','success')}catch(e){showToast('خطا: '+e.message,'error')}
}
async function completeOrder(addr){
 var ids=Object.keys(cart);if(!ids.length){showToast('سبد خالی است','warning');return}
 var subtotal=0,items=[],updates=[];
 ids.forEach(function(id){var p=products.find(function(x){return sameId(x.id,id)});if(!p)return;var q=cart[id],fp=getFinalPrice(p);subtotal+=fp*q;items.push({id:p.id,name:p.name,price:fp,original_price:p.price,qty:q});updates.push({id:p.id,sold:(Number(p.sold)||0)+q,stock:Math.max(0,(Number(p.stock)||0)-q)})});
 var discount=0;if(activeCoupon){var v=isCouponValid(activeCoupon,subtotal);if(v.ok)discount=Math.round(subtotal*Number(activeCoupon.percent)/100);else activeCoupon=null}
 var after=Math.max(0,subtotal-discount),ship=calculateShipping(after),total=after+ship;
 var pm=document.querySelector('input[name="payMethod"]:checked');
 var payMethod=pm?pm.value:(selectedPayMethod||'card');
 var o={id:uid(),track_code:'',date:new Date().toLocaleString('fa-IR'),created_at:new Date().toISOString(),user_name:addr.full_name,user_id:user?user.id:null,is_guest:!user,address:addr.province+'، '+addr.city+'، '+addr.address,phone:addr.phone,postal:addr.postal_code||'',items:items,subtotal:subtotal,total:total,discount:discount,shipping:ship,payment_method:payMethod,payment_status:'pending',status:'pending'};
 o.track_code=trackOf(o);
 var ok=await dbInsertOrder(o);if(!ok)return;
 if(activeCoupon){activeCoupon.used_count=Number(activeCoupon.used_count||0)+1;if(sb&&dbConnected&&supabaseReachable){try{await sb.from('coupons').update({used_count:activeCoupon.used_count}).eq('id',activeCoupon.id)}catch(e){}}saveLocalDB()}
 for(var i=0;i<updates.length;i++){try{await dbUpdateProduct(updates[i].id,{sold:updates[i].sold,stock:updates[i].stock})}catch(e){}}
 cart={};activeCoupon=null;saveLS('mehr_cart',cart);updateCart();closeCart();renderProducts();
 addNotif('سفارش جدید از '+o.user_name,'order');
 currentPayingOrder=o;
 go('payment');
}
function renderPaymentPage(o){
 if(!o){var el=$('paymentBody');if(el)el.innerHTML='<div class="empty-box"><div class="big">💳</div><h4>سفارشی برای پرداخت نیست</h4></div>';return}
 var el=$('paymentBody');if(!el){showOrderSuccess(o);return}
 var card=shopInfo.cardNumber||'شماره کارت در پنل تنظیم نشده';
 el.innerHTML=
  '<div class="track-card" style="text-align:center;">'+
   '<div style="font-size:2.6rem;">💳</div>'+
   '<h3 style="margin:8px 0;color:var(--primary-dark);">پرداخت سفارش</h3>'+
   '<p style="font-size:.85rem;color:var(--muted);margin:6px 0;">کد پیگیری:</p>'+
   '<div style="font-family:monospace;font-size:1.5rem;font-weight:bold;color:#EA580C;letter-spacing:2px;padding:10px;background:#fff7ed;border-radius:10px;border:2px dashed #FDBA74;margin-bottom:12px;">'+esc(o.track_code)+'</div>'+
   '<p style="font-size:.9rem;margin:8px 0;">مبلغ قابل پرداخت:</p>'+
   '<div style="font-size:1.3rem;font-weight:bold;color:var(--primary-dark);margin-bottom:14px;">'+fmt(o.total)+' تومان</div>'+
   '<p style="font-size:.85rem;line-height:1.9;">لطفاً مبلغ را به شماره کارت زیر واریز کنید:</p>'+
   '<div style="font-family:monospace;font-size:1.05rem;font-weight:bold;background:#f8fafc;border-radius:10px;padding:12px;margin:8px 0;border:1px dashed #cbd5e1;direction:ltr;">'+esc(card)+'</div>'+
   '<p style="font-size:.78rem;color:var(--muted);margin-top:8px;">پس از واریز، کد پیگیری را نگه دارید. تأیید پرداخت توسط پشتیبانی انجام می‌شود.</p>'+
   '<div style="display:flex;gap:8px;flex-direction:column;margin-top:16px;">'+
    '<button class="btn" onclick="copyPayInfo(\''+esc(o.track_code)+'\')">📋 کپی کد پیگیری</button>'+
    '<button class="btn btn-outline" onclick="copyPayInfo(\''+esc(card)+'\')">📋 کپی شماره کارت</button>'+
    '<button class="btn btn-outline" onclick="go(\'home\')">بازگشت به فروشگاه</button>'+
   '</div>'+
  '</div>';
}
function copyPayInfo(txt){if(navigator.clipboard)navigator.clipboard.writeText(txt);showToast('کپی شد ✅','success')}
function showOrderSuccess(o){
 var cardInfo=o.payment_method==='card'
  ?'<p style="color:#666;font-size:.78rem;margin-top:10px;line-height:1.8;">روش پرداخت: 💳 کارت بانکی<br>لطفاً مبلغ <b>'+fmt(o.total)+' تومان</b> را به شماره کارت زیر واریز کنید:</p><div style="font-family:monospace;font-size:1.05rem;font-weight:bold;background:#f8fafc;border-radius:10px;padding:10px;margin-top:6px;border:1px dashed #cbd5e1;">'+(shopInfo.cardNumber||'شماره کارت در پنل تنظیم نشده')+'</div>'
  :'';
 var ov=document.createElement('div');
 ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;z-index:99999;padding:16px;';
 ov.innerHTML='<div style="background:#fff;color:#222;border-radius:18px;max-width:380px;width:100%;padding:24px;text-align:center;box-shadow:0 12px 48px rgba(0,0,0,.35);direction:rtl"><div style="font-size:3rem;">✅</div><h3 style="margin:10px 0 4px;color:#16A34A;">سفارش با موفقیت ثبت شد!</h3><p style="color:#666;font-size:.85rem;margin:8px 0;">کد پیگیری سفارش شما:</p><div style="font-family:monospace;font-size:1.7rem;font-weight:bold;color:#EA580C;letter-spacing:2px;padding:12px;background:#fff7ed;border-radius:12px;border:2px dashed #FDBA74;">'+esc(o.track_code)+'</div>'+cardInfo+'<p style="color:#666;font-size:.78rem;margin-top:10px;line-height:1.8;">این کد را نگه دارید.<br>پیگیری از منوی «پیگیری سفارش» در پایین سایت.</p><div style="display:flex;gap:8px;margin-top:16px;flex-direction:column;"><button id="_okCopy" style="padding:12px;border-radius:10px;border:none;background:#EA580C;color:#fff;font-size:.95rem;cursor:pointer;">📋 کپی کد پیگیری</button><button id="_okClose" style="padding:12px;border-radius:10px;border:1px solid #ddd;background:#fff;color:#333;font-size:.95rem;cursor:pointer;">بستن</button></div></div>';
 document.body.appendChild(ov);
 ov.querySelector('#_okClose').onclick=function(){ov.remove()};
 ov.querySelector('#_okCopy').onclick=function(){if(navigator.clipboard)navigator.clipboard.writeText(o.track_code);showToast('کد پیگیری کپی شد','success')};
}
function searchOrder(){
 var code=(($('trackInput')&&$('trackInput').value.trim())||'').replace(/\D/g,'');var msg=$('trackMsg'),res=$('trackResults');
 if(!code){if(msg)msg.textContent='کد پیگیری را وارد کن.';return}
 var all=orders.concat(loadLS('mehr_guest_orders',[]));var seen={},uniq=[];all.forEach(function(o){var k=String(o.id);if(!seen[k]){seen[k]=1;uniq.push(o)}});
 var o=uniq.find(function(x){return String(x.track_code||'')===code||String(x.id).endsWith(code)});
 if(!o){if(msg){msg.textContent='❌ سفارشی با این کد پیدا نشد';msg.style.color='var(--danger)'}if(res)res.innerHTML='';return}
 if(msg)msg.textContent='';if(res)res.innerHTML=renderOrderCard(o);
}
function renderOrderCard(o){
 var s=STATUS_LABELS[o.status||'pending']||STATUS_LABELS.pending,sc=o.track_code||trackOf(o);
 var il=(o.items||[]).map(function(it){return '<div style="display:flex;justify-content:space-between;padding:5px 0;font-size:.85rem;border-bottom:1px dashed var(--border);"><span>'+esc(it.name)+' × '+fmt(it.qty)+'</span><span>'+fmt(it.price*it.qty)+' ت</span></div>'}).join('');
 var payLine=o.payment_method?'<div style="font-size:.82rem;margin-top:4px;"><b>پرداخت:</b> '+(o.payment_method==='card'?'💳 کارت بانکی':'🌐 آنلاین')+' — '+(o.payment_status==='paid'?'تأیید شده':'در انتظار')+'</div>':'';
 return '<div class="track-card"><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:8px;"><div><b style="font-family:monospace;font-size:1.1rem;color:var(--primary);">#'+esc(sc)+'</b><div style="font-size:.8rem;color:var(--muted);">'+esc(o.date||'')+'</div></div><span class="status-badge '+s.cls+'">'+s.icon+' '+s.label+'</span></div>'+(o.address?'<div style="font-size:.85rem;margin-bottom:6px;"><b>آدرس:</b> '+esc(o.address)+'</div>':'')+'<div style="font-size:.85rem;"><b>جمع:</b> '+fmt(o.total)+' تومان</div>'+payLine+'<details style="margin-top:10px;"><summary style="cursor:pointer;font-size:.85rem;color:var(--primary);">مشاهده اقلام</summary><div style="margin-top:6px;">'+il+'</div></details></div>';
}

/* Account */
function renderAccount(){if(!user)return;var n=(userProfile&&userProfile.name)||(user.email?user.email.split('@')[0]:'کاربر');safeText('accName',n);safeText('accEmail',user.email||'—');safeSet('accNameInput','value',n);safeSet('accPhoneInput','value',(userProfile&&userProfile.phone)||'')}
async function updateProfile(){var n=($('accNameInput')&&$('accNameInput').value.trim())||'',p=($('accPhoneInput')&&$('accPhoneInput').value.trim())||'';if(!n){showToast('نام لازمه','warning');return}try{userProfile=userProfile||{};userProfile.name=n;userProfile.phone=p;if(sb&&dbConnected&&supabaseReachable&&String(user.id).indexOf('local_')!==0){await sb.from('profiles').update({name:n,phone:p}).eq('id',user.id)}else{var users=getLocalUsers();var f=users.find(function(u){return u.email===user.email});if(f){f.name=n;f.phone=p;saveLocalUsers(users)}}renderAccount();updateAuthUI();safeText('accStatus','✅ ذخیره شد.');showToast('پروفایل ذخیره شد','success')}catch(e){showToast('خطا: '+e.message,'error')}}
async function renderMyOrders(){if(!user)return;var el=$('myOrdersList');if(!el)return;var l=await loadUserOrders();if(!l.length){el.innerHTML='<div class="empty-box"><div class="big">📦</div><h4>سفارشی نیست</h4></div>';return}el.innerHTML=l.map(function(o){return renderOrderCard(o)}).join('')}
async function renderAddresses(){if(!user)return;await loadAddresses();var el=$('addressesList');if(!el)return;if(!addresses.length){el.innerHTML='<p style="color:var(--muted);padding:12px 0;">آدرسی نیست.</p>';return}el.innerHTML=addresses.map(function(a){return '<div class="track-card" style="padding:14px;margin-bottom:10px;"><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;"><div><b>'+esc(a.title||'آدرس')+'</b>'+(a.is_default?' <span class="tag success">پیش‌فرض</span>':'')+'<div style="font-size:.85rem;color:var(--muted);margin-top:6px;">'+esc(a.full_name||'')+' — '+esc(a.phone||'')+'<br>'+esc(a.province||'')+'، '+esc(a.city||'')+'، '+esc(a.address||'')+(a.postal_code?'<br>کد پستی: '+esc(a.postal_code):'')+'</div></div><div style="display:flex;gap:6px;flex-wrap:wrap;">'+(a.is_default?'':'<button class="btn btn-sm btn-outline" onclick="setDefaultAddress(\''+esc(String(a.id))+'\')">پیش‌فرض</button>')+'<button class="btn btn-sm btn-danger" onclick="deleteAddress(\''+esc(String(a.id))+'\')">حذف</button></div></div></div>'}).join('')}
async function setDefaultAddress(id){try{if(sb&&dbConnected&&supabaseReachable&&String(user.id).indexOf('local_')!==0){await sb.from('addresses').update({is_default:false}).eq('user_id',user.id);await sb.from('addresses').update({is_default:true}).eq('id',id)}else{var all=loadLS('mehr_local_addresses',{});(all[user.id]||[]).forEach(function(x){x.is_default=sameId(x.id,id)});saveLS('mehr_local_addresses',all)}await renderAddresses()}catch(e){showToast('خطا: '+e.message,'error')}}
async function deleteAddress(id){if(!confirm('حذف شود؟'))return;if(sb&&dbConnected&&supabaseReachable&&String(user.id).indexOf('local_')!==0){try{await sb.from('addresses').delete().eq('id',id)}catch(e){}}else{var all=loadLS('mehr_local_addresses',{});all[user.id]=(all[user.id]||[]).filter(function(x){return !sameId(x.id,id)});saveLS('mehr_local_addresses',all)}await renderAddresses()}

/* Admin */
function loginAdmin(){if(!isAdmin()){showToast('دسترسی ندارید','error');go('home');return}if(($('adminPass')&&$('adminPass').value)===adminPass){adminAuth=true;sessionStorage.setItem('mehr_admin','1');safeSet('adminPass','value','');go('admin')}else showToast('رمز اشتباه','error')}
function logoutAdmin(){adminAuth=false;sessionStorage.removeItem('mehr_admin');go('home');showToast('از پنل خارج شدی','success')}
function changeAdminPass(){var n=($('newAdminPass')&&$('newAdminPass').value.trim())||'';if(n.length<6){showToast('حداقل ۶ کاراکتر','warning');return}adminPass=n;saveLS('mehr_adminpass',n);safeSet('newAdminPass','value','');showToast('رمز تغییر کرد ✅','success')}
function renderAdmin(){
 var tr=orders.filter(function(o){return o.status!=='cancelled'}).reduce(function(s,o){return s+(Number(o.total)||0)},0);
 var to=orders.length,ts=products.reduce(function(s,p){return s+(Number(p.sold)||0)},0),tv=products.reduce(function(s,p){return s+(Number(p.views)||0)},0);
 var uu={};orders.forEach(function(o){if(o.user_id)uu[o.user_id]=true});var un=Object.keys(uu).length;
 var pr=reviews.filter(function(r){return r.approved===false}).length;
 var sg=$('statsGrid');if(sg){sg.innerHTML='<div class="stat-card" onclick="showStatDetail(\'revenue\')"><div class="label">💰 درآمد</div><div class="value">'+fmt(tr)+'</div><div class="sub">تومان — کلیک</div></div><div class="stat-card" onclick="showStatDetail(\'orders\')"><div class="label">🧾 سفارش</div><div class="value">'+fmt(to)+'</div><div class="sub">کلیک</div></div><div class="stat-card" onclick="showStatDetail(\'sales\')"><div class="label">📦 فروش</div><div class="value">'+fmt(ts)+'</div><div class="sub">قلم</div></div><div class="stat-card" onclick="showStatDetail(\'visits\')"><div class="label">👁️ بازدید</div><div class="value">'+fmt(tv)+'</div><div class="sub">بار</div></div><div class="stat-card" onclick="showStatDetail(\'users\')"><div class="label">👥 کاربران</div><div class="value">'+fmt(un)+'</div><div class="sub">خریدار</div></div><div class="stat-card" onclick="go(\'admin\')"><div class="label">⭐ نظرات</div><div class="value">'+fmt(pr)+'</div><div class="sub">در انتظار</div></div>'}
 renderCharts();renderUsersTable();renderCategoriesAdmin();renderProductsAdmin();renderOrdersAdmin();renderReviewsAdmin();renderCouponsAdmin();
 safeSet('siBrand','value',shopInfo.brand||'');safeSet('siSlogan','value',shopInfo.slogan||'');safeSet('siPhone','value',shopInfo.phone||'');safeSet('siEmail','value',shopInfo.email||'');safeSet('siAddress','value',shopInfo.address||'');safeSet('siTopBar','value',shopInfo.topBar||'');safeSet('siStory','value',shopInfo.story||'');safeSet('siCardNumber','value',shopInfo.cardNumber||'');safeText('siStatus','');
 safeSet('shipCost','value',shipCfg.cost||0);safeSet('freeShipOver','value',shipCfg.freeOver||0);safeText('shipStatus','');
 safeSet('bannerUrl','value',banner.url||'');safeSet('bannerText','value',banner.text||'');
 safeSet('aiKey','value',aiCfg.key||'');safeSet('aiModel','value',aiCfg.model||'gemini-2.0-flash');safeSet('pexelsKeyInput','value',pexelsKey||'');
 safeSet('sbUrl','value',supabaseCfg.url||'');safeSet('sbKey','value',supabaseCfg.key||'');
 var sbs=$('sbStatus');if(sbs){if(sb&&supabaseReachable){sbs.textContent='✅ متصل به Supabase';sbs.style.color='#16A34A'}else if(sb){sbs.textContent='⚠️ Supabase در دسترس نیست (حالت محلی)';sbs.style.color='#D97706'}else{sbs.textContent='⚡ حالت محلی';sbs.style.color='#2563EB'}}
 renderProductCatOptions();
}
function renderCategoriesAdmin(){var el=$('categoriesList');if(!el)return;el.innerHTML=categories.length?categories.map(function(c){return '<div class="tag" style="padding:6px 12px;font-size:.85rem;display:inline-flex;align-items:center;gap:6px;">'+(c.icon||'📦')+' '+esc(c.name)+'<button onclick="deleteCategory(\''+esc(String(c.id))+'\')" style="background:none;border:none;color:var(--danger);cursor:pointer;font-size:1rem;">×</button></div>'}).join(''):'<p style="color:var(--muted);font-size:.85rem;">دسته‌ای نیست.</p>'}
function renderProductsAdmin(){var el=$('adminList');if(!el)return;el.innerHTML=products.length?products.map(function(p){var im=getProductImages(p);var ic=im.length?'<img src="'+esc(im[0])+'" style="width:40px;height:40px;border-radius:8px;object-fit:cover;">':'<span style="font-size:1.4rem;">'+(p.emoji||'📦')+'</span>';return '<tr><td>'+ic+'</td><td>'+esc(p.name)+'</td><td>'+esc(p.cat)+'</td><td>'+fmt(p.price)+'</td><td>'+fmt(p.stock||0)+'</td><td>'+fmt(p.sold||0)+'</td><td><button class="btn btn-sm" onclick="openEditProduct(\''+esc(String(p.id))+'\')">ویرایش</button> <button class="btn btn-sm btn-danger" onclick="deleteProduct(\''+esc(String(p.id))+'\')">حذف</button></td></tr>'}).join(''):'<tr><td colspan="7" style="text-align:center;color:var(--muted);">محصولی نیست.</td></tr>'}
function renderOrdersAdmin(){
 var filters=document.querySelectorAll('#ordersFilter button');for(var i=0;i<filters.length;i++){filters[i].classList.toggle('active',filters[i].dataset.status===ordersFilter);filters[i].onclick=(function(b){return function(){ordersFilter=b.dataset.status;renderAdmin()}})(filters[i])}
 var el=$('ordersList');if(!el)return;var list=ordersFilter==='all'?orders:orders.filter(function(o){return(o.status||'pending')===ordersFilter});
 el.innerHTML=list.length?list.map(function(o,i){var op=Object.keys(STATUS_LABELS).map(function(k){return '<option value="'+k+'" '+((o.status||'pending')===k?'selected':'')+'>'+STATUS_LABELS[k].label+'</option>'}).join('');var code=o.track_code||trackOf(o);return '<tr><td>'+(i+1)+'</td><td style="font-family:monospace;">'+esc(code)+'</td><td>'+esc(o.user_name||'')+'</td><td>'+fmt(o.total)+'</td><td><select class="status-select" onchange="updateOrderStatus(\''+esc(String(o.id))+'\',this.value)">'+op+'</select></td><td><button class="btn btn-sm btn-outline" onclick="viewOrderDetail(\''+esc(String(o.id))+'\')">جزئیات</button></td></tr>'}).join(''):'<tr><td colspan="6" style="text-align:center;color:var(--muted);">سفارشی نیست.</td></tr>';
}
function renderReviewsAdmin(){
 var filters=document.querySelectorAll('#reviewsFilter button');for(var i=0;i<filters.length;i++){filters[i].classList.toggle('active',filters[i].dataset.filter===reviewsFilter);filters[i].onclick=(function(b){return function(){reviewsFilter=b.dataset.filter;renderAdmin()}})(filters[i])}
 var el=$('reviewsAdminList');if(!el)return;var list=reviews;if(reviewsFilter==='pending')list=reviews.filter(function(r){return r.approved===false});if(reviewsFilter==='approved')list=reviews.filter(function(r){return r.approved!==false});
 el.innerHTML=list.length?list.map(function(r){var p=products.find(function(x){return sameId(x.id,r.product_id)});var pn=p?p.name:'حذف‌شده';var isP=r.approved===false;return '<div style="border-bottom:1px solid var(--border);padding:10px 0;'+(isP?'background:rgba(234,88,12,.06);padding-right:10px;border-right:3px solid var(--warning)':'')+'"><b>'+esc(pn)+'</b><div style="font-size:.8rem;color:var(--muted);">'+esc(r.user_name||'')+' — '+esc(r.date||'')+' <span class="stars">'+'⭐'.repeat(r.stars||0)+'</span></div><p style="font-size:.87rem;margin:6px 0;">'+esc(r.text)+'</p><div style="display:flex;gap:6px;flex-wrap:wrap;">'+(isP?'<button class="btn btn-sm" onclick="approveReview(\''+esc(String(r.id))+'\')">✅ تأیید</button>':'<button class="btn btn-sm btn-outline" onclick="unapproveReview(\''+esc(String(r.id))+'\')">لغو تأیید</button>')+'<button class="btn btn-sm btn-danger" onclick="deleteReview(\''+esc(String(r.id))+'\')">🗑️ حذف</button></div></div>'}).join(''):'<p style="color:var(--muted);font-size:.85rem;padding:12px;">نظری نیست.</p>';
}
function renderCouponsAdmin(){var el=$('couponsList');if(!el)return;el.innerHTML=coupons.length?coupons.map(function(c){var exp=c.expire_date&&new Date(c.expire_date)<new Date();var full=Number(c.max_uses)>0&&Number(c.used_count||0)>=Number(c.max_uses);return '<div class="coupon-card" style="'+((exp||!c.active||full)?'opacity:.5;':'')+'"><div><span class="code">'+esc(c.code)+'</span> — '+c.percent+'٪<div style="font-size:.75rem;color:var(--muted);margin-top:4px;">استفاده: '+fmt(c.used_count||0)+(Number(c.max_uses)>0?' / '+fmt(c.max_uses):'')+(exp?' — منقضی':'')+(Number(c.min_order)?' — حداقل '+fmt(c.min_order)+' ت':'')+'</div></div><button class="btn btn-sm btn-danger" onclick="deleteCoupon(\''+esc(String(c.id))+'\')">حذف</button></div>'}).join(''):'<p style="color:var(--muted);font-size:.85rem;">کدی نیست.</p>'}
function renderUsersTable(){var el=$('usersList');if(!el)return;var um={};orders.forEach(function(o){if(!o.user_id)return;var k=String(o.user_id);if(!um[k])um[k]={name:o.user_name||'ناشناس',orders:0,total:0,last:o.date};um[k].orders++;um[k].total+=Number(o.total)||0;um[k].last=o.date});var list=Object.keys(um).map(function(k){return um[k]}).sort(function(a,b){return b.total-a.total});el.innerHTML=list.length?list.map(function(u,i){return '<tr><td>'+(i+1)+'</td><td>👤 '+esc(u.name)+'</td><td>'+fmt(u.orders)+'</td><td>'+fmt(u.total)+' ت</td><td style="font-size:.78rem;">'+esc(u.last||'')+'</td></tr>'}).join(''):'<tr><td colspan="5" style="text-align:center;color:var(--muted);">هنوز کاربری خرید نکرده</td></tr>'}
function renderCharts(){if(typeof Chart==='undefined')return;var labels=[],sales=[];var today=new Date();for(var i=6;i>=0;i--){var d=new Date(today);d.setDate(today.getDate()-i);var ds=d.toLocaleDateString('fa-IR');labels.push(ds);var sum=0;orders.forEach(function(o){if(o.date&&o.date.indexOf(ds)>-1)sum+=Number(o.total)||0});sales.push(sum)}var c1=$('salesChart');if(c1){if(salesChartInstance)salesChartInstance.destroy();salesChartInstance=new Chart(c1,{type:'bar',data:{labels:labels,datasets:[{label:'فروش',data:sales,backgroundColor:'#EA580C',borderRadius:6}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true}}}})}var top=products.slice().sort(function(a,b){return(Number(b.views)||0)-(Number(a.views)||0)}).slice(0,5);var c2=$('viewsChart');if(c2){if(viewsChartInstance)viewsChartInstance.destroy();viewsChartInstance=new Chart(c2,{type:'doughnut',data:{labels:top.map(function(p){return p.name}),datasets:[{data:top.map(function(p){return Number(p.views)||0}),backgroundColor:['#EA580C','#FB923C','#F59E0B','#16A34A','#9A3412']}]},options:{responsive:true,maintainAspectRatio:false}})}}
function closeStatModal(){if($('statModal'))$('statModal').classList.remove('open')}
function showStatDetail(type){
 var title='',body='';
 if(type==='revenue'){title='💰 جزئیات درآمد';var l=orders.filter(function(o){return o.status!=='cancelled'}).sort(function(a,b){return(Number(b.total)||0)-(Number(a.total)||0)});if(!l.length)body='<div class="empty-detail">درآمدی نیست</div>';else{var t=l.reduce(function(s,o){return s+(Number(o.total)||0)},0);body='<div class="detail-row" style="background:var(--input-bg);padding:12px;border-radius:8px;margin-bottom:10px;"><span class="name">جمع کل</span><span class="amount">'+fmt(t)+' تومان</span></div>'+l.map(function(o){return '<div class="detail-row"><div><div class="name">'+esc(o.user_name||'مهمان')+'</div><div class="meta">'+esc(o.date||'')+' — #'+trackOf(o)+'</div></div><div class="amount">'+fmt(o.total)+' ت</div></div>'}).join('')}}
 else if(type==='orders'){title='🧾 جزئیات سفارش‌ها';if(!orders.length)body='<div class="empty-detail">سفارشی نیست</div>';else{var bs={};orders.forEach(function(o){var s=o.status||'pending';if(!bs[s])bs[s]=[];bs[s].push(o)});body=Object.keys(STATUS_LABELS).map(function(k){var a=bs[k]||[];if(!a.length)return'';return '<div class="detail-row" style="background:var(--input-bg);padding:10px;border-radius:8px;margin:10px 0 6px;"><span class="name">'+STATUS_LABELS[k].icon+' '+STATUS_LABELS[k].label+'</span><span class="amount">'+fmt(a.length)+'</span></div>'+a.map(function(o){return '<div class="detail-row"><div><div class="name">'+esc(o.user_name||'')+'</div><div class="meta">#'+trackOf(o)+' — '+esc(o.date||'')+'</div></div><div class="amount">'+fmt(o.total)+' ت</div></div>'}).join('')}).join('')}}
 else if(type==='sales'){title='📦 جزئیات فروش';var sp=products.filter(function(p){return Number(p.sold)>0}).sort(function(a,b){return(Number(b.sold)||0)-(Number(a.sold)||0)});if(!sp.length)body='<div class="empty-detail">فروشی نیست</div>';else{var ta=sp.reduce(function(s,p){return s+(Number(p.sold)||0)*getFinalPrice(p)},0);body='<div class="detail-row" style="background:var(--input-bg);padding:12px;border-radius:8px;margin-bottom:10px;"><span class="name">مجموع</span><span class="amount">'+fmt(ta)+' تومان</span></div>'+sp.map(function(p){return '<div class="detail-row"><div><div class="name">'+(p.emoji||'📦')+' '+esc(p.name)+'</div><div class="meta">'+esc(p.cat)+'</div></div><div class="amount">'+fmt(p.sold)+' عدد</div></div>'}).join('')}}
 else if(type==='visits'){title='👁️ جزئیات بازدید';var v=products.filter(function(p){return Number(p.views)>0}).sort(function(a,b){return(Number(b.views)||0)-(Number(a.views)||0)});if(!v.length)body='<div class="empty-detail">بازدیدی نیست</div>';else{var tv2=v.reduce(function(s,p){return s+(Number(p.views)||0)},0);body='<div class="detail-row" style="background:var(--input-bg);padding:12px;border-radius:8px;margin-bottom:10px;"><span class="name">مجموع</span><span class="amount">'+fmt(tv2)+'</span></div>'+v.map(function(p){return '<div class="detail-row"><div><div class="name">'+(p.emoji||'📦')+' '+esc(p.name)+'</div></div><div class="amount">'+fmt(p.views||0)+'</div></div>'}).join('')}}
 else if(type==='users'){title='👥 کاربران';var um2={};orders.forEach(function(o){if(o.user_id){var k=String(o.user_id);if(!um2[k])um2[k]={name:o.user_name||'ناشناس',orders:0,total:0};um2[k].orders++;um2[k].total+=Number(o.total)||0}});var us=Object.keys(um2).map(function(k){return um2[k]}).sort(function(a,b){return b.total-a.total});if(!us.length)body='<div class="empty-detail">کاربری نیست</div>';else{var ts2=us.reduce(function(s,x){return s+x.total},0);body='<div class="detail-row" style="background:var(--input-bg);padding:12px;border-radius:8px;margin-bottom:10px;"><span class="name">'+fmt(us.length)+' کاربر</span><span class="amount">'+fmt(ts2)+' تومان</span></div>'+us.map(function(x){return '<div class="detail-row"><div><div class="name">👤 '+esc(x.name)+'</div><div class="meta">'+fmt(x.orders)+' سفارش</div></div><div class="amount">'+fmt(x.total)+' ت</div></div>'}).join('')}}
 safeText('statModalTitle',title);safeSet('statModalBody','innerHTML',body);if($('statModal'))$('statModal').classList.add('open');
}
async function updateOrderStatus(id,st){var idx=orders.findIndex(function(x){return sameId(x.id,id)});if(idx>-1){orders[idx].status=st;saveLocalDB()}if(sb&&dbConnected&&supabaseReachable){try{await sb.from('orders').update({status:st}).eq('id',id)}catch(e){}}var o=orders[idx];addNotif('وضعیت سفارش #'+(o&&o.track_code?o.track_code:String(id).slice(-8))+' به '+STATUS_LABELS[st].label+' تغییر کرد','order');renderAdmin();showToast('وضعیت به‌روز شد','success')}
function viewOrderDetail(id){
 var o=orders.find(function(x){return sameId(x.id,id)});if(!o)return;currentViewingOrder=o;
 var items=(o.items||[]).map(function(it){return '<div class="detail-row"><span>'+esc(it.name)+' × '+fmt(it.qty)+'</span><span class="amount">'+fmt(it.price*it.qty)+' ت</span></div>'}).join('');
 var pmLine=o.payment_method?'<div class="detail-row"><span class="name">روش پرداخت:</span><span>'+(o.payment_method==='card'?'💳 کارت بانکی':'🌐 آنلاین')+'</span></div>':'';
 var psLine=o.payment_status?'<div class="detail-row"><span class="name">وضعیت پرداخت:</span><span>'+(o.payment_status==='paid'?'✅ پرداخت شده':'⏳ در انتظار پرداخت')+'</span></div>':'';
 safeSet('orderDetailBody','innerHTML','<div class="detail-row"><span class="name">کد سفارش:</span><span style="font-family:monospace;">#'+esc(o.track_code||trackOf(o))+'</span></div><div class="detail-row"><span class="name">تاریخ:</span><span>'+esc(o.date||'')+'</span></div><div class="detail-row"><span class="name">کاربر:</span><span>'+esc(o.user_name||'')+'</span></div><div class="detail-row"><span class="name">تلفن:</span><span>'+esc(o.phone||'')+'</span></div><div class="detail-row"><span class="name">آدرس:</span><span style="font-size:.82rem;">'+esc(o.address||'')+'</span></div><div class="detail-row"><span class="name">وضعیت:</span><span class="status-badge '+(STATUS_LABELS[o.status||'pending']||STATUS_LABELS.pending).cls+'">'+(STATUS_LABELS[o.status||'pending']||STATUS_LABELS.pending).label+'</span></div>'+pmLine+psLine+'<h4 style="margin-top:14px;">اقلام:</h4>'+items+'<div class="detail-row" style="margin-top:10px;"><span class="name">جمع کالاها:</span><span>'+fmt(o.subtotal||o.total)+' ت</span></div>'+(o.discount?'<div class="detail-row"><span class="name" style="color:var(--danger)">تخفیف:</span><span style="color:var(--danger)">'+fmt(o.discount)+' ت</span></div>':'')+(o.shipping!==undefined?'<div class="detail-row"><span class="name">ارسال:</span><span>'+(o.shipping?fmt(o.shipping)+' ت':'رایگان')+'</span></div>':'')+'<div class="detail-row" style="font-size:1.05rem;"><span class="name">جمع کل:</span><span style="color:var(--primary-dark);font-weight:bold;">'+fmt(o.total)+' ت</span></div>');
 if($('orderDetailModal'))$('orderDetailModal').classList.add('open');
}
function closeOrderDetailModal(){if($('orderDetailModal'))$('orderDetailModal').classList.remove('open');currentViewingOrder=null}
function printInvoice(){var o=currentViewingOrder;if(!o)return;var items=(o.items||[]).map(function(it){return '<tr><td>'+esc(it.name)+'</td><td>'+fmt(it.qty)+'</td><td>'+fmt(it.price)+'</td><td>'+fmt(it.price*it.qty)+'</td></tr>'}).join('');var w=window.open('','','width=800,height=600');if(!w){showToast('پاپ‌آپ مسدود شد','warning');return}w.document.write('<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><title>فاکتور</title><style>body{font-family:Tahoma;padding:30px}h1{color:#EA580C}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #ccc;padding:8px;text-align:right}th{background:#faf6f0}.totals{margin-top:20px;text-align:left;font-size:1.1rem}</style></head><body><h1>🌿 '+esc(shopInfo.brand)+'</h1><p>'+esc(shopInfo.phone)+' | '+esc(shopInfo.email)+'</p><h3>فاکتور سفارش #'+esc(o.track_code||trackOf(o))+'</h3><p>تاریخ: '+esc(o.date)+'</p><p>مشتری: '+esc(o.user_name)+' — '+esc(o.phone||'')+'</p><p>آدرس: '+esc(o.address||'')+'</p><table><thead><tr><th>محصول</th><th>تعداد</th><th>قیمت</th><th>جمع</th></tr></thead><tbody>'+items+'</tbody></table><div class="totals"><div>جمع کالاها: '+fmt(o.subtotal||o.total)+' ت</div>'+(o.discount?'<div>تخفیف: '+fmt(o.discount)+' ت</div>':'')+(o.shipping!==undefined?'<div>ارسال: '+(o.shipping?fmt(o.shipping)+' ت':'رایگان')+'</div>':'')+'<div style="font-weight:bold;font-size:1.3rem;margin-top:10px;color:#EA580C">جمع کل: '+fmt(o.total)+' تومان</div></div><script>window.onload=function(){setTimeout(function(){window.print()},500)}<\/script></body></html>');w.document.close()}

/* Product add/edit + categories + coupons */
async function addProduct(){
 var n=($('pName')&&$('pName').value.trim())||'',p=Number($('pPrice')&&$('pPrice').value)||0;
 var dpRaw=$('pDiscountPrice')&&$('pDiscountPrice').value;var dp=(dpRaw!==''&&dpRaw!==null&&dpRaw!==undefined)?Number(dpRaw):null;
 var s=Number($('pStock')&&$('pStock').value)||0;
 if(!n||!p){showToast('نام و قیمت لازمه','warning');return}
 var catVal=($('pCat')&&$('pCat').value)||(categories[0]?categories[0].name:'سایر');if(!catVal){showToast('اول یه دسته بساز','warning');return}
 if(pendingImages.some(function(x){return x.uploading})){showToast('صبر کن آپلود تموم بشه','warning');return}
 safeText('addProductStatus','⏳ ذخیره...');
 var iu=pendingImages.map(function(x){return x.url});
 var pr={id:uid(),name:n,price:p,discount_price:dp,stock:s,cat:catVal,emoji:($('pEmoji')&&$('pEmoji').value.trim())||'📦',desc:($('pDesc')&&$('pDesc').value.trim())||'',image:iu[0]||null,images:iu,views:0,sold:0,created_at:new Date().toISOString()};
 var ok=await dbInsertProduct(pr);if(!ok){safeText('addProductStatus','❌ خطا');return}
 safeSet('pName','value','');safeSet('pPrice','value','');safeSet('pDiscountPrice','value','');safeSet('pEmoji','value','');safeSet('pDesc','value','');
 resetImageUploader();safeText('addProductStatus','✅ اضافه شد');setTimeout(function(){safeText('addProductStatus','')},2500);
 showToast('محصول اضافه شد','success');renderProducts();renderAdmin();
}
async function deleteProduct(id){if(!confirm('حذف شود؟'))return;await dbDeleteProduct(id);Object.keys(cart).forEach(function(k){if(sameId(k,id))delete cart[k]});saveLS('mehr_cart',cart);renderProducts();renderAdmin();updateCart();showToast('حذف شد','success')}
function openEditProduct(id){var p=products.find(function(x){return sameId(x.id,id)});if(!p)return;editingId=p.id;safeSet('editName','value',p.name||'');safeSet('editPrice','value',p.price||0);safeSet('editDiscountPrice','value',(p.discount_price!==null&&p.discount_price!==undefined)?p.discount_price:'');safeSet('editStock','value',p.stock||0);safeSet('editEmoji','value',p.emoji||'');safeSet('editDesc','value',p.desc||'');var ec=$('editCat');if(ec)ec.innerHTML=categories.map(function(c){return '<option value="'+esc(c.name)+'" '+(c.name===p.cat?'selected':'')+'>'+(c.icon||'📦')+' '+esc(c.name)+'</option>'}).join('');if($('editModal'))$('editModal').classList.add('open')}
function closeEditModal(){if($('editModal'))$('editModal').classList.remove('open');editingId=null}
async function saveEditProduct(){if(!editingId)return;var n=($('editName')&&$('editName').value.trim())||'',p=Number($('editPrice')&&$('editPrice').value)||0;var dpRaw=$('editDiscountPrice')&&$('editDiscountPrice').value;var dp=(dpRaw!==''&&dpRaw!==null&&dpRaw!==undefined)?Number(dpRaw):null;var s=Number($('editStock')&&$('editStock').value)||0;if(!n||!p){showToast('نام و قیمت','warning');return}var u={name:n,price:p,discount_price:dp,stock:s,cat:($('editCat')&&$('editCat').value)||'',emoji:($('editEmoji')&&$('editEmoji').value.trim())||'📦',desc:($('editDesc')&&$('editDesc').value.trim())||''};try{await dbUpdateProduct(editingId,u);safeText('editStatus','✅ ذخیره شد.');renderProducts();renderAdmin();showToast('تغییرات ذخیره شد','success');setTimeout(closeEditModal,600)}catch(e){safeText('editStatus','❌ '+e.message)}}
async function addCoupon(){var c=(($('cpCode')&&$('cpCode').value.trim())||'').toUpperCase(),p=Number($('cpPercent')&&$('cpPercent').value)||0,mo=Number($('cpMinOrder')&&$('cpMinOrder').value)||0,mu=Number($('cpMaxUses')&&$('cpMaxUses').value)||0,ex=($('cpExpire')&&$('cpExpire').value)||'';if(!c||!p){showToast('کد و درصد','warning');return}var cp={id:uid(),code:c,percent:p,min_order:mo,max_uses:mu,used_count:0,expire_date:ex?new Date(ex).toISOString():null,active:true,created_at:new Date().toISOString()};if(!await dbInsertCoupon(cp))return;safeSet('cpCode','value','');safeSet('cpPercent','value','');safeSet('cpMinOrder','value','');safeSet('cpMaxUses','value','');safeSet('cpExpire','value','');renderAdmin();showToast('کد اضافه شد ✅','success')}
async function deleteCoupon(id){if(!confirm('حذف شود؟'))return;await dbDeleteCoupon(id);renderAdmin()}
async function deleteCategory(id){var c=categories.find(function(x){return sameId(x.id,id)});if(!c)return;var cnt=products.filter(function(p){return p.cat===c.name}).length;if(!confirm(cnt>0?(cnt+' محصول دارد. حذف شود؟'):'حذف شود؟'))return;await dbDeleteCategory(id);renderCategories();renderFooterCategories();renderAdmin();renderProductCatOptions()}
async function addCategory(){var n=($('catName')&&$('catName').value.trim())||'',ic=($('catIcon')&&$('catIcon').value.trim())||'📦';if(!n){showToast('نام دسته','warning');return}if(categories.some(function(c){return c.name===n})){showToast('تکراری','warning');return}var c={id:uid(),name:n,icon:ic,sort_order:categories.length+1};if(!await dbInsertCategory(c)){showToast('خطا','error');return}safeSet('catName','value','');safeSet('catIcon','value','');renderCategories();renderFooterCategories();renderAdmin();renderProductCatOptions();showToast('دسته اضافه شد ✅','success')}
async function approveReview(id){var r=reviews.find(function(x){return sameId(x.id,id)});if(r){r.approved=true;rebuildReviewsMap();saveLocalDB()}if(sb&&dbConnected&&supabaseReachable){try{await sb.from('reviews').update({approved:true}).eq('id',id)}catch(e){}}renderAdmin();showToast('نظر تأیید شد','success')}
async function unapproveReview(id){var r=reviews.find(function(x){return sameId(x.id,id)});if(r){r.approved=false;rebuildReviewsMap();saveLocalDB()}if(sb&&dbConnected&&supabaseReachable){try{await sb.from('reviews').update({approved:false}).eq('id',id)}catch(e){}}renderAdmin()}
async function deleteReview(id){if(!confirm('حذف شود؟'))return;if(sb&&dbConnected&&supabaseReachable){try{await sb.from('reviews').delete().eq('id',id)}catch(e){}}reviews=reviews.filter(function(x){return !sameId(x.id,id)});rebuildReviewsMap();saveLocalDB();renderAdmin()}

/* CSV */
function downloadSampleCSV(){var csv='name,price,discount_price,cat,stock,desc,image\nنان تست,35000,,مواد غذایی,20,نان تست تازه,\n';var b=new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8;'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download='sample-products.csv';a.click();URL.revokeObjectURL(u)}
function parseCSVLine(line){var r=[],c='',q=false;for(var i=0;i<line.length;i++){var ch=line[i];if(ch==='"'&&line[i+1]==='"'){c+='"';i++}else if(ch==='"')q=!q;else if(ch===','&&!q){r.push(c);c=''}else c+=ch}r.push(c);return r.map(function(s){return s.trim()})}
async function importCSV(){var f=$('csvFile')&&$('csvFile').files[0];if(!f){showToast('فایل انتخاب کن','warning');return}var pr=$('csvProgress'),prb=$('csvProgressBar');safeText('csvStatus','⏳ در حال پردازش...');if(pr)pr.classList.add('show');var rd=new FileReader();rd.onload=async function(e){var text=String(e.target.result||'').replace(/^\uFEFF/,'');var lines=text.split(/\r?\n/).filter(function(l){return l.trim()});if(lines.length<2){safeText('csvStatus','❌ فایل خالیه');return}var header=parseCSVLine(lines[0]),idx={};header.forEach(function(h,i){idx[h.toLowerCase()]=i});if(idx.name===undefined){safeText('csvStatus','❌ ستون name لازمه');return}var added=0,failed=0;for(var i=1;i<lines.length;i++){var parts=parseCSVLine(lines[i]);try{var img=idx.image!==undefined?(parts[idx.image]||''):'';var p={id:uid()+i,name:parts[idx.name]||'محصول',price:Number(parts[idx.price])||0,discount_price:(idx.discount_price!==undefined&&parts[idx.discount_price])?Number(parts[idx.discount_price]):null,cat:(idx.cat!==undefined&&parts[idx.cat])?parts[idx.cat]:(categories[0]?categories[0].name:'سایر'),stock:Number(parts[idx.stock])||10,desc:(idx.desc!==undefined&&parts[idx.desc])?parts[idx.desc]:'',image:img||null,images:img?[img]:[],emoji:'📦',views:0,sold:0,created_at:new Date().toISOString()};var ok=await dbInsertProduct(p);if(ok)added++;else failed++}catch(err){failed++}if(prb)prb.style.width=Math.round((i/lines.length)*100)+'%'}safeText('csvStatus','✅ '+added+' اضافه شد'+(failed?'، ❌ '+failed+' ناموفق':''));setTimeout(function(){if(pr)pr.classList.remove('show');if(prb)prb.style.width='0%'},1500);renderProducts();renderAdmin()};rd.readAsText(f)}
function exportProductsCSV(){var csv='name,price,discount_price,cat,stock,sold,views,desc,image\n';products.forEach(function(p){csv+='"'+String(p.name||'').replace(/"/g,'""')+'",'+(p.price||0)+','+((p.discount_price!==null&&p.discount_price!==undefined)?p.discount_price:'')+',"'+String(p.cat||'').replace(/"/g,'""')+'",'+(p.stock||0)+','+(p.sold||0)+','+(p.views||0)+',"'+String(p.desc||'').replace(/"/g,'""')+'","'+String(getProductImages(p)[0]||'')+'"\n'});var b=new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8;'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download='products-'+Date.now()+'.csv';a.click();URL.revokeObjectURL(u)}
function exportOrdersCSV(){var csv='code,date,user,total,status,address,phone\n';orders.forEach(function(o){csv+=(o.track_code||trackOf(o))+',"'+String(o.date||'')+'","'+String(o.user_name||'').replace(/"/g,'""')+'",'+(o.total||0)+',"'+(STATUS_LABELS[o.status||'pending']||STATUS_LABELS.pending).label+'","'+String(o.address||'').replace(/"/g,'""')+'","'+String(o.phone||'')+'"\n'});var b=new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8;'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download='orders-'+Date.now()+'.csv';a.click();URL.revokeObjectURL(u)}

/* AI */
async function callOpenAI(prompt){if(!aiCfg.key)throw new Error('کلید Gemini تنظیم نشده');var model=aiCfg.model||'gemini-2.0-flash';var url='https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent?key='+encodeURIComponent(aiCfg.key);var res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:'تو یک دستیار فروشگاه آنلاین هستی. دقیق و به فارسی پاسخ بده. فقط JSON برگردون وقتی خواسته شد.\n\n'+prompt}]}],generationConfig:{temperature:.7,maxOutputTokens:800}})});var data=await res.json();if(data.error)throw new Error(data.error.message);if(data.candidates&&data.candidates[0]&&data.candidates[0].content&&data.candidates[0].content.parts&&data.candidates[0].content.parts[0])return data.candidates[0].content.parts[0].text;throw new Error('پاسخ Gemini خالی بود')}
async function callOpenAIWithImage(base64,prompt){if(!aiCfg.key)throw new Error('کلید Gemini تنظیم نشده');var model=aiCfg.model||'gemini-2.0-flash';var url='https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent?key='+encodeURIComponent(aiCfg.key);var parts=[{text:prompt}];if(base64&&base64.indexOf(',')>-1){var meta=base64.split(',')[0],dataPart=base64.split(',')[1];var mime='image/jpeg';if(meta.indexOf('image/png')>-1)mime='image/png';if(meta.indexOf('image/webp')>-1)mime='image/webp';parts.push({inline_data:{mime_type:mime,data:dataPart}})}var res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:parts}],generationConfig:{temperature:.3,maxOutputTokens:300}})});var data=await res.json();if(data.error)throw new Error(data.error.message);if(data.candidates&&data.candidates[0]&&data.candidates[0].content&&data.candidates[0].content.parts&&data.candidates[0].content.parts[0])return data.candidates[0].content.parts[0].text;throw new Error('پاسخ Gemini خالی بود')}
function fileToBase64(file){return new Promise(function(res,rej){var r=new FileReader();r.onload=function(e){res(e.target.result)};r.onerror=rej;r.readAsDataURL(file)})}
async function searchPexelsImages(query){if(!pexelsKey)return[];try{var url='https://api.pexels.com/v1/search?query='+encodeURIComponent(query)+'&per_page=8&orientation=square';var res=await fetch(url,{headers:{'Authorization':pexelsKey}});if(!res.ok)return[];var data=await res.json();return(data.photos||[]).map(function(p){return p.src.large||p.src.medium}).filter(Boolean)}catch(e){return[]}}
async function aiGenerateProduct(){
 var name=($('aiProductName')&&$('aiProductName').value.trim())||'',imgFile=$('aiProductImage')&&$('aiProductImage').files&&$('aiProductImage').files[0];
 var st=$('aiGenStatus'),preview=$('aiGenPreview');
 if(!name&&!imgFile){showToast('اسم یا عکس محصول رو بذار','warning');return}
 if(!aiCfg.key){showToast('اول کلید Gemini رو تنظیم کن','warning');return}
 if(st){st.innerHTML='🧠 در حال تحلیل محصول...';st.style.color='var(--primary)'}
 if(preview)preview.style.display='none';
 aiGenData={images:[],selectedImages:[]};
 try{
  var productIdentified=name;
  if(imgFile&&!name){if(st)st.innerHTML='📸 در حال شناسایی عکس...';var base64=await fileToBase64(imgFile);var idResp=await callOpenAIWithImage(base64,'این عکس چه محصولیه؟ فقط اسم فارسی رو برگردون.');productIdentified=String(idResp||'').slice(0,60).trim();if(!productIdentified)throw new Error('شناسایی نشد');safeSet('aiProductName','value',productIdentified)}
  if(st)st.innerHTML='✍️ در حال نوشتن توضیحات...';
  var prompt='برای محصول «'+productIdentified+'» فقط JSON برگردون:\n{"name":"نام دقیق","description":"توضیحات ۳-۴ جمله‌ای جذاب فارسی","category":"مواد غذایی یا خوراکی یا بهداشتی و شخصی","emoji":"یک ایموجی","keywords_en":"۲-۳ کلمه انگلیسی با کاما"}';
  var resp=await callOpenAI(prompt);var m=resp.match(/\{[\s\S]*\}/);if(!m)throw new Error('پاسخ نامعتبر');var data=JSON.parse(m[0]);
  safeSet('aiGenName','value',data.name||productIdentified);safeSet('aiGenDesc','value',data.description||'');safeSet('aiGenEmoji','value',data.emoji||'📦');
  var catEl=$('aiGenCat');if(catEl)catEl.innerHTML=categories.length?categories.map(function(c){return '<option value="'+esc(c.name)+'" '+(c.name===data.category?'selected':'')+'>'+(c.icon||'📦')+' '+esc(c.name)+'</option>'}).join(''):'<option value="سایر">📦 سایر</option>';
  if(st)st.innerHTML='🖼️ در حال پیدا کردن عکس...';
  var images=[];if(pexelsKey)images=await searchPexelsImages(data.keywords_en||productIdentified);
  aiGenData.images=images;aiGenData.selectedImages=images.slice(0,3);renderAiGenImages();
  if(st){st.innerHTML='✅ آماده شد. قیمت رو وارد کن.';st.style.color='#16A34A'}
  if(preview){preview.style.display='block';preview.scrollIntoView({behavior:'smooth',block:'start'})}
 }catch(e){if(st){st.innerHTML='❌ خطا: '+esc(e.message);st.style.color='var(--danger)'}}
}
function renderAiGenImages(){var el=$('aiGenImages');if(!el)return;if(!aiGenData.images.length){el.innerHTML='<p style="color:var(--muted);font-size:.85rem;grid-column:1/-1;">عکسی پیدا نشد. بعداً دستی اضافه کن.</p>';return}el.innerHTML=aiGenData.images.map(function(img,i){var sel=aiGenData.selectedImages.indexOf(img)>-1;return '<div style="position:relative;cursor:pointer;border:3px solid '+(sel?'var(--primary)':'transparent')+';border-radius:10px;overflow:hidden;" onclick="aiToggleImage('+i+')"><img src="'+esc(img)+'" style="width:100%;aspect-ratio:1/1;object-fit:cover;display:block;" onerror="this.parentElement.style.display=\'none\'">'+(sel?'<div style="position:absolute;top:4px;right:4px;background:var(--primary);color:#fff;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-size:.85rem;">✓</div>':'')+'</div>'}).join('')}
function aiToggleImage(i){var img=aiGenData.images[i];if(!img)return;var idx=aiGenData.selectedImages.indexOf(img);if(idx>-1)aiGenData.selectedImages.splice(idx,1);else aiGenData.selectedImages.push(img);renderAiGenImages()}
async function aiGenSave(){
 var name=($('aiGenName')&&$('aiGenName').value.trim())||'',price=Number($('aiGenPrice')&&$('aiGenPrice').value)||0,desc=($('aiGenDesc')&&$('aiGenDesc').value.trim())||'',cat=($('aiGenCat')&&$('aiGenCat').value)||(categories[0]?categories[0].name:'سایر'),emoji=($('aiGenEmoji')&&$('aiGenEmoji').value.trim())||'📦',stock=Number($('aiGenStock')&&$('aiGenStock').value)||10;
 if(!name){showToast('اسم لازمه','warning');return}
 if(!price||price<=0){showToast('قیمت رو وارد کن','warning');return}
 safeText('aiGenSaveStatus','⏳ ذخیره...');
 try{
  var uploadedUrls=[];
  for(var i=0;i<aiGenData.selectedImages.length;i++){safeText('aiGenSaveStatus','⏳ آپلود عکس '+(i+1)+'/'+aiGenData.selectedImages.length+'...');try{var res=await fetch(aiGenData.selectedImages[i]);if(res.ok){var blob=await res.blob();var f=new File([blob],'ai_'+i+'.jpg',{type:blob.type||'image/jpeg'});var up=await uploadOneImage(f);if(up)uploadedUrls.push(up)}}catch(e){uploadedUrls.push(aiGenData.selectedImages[i])}}
  var imgFile=$('aiProductImage')&&$('aiProductImage').files&&$('aiProductImage').files[0];if(imgFile){try{var u=await uploadOneImage(imgFile);if(u)uploadedUrls.unshift(u)}catch(e){}}
  var p={id:uid(),name:name,price:price,stock:stock,cat:cat,emoji:emoji,desc:desc,image:uploadedUrls[0]||null,images:uploadedUrls,views:0,sold:0,created_at:new Date().toISOString()};
  var ok=await dbInsertProduct(p);if(!ok){safeText('aiGenSaveStatus','❌ خطا');return}
  var ss=$('aiGenSaveStatus');if(ss){ss.innerHTML='✅ اضافه شد!';ss.style.color='#16A34A'}
  showToast('محصول با AI ساخته و اضافه شد','success');renderProducts();renderAdmin();
  setTimeout(function(){aiGenCancel();safeSet('aiProductName','value','');safeSet('aiProductImage','value','')},1800);
 }catch(e){var ss2=$('aiGenSaveStatus');if(ss2){ss2.textContent='❌ '+e.message;ss2.style.color='var(--danger)'}}
}
function aiGenCancel(){if($('aiGenPreview'))$('aiGenPreview').style.display='none';safeText('aiGenStatus','');safeText('aiGenSaveStatus','')}

/* Scraper */
async function fetchThroughProxy(url){var proxies=[function(u){return 'https://r.jina.ai/'+u},function(u){return 'https://api.allorigins.win/get?url='+encodeURIComponent(u)},function(u){return 'https://corsproxy.io/?'+encodeURIComponent(u)}];var lastErr='';for(var i=0;i<proxies.length;i++){try{var pu=proxies[i](url);var res=await fetch(pu);if(!res.ok){lastErr='HTTP '+res.status;continue}var text=await res.text();if(pu.indexOf('allorigins')>-1){try{text=JSON.parse(text).contents||''}catch(e){}}if(text&&text.length>100)return text}catch(e){lastErr=e.message}}throw new Error(lastErr||'ناموفق')}
async function scrapeProductFromUrl(){
 var url=($('scrapeUrl')&&$('scrapeUrl').value.trim())||'',st=$('scrapeStatus');
 if(!url||url.indexOf('http')!==0){if(st){st.textContent='❌ آدرس معتبر نیست';st.style.color='var(--danger)'}return}
 if(st){st.textContent='⏳ استخراج...';st.style.color='var(--primary)'}
 try{
  var html=await fetchThroughProxy(url);var doc=new DOMParser().parseFromString(html,'text/html');var base=new URL(url);
  var name='';var ogT=doc.querySelector('meta[property="og:title"]');if(ogT&&ogT.content)name=ogT.content;
  if(!name){var h1=doc.querySelector('h1');if(h1)name=h1.textContent.trim()}
  if(!name){var t=doc.querySelector('title');if(t)name=t.textContent.trim()}
  name=name.split('|')[0].split(' - ')[0].trim().slice(0,120);
  var desc='';var ogD=doc.querySelector('meta[property="og:description"]');if(ogD&&ogD.content)desc=ogD.content;if(!desc){var m=doc.querySelector('meta[name="description"]');if(m&&m.content)desc=m.content}desc=desc.slice(0,500);
  var price=0;var pe=doc.querySelector('[class*="price"] bdi, .woocommerce-Price-amount, [itemprop="price"]');if(pe){var pm=pe.textContent.match(/[\d,]+/);if(pm){var pv=parseInt(pm[0].replace(/,/g,''),10);if(pv>100&&pv<1e9)price=pv}}
  if(!price){var txc=(doc.body.textContent||'').slice(0,50000);var pats=[/([\d,]{4,})\s*تومان/,/([\d,]{4,})\s*ریال/];for(var i=0;i<pats.length;i++){var mm=txc.match(pats[i]);if(mm){var pv2=parseInt(mm[1].replace(/,/g,''),10);if(pv2>1000&&pv2<1e9){price=pv2;break}}}}
  var images=[];var ogI=doc.querySelector('meta[property="og:image"]');if(ogI&&ogI.content){try{images.push(new URL(ogI.content,base).href)}catch(e){}}
  var imgs=doc.querySelectorAll('img[src]');for(var j=0;j<imgs.length&&images.length<6;j++){var s=imgs[j].src;if(!s||s.indexOf('data:')===0)continue;try{var a=new URL(s,base).href;if(images.indexOf(a)===-1&&/\.(jpg|jpeg|png|webp)/i.test(a))images.push(a)}catch(e){}}
  safeSet('pName','value',name||'محصول');safeSet('pPrice','value',price||'');safeSet('pDesc','value',desc||'');
  if(images.length){pendingImages=images.map(function(u){return {url:u,uploading:false}});renderImagesGrid()}
  if(st){st.innerHTML='✅ استخراج شد: '+esc(name)+' — '+(price?fmt(price)+' ت':'قیمت نامشخص');st.style.color='#16A34A'}
 }catch(e){if(st){st.textContent='❌ '+e.message;st.style.color='var(--danger)'}}
}
async function aiScrapeFromUrl(){var url=($('scrapeUrl')&&$('scrapeUrl').value.trim())||'',st=$('scrapeStatus');if(!aiCfg.key){showToast('کلید Gemini لازمه','warning');return}if(!url||url.indexOf('http')!==0){if(st){st.textContent='❌ آدرس معتبر نیست';st.style.color='var(--danger)'}return}if(st){st.textContent='🧠 استخراج با AI...';st.style.color='var(--primary)'}try{var html=(await fetchThroughProxy(url)).slice(0,15000);var resp=await callOpenAI('از این HTML فقط JSON محصول برگردون:\n{"name":"","price":0,"desc":"","cat":"","emoji":"","images":[]}\n\nHTML:\n'+html);var m=resp.match(/\{[\s\S]*\}/);if(!m)throw new Error('JSON نامعتبر');var r=JSON.parse(m[0]);if(r.name)safeSet('pName','value',r.name);if(r.price)safeSet('pPrice','value',r.price);if(r.desc)safeSet('pDesc','value',r.desc);if(r.emoji)safeSet('pEmoji','value',r.emoji);if(r.cat&&$('pCat')){var f=categories.find(function(c){return c.name===r.cat});if(f)$('pCat').value=f.name}if(r.images&&r.images.length){pendingImages=r.images.map(function(u){return {url:u,uploading:false}});renderImagesGrid()}if(st){st.innerHTML='🧠 ✅ AI استخراج کرد: '+esc(r.name||'');st.style.color='#16A34A'}}catch(e){if(st){st.textContent='❌ '+e.message;st.style.color='var(--danger)'}}}
function saveAI(){aiCfg={key:($('aiKey')&&$('aiKey').value.trim())||'',model:($('aiModel')&&$('aiModel').value)||'gemini-2.0-flash'};saveLS('mehr_ai',aiCfg);safeText('aiStatus','✅ ذخیره شد.');showToast('کلید Gemini ذخیره شد','success')}
function savePexels(){pexelsKey=($('pexelsKeyInput')&&$('pexelsKeyInput').value.trim())||'';saveLS('mehr_pexels',pexelsKey);safeText('pexelsStatus',pexelsKey?'✅ ذخیره شد.':'❌ خالی');showToast('کلید Pexels ذخیره شد','success')}
function saveSupabase(){supabaseCfg={url:($('sbUrl')&&$('sbUrl').value.trim())||'',key:($('sbKey')&&$('sbKey').value.trim())||''};saveLS('mehr_supabase',supabaseCfg);initSupabase();safeText('sbStatus','✅ ذخیره شد. صفحه را رفرش کن.');showToast('تنظیمات Supabase ذخیره شد. صفحه را رفرش کن.','success')}

/* Auth UI */
function openAuth(){if(user){go('account');return}var m=$('authModal');if(!m){showToast('مودال ورود یافت نشد','error');return}m.classList.add('open');switchAuth('login')}
function closeAuth(){if($('authModal'))$('authModal').classList.remove('open')}
function switchAuth(m){if(m==='register'){safeSet('loginForm','style','display:none');if($('registerForm'))$('registerForm').style.display='block';safeText('authTitle','ثبت‌نام')}else{if($('loginForm'))$('loginForm').style.display='block';safeSet('registerForm','style','display:none');safeText('authTitle','ورود')}}
async function doLogin(){
 var e=($('loginEmail')&&$('loginEmail').value.trim())||'',p=($('loginPass')&&$('loginPass').value)||'';
 if(!e||!p){showToast('ایمیل و رمز را وارد کن','warning');return}
 var b=$('loginBtn');if(b){b.disabled=true;b.textContent='...'}
 try{var res=await signIn(e,p);closeAuth();safeSet('loginEmail','value','');safeSet('loginPass','value','');showToast(res.local?'خوش آمدی (حالت محلی) 🌿':'خوش آمدی 🌿','success');renderProducts();go('account')}
 catch(err){var msg=err&&err.message?err.message:'خطای ناشناخته';if(msg==='Invalid login credentials')msg='ایمیل یا رمز عبور اشتباه است';showToast(msg,'error')}
 if(b){b.disabled=false;b.textContent='ورود'}
}
async function doRegister(){
 var n=($('regName')&&$('regName').value.trim())||'',e=($('regEmail')&&$('regEmail').value.trim())||'',p=($('regPass')&&$('regPass').value)||'';
 if(!n||!e||!p){showToast('همه فیلدها را پر کن','warning');return}
 if(p.length<6){showToast('رمز حداقل ۶ کاراکتر باشد','warning');return}
 var b=$('registerBtn');if(b){b.disabled=true;b.textContent='...'}
 try{var res=await signUp(e,p,n);closeAuth();safeSet('regName','value','');safeSet('regEmail','value','');safeSet('regPass','value','');if(res.needConfirm){showToast('ثبت‌نام انجام شد؛ لطفاً ایمیلت را تأیید کن.','info')}else{showToast('ثبت‌نام موفق ✅','success');renderProducts();go('account')}}
 catch(err){showToast(err.message||'خطا در ثبت‌نام','error')}
 if(b){b.disabled=false;b.textContent='ثبت‌نام'}
}
function submitContact(){var n=($('contactName')&&$('contactName').value.trim())||'',e=($('contactEmail')&&$('contactEmail').value.trim())||'',m=($('contactMsg')&&$('contactMsg').value.trim())||'';if(!n||!m){showToast('نام و پیام لازمه','warning');return}addNotif('پیام از '+n+' — '+(e||'بدون ایمیل'),'message');safeSet('contactName','value','');safeSet('contactEmail','value','');safeSet('contactMsg','value','');showToast('پیام ثبت شد ✅','success')}

/* Search & Chat & Theme */
var searchTimeout;
function handleSearchInput(e){clearTimeout(searchTimeout);var val=e.target.value.trim();searchTimeout=setTimeout(function(){searchQuery=val;if(searchQuery.length>0)showSearchSuggest(searchQuery);else hideSearchSuggest();currentPage=1;renderProducts();if(!$('page-home')||!$('page-home').classList.contains('active')){var ps=document.querySelectorAll('.page');for(var i=0;i<ps.length;i++)ps[i].classList.remove('active');if($('page-home'))$('page-home').classList.add('active')}},200)}
function showSearchSuggest(q){var s=$('searchSuggest');if(!s)return;var results=products.filter(function(p){return matchesSearch(p.name,q)}).slice(0,6);if(!results.length){s.classList.remove('open');return}s.innerHTML=results.map(function(p){var im=getProductImages(p);var img=im.length?'<img src="'+esc(im[0])+'">':'<div style="width:34px;height:34px;background:var(--input-bg);border-radius:8px;display:grid;place-items:center;">'+(p.emoji||'📦')+'</div>';return '<div class="item" onclick="hideSearchSuggest();showProduct(\''+esc(String(p.id))+'\')">'+img+'<div><div style="font-size:.85rem;font-weight:bold;">'+esc(p.name)+'</div><div style="font-size:.75rem;color:var(--muted);">'+fmt(getFinalPrice(p))+' ت</div></div></div>'}).join('');s.classList.add('open')}
function hideSearchSuggest(){var s=$('searchSuggest');if(s)s.classList.remove('open')}
function toggleChat(){var cb=$('chatBox');if(!cb)return;cb.classList.toggle('open');if(cb.classList.contains('open')&&$('chatBody')&&!$('chatBody').innerHTML)pushBot('سلام 🌿 من دستیار '+(shopInfo.brand||'فروشگاه')+' هستم. چطور کمکت کنم؟')}
function pushBot(t){var cb=$('chatBody');if(!cb)return;cb.innerHTML+='<div class="msg bot">'+esc(t).replace(/\n/g,'<br>')+'</div>';cb.scrollTop=cb.scrollHeight}
function pushUser(t){var cb=$('chatBody');if(!cb)return;cb.innerHTML+='<div class="msg user">'+esc(t)+'</div>'}
async function sendChat(){var inp=$('chatInput');var v=inp?inp.value.trim():'';if(!v)return;pushUser(v);if(inp)inp.value='';pushBot('...');var r=null;if(aiCfg.key){try{r=await aiReply(v)}catch(e){r=null}}if(!r)r=localReply(v);var cb=$('chatBody');if(cb&&cb.lastElementChild&&cb.lastElementChild.textContent==='...')cb.lastElementChild.remove();pushBot(r)}
function localReply(t){var s=t.toLowerCase();if(s.indexOf('قیمت')>-1||s.indexOf('چند')>-1){if(!products.length)return 'محصولی موجود نیست.';return 'چند نمونه:\n'+products.slice(0,3).map(function(p){return '• '+p.name+': '+fmt(getFinalPrice(p))+' ت'}).join('\n')}if(s.indexOf('دسته')>-1)return 'دسته‌ها: '+categories.map(function(c){return c.name}).join('، ');if(s.indexOf('تماس')>-1)return '📞 '+(shopInfo.phone||'—')+'\n✉️ '+(shopInfo.email||'—');if(s.indexOf('ارسال')>-1)return '🚚 هزینه ارسال: '+fmt(shipCfg.cost)+' ت\nارسال رایگان بالای: '+fmt(shipCfg.freeOver)+' ت';if(s.indexOf('پیگیری')>-1)return 'از فوتر → پیگیری سفارش، کد ۸ رقمی را وارد کن.';return 'می‌تونم درباره قیمت، دسته‌ها، ارسال و تماس کمکت کنم 🌿'}
async function aiReply(t){try{if(!aiCfg.key)return null;var model=aiCfg.model||'gemini-2.0-flash';var url='https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent?key='+encodeURIComponent(aiCfg.key);var prods=products.slice(0,10).map(function(p){return p.name+' - '+fmt(getFinalPrice(p))+' تومان'}).join('، ');var res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:'تو دستیار فروشگاه '+(shopInfo.brand||'فروشگاه')+' هستی. پاسخ کوتاه، گرم و به فارسی بده. اگر سوال درباره محصولی بود، از این لیست استفاده کن: '+(prods||'محصولی موجود نیست')+'\n\nسوال کاربر: '+t}]}],generationConfig:{temperature:.7,maxOutputTokens:200}})});var data=await res.json();if(data.error)return null;if(data.candidates&&data.candidates[0]&&data.candidates[0].content&&data.candidates[0].content.parts&&data.candidates[0].content.parts[0])return data.candidates[0].content.parts[0].text;return null}catch(e){return null}}
function initTheme(){var s=loadLS('mehr_theme',null);var p=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;var d=s==='dark'||(s===null&&p);applyTheme(d?'dark':'light');var b=$('themeBtn');if(b)b.onclick=function(){var cur=document.documentElement.getAttribute('data-theme')==='dark';applyTheme(cur?'light':'dark')}}
function applyTheme(t){if(t==='dark'){document.documentElement.setAttribute('data-theme','dark');safeText('themeBtn','☀️');saveLS('mehr_theme','dark')}else{document.documentElement.removeAttribute('data-theme');safeText('themeBtn','🌙');saveLS('mehr_theme','light')}}

/* Init */
async function init(){
 initTheme();
 notifications=loadLS('mehr_notifs',[]);renderNotifDot();
 isLoading=true;renderSkeleton(6);
 if(initSupabase())await checkSupabaseReachable();
 if(dbConnected&&supabaseReachable){await dbLoadAll();await checkSession()}
 else{loadLocalDB();await checkSession()}
 isLoading=false;
 applyShopInfo();renderCategories();renderFooterCategories();renderProductCatOptions();renderProducts();updateCart();updateWishCount();updateAuthUI();renderNotifDot();
 var sEl=$('search');if(sEl){sEl.addEventListener('input',handleSearchInput);sEl.addEventListener('blur',function(){setTimeout(hideSearchSuggest,200)})}
 var ti=$('trackInput');if(ti)ti.addEventListener('keydown',function(e){if(e.key==='Enter')searchOrder()});
 if($('sortSelect'))$('sortSelect').addEventListener('change',function(e){sortBy=e.target.value;currentPage=1;renderProducts()});
 if($('filterInStock'))$('filterInStock').addEventListener('change',function(e){filterInStock=e.target.checked;currentPage=1;renderProducts()});
 if($('filterDiscount'))$('filterDiscount').addEventListener('change',function(e){filterDiscount=e.target.checked;currentPage=1;renderProducts()});
 if($('filterMinPrice'))$('filterMinPrice').addEventListener('input',function(e){filterMinPrice=e.target.value;currentPage=1;renderProducts()});
 if($('filterMaxPrice'))$('filterMaxPrice').addEventListener('input',function(e){filterMaxPrice=e.target.value;currentPage=1;renderProducts()});
 if($('loadMoreBtn'))$('loadMoreBtn').onclick=loadMore;
 if($('cartBtn'))$('cartBtn').onclick=openCart;
 if($('wishBtn'))$('wishBtn').onclick=function(){go('wish')};
 if($('notifBtn'))$('notifBtn').onclick=toggleNotifs;
 if($('userBtn'))$('userBtn').onclick=openAuth;
 if($('checkout'))$('checkout').onclick=checkout;
 window.addEventListener('scroll',function(){var st=$('scrollTop');if(st)st.classList.toggle('show',window.scrollY>300);if(infiniteScrollMode&&$('page-home')&&$('page-home').classList.contains('active')){var w=$('loadMoreWrap');if(w&&w.style.display!=='none'){var rect=w.getBoundingClientRect();if(rect.top<window.innerHeight+200)loadMore()}}});
}
init();

Object.assign(window,{
 go:go,setCat:setCat,scrollToProducts:scrollToProducts,openCart:openCart,closeCart:closeCart,changeQty:changeQty,addToCart:addToCart,
 toggleWish:toggleWish,showProduct:showProduct,switchMainImg:switchMainImg,applyCoupon:applyCoupon,checkout:checkout,searchOrder:searchOrder,
 openAuth:openAuth,closeAuth:closeAuth,switchAuth:switchAuth,doLogin:doLogin,doRegister:doRegister,doLogout:doLogout,updateProfile:updateProfile,
 openAddressModal:openAddressModal,closeAddressModal:closeAddressModal,saveAddress:saveAddress,setDefaultAddress:setDefaultAddress,deleteAddress:deleteAddress,
 loginAdmin:loginAdmin,logoutAdmin:logoutAdmin,changeAdminPass:changeAdminPass,saveShopInfo:saveShopInfo,saveShipping:saveShipping,saveBanner:saveBanner,
 addCategory:addCategory,deleteCategory:deleteCategory,addProduct:addProduct,deleteProduct:deleteProduct,openEditProduct:openEditProduct,
 closeEditModal:closeEditModal,saveEditProduct:saveEditProduct,addCoupon:addCoupon,deleteCoupon:deleteCoupon,updateOrderStatus:updateOrderStatus,
 viewOrderDetail:viewOrderDetail,closeOrderDetailModal:closeOrderDetailModal,printInvoice:printInvoice,approveReview:approveReview,
 unapproveReview:unapproveReview,deleteReview:deleteReview,submitReview:submitReview,showStatDetail:showStatDetail,closeStatModal:closeStatModal,
 toggleChat:toggleChat,sendChat:sendChat,handleImagesSelect:handleImagesSelect,removePendingImage:removePendingImage,setMainImage:setMainImage,
 addImageByUrl:addImageByUrl,scrapeProductFromUrl:scrapeProductFromUrl,aiScrapeFromUrl:aiScrapeFromUrl,aiGenerateProduct:aiGenerateProduct,
 aiGenSave:aiGenSave,aiGenCancel:aiGenCancel,aiToggleImage:aiToggleImage,saveAI:saveAI,savePexels:savePexels,saveSupabase:saveSupabase,
 clearFilters:clearFilters,goPage:goPage,toggleNotifs:toggleNotifs,closeNotifModal:closeNotifModal,importCSV:importCSV,
 exportProductsCSV:exportProductsCSV,exportOrdersCSV:exportOrdersCSV,downloadSampleCSV:downloadSampleCSV,shareProduct:shareProduct,
 submitContact:submitContact,updateWishCount:updateWishCount,renderProducts:renderProducts,renderAdmin:renderAdmin,hideSearchSuggest:hideSearchSuggest,
 selectPayMethod:selectPayMethod,renderPaymentPage:renderPaymentPage,copyPayInfo:copyPayInfo
function saveShopInfo(){
 function saveShopInfo(){
 shopInfo={
  brand:($('siBrand')&&$('siBrand').value.trim())||'فروشگاه',
  slogan:($('siSlogan')&&$('siSlogan').value.trim())||'',
  phone:($('siPhone')&&$('siPhone').value.trim())||'',
  email:($('siEmail')&&$('siEmail').value.trim())||'',
  address:($('siAddress')&&$('siAddress').value.trim())||'',
  topBar:($('siTopBar')&&$('siTopBar').value.trim())||'',
  story:($('siStory')&&$('siStory').value.trim())||'',
  cardNumber:($('siCardNumber')&&$('siCardNumber').value.trim())||shopInfo.cardNumber||''
 };
 saveLS('mehr_shopinfo',shopInfo);
 applyShopInfo();
 safeText('siStatus','✅ ذخیره شد.');
 showToast('تنظیمات ذخیره شد','success');
}
