(() => {
  'use strict';
  const panel = document.getElementById('pwaPanel');
  const btn = document.getElementById('installApp');
  const hint = document.getElementById('pwaHint');
  let deferred = null, ready = false, installed = false;
  const standalone = () => (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true || installed);
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const local = location.protocol === 'file:';
  function refresh() {
    if (local) { panel.hidden = true; return; }
    panel.hidden = false;
    btn.hidden = standalone() || !deferred;
    if (standalone()) hint.textContent = ready ? '설치됨 · 오프라인 실행 준비 완료' : '설치됨';
    else if (deferred) hint.textContent = ready ? '홈 화면에 설치 · 등록한 작품은 기기에서 감상합니다.' : '홈 화면에 설치할 수 있습니다.';
    else if (ios) hint.textContent = 'Safari 공유 메뉴 → 홈 화면에 추가';
    else hint.textContent = ready ? '브라우저 메뉴(⋮) → 앱 설치 또는 홈 화면에 추가' : '앱 설치 준비 중 · 설치 메뉴가 없으면 Chrome에서 열어 주세요.';
  }
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferred = e;
    refresh();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    deferred = null;
    refresh();
  });
  btn.addEventListener('click', async () => {
    if (!deferred) return;
    const p = deferred;
    deferred = null;
    btn.hidden = true;
    try {
      await p.prompt();
      const result = await p.userChoice;
      if (result.outcome === 'accepted') installed = true;
    } catch {}
    refresh();
  });
  try { window.matchMedia('(display-mode: standalone)').addEventListener('change', refresh); } catch {}
  refresh();
  if (!local && window.isSecureContext && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js', {scope:'./'}).then(async () => {
      await navigator.serviceWorker.ready;
      ready = true;
      refresh();
    }).catch(() => {
      hint.textContent = '오프라인 준비 실패 · 인터넷 연결 후 새로고침해 주세요.';
    });
  } else if (!local) {
    hint.textContent = '설치하려면 HTTPS 주소에서 열어 주세요.';
  }
})();
