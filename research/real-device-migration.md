# 過去サンプルの実機対応

共通ランタイム: `outputs/xr-shared-runtime.js`。HTTPS または localhost、WebXR と WebGL に対応した VR ブラウザが必要。実機での動作は未検証。

## 対応済み（実機検証待ち）

- `2026-12-06_html_spatial_consent_receipt_studio.html`: VR セッションを開始し、実際の付与機能の表示と select による色変更。境界形状は表示しない。元の要求・縮退の可視化はシミュレーションとして残す。
- `2026-12-06_html_trusted_ui_input_shield.html`: VR セッション中の select と visibility 状態を観測し、visible 以外の select をアプリ側で受け付けない。元の3状態切替はシミュレーション。
- `2026-12-05_html_anchor_correction_receipt_garden.html`: 実 AR の hit-test から anchor を作り、新鮮な pose が取れるときに明示確定する。補正や追跡喪失は実機からの観測による。手動で補正を起こす操作は元のシミュレーションのみ。
- `2026-12-05_html_anchor_lifetime_ledger.html`: 実 AR の hit-test から最大3個の anchor を生成し、次の選択で最古の anchor を解放する。意図の失効を自由に選ぶ操作は元のシミュレーションのみ。
- `2026-12-04_html_light_probe_receipt_garden.html`: 実 AR で light-estimation を任意要求し、取得できた主光強度を毎フレーム菱形の色に反映。光推定なしでは中立色。影や球面調和関数の描画は未対応。
- `2026-12-04_html_reflection_budget_prism.html`: 実 AR で reflection cubemap を利用可能なら球へ反映。選択で反射の混合量を切替。弱モードはぼかしではなく混合量を下げる簡易表現。GPU 負荷の自動計測は未実装。
- `2026-12-03_html_layer_stack_contract_lab.html`: 実 VR の projection / quad layer を生成して、選択で panel を切り替える。depth-sort 比較はシミュレーションのみ。
- `2026-12-03_html_layer_redraw_priority_composer.html`: 実 VR の2つの quad layer で、字幕と地図の色変更を字幕から順に反映する。動的 layer の維持のためテクスチャは毎 frame 描画し、GPU 負荷自動計測やテキスト描画は未実装。
- `2026-12-02_html_view_contract_console.html`: 実 VR の全 `XRView` と viewport を列挙して描画し、view 数と eye・サイズをページに表示。secondary-views は任意要求。元の view 数の手動切替はシミュレーションのみ。

## 今後の改修順

1. 2026-12-02 の secondary view 予算試作: secondary の識別を機器や API が実際に公開する範囲に限定して検討する。区別できない場合は推測で省略しない。
2. 2026-12-01 以前の作品: 機能・入力方式ごとに必要な API を確認し、古い作品を含め順次改修。共通ランタイムの菱形を付けただけで作品の実機対応済みとは扱わない。

各作品は、実機機能の接続、対応条件・操作方法、非対応時の扱い、実機テストの有無を明記する。機器やブラウザが API を提供しない場合、代替案または制約を記録する。
