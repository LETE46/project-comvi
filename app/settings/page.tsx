"use client";

import Image from "next/image";
import { ExternalLink, User } from "lucide-react";
import { useLiff } from "@/components/LiffProvider";

// ลิงก์ไปแชท OA
const OA_URL = process.env.NEXT_PUBLIC_LINE_OA_URL;

export default function SettingsPage() {
  const { profile, loading, error } = useLiff();

  if (loading) return <p className="p-4">กำลังโหลด...</p>;
  if (error) return <p className="p-4 text-red-500">Error: {error}</p>;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">ตั้งค่า</h1>

      {/* โปรไฟล์ */}
      <section className="flex items-center gap-3 rounded-xl border p-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gray-100 text-gray-400">
          {profile?.pictureUrl ? (
            <Image
              src={profile.pictureUrl}
              alt=""
              width={56}
              height={56}
              className="h-full w-full object-cover"
            />
          ) : (
            <User size={28} />
          )}
        </div>
        <p className="min-w-0 truncate text-lg font-bold">
          {profile?.displayName ?? "ไม่ทราบชื่อ"}
        </p>
      </section>

      <div className="py-10">

        {/* วิธีใช้ */}
        <section className="space-y-2 rounded-xl border p-4 py-4">
          <h2 className="font-bold">วิธีใช้</h2>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-gray-500">
            <li>ส่งรูปสลีป หรือพิมพ์เพิ่มรายรับ/รายจ่าย ในแชทของบัญชี LINE OA</li>
            <li>ระบบบันทึกรายการให้อัตโนมัติ</li>
            <li>เปิดหน้าสถิติและหน้าบิลเพื่อดูรายการทั้งหมด</li>
          </ol>
          {OA_URL && (
            <a
              href={OA_URL}
              target="_blank"
              rel="noreferrer"
              className="mt-2 flex items-center justify-center gap-2 rounded-xl border py-2 text-sm font-medium text-sky-600 "
            >
              ไปที่แชทเพื่อบันทึกรายการ <ExternalLink size={16} />
            </a>
          )}
        </section>

      </div>

    </div>
  );
}