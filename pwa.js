(() => {
  'use strict';
  const btn = document.getElementById('installApp');
  const label = document.getElementById('installLabel');
  const hint = document.getElementById('pwaHint');
  const report = document.getElementById('pwaReport');
  const diagnostics = document.getElementById('pwaDiagnostics');
  let assetLines = [], assetsOk = null, workerVersion = '확인 중';
  function updateReport() {
    report.textContent = [...assetLines, '서비스 워커: ' + workerVersion,
      '브라우저 설치 요청: ' + (standalone() ? '설치됨' : deferred ? '사용 가능' : '대기 또는 브라우저 제한')].join('\n');
  }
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
    else if (assetsOk === false) hint.textContent = '설치 파일 오류 · 설치 상태 확인을 열어 주세요.';
    else if (failed) hint.textContent = '오프라인 준비 실패 · 인터넷 연결 후 새로고침해 주세요.';
    else if (ios) hint.textContent = 'Safari 공유 메뉴 → 홈 화면에 추가';
    else if (ready) hint.textContent = '오프라인 준비 완료 · 앱 설치 버튼을 눌러 주세요.';
    else hint.textContent = '설치 준비 중…';
    updateReport();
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
      else if (assetsOk === false) { notice = '설치 파일에 오류가 있습니다. 설치 상태를 확인하세요.'; diagnostics.open = true; }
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
  async function checkedFetch(url) {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 10000);
    try {
      const r = await fetch(url, {cache:'no-store', credentials:'same-origin', signal:c.signal});
      if (!r.ok) throw Error('HTTP '+r.status);
      return r;
    } finally { clearTimeout(t); }
  }
  async function probeAssets() {
    if (!supported) { assetLines = ['HTTPS 브라우저에서 설치 파일을 확인할 수 있습니다.']; updateReport(); return; }
    assetLines = ['매니페스트와 아이콘 확인 중…']; updateReport();
    let lines = [], ok = true;
    try {
      const manifestURL = new URL(document.querySelector('link[rel="manifest"]').getAttribute('href'), location.href);
      const m = await checkedFetch(manifestURL).then(r=>r.json());
      lines.push('매니페스트: 정상 ('+manifestURL.pathname.split('/').pop()+')');
      const expected = new URL('./', manifestURL).href;
      if (new URL(m.id, new URL(m.start_url,manifestURL)).href !== expected || new URL(m.scope,manifestURL).href !== expected || new URL(m.start_url,manifestURL).href !== expected) throw Error('앱 ID / 시작 경로 / 범위 불일치');
      lines.push('앱 ID · 시작 경로 · 범위: 정상');
      const icons = Array.isArray(m.icons) ? m.icons : [];
      if (!icons.some(i=>i.sizes==='192x192') || !icons.some(i=>i.sizes==='512x512')) throw Error('192px / 512px 아이콘 누락');
      for (const i of icons) {
        const filename = i.src.split('/').pop();
        try {
          const url = new URL(i.src,manifestURL);
          if (url.origin !== location.origin) throw Error('다른 사이트의 아이콘');
          const blob = await checkedFetch(url).then(r=>r.blob());
          if (typeof createImageBitmap === 'function') {
            const bmp = await createImageBitmap(blob);
            const size = bmp.width+'x'+bmp.height; bmp.close();
            if (size!==i.sizes) throw Error('크기 불일치 '+size);
          } else if (!blob.type.startsWith('image/')) throw Error('이미지 형식 오류');
          lines.push(filename+': 정상');
        } catch (err) { ok=false; lines.push(filename+': 오류 ('+err.message+')'); }
      }
    } catch (err) { ok=false; lines.push('설치 파일 오류: '+err.message); }
    assetLines=lines; assetsOk=ok; refresh();
  }
  function checkWorker(worker) {
    if (!worker || typeof MessageChannel === 'undefined') { workerVersion = worker ? '활성' : '대기'; updateReport(); return; }
    const channel = new MessageChannel();
    workerVersion='활성 · 버전 응답 대기';
    const timer=setTimeout(()=>{workerVersion='활성 · 이전 버전일 수 있음 (새로고침)';channel.port1.close();updateReport();},2000);
    channel.port1.onmessage=e=>{clearTimeout(timer);workerVersion=e.data?.version=== '1.1.3' ? 'V.1.1.3 활성' : '이전 버전 · 새로고침';channel.port1.close();updateReport();};
    try{worker.postMessage({type:'TOYO_FRAME_VERSION'},[channel.port2]);}catch{clearTimeout(timer);workerVersion='활성 · 버전 확인 불가';channel.port1.close();updateReport();}
  }
  diagnostics.addEventListener('toggle',()=>{if(diagnostics.open && assetsOk !== true)probeAssets();});
  probeAssets();
  if (supported) {
    navigator.serviceWorker.addEventListener('controllerchange',()=>checkWorker(navigator.serviceWorker.controller));
    const timer = setTimeout(() => { if (!ready) { failed = true; notice = ''; refresh(); } }, 12000);
    navigator.serviceWorker.register('./sw.js', {scope:'./',updateViaCache:'none'}).then(async () => {
      const registration = await navigator.serviceWorker.ready;
      checkWorker(registration.active);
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
