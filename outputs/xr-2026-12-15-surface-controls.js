import { startHitTestAR } from './xr-2026-12-12-plane-runtime.js';

const gate = location.pathname.includes('surface_receipt');
const $ = id => document.getElementById(id);
const real = document.createElement('section'); real.className = 'card';
real.innerHTML = `<h2>Pixel 7 / Chrome: 実機 平面AR</h2><p>カメラを使う WebXR 平面ARです。<code>hit-test</code> を plane に限定し、${gate ? '画面タップと同じ frame に平面がある時だけ小さな receipt を確定します。' : '現在 frame の平面にだけシアンの方位ランタンを描きます。'} 物体の種類やメッシュを推測しません。</p><p><b>必要:</b> 公開HTTPS、Pixel 7、Chrome、カメラ許可、Google Play開発者サービス（AR）、WebXR <code>immersive-ar</code> / <code>local</code> / <code>hit-test</code>。端末・権限・機能が非対応なら開始せず理由を表示します。本日の新規経路は実機未検証です。</p><button id="ar-start">平面ARを開始（Pixel 7）</button><button id="ar-end" disabled>平面ARを終了</button><p id="ar-status" role="status" aria-live="polite">待機中。開始ボタンを押してください。</p><p id="receipt" class="receipt">${gate ? 'receipt: なし' : '表示: 平面を待機中'}</p>`;
document.querySelector('main').insertBefore(real, document.querySelector('main .card'));
let session, active = false, confirmed = false;
const status = text => $('ar-status').textContent = text;
$('ar-start').onclick = async () => {
  if (active) return; active = true; $('ar-start').disabled = true;
  status('AR開始を要求中です。カメラ許可を確認してください。');
  try {
    session = await startHitTestAR({
      color: () => confirmed ? [1, .72, .15, 1] : gate ? [.61, .4, 1, 1] : [.08, .9, .88, 1],
      onSession: () => { $('ar-end').disabled = false; status('平面を探しています。床または机をゆっくり映してください。'); },
      onHit: hit => { if (!confirmed) { status(hit ? 'plane のみを現在 frame で検出しました。' : 'plane を探しています。'); $('receipt').textContent = gate ? 'receipt: なし（現在frameの平面を待機）' : hit ? '表示: 現在frameの方位ランタン' : '表示: 平面を待機中'; } },
      onSelect: () => { confirmed = true; $('receipt').textContent = gate ? 'receipt: plane / fresh select / 詳細は保存しない' : '表示: 現在frameの方位ランタンを確認'; status('同一frameの plane hit だけを受け付けました。'); },
      onVisibility: v => { confirmed = false; $('receipt').textContent = gate ? 'receipt: なし（visibility変化で破棄）' : '表示: visibility変化で消去'; status('visibility: ' + v + '。現在frame以外の値を破棄しました。'); },
      onEnd: () => { session = null; active = false; confirmed = false; $('ar-start').disabled = false; $('ar-end').disabled = true; $('receipt').textContent = gate ? 'receipt: なし（終了済み）' : '表示: 終了済み'; status('平面ARを終了しました。hit source と WebGL resource を解放しました。'); }
    });
  } catch (e) { active = false; $('ar-start').disabled = false; status('開始できませんでした（' + (e.name || 'Error') + '）。Chrome、カメラ許可、ARサービス、HTTPSを確認してください。'); }
};
$('ar-end').onclick = () => session?.end();

const preview = document.createElement('section'); preview.className = 'card preview';
preview.innerHTML = `<h2>スマホ用プレビュー <small>シミュレーション</small></h2><p>カメラ・WebXR・実空間は使いません。${gate ? '「平面を発見」後に「現在のタップを確認」で架空のreceiptを出します。' : '画面をタッチして架空の方位ランタンを動かします。'} 実機ARとは別です。</p><div class="stage"><i></i><b>架空の床面</b></div><p class="out" role="status"></p><button data-a="find">平面を発見</button>${gate ? '<button data-a="confirm">現在のタップを確認</button>' : ''}<button data-a="clear">消す</button>`;
document.querySelector('main').append(preview);
const stage = preview.querySelector('.stage'), dot = preview.querySelector('i'), out = preview.querySelector('.out'); let found = false;
const show = note => { dot.style.display = found ? 'block' : 'none'; out.textContent = note; };
stage.addEventListener('pointerdown', e => { if (gate) return; const r = stage.getBoundingClientRect(); found = true; dot.style.left = ((e.clientX - r.left) / r.width * 100) + '%'; dot.style.top = ((e.clientY - r.top) / r.height * 100) + '%'; show('架空の現在位置へ方位ランタンを置きました。'); });
preview.addEventListener('click', e => { const a = e.target.dataset.a; if (a === 'find') { found = true; dot.style.left = '52%'; dot.style.top = '60%'; show('架空の plane を発見しました。'); } if (a === 'confirm') show(found ? '架空の現在タップを確認。詳細な座標は保存しません。' : '先に架空の plane を発見してください。'); if (a === 'clear') { found = false; show('架空の平面を消しました。'); } });
show('タッチして試せます。');
