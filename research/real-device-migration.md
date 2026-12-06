# 過去サンプルの実機対応

共通ランタイム: `outputs/xr-shared-runtime.js`。HTTPS または localhost、WebXR と WebGL に対応した VR ブラウザが必要。実機での動作は未検証。

## 対応済み（実機検証待ち）

- `2026-12-06_html_spatial_consent_receipt_studio.html`: VR セッションを開始し、実際の付与機能の表示と select による色変更。境界形状は表示しない。元の要求・縮退の可視化はシミュレーションとして残す。
- `2026-12-06_html_trusted_ui_input_shield.html`: VR セッション中の select と visibility 状態を観測し、visible 以外の select をアプリ側で受け付けない。元の3状態切替はシミュレーション。
- `2026-12-05_html_anchor_correction_receipt_garden.html`: 実 AR の hit-test から anchor を作り、新鮮な pose が取れるときに明示確定する。補正や追跡喪失は実機からの観測による。手動で補正を起こす操作は元のシミュレーションのみ。
- `2026-12-05_html_anchor_lifetime_ledger.html`: 実 AR の hit-test から最大3個の anchor を生成し、次の選択で最古の anchor を解放する。意図の失効を自由に選ぶ操作は元のシミュレーションのみ。
- `2026-12-04_html_light_probe_receipt_garden.html`: 実 AR で light-estimation を任意要求し、取得できた主光強度を毎フレーム菱形の色に反映。光推定なしでは中立色。影や球面調和関数の描画は未対応。

## 今後の改修順

1. 2026-12-04 の反射試作: reflection cubemap をシェーダーに接続。未対応環境の代替表示を残す。
2. 2026-12-03 以前の作品: 機能・入力方式ごとに必要な API を確認し、古い作品を含め順次改修。共通ランタイムの菱形を付けただけで作品の実機対応済みとは扱わない。

各作品は、実機機能の接続、対応条件・操作方法、非対応時の扱い、実機テストの有無を明記する。機器やブラウザが API を提供しない場合、代替案または制約を記録する。
