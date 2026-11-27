"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type MenuItem = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  category: string | null;
  is_available: boolean;
};

type CartItem = {
  item: MenuItem;
  quantity: number;
};

type PaymentMethod = "chapa" | "telebirr";

type OrderSummary = {
  orderId: string;
  customerName: string;
  phone: string;
  address: string;
  method: PaymentMethod;
  txRef?: string;
  total: number;
  status: string;
  createdAt: string;
  items: {
    name: string;
    quantity: number;
    price: number;
  }[];
};

const FALLBACK_MENU: MenuItem[] = [
  {
    id: "1",
    name: "ድሮ ወጥ",
    description: "ባህላዊ የድሮ ወጥ ከእንጀራ ጋር",
    price: 350,
    category: "ባህላዊ",
    is_available: true,
  },
  {
    id: "2",
    name: "ጥብስ",
    description: "የበሬ ጥብስ ከስልስ እና ቅመም ጋር",
    price: 420,
    category: "ዋና ምግብ",
    is_available: true,
  },
  {
    id: "3",
    name: "ክትፎ",
    description: "ትኩስ ክትፎ ከአይብ እና ጎመን ጋር",
    price: 480,
    category: "ልዩ",
    is_available: true,
  },
];

export default function HomePage() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("chapa");

  const [paymentBanner, setPaymentBanner] = useState<{
    type: "success" | "simulated" | "error";
    text: string;
  } | null>(null);

  const [recentOrders, setRecentOrders] = useState<OrderSummary[]>([]);

  useEffect(() => {
    const fetchMenu = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from("menu_items")
          .select("*")
          .eq("is_available", true)
          .order("name", { ascending: true });

        if (error || !data || data.length === 0) {
          setMenuItems(FALLBACK_MENU);
          setMessage(null);
        } else {
          setMenuItems(data);
          setMessage(null);
        }
      } catch {
        setMenuItems(FALLBACK_MENU);
        setMessage(null);
      } finally {
        setLoading(false);
      }
    };

    fetchMenu();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    const payment = params.get("payment");
    const method = params.get("method")?.toUpperCase() || "PAYMENT";
    const orderId = params.get("orderId");
    const amount = params.get("amount");
    const txRef = params.get("tx_ref");

    if (!payment) return;

    if (payment === "simulated") {
      setPaymentBanner({
        type: "simulated",
        text: `የሙከራ ክፍያ (Simulated) ተጀምሯል — ዘዴ: ${method}${
          amount ? ` | መጠን: ${Number(amount).toFixed(2)} ETB` : ""
        }${orderId ? ` | ትዕዛዝ: ${orderId}` : ""}${
          txRef ? ` | Ref: ${txRef}` : ""
        }`,
      });
    } else if (payment === "success") {
      setPaymentBanner({
        type: "success",
        text: `ክፍያዎ በተሳካ ሁኔታ ተጠናቋል (${method})${
          txRef ? ` — Ref: ${txRef}` : ""
        }።`,
      });
    } else if (payment === "failed" || payment === "cancel") {
      setPaymentBanner({
        type: "error",
        text: `ክፍያው አልተጠናቀቀም ወይም ተሰርዟል (${method})። እባክዎ እንደገና ይሞክሩ።`,
      });
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const saved = localStorage.getItem("food_mvp_recent_orders");
      let parsed: OrderSummary[] = saved ? JSON.parse(saved) : [];

      const params = new URLSearchParams(window.location.search);
      const payment = params.get("payment");
      const orderId = params.get("orderId");
      const txRef = params.get("tx_ref");
      const methodParam = params.get("method");

      if (orderId && parsed.length > 0) {
        parsed = parsed.map((ord) => {
          if (ord.orderId !== orderId) return ord;
          return {
            ...ord,
            txRef: txRef || ord.txRef,
            method:
              methodParam === "telebirr" || methodParam === "chapa"
                ? methodParam
                : ord.method,
            status:
              payment === "success"
                ? "ክፍያ ተጠናቋል (Paid)"
                : payment === "simulated"
                ? "የሙከራ ክፍያ ተጀምሯል (Simulated)"
                : ord.status,
          };
        });
        localStorage.setItem("food_mvp_recent_orders", JSON.stringify(parsed));
      }

      setRecentOrders(parsed);
    } catch {
      // ignore storage errors
    }
  }, []);

  const addToCart = (item: MenuItem) => {
    setMessage(null);
    setCart((prev) => {
      const existing = prev.find((c) => c.item.id === item.id);
      if (existing) {
        return prev.map((c) =>
          c.item.id === item.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { item, quantity: 1 }];
    });
  };

  const updateQty = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.item.id === itemId ? { ...c, quantity: c.quantity + delta } : c
        )
        .filter((c) => c.quantity > 0)
    );
  };

  const totalAmount = cart.reduce(
    (sum, c) => sum + Number(c.item.price) * c.quantity,
    0
  );

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      setMessage("እባክዎ መጀመሪያ ምግብ ወደ ቅርጫት ይጨምሩ።");
      return;
    }

    setSubmitting(true);
    setMessage(null);

    let orderId = `local-${Date.now()}`;

    try {
      const { data: orderData, error: orderError } = await supabase
        .from("orders")
        .insert({
          customer_name: customerName,
          customer_phone: customerPhone,
          delivery_address: deliveryAddress,
          status: "pending",
          total_amount: totalAmount,
          payment_method: paymentMethod,
          payment_status: "unpaid",
        })
        .select()
        .single();

      if (!orderError && orderData?.id) {
        orderId = orderData.id;

        const orderItemsPayload = cart.map((c) => ({
          order_id: orderData.id,
          menu_item_id: c.item.id,
          quantity: c.quantity,
          unit_price: Number(c.item.price),
        }));

        await supabase.from("order_items").insert(orderItemsPayload);
      }

      const newOrderSummary: OrderSummary = {
        orderId: String(orderId),
        customerName: customerName.trim(),
        phone: customerPhone.trim(),
        address: deliveryAddress.trim(),
        method: paymentMethod,
        total: totalAmount,
        status: "በሂደት ላይ (Pending Payment)",
        createdAt: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        items: cart.map((c) => ({
          name: c.item.name,
          quantity: c.quantity,
          price: Number(c.item.price),
        })),
      };

      const updatedOrders = [
        newOrderSummary,
        ...recentOrders.filter((o) => o.orderId !== newOrderSummary.orderId),
      ].slice(0, 5);
      setRecentOrders(updatedOrders);
      try {
        localStorage.setItem(
          "food_mvp_recent_orders",
          JSON.stringify(updatedOrders)
        );
      } catch {
        // ignore storage errors
      }

      const payRes = await fetch("/api/payments/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          amount: totalAmount,
          customerName,
          phone: customerPhone,
          deliveryAddress,
          method: paymentMethod,
        }),
      });

      const payData = await payRes.json();

      setCart([]);
      setCustomerName("");
      setCustomerPhone("");
      setDeliveryAddress("");

      if (payRes.ok && payData.checkoutUrl) {
        window.location.href = payData.checkoutUrl;
        return;
      }

      setMessage(
        `ትዕዛዝዎ ተመዝግቧል (Order ID: ${String(orderId).slice(
          0,
          8
        )})፣ ግን ክፍያ መጀመር አልተቻለም፦ ${
          payData.error || "እባክዎ የክፍያ ቅንብርን ያረጋግጡ"
        }`
      );
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : "ስህተት ተፈጥሯል";
      setMessage("ትዕዛዝ ማስገባት አልተቻለም፦ " + errorMsg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100 p-6 md:p-10">
      <div className="max-w-6xl mx-auto">
        <header className="mb-8 border-b border-neutral-800 pb-4">
          <h1 className="text-3xl font-bold tracking-tight">
            የምግብ ማዘዣ (Food Ordering MVP)
          </h1>
          <p className="text-neutral-400 mt-1">
            ምግብ ይምረጡ፣ ብዛት ያስተካክሉ እና ትዕዛዝ ያስገቡ።
          </p>
        </header>

        {message && (
          <div className="mb-6 rounded-lg border border-emerald-700/60 bg-emerald-950/50 px-4 py-3 text-sm text-emerald-200">
            {message}
          </div>
        )}

        {paymentBanner && (
          <div
            className={`mb-6 flex items-start justify-between gap-4 rounded-xl border px-4 py-3.5 text-sm ${
              paymentBanner.type === "success"
                ? "border-emerald-600/70 bg-emerald-950/60 text-emerald-100"
                : paymentBanner.type === "simulated"
                ? "border-amber-600/70 bg-amber-950/50 text-amber-100"
                : "border-rose-600/70 bg-rose-950/60 text-rose-100"
            }`}
          >
            <div>
              <p className="font-semibold">
                {paymentBanner.type === "success"
                  ? "የክፍያ ማረጋገጫ"
                  : paymentBanner.type === "simulated"
                  ? "የሙከራ ክፍያ ማረጋገጫ (Test Mode)"
                  : "የክፍያ ማሳሰቢያ"}
              </p>
              <p className="mt-0.5 text-xs sm:text-sm opacity-95">
                {paymentBanner.text}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setPaymentBanner(null)}
              className="rounded-md px-2 py-1 text-xs font-semibold hover:bg-white/10 cursor-pointer shrink-0"
              aria-label="መልዕክት ዝጋ"
            >
              ✕
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <section className="lg:col-span-2 space-y-4">
            <h2 className="text-xl font-semibold">ምናሌ (Menu)</h2>

            {loading ? (
              <p className="text-neutral-400">ምናሌ በመጫን ላይ...</p>
            ) : menuItems.length === 0 ? (
              <p className="text-neutral-400">
                ምንም የሚገኝ ምግብ የለም። በSupabase ላይ `menu_items` ይጨምሩ።
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {menuItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-neutral-800 bg-neutral-900 p-4 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-semibold text-lg">{item.name}</h3>
                        <span className="font-bold text-amber-400 shrink-0">
                          {Number(item.price).toFixed(2)} ETB
                        </span>
                      </div>
                      {item.category && (
                        <span className="inline-block text-xs text-neutral-400 mt-1">
                          {item.category}
                        </span>
                      )}
                      {item.description && (
                        <p className="text-sm text-neutral-300 mt-2">
                          {item.description}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => addToCart(item)}
                      className="mt-4 w-full rounded-lg bg-amber-500 hover:bg-amber-400 text-neutral-950 font-semibold py-2 px-4 transition cursor-pointer"
                    >
                      ወደ ቅርጫት ጨምር
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <aside className="rounded-xl border border-neutral-800 bg-neutral-900 p-5 h-fit space-y-5">
            <h2 className="text-xl font-semibold">ቅርጫት እና ትዕዛዝ</h2>

            {cart.length === 0 ? (
              <p className="text-sm text-neutral-400">ቅርጫትዎ ባዶ ነው።</p>
            ) : (
              <div className="space-y-3">
                {cart.map(({ item, quantity }) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between border-b border-neutral-800 pb-2"
                  >
                    <div>
                      <p className="font-medium text-sm">{item.name}</p>
                      <p className="text-xs text-neutral-400">
                        {(Number(item.price) * quantity).toFixed(2)} ETB
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, -1)}
                        className="w-7 h-7 rounded bg-neutral-800 hover:bg-neutral-700 cursor-pointer"
                      >
                        -
                      </button>
                      <span className="text-sm w-5 text-center">{quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, 1)}
                        className="w-7 h-7 rounded bg-neutral-800 hover:bg-neutral-700 cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}

                <div className="flex justify-between font-bold text-base pt-1">
                  <span>ጠቅላላ ድምር</span>
                  <span className="text-amber-400">
                    {totalAmount.toFixed(2)} ETB
                  </span>
                </div>
              </div>
            )}

            <form
              onSubmit={handleCheckout}
              className="space-y-3 pt-2 border-t border-neutral-800"
            >
              <div>
                <label className="block text-xs text-neutral-400 mb-1">
                  ሙሉ ስም
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="ለምሳሌ፡ አበበ በቀለ"
                  className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs text-neutral-400 mb-1">
                  ስልክ ቁጥር
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="09..."
                  className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs text-neutral-400 mb-1">
                  የማድረሻ አድራሻ
                </label>
                <input
                  type="text"
                  required
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="ሰፈር / ቀበሌ / ልዩ ስም"
                  className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs text-neutral-400 mb-1">
                  የክፍያ ዘዴ
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("chapa")}
                    className={`rounded-lg py-2 px-3 text-xs font-semibold border transition cursor-pointer ${
                      paymentMethod === "chapa"
                        ? "bg-amber-500 text-neutral-950 border-amber-400"
                        : "bg-neutral-950 text-neutral-300 border-neutral-700 hover:bg-neutral-800"
                    }`}
                  >
                    Chapa
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("telebirr")}
                    className={`rounded-lg py-2 px-3 text-xs font-semibold border transition cursor-pointer ${
                      paymentMethod === "telebirr"
                        ? "bg-sky-500 text-neutral-950 border-sky-400"
                        : "bg-neutral-950 text-neutral-300 border-neutral-700 hover:bg-neutral-800"
                    }`}
                  >
                    telebirr
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-neutral-950 font-bold py-2.5 px-4 transition cursor-pointer"
              >
                {submitting ? "በመላክ ላይ..." : "ትዕዛዝ አስገባ"}
              </button>
            </form>
          </aside>
        </div>

        {recentOrders.length > 0 && (
          <section className="mt-10 rounded-2xl border border-neutral-800 bg-neutral-900/80 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                የቅርብ ጊዜ ትዕዛዞች ማጠቃለያ (Recent Orders)
              </h2>
              <button
                type="button"
                onClick={() => {
                  setRecentOrders([]);
                  localStorage.removeItem("food_mvp_recent_orders");
                }}
                className="text-xs text-neutral-400 hover:text-white cursor-pointer"
              >
                ታሪክ አጽዳ
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {recentOrders.map((ord, idx) => (
                <div
                  key={`${ord.orderId}-${idx}`}
                  className="rounded-xl border border-neutral-800 bg-neutral-950/70 p-4 text-sm"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-neutral-800 pb-2">
                    <div>
                      <span className="font-semibold text-amber-400">
                        ትዕዛዝ: {ord.orderId}
                      </span>
                      <span className="ml-2 text-xs text-neutral-400">
                        ({ord.createdAt})
                      </span>
                    </div>
                    <span className="rounded-full bg-neutral-800 px-2.5 py-0.5 text-xs text-emerald-300">
                      {ord.status}
                    </span>
                  </div>

                  <div className="mt-2.5 space-y-1 text-xs text-neutral-300">
                    <p>
                      <strong className="text-white">ደንበኛ:</strong>{" "}
                      {ord.customerName} ({ord.phone})
                    </p>
                    <p>
                      <strong className="text-white">አድራሻ:</strong> {ord.address}
                    </p>
                    <p>
                      <strong className="text-white">የክፍያ ዘዴ:</strong>{" "}
                      {ord.method.toUpperCase()}
                      {ord.txRef ? ` | Ref: ${ord.txRef}` : ""}
                    </p>
                  </div>

                  <ul className="mt-3 space-y-1 border-t border-neutral-800/80 pt-2.5 text-xs text-neutral-200">
                    {ord.items.map((it, itemIdx) => (
                      <li
                        key={`${ord.orderId}-item-${itemIdx}`}
                        className="flex justify-between"
                      >
                        <span>
                          {it.name} × {it.quantity}
                        </span>
                        <span>{(it.price * it.quantity).toFixed(2)} ETB</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-3 flex justify-between border-t border-neutral-800 pt-2.5 font-bold text-amber-400">
                    <span>ጠቅላላ ድምር</span>
                    <span>{Number(ord.total).toFixed(2)} ETB</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}