"use client";

import { useState } from "react";
import { canDecidePurchase, canTrade } from "@/lib/access";
import { purchaseAmount, salesAmount } from "@/lib/calc";
import { CUSTOMERS, VENDORS } from "@/lib/company";
import { yen } from "@/lib/format";
import { useLedger } from "./store";
import { ModuleHeader, Pill, statusLabel, statusTone } from "./ui";

export function Trade({ mode }: { mode: "sales" | "buying" | "stock" }) {
  if (mode === "sales") return <Sales />;
  if (mode === "buying") return <Buying />;
  return <Stock />;
}

function Sales() {
  const { state, user, act } = useLedger();
  const [open, setOpen] = useState(false);
  const [shipId, setShipId] = useState<string | null>(null);
  if (!user) return null;
  return (
    <div>
      <ModuleHeader kicker="販売" title="販売" sub="出荷すると在庫が減り、売掛・売上・売上原価が同時に立ちます。" />
      {canTrade(user.role) ? <div className="row-actions" style={{ marginBottom: 12 }}><button type="button" className="btn primary" onClick={() => setOpen(true)}>受注を登録</button></div> : null}
      <section className="card">
        <div className="table-wrap">
          <table>
            <thead><tr><th>受注</th><th>得意先</th><th>状態</th><th className="num">金額</th><th></th></tr></thead>
            <tbody>
              {state.salesOrders.map((order) => {
                const customer = CUSTOMERS.find((c) => c.id === order.customerId);
                const short = order.lines.some((line) => {
                  const item = state.items.find((it) => it.id === line.itemId);
                  return !item || item.qty < line.qty;
                });
                return (
                  <tr key={order.id}>
                    <td>{order.id}<br /><span className="quiet">{order.date} 納期 {order.due}</span><br />
                      {order.lines.map((line) => {
                        const item = state.items.find((it) => it.id === line.itemId);
                        return <span key={line.itemId} className="quiet">{item?.name} × {line.qty}（在庫 {item?.qty ?? 0}） </span>;
                      })}
                    </td>
                    <td>{customer?.name}<br /><span className="quiet">{customer?.terms}</span></td>
                    <td><Pill tone={statusTone(order.status)}>{statusLabel(order.status)}</Pill>{order.status === "confirmed" && short ? <><br /><span className="warn">在庫不足</span></> : null}</td>
                    <td className="num">{yen(salesAmount(order))}</td>
                    <td>
                      {canTrade(user.role) && order.status === "draft" ? <button type="button" className="btn small" onClick={() => act({ type: "confirmSales", actor: user, id: order.id })}>確定</button> : null}
                      {canTrade(user.role) && order.status === "confirmed" ? <button type="button" className="btn small primary" disabled={short} onClick={() => setShipId(order.id)}>出荷</button> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      {open ? <SalesForm onClose={() => setOpen(false)} /> : null}
      {shipId ? (
        <Confirm
          title="出荷する"
          body="在庫を減らし、売掛・売上・売上原価の仕訳を起票します。"
          onClose={() => setShipId(null)}
          onYes={() => { act({ type: "ship", actor: user, id: shipId }); setShipId(null); }}
        />
      ) : null}
    </div>
  );
}

function SalesForm({ onClose }: { onClose: () => void }) {
  const { state, user, act } = useLedger();
  const [customerId, setCustomerId] = useState(CUSTOMERS[0].id);
  const [due, setDue] = useState("2026-12-25");
  const [itemId, setItemId] = useState(state.items[0]?.id ?? "a12");
  const item = state.items.find((it) => it.id === itemId);
  const [qty, setQty] = useState("1");
  const [price, setPrice] = useState(String(item?.price ?? ""));
  if (!user) return null;
  return (
    <div className="modal-back" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); act({ type: "createSales", actor: user, customerId, due, lines: [{ itemId, qty: Number(qty), price: Number(price) }] }); onClose(); }}>
        <h2>受注の下書き</h2>
        <label className="field"><span>得意先</span><select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>{CUSTOMERS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="field"><span>納期</span><input type="date" value={due} onChange={(e) => setDue(e.target.value)} required /></label>
        <label className="field"><span>品目</span>
          <select value={itemId} onChange={(e) => { setItemId(e.target.value); const next = state.items.find((it) => it.id === e.target.value); if (next) setPrice(String(next.price)); }}>
            {state.items.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}
          </select>
        </label>
        <div className="form-grid">
          <label className="field"><span>数量</span><input inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} required /></label>
          <label className="field"><span>売価</span><input inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} required /></label>
        </div>
        <div className="row-actions">
          <button className="btn primary" type="submit">下書きを作る</button>
          <button className="btn" type="button" onClick={onClose}>閉じる</button>
        </div>
      </form>
    </div>
  );
}

function Buying() {
  const { state, user, act } = useLedger();
  const [open, setOpen] = useState(false);
  const [receiveId, setReceiveId] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  if (!user) return null;
  return (
    <div>
      <ModuleHeader kicker="購買" title="購買" sub="20万円以上は代表の承認が要ります。入庫すると在庫と買掛が同時に増えます。単価差は棚卸差異になります。" />
      {canTrade(user.role) ? <div className="row-actions" style={{ marginBottom: 12 }}><button type="button" className="btn primary" onClick={() => setOpen(true)}>発注を申請</button></div> : null}
      <section className="card">
        {state.purchaseOrders.map((order) => {
          const vendor = VENDORS.find((v) => v.id === order.vendorId);
          const approver = state.employees.find((e) => e.id === order.approverId);
          return (
            <div className="check" key={order.id}>
              <div>
                <strong>{order.id}</strong> {vendor?.name} · 納期 {order.due}<br />
                <span className="quiet">{order.lines.map((line) => `${state.items.find((it) => it.id === line.itemId)?.name ?? ""} × ${line.qty}`).join("、")}</span><br />
                <span className="quiet">判断 {approver?.name} {order.comment ? `· ${order.comment}` : ""}</span>
              </div>
              <div>
                <Pill tone={statusTone(order.status)}>{statusLabel(order.status)}</Pill>
                <div>{yen(purchaseAmount(order))}</div>
                {order.status === "pending" && canDecidePurchase(user, order.approverId) ? (
                  <div className="row-actions">
                    <button type="button" className="btn small primary" onClick={() => act({ type: "decidePurchase", actor: user, id: order.id, decision: "approved", comment })}>承認</button>
                    <button type="button" className="btn small danger" onClick={() => act({ type: "decidePurchase", actor: user, id: order.id, decision: "rejected", comment })}>差し戻す</button>
                  </div>
                ) : null}
                {order.status === "approved" && canTrade(user.role) ? <button type="button" className="btn small" onClick={() => setReceiveId(order.id)}>入庫</button> : null}
              </div>
            </div>
          );
        })}
        <label className="field"><span>差し戻しの理由（承認時は空でよい）</span><input value={comment} onChange={(e) => setComment(e.target.value)} /></label>
      </section>
      {open ? <PurchaseForm onClose={() => setOpen(false)} /> : null}
      {receiveId ? (
        <Confirm title="入庫する" body="在庫を増やし、棚卸資産と買掛の仕訳を起票します。" onClose={() => setReceiveId(null)} onYes={() => { act({ type: "receive", actor: user, id: receiveId }); setReceiveId(null); }} />
      ) : null}
    </div>
  );
}

function PurchaseForm({ onClose }: { onClose: () => void }) {
  const { state, user, act } = useLedger();
  const [vendorId, setVendorId] = useState(VENDORS[0].id);
  const [due, setDue] = useState("2026-12-10");
  const [itemId, setItemId] = useState(state.items[0]?.id ?? "a12");
  const item = state.items.find((it) => it.id === itemId);
  const [qty, setQty] = useState("10");
  const [cost, setCost] = useState(String(item?.cost ?? ""));
  if (!user) return null;
  return (
    <div className="modal-back" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); act({ type: "createPurchase", actor: user, vendorId, due, lines: [{ itemId, qty: Number(qty), cost: Number(cost) }] }); onClose(); }}>
        <h2>発注を申請</h2>
        <label className="field"><span>仕入先</span><select value={vendorId} onChange={(e) => setVendorId(e.target.value)}>{VENDORS.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
        <label className="field"><span>納期</span><input type="date" value={due} onChange={(e) => setDue(e.target.value)} required /></label>
        <label className="field"><span>品目</span>
          <select value={itemId} onChange={(e) => { setItemId(e.target.value); const next = state.items.find((it) => it.id === e.target.value); if (next) setCost(String(next.cost)); }}>
            {state.items.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}
          </select>
        </label>
        <div className="form-grid">
          <label className="field"><span>数量</span><input inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} required /></label>
          <label className="field"><span>仕入単価</span><input inputMode="numeric" value={cost} onChange={(e) => setCost(e.target.value)} required /></label>
        </div>
        <div className="row-actions">
          <button className="btn primary" type="submit">申請する</button>
          <button className="btn" type="button" onClick={onClose}>閉じる</button>
        </div>
      </form>
    </div>
  );
}

