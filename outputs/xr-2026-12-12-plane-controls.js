import { startHitTestAR } from './xr-2026-12-12-plane-runtime.js';

const gate = location.pathname.includes('mesh_receipt_gate');
const $ = id => document.getElementById(id);
const block = document.createElement('section');
block.className = 'card';
block.innerHTML = `<h2>Pixel 7向け 平面AR</h2><p>Chromeで開き、開始を押してカメラの使用を許可。床や机へ向けてゆっくり動かすと、検出した平面に印が現れます。${gate ? '印がある状態で画面をタップすると印が紫から黄色に変わります。' : '画面をタップして選択できます。'} 終了は端末のAR終了操作で行います。</p><p>これは平面へのヒットテストです。メッシュの形状や個数は取得しません。HTTPS、WebXR immersive-ar、hit-test、Google Play開発者サービス（AR）が必要です。Pixel 7実機では未検証です。</p><button type="button" id="plane-start">平面ARを開始（Pixel 7）</button><button type="button" id="plane-end" disabled>平面ARを終了</button><p id="plane-status" role="status" aria-live="polite">待機中。開始ボタンを押してください。</p>`;
document.querySelector('main').insertBefore(block, document.querySelector('main .card'));
const start = $('plane-start'), end = $('plane-end'), status = $('plane-status'), meshStart = $('start');
meshStart.textContent = 'メッシュARを開始（対応機種のみ）';
let session = null, active = false, receipt = false;
start.addEventListener('click', async () => {
  if (active || meshStart.disabled) return;
  active = true; start.disabled = true; meshStart.disabled = true; receipt = false;
  status.textContent = '平面ARを開始しています。ブラウザの許可画面を確認してください。';
  try {
    session = await startHitTestAR({
      color: () => gate && receipt ? [1, .8, .2, 1] : gate ? [.75, .48, 1, 1] : [.2, .95, .75, 1],
      onSession: () => { end.disabled = false; status.textContent = '平面AR中。床や机をゆっくり探してください。'; },
      onHit: hit => { status.textContent = hit ? '平面を検出中。画面をタップできます。' : '平面を探しています。床や机をゆっくり映してください。'; },
      onSelect: () => { receipt = true; status.textContent = gate ? '平面を選択しました。黄色い印が確定の合図です。' : '平面を選択しました。'; },
      onVisibility: () => { receipt = false; },
      onEnd: () => { session = null; active = false; receipt = false; start.disabled = false; meshStart.disabled = false; end.disabled = true; status.textContent = '平面ARを終了しました。'; }
    });
  } catch (e) {
    session = null; active = false; start.disabled = false; meshStart.disabled = false; end.disabled = true;
    status.textContent = `平面ARを開始できませんでした（${e.name || 'Error'}）。Chromeで開き、カメラ権限とGoogle Play開発者サービス（AR）を確認してください。${e.message || ''}`;
  }
});
end.addEventListener('click', () => session?.end());
// The mesh controller owns its own session; re-enable plane mode when that ends or fails.
const observer = new MutationObserver(() => { if (!active) start.disabled = meshStart.disabled; });
observer.observe(meshStart, { attributes: true, attributeFilter: ['disabled'] });
