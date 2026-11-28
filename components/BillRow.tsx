import Link from "next/link";
import { formatBaht, formatBillDate } from "@/lib/format";
import type { Bill, Category } from "@/lib/types";

export default function BillRow({
  bill,
  category,
}: {
  bill: Bill;
  category?: Category;
}) {
  const isIncome = bill.type === "income";

  return (
    <li>
      <Link
        href={`/bills/${bill.id}`}
        className="flex items-center gap-3 p-3 active:bg-gray-100/10"
      >
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{bill.title}</p>
          <p className="flex items-center gap-1.5 text-xs text-gray-500">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: category?.color ?? "#94a3b8" }}
            />
            {category?.name ?? "ไม่ระบุหมวด"} · {formatBillDate(bill.billDate)}
          </p>
        </div>

        <p className={`shrink-0 ${isIncome ? "text-emerald-700" : "text-red-700"}`}>
          {isIncome ? "+" : "-"}
          {formatBaht(bill.amount)}
        </p>
      </Link>
    </li>
  );
}