function Stock() {
  const { state, user, act } = useLedger();
  const [itemId, setItemId] = useState(state.items[0]?.id ?? "a12");
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("");
  if (!user) return null;
  const value = state.items.reduce((sum, item) => sum + item.qty * item.cost, 0);
  return (
    <div>
      <ModuleHeader kicker="在庫" title="在庫" sub={`数量×標準原価は ${yen(value)} です。会計の棚卸資産と一致させています。`} />
      <div className="cols">
        <section className="card">
          <table>
            <thead><tr><th>品目</th><th>場所</th><th className="num">数量</th><th className="num">金額</th></tr></thead>
            <tbody>
              {state.items.map((item) => (
                <tr key={item.id}>
                  <td>{item.name}<br /><span className="quiet">標準原価 {yen(item.cost)} / 売価 {yen(item.price)}</span></td>
                  <td>{item.place}</td>
                  <td className="num">{item.qty} {item.unit}{item.qty <= item.reorder ? <><br /><Pill tone="shu">発注点</Pill></> : null}</td>
                  <td className="num">{yen(item.qty * item.cost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <div className="stack">
          {canTrade(user.role) ? (
            <section className="card">
              <h2>棚卸調整</h2>
              <form onSubmit={(e) => { e.preventDefault(); act({ type: "adjustStock", actor: user, itemId, delta: Number(delta), reason }); setDelta(""); setReason(""); }}>
                <label className="field"><span>品目</span><select value={itemId} onChange={(e) => setItemId(e.target.value)}>{state.items.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}</select></label>
                <label className="field"><span>増減（マイナスで減少）</span><input value={delta} onChange={(e) => setDelta(e.target.value)} required /></label>
                <label className="field"><span>理由</span><input value={reason} onChange={(e) => setReason(e.target.value)} required /></label>
                <button className="btn primary" type="submit">調整する</button>
              </form>
            </section>
          ) : null}
          <section className="card">
            <h2>11月の入出庫</h2>
            {state.moves.slice(0, 12).map((move) => (
              <div className="check" key={move.id}>
                <span>{move.date} {state.items.find((it) => it.id === move.itemId)?.name}<br /><span className="quiet">{move.reason} {move.ref}</span></span>
                <span>{move.qty > 0 ? "+" : ""}{move.qty}</span>
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}

function Confirm({ title, body, onYes, onClose }: { title: string; body: string; onYes: () => void; onClose: () => void }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        <p>{body}</p>
        <div className="row-actions">
          <button type="button" className="btn primary" onClick={onYes}>実行する</button>
          <button type="button" className="btn" onClick={onClose}>やめる</button>
        </div>
      </div>
    </div>
  );
}
