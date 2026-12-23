import { MAX_ITEM_QUANTITY, MAX_QUOTE_ITEMS, MAX_QUOTE_VALIDITY_DAYS, QUOTE_ITEM_KINDS } from "@reparo360/domain";
import { useState } from "react";
import { api } from "../api";
import { useAuth } from "../auth";
import { formatBrl } from "../format";
import { Message, SelectField, TextArea, TextField, useAction } from "../ui/form";
import { centsToInput, parseMoneyToCents } from "../ui/money";
import type { OrderDetail, Quote } from "./types";

interface Row { id: string; kind: "peca" | "servico"; description: string; quantity: string; price: string }

const KIND_LABEL: Record<"peca" | "servico", string> = { peca: "Peça", servico: "Serviço" };
const KIND_OPTIONS = QUOTE_ITEM_KINDS.map((value) => ({ value, label: KIND_LABEL[value] }));
let rowSequence = 0;
const nextRowId = () => { rowSequence += 1; return `row-${rowSequence}`; };
const emptyRow = (): Row => ({ id: nextRowId(), kind: "servico", description: "", quantity: "1", price: "" });
const rowsOf = (quote: Quote | null): Row[] =>
  quote && quote.items.length > 0 ? quote.items.map((i) => ({ id: nextRowId(), kind: i.kind, description: i.description, quantity: String(i.quantity), price: centsToInput(i.unitPriceCents) })) : [emptyRow()];

/** Converte as linhas digitadas em itens do servidor. Inválido devolve null: nada é enviado "adivinhado". */
function toItems(rows: Row[]) {
  const items = rows.map((r) => {
    const unitPriceCents = parseMoneyToCents(r.price);
    const quantity = /^\d{1,4}$/.test(r.quantity.trim()) ? Number(r.quantity) : NaN;
    return r.description.trim().length >= 2 && unitPriceCents !== null && quantity >= 1 && quantity <= MAX_ITEM_QUANTITY
      ? { kind: r.kind, description: r.description.trim(), quantity, unitPriceCents }
      : null;
  });
  return items.every((i) => i !== null) ? (items as NonNullable<(typeof items)[number]>[]) : null;
}

