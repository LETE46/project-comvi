import { getUserId, waitForAuth } from "@/lib/auth";
import type { Bill, BillQuery, BillUpdate, Category } from "@/lib/types";

// ที่อยู่ backend ตั้งใน .env.local (และบน Vercel) ใส่เฉพาะโดเมน
// เช่น NEXT_PUBLIC_API_URL=https://api-ie.chronotechx.com (ไม่ต้องมี / ท้าย)
const BASE = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");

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

// ชื่อหมวดของ backend (ภาษาไทย ตัดช่องว่างออกก่อนเทียบ) <-> id ของเรา
const ID_BY_NAME: Record<string, string> = {
  ค่าอาหาร: "food",
  ค่าเดินทาง: "transport",
  ซื้อสินค้า: "shopping",
  ค่าที่พัก: "household",
  ค่าสาธารณูปโภค: "bills",
  อื่นๆ: "other",
  รายรับ: "income",
};
// ชื่อที่ต้องส่งกลับไปให้ backend ตอนแก้หมวด (เขียนตรงกับที่ OA ใช้)
const NAME_BY_ID: Record<string, string> = {
  food: "ค่าอาหาร",
  transport: "ค่าเดินทาง",
  shopping: "ซื้อสินค้า",
  household: "ค่าที่พัก",
  bills: "ค่าสาธารณูปโภค",
  other: "อื่น ๆ",
};

type RawTransaction = {
  id?: string | number | null;
  receiver_name?: string | null;
  description?: string | null;
  category?: string | null;
  type?: string | null;
  amount?: number | string | null;
  transaction_date?: string | null;
  transaction_time?: string | null;
};

// ข้อความที่ผู้ใช้พิมพ์ "-" เพื่อข้าม ถือว่าว่าง
const clean = (s?: string | null) => (s && s.trim() !== "-" ? s.trim() : "");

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

    const type = raw.type === "income" ? "income" : "expense";
    const editable = raw.id != null;

    // ไม่มี id จาก backend: สร้างจาก วันเวลา+ยอด ไว้ใช้ดูรายละเอียดเท่านั้น (แก้/ลบไม่ได้)
    const base = `${date.replaceAll("-", "")}${time.replaceAll(":", "")}-${amount}`;
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);

    const category = (raw.category ?? "").replace(/\s/g, "");

    bills.push({
      id: editable ? String(raw.id) : `${base}-${n}`,
      type,
      title:
        clean(raw.description) ||
        clean(raw.receiver_name) ||
        (type === "income" ? "รายรับ" : "ไม่ระบุ"),
      amount,
      categoryId: type === "income" ? "income" : ID_BY_NAME[category] ?? "other",
      billDate,
      editable,
    });
  }

  // ใหม่สุดก่อน
  return bills.sort((a, b) => Date.parse(b.billDate) - Date.parse(a.billDate));
}

// ยิง request ไป backend: {user} ใน route จะถูกแทนด้วย userId ของคนที่เปิดเว็บอยู่
async function send(method: "POST" | "PATCH" | "DELETE", route: string, body?: unknown) {
  if (!BASE) throw new Error("ยังไม่ได้ตั้ง NEXT_PUBLIC_API_URL ใน .env.local");
  await waitForAuth();
  const userId = getUserId();
  if (!userId) throw new Error("ไม่พบรหัสผู้ใช้ กรุณาเปิดผ่านแอป LINE");

  // ไม่มี body = ไม่ส่ง header พิเศษ จะได้ไม่เกิด CORS preflight โดยไม่จำเป็น
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(`${BASE}${route.replace("{user}", encodeURIComponent(userId))}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ลองใหม่อีกครั้ง");
  }

  if (!res.ok) {
    // FastAPI ส่งข้อความผิดพลาดมาใน detail
    const data = await res.json().catch(() => null);
    const text = typeof data?.detail === "string" ? data.detail : null;
    throw new Error(text ?? `เกิดข้อผิดพลาด (${res.status})`);
  }
  return res.json().catch(() => null);
}

async function fetchAllBills(): Promise<Bill[]> {
  const body = await send("POST", "/user/{user}");
  const rows: RawTransaction[] = Array.isArray(body)
    ? body
    : Array.isArray(body?.data)
      ? body.data
      : [];
  return toBills(rows);
}

export async function getBills(query: BillQuery = {}): Promise<Bill[]> {
  const all = await fetchAllBills();
  const from = query.from ? Date.parse(query.from) : -Infinity;
  const to = query.to ? Date.parse(query.to) : Infinity;
  return all.filter((b) => {
    const t = Date.parse(b.billDate);
    return t >= from && t < to;
  });
}

export async function getBill(id: string): Promise<Bill> {
  const bill = (await fetchAllBills()).find((b) => b.id === id);
  if (!bill) throw new Error("ไม่พบบิลนี้");
  return bill;
}

// แก้รายการ: PATCH /update_transaction/{user}/{id} ส่งเฉพาะช่องที่เปลี่ยน
// (backend ไม่รับ title/note จึงเก็บ "ชื่อบิล" ไว้ในช่อง description และห้ามส่งค่า null)
export async function updateBill(id: string, patch: BillUpdate): Promise<void> {
  const body: Record<string, string | number> = {};
  if (patch.title !== undefined) body.description = patch.title;
  if (patch.amount !== undefined) body.amount = patch.amount;
  if (patch.categoryId !== undefined && NAME_BY_ID[patch.categoryId]) {
    body.category = NAME_BY_ID[patch.categoryId];
  }
  if (patch.billDate !== undefined) {
    // "2026-11-28T18:30:00+07:00" -> วันที่ "2026-11-28" เวลา "18:30:00" (เวลาไทย)
    body.transaction_date = patch.billDate.slice(0, 10);
    body.transaction_time = patch.billDate.slice(11, 19);
  }
  await send("PATCH", `/update_transaction/{user}/${encodeURIComponent(id)}`, body);
}

// ลบรายการ: DELETE /delete_transaction/{user}/{id}
export async function deleteBill(id: string): Promise<void> {
  await send("DELETE", `/delete_transaction/{user}/${encodeURIComponent(id)}`);
}

export async function getCategories(): Promise<Category[]> {
  return CATEGORIES;
}