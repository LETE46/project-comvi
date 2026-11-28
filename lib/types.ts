export type BillType = "expense" | "income";

export type Category = {
  id: string;
  name: string;
  color: string;
};

export type Bill = {
  id: string;
  type: BillType;
  title: string;
  amount: number;
  categoryId: string;
  billDate: string; // ISO มีโซนเวลา เช่น 2026-11-28T18:30:00+07:00
  editable: boolean; // false = backend ยังไม่ส่ง id มา แก้/ลบไม่ได้
};

// ช่องที่ผู้ใช้แก้ได้ในหน้า LIFF
export type BillUpdate = Partial<
  Pick<Bill, "title" | "amount" | "categoryId" | "billDate" >>;

// ช่วงเวลาที่ใช้ดึงบิล: from รวมวันนั้น, to ไม่รวมวันนั้น
export type BillQuery = {
  from?: string;
  to?: string;
};