export function QuoteEditor({ order, draft, reload }: { order: OrderDetail; draft: Quote | null; reload: () => void }) {
  const { can } = useAuth();
  const [rows, setRows] = useState<Row[]>(() => rowsOf(draft));
  const [discount, setDiscount] = useState(draft ? centsToInput(draft.discountCents) : "0");
  const [terms, setTerms] = useState(draft?.paymentTerms ?? "");
  const [days, setDays] = useState(draft?.estimatedDays ? String(draft.estimatedDays) : "");
  const [notes, setNotes] = useState(draft?.notes ?? "");
  const [validity, setValidity] = useState("7");
  const [authorize, setAuthorize] = useState(false);
  const { run, busy, message, setMessage } = useAction();

  const items = toItems(rows);
  const discountCents = parseMoneyToCents(discount);
  const subtotal = items ? items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0) : null;
  const total = subtotal !== null && discountCents !== null && discountCents <= subtotal ? subtotal - discountCents : null;
  const daysText = days.trim();
  const daysValue = daysText === "" ? null : /^\d{1,3}$/.test(daysText) ? Number(daysText) : Number.NaN;
  const daysValid = daysValue === null || (Number.isInteger(daysValue) && daysValue >= 1 && daysValue <= 365);
  const validityValue = /^\d{1,2}$/.test(validity.trim()) ? Number(validity.trim()) : Number.NaN;
  const validityValid = Number.isInteger(validityValue) && validityValue >= 1 && validityValue <= MAX_QUOTE_VALIDITY_DAYS;
  const daysError = daysValid ? null : "Use de 1 a 365 dias.";
  const validityError = validityValid ? null : `Use de 1 a ${MAX_QUOTE_VALIDITY_DAYS} dias.`;
  const discountError = discountCents === null ? "Informe o valor em reais, por exemplo 10,00."
    : subtotal !== null && discountCents > subtotal ? "O desconto não pode passar do subtotal." : null;
  const suspicion = order.diagnostics[0]?.nature === "suspeita";

  const body = () => ({
    items,
    discountCents,
    paymentTerms: terms.trim() || undefined,
    estimatedDays: daysValue === null || Number.isNaN(daysValue) ? undefined : daysValue,
    notes: notes.trim() || undefined,
  });

  async function save(): Promise<Quote | null> {
    if (!items || discountCents === null) { setMessage({ kind: "error", text: `Confira os itens: descrição, quantidade (1 a ${MAX_ITEM_QUANTITY}) e preço em reais.` }); return null; }
    if (total === null) { setMessage({ kind: "error", text: "Confira o desconto: ele não pode passar do subtotal, e o total precisa ser calculado." }); return null; }
    if (!daysValid) { setMessage({ kind: "error", text: "A previsão de execução deve ficar entre 1 e 365 dias." }); return null; }
    const result = await run(() => (draft
      ? api<Quote>(`/quotes/${draft.id}`, { method: "PUT", body: { ...body(), revision: draft.revision } })
      : api<Quote>(`/work-orders/${order.id}/quotes`, { method: "POST", body: body() })), "Rascunho salvo.");
    return result.ok ? result.value : null;
  }

  async function saveAndSubmit() {
    if (!validityValid) { setMessage({ kind: "error", text: `A validade do orçamento deve ficar entre 1 e ${MAX_QUOTE_VALIDITY_DAYS} dias.` }); return; }
    const saved = await save();
    if (!saved) return;
    await run(() => api(`/quotes/${saved.id}/submit`, {
      method: "POST", body: { revision: saved.revision, validityDays: validityValue, authorizeSuspicion: authorize },
    }), "Orçamento enviado ao cliente (aguardando decisão).");
    reload();
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); void save().then((q) => q && reload()); }} className="card" aria-labelledby="h-orc-ed">
      <h2 id="h-orc-ed">{draft ? `Rascunho da versão ${draft.number}` : "Novo orçamento"}</h2>
      <p className="muted">Os totais são recalculados pelo servidor. Depois de enviado, o conteúdo não pode ser alterado (só revisado em nova versão).</p>
      {rows.map((row, index) => (
        <fieldset key={row.id} style={{ border: "1px solid var(--border)", borderRadius: 10, margin: "8px 0", padding: 12 }}>
          <legend>Item {index + 1}</legend>
          <div className="actions" style={{ alignItems: "flex-end" }}>
            <div style={{ minWidth: 130 }}><SelectField label="Tipo" value={row.kind} onChange={(kind) => setRows((c) => c.map((r, i) => (i === index ? { ...r, kind } : r)))} options={KIND_OPTIONS} /></div>
            <div style={{ minWidth: 220, flex: 1 }}><TextField label="Descrição" value={row.description} onChange={(description) => setRows((c) => c.map((r, i) => (i === index ? { ...r, description } : r)))} /></div>
            <div style={{ width: 100 }}><TextField label="Qtd." value={row.quantity} inputMode="numeric" onChange={(quantity) => setRows((c) => c.map((r, i) => (i === index ? { ...r, quantity } : r)))} /></div>
            <div style={{ width: 140 }}><TextField label="Preço unit. (R$)" value={row.price} inputMode="decimal" onChange={(price) => setRows((c) => c.map((r, i) => (i === index ? { ...r, price } : r)))} /></div>
            <button type="button" onClick={() => setRows((c) => (c.length > 1 ? c.filter((_, i) => i !== index) : c))} disabled={rows.length === 1} aria-label={`Remover item ${index + 1}`}>Remover</button>
          </div>
        </fieldset>
      ))}
      <p><button type="button" onClick={() => setRows((c) => [...c, emptyRow()])} disabled={rows.length >= MAX_QUOTE_ITEMS}>Adicionar item</button></p>
      <div className="grid">
        <TextField label="Desconto (R$)" value={discount} onChange={setDiscount} inputMode="decimal" error={discountError} hint="O limite depende do seu papel." />
        <TextField label="Previsão de execução (dias)" value={days} onChange={setDays} inputMode="numeric" error={daysError} hint="De 1 a 365 dias; deixe vazio se não houver previsão." />
      </div>
      <TextField label="Condições de pagamento" value={terms} onChange={setTerms} />
      <TextArea label="Observações (opcional)" value={notes} onChange={setNotes} />
      <p aria-live="polite"><strong>Estimativa:</strong> subtotal {subtotal === null ? "—" : formatBrl(subtotal)} · total {total === null ? "—" : formatBrl(total)} <span className="muted">(o servidor confirma)</span></p>
      {can("quote.submit") ? (
        <div className="card" style={{ marginBottom: 12 }}>
          <TextField label={`Validade do orçamento (dias, 1 a ${MAX_QUOTE_VALIDITY_DAYS})`} value={validity} onChange={setValidity} inputMode="numeric" error={validityError} />
          {suspicion ? (
            <label style={{ fontWeight: 400, display: "flex", gap: 8, alignItems: "center", minHeight: 44 }}>
              <input type="checkbox" style={{ width: "auto", minHeight: 0 }} checked={authorize} onChange={(e) => setAuthorize(e.target.checked)} />
              O diagnóstico é apenas uma suspeita e eu autorizo orçar assim mesmo (fica registrado)
            </label>
          ) : null}
        </div>
      ) : <p className="muted">Você pode montar o rascunho; o envio ao cliente é feito por atendente, gerente ou proprietário.</p>}
      <Message message={message} />
      <p className="actions">
        <button type="submit" disabled={busy}>Salvar rascunho</button>
        {can("quote.submit") ? <button type="button" className="primary" disabled={busy} onClick={() => void saveAndSubmit()}>Salvar e enviar ao cliente</button> : null}
      </p>
    </form>
  );
}
