"use client";

import { useEffect, useRef, useState } from "react";
import { COMPANY } from "@/lib/company";
import { businessLabel } from "@/lib/format";
import { Seal } from "./ui";

export function Intro({ onDone }: { onDone: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  }, []);

  function toggle() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    } else {
      video.pause();
      setPlaying(false);
    }
  }

  return (
    <section className="intro">
      <video
        ref={videoRef}
        className={ready ? "intro-video on" : "intro-video"}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        onLoadedData={() => setReady(true)}
      >
        <source src="/intro.mp4" type="video/mp4" />
      </video>
      <div className="intro-shade" />
      <div className="intro-copy">
        <Seal light />
        <p className="kicker light">日本の会社のための統合基幹</p>
        <h1>人と、金と、ものを<br />一つの台帳へ。</h1>
        <p className="lede">
          勤怠が給与になり、出荷が売上と在庫になり、申請が承認になって残る。清和は、その流れを切らないために作った基幹システムです。
        </p>
        <ul className="pillars">
          <li><strong>人</strong><span>人事、勤怠、給与、36協定</span></li>
          <li><strong>金ともの</strong><span>会計、販売、購買、在庫</span></li>
          <li><strong>導入と保守</strong><span>要件、テスト、障害を同じ台帳に</span></li>
        </ul>
        <div className="intro-actions">
          <button type="button" className="enter" onClick={onDone}>台帳を開く</button>
          <button type="button" className="text-btn" onClick={toggle}>{playing ? "映像を止める" : "映像を再生"}</button>
        </div>
        <p className="intro-foot">{COMPANY.name} · 業務日付 {businessLabel()}</p>
      </div>
    </section>
  );
}
