import { getStore } from "@netlify/blobs";
import { timingSafeEqual } from "node:crypto";

const json = (o, s = 200) =>
  new Response(JSON.stringify(o), {
    status: s,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

const DEFAULTS = { updated: "2026-11-25", k24: 210, k22: 192.5, k18: 157.5 };

export default async (req) => {
  const store = getStore("gold");

  if (req.method === "GET") {
    const saved = await store.get("prices", { type: "json" });
    return json(saved || DEFAULTS);
  }

  if (req.method === "POST") {
    let b;
    try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }

    const pin = process.env.ADMIN_PIN;
    if (!pin) return json({ error: "ADMIN_PIN not set" }, 500);

    const a = Buffer.from(String(b.pin || ""));
    const c = Buffer.from(pin);
    const ok = a.length === c.length && timingSafeEqual(a, c);
    if (!ok) {
      await new Promise((r) => setTimeout(r, 1500)); // slow down guessing
      return json({ error: "incorrect pin" }, 401);
    }

    const nums = ["k24", "k22", "k18"].map((k) => Math.round(Number(b[k]) * 100) / 100);
    if (nums.some((n) => !(n > 0 && n < 100000))) return json({ error: "invalid values" }, 400);

    const updated = new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" });
    const data = { updated, k24: nums[0], k22: nums[1], k18: nums[2] };
    await store.setJSON("prices", data);
    return json(data);
  }

  return json({ error: "method not allowed" }, 405);
};

export const config = { path: "/api/prices" };
