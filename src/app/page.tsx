"use client";

import dynamic from "next/dynamic";

const App = dynamic(() => import("@/components/App"), {
  ssr: false,
  loading: () => (
    <div className="boot">
      <p className="boot-mark">清和</p>
      <p>台帳を開いています</p>
    </div>
  ),
});

export default function Page() {
  return <App />;
}
