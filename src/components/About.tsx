"use client";

import { ModuleHeader } from "./ui";

export function About() {
  return (
    <div>
      <ModuleHeader
        kicker="設計"
        title="なぜ、この形か。"
        sub="大手の人事給与と、会計・在庫と、導入後の保守を、一つの台帳に戻しています。"
      />
      <div className="stack">
        <section className="card">
          <h2>いま日本で動いているもの</h2>
          <p>COMPANY（Works Human Intelligence）は、大手法人の人事・給与・勤怠・雇用手続・タレントを一つの人事システムにまとめる製品です。2025年から2026年にかけても、ガスワングループ、大和証券グループ、フジパングループが、紙と複数システムと表計算の転記をやめるために採用しています。公開されている効果は、年間数千時間から数万時間の削減です。</p>
          <p style={{ marginTop: 8 }}>人事の隣では、別の基幹が動いています。OBIC7は中堅・大手の会計・販売・人事を一体で持ち、SuperStream-NXは会計が中心、奉行クラウドは業務ごとの中小向け、SAP S/4HANAはグローバル標準で日本の給与や年末調整は追加の作り込みになりやすい。勤怠だけKING OF TIMEやジョブカン、人の手続きだけSmartHR、という分け方も普通です。</p>
        </section>
        <section className="card">
          <h2>その分け方で起きること</h2>
          <p>人が休むと勤怠が変わり、給与が変わり、費用の仕訳が変わる。ものを出荷すると在庫が減り、売上と原価が立つ。この一連がシステムをまたぐと、転記と、数字が合わない時間と、担当が代わると消える手順が残ります。導入そのものも、要件とテストと障害が表計算に出たままになりやすい。</p>
        </section>
        <section className="card">
          <h2>清和で閉じたこと</h2>
          <div className="check"><span>休暇を承認する</span><span>勤怠が休暇になり、時間外と有給残が変わる</span></div>
          <div className="check"><span>給与を確定する</span><span>仕訳が一度だけ立つ。解除すると消える</span></div>
          <div className="check"><span>出荷する</span><span>在庫、売掛、売上、売上原価が同時に動く</span></div>
          <div className="check"><span>入庫・棚卸</span><span>数量と棚卸資産の金額をずらさない</span></div>
          <div className="check"><span>仕訳</span><span>貸借が合わないものは置けない</span></div>
          <div className="check"><span>導入と保守</span><span>要件、テスト、障害、月次点検を台帳の中に置く</span></div>
        </section>
        <section className="card">
          <h2>色と文字</h2>
          <p>一日中開いている台帳なので、色は意味だけに使っています。墨は台帳の信頼、生成りは紙、藍は人の判断、金茶は金額、松葉は一致と入庫、朱は例外だけです。朱を36協定と在庫不足と差し戻しに限ると、赤い画面は「今日見ること」になります。見出しは明朝、数字と本文はゴシックです。</p>
        </section>
        <section className="card">
          <h2>この台帳の範囲</h2>
          <p>株式会社青嶺製作所の12人で、全モジュールが連動します。社会保険料と所得税は簡便率で、標準報酬の等級表と源泉税額表は使っていません。会社は一社、工場は埼玉の一拠点です。夜勤の日またぎと、変形労働時間制は、東都精機のテスト項目として残しています。</p>
          <p style={{ marginTop: 8 }}>操作はブラウザに保存されます。左下の「初期化」で、2026年11月27日の最初の状態に戻せます。</p>
        </section>
      </div>
    </div>
  );
}
