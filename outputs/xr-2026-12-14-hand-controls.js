import { startHitTestAR } from './xr-2026-12-12-plane-runtime.js';

const gate = location.pathname.includes('pinch_gate');
const $ = (id) => document.getElementById(id);
const panel = document.createElement('section'); panel.className = 'card';
panel.innerHTML = `<h2>Pixel 7 / Chrome: 実機 平面AR</h2><p>これはカメラを使う平面ARです。手の関節追跡ではありません。開始後、床か机をゆっくり見てください。${gate ? '印が出た状態で画面をタップすると、その select frame の平面だけを黄にします。' : '印が出ている間だけ、手のひらを模したミント色の小さなマーカーを描きます。'}</p><p><b>必要:</b> 公開HTTPS、Pixel 7、Chrome、カメラ許可、Google Play開発者サービス（AR）、WebXR <code>immersive-ar</code> / <code>hit-test</code>。この新規表現は実機未検証です。</p><button id="ar-start">平面ARを開始（Pixel 7）</button><button id="ar-end" disabled>平面ARを終了</button><p id="ar-status" role="status" aria-live="polite">待機中。開始ボタンを押してください。</p>`;
document.querySelector('main').insertBefore(panel, document.querySelector('main .card'));
let session, active = false, confirmed = false;
$('ar-start').onclick = async () => {
  if (active) return; active = true; $('ar-start').disabled = true;
  $('ar-status').textContent = 'AR開始を要求中です。カメラ許可を確認してください。';
  try {
    session = await startHitTestAR({
      color: () => confirmed ? [1, .73, .12, 1] : gate ? [.6, .35, 1, 1] : [.18, .92, .7, 1],
      onSession: () => { $('ar-end').disabled = false; $('ar-status').textContent = '平面を探しています。床または机をゆっくり映してください。'; },
      onHit: (hit) => { if (!confirmed) $('ar-status').textContent = hit ? (gate ? '平面を検出しました。画面タップで同一frameの合図を確定できます。' : '平面を検出しました。現在frameの手のひらマーカーを表示しています。') : '同一frameの平面を黄で確認しました。'; },
      onSelect: () => { confirmed = true; $('ar-status').textContent = gate ? '同一frameの平面を黄で確定しました。' : '同一frameの手のひらマーカーを確認しました。'; },
      onVisibility: () => { confirmed = false; },
      onEnd: () => { session = null; active = false; confirmed = false; $('ar-start').disabled = false; $('ar-end').disabled = true; $('ar-status').textContent = '平面ARを終了しました。'; }
    });
  } catch (e) { active = false; $('ar-start').disabled = false; $('ar-status').textContent = `開始できませんでした（${e.name || 'Error'}）。Chrome、カメラ許可、ARサービス、HTTPSを確認してください。`; }
};
$('ar-end').onclick = () => session?.end();

const preview = document.createElement('section'); preview.className = 'card preview';
preview.innerHTML = `<h2>スマホ用プレビュー <small>シミュレーション</small></h2><p>カメラ・WebXR・手追跡は使いません。タッチで指先を動かし、${gate ? '二点を近づけて架空のピンチを作り、確定できます。' : '軌跡と手のひらランタンを確認できます。'} 実機ARとは別です。</p><div class="stage"><i></i><b></b></div><p class="out" role="status"></p><button data-a="reset">消す</button>`;
document.querySelector('main').append(preview);
const stage = preview.querySelector('.stage'), a = preview.querySelector('i'), b = preview.querySelector('b'), out = preview.querySelector('.out');
let points = [];
function draw(note) { const [p, q] = points; a.style.display = p ? 'block' : 'none'; b.style.display = q ? 'block' : 'none'; if (p) { a.style.left = `${p.x}%`; a.style.top = `${p.y}%`; } if (q) { b.style.left = `${q.x}%`; b.style.top = `${q.y}%`; } const pinched = p && q && Math.hypot(p.x-q.x,p.y-q.y) < 15; stage.classList.toggle('pinched', !!pinched); out.textContent = note || (pinched ? (gate ? '架空のピンチを検出。タップを離すと確定です。' : '架空の指先が近づき、ランタンが明るくなりました。') : '2本の指先を近づけてください。'); }
stage.addEventListener('pointerdown', e => { stage.setPointerCapture(e.pointerId); const r = stage.getBoundingClientRect(); points.push({ id:e.pointerId, x:(e.clientX-r.left)/r.width*100, y:(e.clientY-r.top)/r.height*100 }); points = points.slice(-2); draw(); });
stage.addEventListener('pointermove', e => { const p=points.find(x=>x.id===e.pointerId); if(!p)return; const r=stage.getBoundingClientRect(); p.x=(e.clientX-r.left)/r.width*100;p.y=(e.clientY-r.top)/r.height*100;draw(); });
stage.addEventListener('pointerup', e => { const pinch = points.length===2 && Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y)<15; if(gate && pinch) out.textContent='架空のピンチを明示的に確定しました。'; points=points.filter(x=>x.id!==e.pointerId); draw(out.textContent); });
preview.querySelector('button').onclick=()=>{points=[];draw('架空の指先を消しました。');}; draw('ステージをタッチして2本の架空の指先を置けます。');
