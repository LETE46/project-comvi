"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { useBill, useCategories, useDeleteBill, useUpdateBill } from "@/lib/hooks";
import { fromInputDateTime, toInputDateTime } from "@/lib/format";
import type { Bill, BillUpdate, Category } from "@/lib/types";

const inputClass =
  "w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-gray-900 outline-none focus:border-sky-600 disabled:opacity-70";

export default function BillDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const bill = useBill(id);
  const categories = useCategories();

  function goBack() {
    // ถ้าเปิดลิงก์ตรงมา (ไม่มีหน้าก่อนหน้า) ให้ไปหน้ารายการแทน
    if (window.history.length > 1) router.back();
    else router.replace("/bills");
  }

  return (
    <div className="space-y-4">
      <button onClick={goBack} className="flex items-center gap-1 text-sm text-sky-600">
        <ChevronLeft size={18} /> บิล
      </button>

      {bill.isLoading || categories.isLoading ? (
        <p className="text-gray-500">กำลังโหลด...</p>
      ) : bill.isError || !bill.data ? (
        <p className="py-8 text-center text-red-500">
          {bill.error?.message ?? "ไม่พบบิลนี้"}
        </p>
      ) : (
        <BillForm bill={bill.data} categories={categories.data ?? []} onDeleted={goBack} />
      )}
    </div>
  );
}

function BillForm({
  bill,
  categories,
  onDeleted,
}: {
  bill: Bill;
  categories: Category[];
  onDeleted: () => void;
}) {
  const update = useUpdateBill();
  const remove = useDeleteBill();
  const readOnly = !bill.editable;

  const [title, setTitle] = useState(bill.title);
  const [amount, setAmount] = useState(String(bill.amount));
  const [categoryId, setCategoryId] = useState(bill.categoryId);
  const [billDate, setBillDate] = useState(toInputDateTime(bill.billDate));
  const [confirmDelete, setConfirmDelete] = useState(false);

  // รายรับมีหมวดเดียว (รายรับ) รายจ่ายเลือกได้ทุกหมวดยกเว้นรายรับ
  const isIncome = bill.type === "income";
  const options = categories.filter((c) => (isIncome ? c.id === "income" : c.id !== "income"));

  const amountNumber = Number(amount.replace(/,/g, ""));
  const titleOk = title.trim() !== "";
  const amountOk = Number.isFinite(amountNumber) && amountNumber > 0;
  const dateOk = billDate !== "";
  const valid = titleOk && amountOk && dateOk;

  // เทียบกับค่าบนเซิร์ฟเวอร์ เพื่อส่งเฉพาะช่องที่เปลี่ยน
  const patch: BillUpdate = {};
  if (title.trim() !== bill.title) patch.title = title.trim();
  if (amountOk && amountNumber !== bill.amount) patch.amount = amountNumber;
  if (!isIncome && categoryId !== bill.categoryId) patch.categoryId = categoryId;
  if (dateOk && billDate !== toInputDateTime(bill.billDate)) {
    patch.billDate = fromInputDateTime(billDate);
  }

  const dirty = Object.keys(patch).length > 0;

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <Field label={isIncome ? "ชื่อรายการรายรับ" : "ชื่อบิล"}>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={readOnly}
            maxLength={100}
            className={inputClass}
          />
          {!titleOk && <Hint>ชื่อต้องไม่ว่าง</Hint>}
        </Field>

        <Field label="ยอดรวม (บาท)">
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            disabled={readOnly}
            inputMode="decimal"
            className={inputClass}
          />
          {!amountOk && <Hint>ใส่ตัวเลขที่มากกว่า 0</Hint>}
        </Field>

        <Field label="หมวดหมู่">
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            disabled={readOnly || isIncome}
            className={inputClass}
          >
            {options.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="วันที่และเวลา">
          <input
            type="datetime-local"
            value={billDate}
            onChange={(e) => setBillDate(e.target.value)}
            disabled={readOnly}
            className={inputClass}
          />
        </Field>
      </div>

      {readOnly ? (
        <p className="text-sm text-gray-500">รายการนี้ยังแก้ไขหรือลบไม่ได้</p>
      ) : (
        <>
          {update.isError && <p className="text-sm text-red-500">{update.error.message}</p>}
          {update.isSuccess && !dirty && <p className="text-sm text-emerald-600">บันทึกแล้ว ✓</p>}

          <button
            onClick={() => update.mutate({ id: bill.id, patch })}
            disabled={!valid || !dirty || update.isPending}
            className="w-full rounded-xl bg-sky-700 py-3 font-bold text-white disabled:opacity-40"
          >
            {update.isPending ? "กำลังบันทึก..." : "บันทึก"}
          </button>

          {/* ลบ: กดสองครั้งกันพลาด */}
          {confirmDelete ? (
            <div className="space-y-2 rounded-xl border border-red-300 p-3">
              <p className="text-sm">ลบรายการนี้ถาวรใช่ไหม?</p>
              {remove.isError && <p className="text-sm text-red-500">{remove.error.message}</p>}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-xl border py-2 text-sm"
                >
                  ยกเลิก
                </button>
                <button
                  onClick={() => remove.mutate(bill.id, { onSuccess: onDeleted })}
                  disabled={remove.isPending}
                  className="rounded-xl bg-red-600 py-2 text-sm font-bold text-white disabled:opacity-40"
                >
                  {remove.isPending ? "กำลังลบ..." : "ลบเลย"}
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setConfirmDelete(true)}
              className="w-full py-2 text-sm text-red-500"
            >
              ลบรายการ
            </button>
          )}
        </>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm text-gray-500">{label}</span>
      {children}
    </label>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return <p className="text-xs text-red-500">{children}</p>;
}
