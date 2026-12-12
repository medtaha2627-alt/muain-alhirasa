(function () {
  'use strict';
  if (!('serviceWorker' in navigator)) return;

  window.addEventListener('load', function () {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function (error) {
      console.warn('PWA service worker registration failed:', error);
    });
  });

  function showNetworkState() {
    var old = document.getElementById('pwaNetworkState');
    if (navigator.onLine) {
      if (old) old.remove();
      return;
    }
    if (old) return;
    var badge = document.createElement('div');
    badge.id = 'pwaNetworkState';
    badge.setAttribute('role', 'status');
    badge.setAttribute('aria-live', 'polite');
    badge.textContent = 'أنت تعمل دون اتصال — البيانات محفوظة على هذا الجهاز';
    document.body.appendChild(badge);
  }
  window.addEventListener('online', showNetworkState);
  window.addEventListener('offline', showNetworkState);
  window.addEventListener('load', showNetworkState);

  // تحديث تلقائي عند وصول إصدار جديد: إعادة تحميل واحدة فور تفعيل النسخة الجديدة.
  // عند الإقلاع الحديث نُعيد التحميل تلقائيا (تجربة سلسة بفتح واحد)؛ وإن وصل التحديث أثناء الاستعمال
  // نعرض شريطا اختياريا فقط، فالفتحة التالية ستكون محدَّثة بالكامل أصلا.
  (function () {
    if (!('serviceWorker' in navigator)) return;
    var had = !!navigator.serviceWorker.controller, reloaded = false;
    function doReload() { if (reloaded) return; reloaded = true; try { dbFlush(); } catch (e) {} setTimeout(function () { location.reload(); }, 300); }
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!had) { had = true; return; }                 // أول تثبيت: لا إعادة تحميل
      if (reloaded) return;
      if (performance.now() < 15000) { doReload(); return; }   // إقلاع حديث: تحديث فوري سلس
      if (document.getElementById('pwaUpdate')) return;         // أثناء الاستعمال: شريط اختياري
      var bar = document.createElement('div');
      bar.id = 'pwaUpdate';
      bar.setAttribute('role', 'status');
      bar.innerHTML = '<span>تم تنزيل إصدار جديد من التطبيق.</span> <button type="button">تحديث الآن</button>';
      bar.querySelector('button').addEventListener('click', doReload);
      document.body.appendChild(bar);
    });
  })();

  var installEvent = null;
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    installEvent = event;
    if (document.getElementById('pwaInstallButton')) return;
    var button = document.createElement('button');
    button.id = 'pwaInstallButton';
    button.type = 'button';
    button.textContent = 'تثبيت التطبيق';
    button.addEventListener('click', async function () {
      if (!installEvent) return;
      installEvent.prompt();
      await installEvent.userChoice;
      installEvent = null;
      button.remove();
    });
    document.body.appendChild(button);
  });
  window.addEventListener('appinstalled', function () {
    var button = document.getElementById('pwaInstallButton');
    if (button) button.remove();
  });
})();
