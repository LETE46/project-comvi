// เก็บ userId / idToken ไว้ให้ lib/api.ts ใช้ (api ไม่ใช่ React จึงอ่าน context ตรง ๆ ไม่ได้)
// LiffProvider เป็นคนเรียก setAuth เมื่อ LIFF พร้อมแล้ว

let idToken: string | null = null;
let userId: string | null = null;
let onUnauthorized: (() => void) | null = null;

let resolveReady: () => void = () => {};
const ready = new Promise<void>((resolve) => {
  resolveReady = resolve;
});

// เรียกครั้งเดียวเมื่อ LIFF init เสร็จ (หรือ init ล้มเหลว จะได้ไม่ค้าง)
export function setAuth(token: string | null, handler?: () => void, id?: string | null) {
  idToken = token;
  userId = id ?? null;
  onUnauthorized = handler ?? null;
  resolveReady();
}

// request ต้องรอ LIFF พร้อมก่อน ไม่งั้นจะยิงไปโดยยังไม่มี userId
export const waitForAuth = () => ready;
export const getIdToken = () => idToken;
export const getUserId = () => userId;
export const handleUnauthorized = () => onUnauthorized?.();
