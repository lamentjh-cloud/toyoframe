(() => {
  'use strict';
  const btn = document.getElementById('installApp');
  const label = document.getElementById('installLabel');
  const hint = document.getElementById('pwaHint');
  let deferred = null, ready = false, installed = false, failed = false, prompting = false;
  let notice = '';
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true || installed;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const local = location.protocol === 'file:';
  const supported = !local && window.isSecureContext && 'serviceWorker' in navigator;
  function refresh() {
    // Keep an obvious install action visible, even before Chrome offers its prompt.
    btn.hidden = false;
    btn.disabled = standalone() || prompting;
    label.textContent = standalone() ? 'TOYO FRAME 설치됨' : prompting ? '설치 창 여는 중…' : 'TOYO FRAME 설치';
    if (standalone()) hint.textContent = ready ? '설치됨 · 오프라인 실행 준비 완료' : '설치됨';
    else if (notice) hint.textContent = notice;
    else if (local || !supported) hint.textContent = '앱 설치는 GitHub Pages의 HTTPS 주소에서 이용할 수 있습니다.';
    else if (deferred) hint.textContent = '버튼을 눌러 홈 화면에 설치하세요.';
    else if (failed) hint.textContent = '오프라인 준비 실패 · 인터넷 연결 후 새로고침해 주세요.';
    else if (ios) hint.textContent = 'Safari 공유 메뉴 → 홈 화면에 추가';
    else if (ready) hint.textContent = '오프라인 준비 완료 · 앱 설치 버튼을 눌러 주세요.';
    else hint.textContent = '설치 준비 중…';
  }
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferred = e;
    notice = '';
    refresh();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    deferred = null;
    notice = '';
    refresh();
  });
  btn.addEventListener('click', async () => {
    if (standalone() || prompting) return;
    if (!deferred) {
      if (local || !supported) notice = 'GitHub Pages 주소를 Chrome에서 열고 설치해 주세요.';
      else if (ios) notice = 'Safari 공유 아이콘 → 홈 화면에 추가를 선택하세요.';
      else if (failed) notice = '설치 파일 로딩에 문제가 있습니다. 인터넷에 연결하고 새로고침해 주세요.';
      else if (!ready) notice = '설치 준비 중입니다. 잠시 후 버튼을 다시 눌러 주세요.';
      else notice = 'Chrome에서 직접 설치 창 호출을 허용하지 않았습니다. 주소창의 설치 아이콘 또는 ⋮ → 앱 설치 / 홈 화면에 추가를 선택하세요.';
      refresh();
      return;
    }
    const event = deferred;
    deferred = null;
    prompting = true;
    notice = '';
    refresh();
    try {
      await event.prompt();
      const result = await event.userChoice;
      notice = result.outcome === 'accepted' ? '설치 요청 완료 · 홈 화면에서 앱 아이콘을 확인하세요.' : '설치가 취소되었습니다. Chrome 메뉴에서도 다시 설치할 수 있습니다.';
    } catch {
      notice = '설치 창을 열 수 없습니다. Chrome 메뉴(⋮) → 앱 설치를 이용해 주세요.';
    } finally {
      prompting = false;
      refresh();
    }
  });
  try { window.matchMedia('(display-mode: standalone)').addEventListener('change', refresh); } catch {}
  refresh();
  if (supported) {
    const timer = setTimeout(() => { if (!ready) { failed = true; notice = ''; refresh(); } }, 12000);
    navigator.serviceWorker.register('./sw.js', {scope:'./'}).then(async () => {
      await navigator.serviceWorker.ready;
      clearTimeout(timer);
      ready = true;
      failed = false;
      notice = '';
      refresh();
    }).catch(() => {
      clearTimeout(timer);
      failed = true;
      notice = '';
      refresh();
    });
  }
})();
