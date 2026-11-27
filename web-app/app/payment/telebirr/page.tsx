"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "../../../lib/supabase";

function TelebirrCheckoutInner() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const orderId = searchParams.get("orderId") || "";
  const refCode = searchParams.get("ref") || "";
  const amount = searchParams.get("amount") || "0";
  const customer = searchParams.get("customer") || "ደንበኛ";
  const phone = searchParams.get("phone") || "";

  const [pin, setPin] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderId) {
      setStatusMsg({ type: "error", text: "የትዕዛዝ መለያ አልተገኘም።" });
      return;
    }

    setSubmitting(true);
    setStatusMsg(null);

    const { error } = await supabase
      .from("orders")
      .update({
        payment_method: "telebirr",
        payment_status: "paid",
        payment_ref: refCode || `TB-${Date.now()}`,
        status: "preparing",
      })
      .eq("id", orderId);

    setSubmitting(false);

    if (error) {
      setStatusMsg({
        type: "error",
        text: `ክፍያ ማረጋገጥ አልተቻለም፦ ${error.message}`,
      });
      return;
    }

    setStatusMsg({
      type: "success",
      text: "የTelebirr ክፍያ ተሳክቷል! ወደ ምናሌው በመመለስ ላይ...",
    });

    setTimeout(() => {
      router.push("/");
    }, 1400);
  };

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-5">
        <div className="border-b border-neutral-800 pb-4">
          <span className="text-xs font-semibold px-2.5 py-1 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
            telebirr
          </span>
          <h1 className="text-2xl font-bold mt-2">በTelebirr ይክፈሉ</h1>
          <p className="text-xs text-neutral-400 mt-1">
            Order #{orderId ? orderId.slice(0, 8) : "-"} • {refCode || "-"}
          </p>
        </div>

        <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-4 space-y-1.5 text-sm">
          <div className="flex justify-between">
            <span className="text-neutral-400">ደንበኛ፦</span>
            <span>{customer}</span>
          </div>
          {phone && (
            <div className="flex justify-between">
              <span className="text-neutral-400">ስልክ፦</span>
              <span>{phone}</span>
            </div>
          )}
          <div className="flex justify-between pt-2 border-t border-neutral-800 text-base">
            <span className="font-semibold">ድምር፦</span>
            <span className="font-bold text-emerald-400">
              {Number(amount).toFixed(2)} ETB
            </span>
          </div>
        </div>

        {statusMsg && (
          <div
            className={`p-3.5 rounded-xl border text-sm ${
              statusMsg.type === "success"
                ? "bg-emerald-950/60 border-emerald-700 text-emerald-200"
                : "bg-red-950/60 border-red-700 text-red-200"
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        <form onSubmit={handlePay} className="space-y-4">
          <div>
            <label className="block text-xs text-neutral-400 mb-1">
              Telebirr PIN (ለሙከራ ማንኛውንም 4 አሃዝ ያስገቡ)
            </label>
            <input
              type="password"
              maxLength={6}
              required
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="••••"
              className="w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm tracking-widest focus:outline-none focus:border-sky-400"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-neutral-950 font-semibold text-sm transition cursor-pointer"
          >
            {submitting
              ? "በማረጋገጥ ላይ..."
              : `${Number(amount).toFixed(2)} ETB ክፈል`}
          </button>
        </form>

        <div className="text-center">
          <Link
            href="/"
            className="text-xs text-neutral-400 hover:text-neutral-200 underline"
          >
            ወደ ምናሌ ገጽ ተመለስ
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function TelebirrPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-neutral-950 text-neutral-400 flex items-center justify-center p-6 text-sm">
          በመጫን ላይ...
        </main>
      }
    >
      <TelebirrCheckoutInner />
    </Suspense>
  );
}