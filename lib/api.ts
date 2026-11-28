import * as mock from "@/lib/mockApi";
import { getUserId, waitForAuth } from "@/lib/auth";
import type { Bill, BillQuery, BillUpdate, Category } from "@/lib/types";

// ตั้ง NEXT_PUBLIC_API_URL แล้วจะเรียก backend จริง ไม่ตั้งจะใช้ข้อมูลปลอมใน mockApi.ts
// ใส่เฉพาะโดเมน เช่น NEXT_PUBLIC_API_URL=https://api-ie.chronotechx.com (ไม่ต้องมี / ท้าย)
const BASE = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");

// backend จริงตอนนี้ยังมีแค่ "ดึงรายการของผู้ใช้" ยังไม่มี endpoint แก้/ลบ
// หน้าบิลใช้ค่านี้เพื่อซ่อนปุ่มแก้ไข (ถ้าเพื่อนเพิ่ม endpoint แล้ว ค่อยเปลี่ยนเป็น true)
export const canEdit = !BASE;

// หมวดหมู่ของฝั่งเว็บ (backend ไม่มี endpoint หมวดหมู่ ใช้ชุดนี้แทน)
const CATEGORIES: Category[] = [
  { id: "food", name: "อาหาร", color: "#0891b2" },
  { id: "transport", name: "เดินทาง", color: "#f59e0b" },
  { id: "shopping", name: "ช้อปปิ้ง", color: "#8b5cf6" },
  { id: "household", name: "ที่พัก", color: "#ec4899" },
  { id: "bills", name: "บิล/ค่าบริการ", color: "#64748b" },
  { id: "other", name: "อื่นๆ", color: "#94a3b8" },
  { id: "income", name: "รายรับ", color: "#10b981" },
];

// ชื่อหมวดภาษาไทยจาก backend -> id ของเรา (ไม่รู้จักให้เป็น other)
const CATEGORY_BY_NAME: Record<string, string> = {
  ค่าอาหาร: "food",
  ค่าเดินทาง: "transport",
  ซื้อสินค้า: "shopping",
  ค่าที่พัก: "household",
  ค่าสาธารณูปโภค: "bills",
  รายรับ: "income",
};

type RawTransaction = {
  id?: string | number;
  receiver_name?: string | null;
  description?: string | null;
  category?: string | null;
  type?: string | null;
  amount?: number | string | null;
  transaction_date?: string | null;
  transaction_time?: string | null;
};

// แปลงรายการดิบจาก backend เป็น Bill (ข้ามรายการที่วันที่/ยอดใช้ไม่ได้)
function toBills(rows: RawTransaction[]): Bill[] {
  const seen = new Map<string, number>();
  const bills: Bill[] = [];

  for (const raw of rows) {
    const amount = Number(raw.amount);
    const date = raw.transaction_date;
    if (!date || !Number.isFinite(amount)) continue;

    const time = raw.transaction_time || "00:00:00";
    const billDate = `${date}T${time.length === 5 ? `${time}:00` : time}+07:00`;
    if (Number.isNaN(Date.parse(billDate))) continue;

    // backend ยังไม่ส่ง id มา จึงสร้างจาก วันเวลา+ยอด (+เลขลำดับถ้าซ้ำ)
    const base = `${date.replaceAll("-", "")}${time.replaceAll(":", "")}-${amount}`;
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);

    const type = raw.type === "income" ? "income" : "expense";
    const category = (raw.category ?? "").trim();

    bills.push({
      id: raw.id != null ? String(raw.id) : `${base}-${n}`,
      type,
      title: raw.description || raw.receiver_name || "ไม่ระบุ",
      amount,
      categoryId: type === "income" ? "income" : CATEGORY_BY_NAME[category] ?? "other",
      billDate,
      createdAt: billDate,
      updatedAt: billDate,
      note: "",
      slipUrl: "",
      refNo: "",
    });
  }

  // ใหม่สุดก่อน
  return bills.sort((a, b) => Date.parse(b.billDate) - Date.parse(a.billDate));
}

async function fetchAllBills(): Promise<Bill[]> {
  await waitForAuth();
  const userId = getUserId();
  if (!userId) throw new Error("ไม่พบรหัสผู้ใช้ กรุณาเปิดผ่านแอป LINE");

  let res: Response;
  try {
    // endpoint นี้เป็น POST ที่ไม่มี body (ไม่ส่ง header พิเศษ จะได้ไม่เกิด CORS preflight)
    res = await fetch(`${BASE}/user/${encodeURIComponent(userId)}`, {
      method: "POST",
      headers: { Accept: "application/json" },
    });
  } catch {
    throw new Error("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ลองใหม่อีกครั้ง");
  }
  if (!res.ok) throw new Error(`โหลดข้อมูลไม่สำเร็จ (${res.status})`);

  const body = await res.json();
  const rows: RawTransaction[] = Array.isArray(body)
    ? body
    : Array.isArray(body?.data)
      ? body.data
      : [];
  return toBills(rows);
}

async function realGetBills(query: BillQuery = {}): Promise<Bill[]> {
  const all = await fetchAllBills();
  const from = query.from ? Date.parse(query.from) : -Infinity;
  const to = query.to ? Date.parse(query.to) : Infinity;
  return all.filter((b) => {
    const t = Date.parse(b.billDate);
    return t >= from && t < to;
  });
}

async function realGetBill(id: string): Promise<Bill> {
  const bill = (await fetchAllBills()).find((b) => b.id === id);
  if (!bill) throw new Error("ไม่พบบิลนี้");
  return bill;
}

async function realUpdateBill(): Promise<Bill> {
  throw new Error("ยังแก้ไขบิลไม่ได้ (backend ยังไม่รองรับ)");
}

async function realDeleteBill(): Promise<void> {
  throw new Error("ยังลบบิลไม่ได้ (backend ยังไม่รองรับ)");
}

async function realGetCategories(): Promise<Category[]> {
  return CATEGORIES;
}

export const getBills: (query?: BillQuery) => Promise<Bill[]> = BASE ? realGetBills : mock.getBills;
export const getBill: (id: string) => Promise<Bill> = BASE ? realGetBill : mock.getBill;
export const updateBill: (id: string, patch: BillUpdate) => Promise<Bill> = BASE
  ? realUpdateBill
  : mock.updateBill;
export const deleteBill: (id: string) => Promise<void> = BASE ? realDeleteBill : mock.deleteBill;
export const getCategories: () => Promise<Category[]> = BASE
  ? realGetCategories
  : mock.getCategories;
