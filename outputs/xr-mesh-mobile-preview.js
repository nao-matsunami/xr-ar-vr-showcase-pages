/* A touch-friendly fictional simulation; it never accesses camera or XR data. */
(() => {
  const gate = location.pathname.includes('mesh_receipt_gate');
  const style = document.createElement('style');
  style.textContent = `.preview{padding:18px;margin:18px 0;border:1px solid #81d9c7;border-radius:18px;background:#112a31;color:#effffb}.preview h2{margin:0 0 8px;font-size:1.2rem}.preview p{line-height:1.55}.preview-stage{position:relative;overflow:hidden;height:230px;border:1px solid #527c7a;border-radius:14px;background:linear-gradient(155deg,#1a3a45 0 52%,#244b43 52% 100%)}.preview-stage:before{content:'架空の部屋 · カメラは使用しません';position:absolute;top:12px;left:12px;font-size:12px;color:#d3f5ee}.preview-marker{position:absolute;transform:translate(-50%,-50%);font-size:32px;color:#9df9db;text-shadow:0 0 16px #70ffde}.preview-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.preview button{min-height:44px;margin:0;flex:1 1 130px}.preview-output{min-height:2.7em;margin:12px 0 0!important}.preview-label{color:#ffe3a3;font-weight:bold}`;
  document.head.append(style);
  const section = document.createElement('section'); section.className = 'preview'; section.setAttribute('aria-label', 'スマホ用シミュレーション');
  section.innerHTML = `<h2>スマホ用プレビュー <span class="preview-label">シミュレーション</span></h2><p>架空の部屋でメッシュ検出を再現します。カメラや実際の空間は使いません。「スキャン」で印を増やし、「見失う」で消せます。${gate ? '「選択」でレシートの条件を試せます。' : ''}</p><div class="preview-stage" aria-label="架空の部屋のプレビュー"></div><div class="preview-actions"><button type="button" data-action="scan">スキャン</button><button type="button" data-action="lose">見失う</button>${gate ? '<button type="button" data-action="select">選択</button>' : ''}<button type="button" data-action="reset">リセット</button></div><p class="preview-output" role="status" aria-live="polite"></p>`;
  const main = document.querySelector('main'); main.insertBefore(section, main.querySelector('.card'));
  const stage = section.querySelector('.preview-stage'), output = section.querySelector('.preview-output'); let count = 0, receipt = false;
  const positions = [[25,65],[52,48],[78,72],[38,80]];
  function render(message) { stage.replaceChildren(); positions.slice(0,count).forEach(([x,y]) => {const marker = document.createElement('span'); marker.className='preview-marker'; marker.style.left=x+'%'; marker.style.top=y+'%'; marker.textContent='▲'; marker.setAttribute('aria-hidden','true'); stage.append(marker);}); output.textContent = `架空のメッシュ: ${count}個。${gate ? ' レシート: '+(receipt?'確定':'なし')+'。' : ''} ${message}`; }
  section.addEventListener('click', event => { const action = event.target.closest('button')?.dataset.action; if (!action) return; if(action==='scan'){count=Math.min(4,count+1);render('架空の印を追加しました。');} else if(action==='lose'){count=0;render('現在の印を消しました。');} else if(action==='select'){if(count){receipt=true;render('メッシュがあるため確定しました。');}else render('メッシュがないため確定できません。');} else {count=0;receipt=false;render('初期状態に戻しました。');} });
  render('「スキャン」を押して始めます。');
})();
