/* app.js — ده مش كود التطبيق. التطبيق بقى app-v11.js.
   الملف ده موجود عشان أي جهاز لسه فاتح نسخة قديمة من الصفحة (بتنادي app.js)
   يصلّح نفسه: يمسح كاش غرفة الوكلاء والـ service worker بتاعها بس،
   وبعدين يفتح النسخة الجديدة. مش بيمسح كاش أي تطبيق تاني على نفس الدومين. */
(function(){
  try {
    var el = document.createElement('div');
    el.textContent = 'بنجدّد النسخة…';
    el.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;font:600 15px system-ui,-apple-system,sans-serif;background:#0F1D26;color:#EAF2F6;z-index:99999';
    (document.body || document.documentElement).appendChild(el);
  } catch(e){}
  function go(){ var u = './index.html?fresh=' + Date.now(); try { location.replace(u); } catch(e){ location.href = u; } }
  var jobs = [];
  try {
    if(navigator.serviceWorker && navigator.serviceWorker.getRegistrations){
      jobs.push(navigator.serviceWorker.getRegistrations().then(function(rs){
        return Promise.all(rs.filter(function(r){
          return ((r.scriptURL || '') + ' ' + (r.scope || '')).indexOf('ghorfa') > -1;
        }).map(function(r){ return r.unregister(); }));
      }));
    }
  } catch(e){}
  try {
    if(window.caches && caches.keys){
      jobs.push(caches.keys().then(function(ks){
        return Promise.all(ks.filter(function(k){ return k.indexOf('ghorfa') === 0; }).map(function(k){ return caches.delete(k); }));
      }));
    }
  } catch(e){}
  Promise.all(jobs).catch(function(){}).then(function(){ setTimeout(go, 80); });
  setTimeout(go, 1500);
})();
