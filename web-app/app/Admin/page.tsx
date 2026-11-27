"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type OrderStatus = "pending" | "preparing" | "delivered" | "cancelled";

interface OrderItemRow {
  id: string;
  order_id: string;
  menu_item_id: string;
  quantity: number;
  unit_price?: number;
  menu_items?: {
    name: string;
    price?: number;
  } | null;
}

interface OrderRow {
  id: string;
  customer_name: string | null;
  customer_phone?: string | null;
  phone?: string | null;
  address?: string | null;
  delivery_address?: string | null;
  total_amount: number | null;
  status: string | null;
  created_at?: string | null;
}

interface MenuItemRow {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  price: number;
  is_available: boolean | null;
}

export default function AdminDashboardPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [orderItemsByOrder, setOrderItemsByOrder] = useState<
    Record<string, OrderItemRow[]>
  >({});
  const [menuItems, setMenuItems] = useState<MenuItemRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | OrderStatus>("all");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Add new menu item form state
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("Traditional");
  const [newPrice, setNewPrice] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [savingMenu, setSavingMenu] = useState(false);

const loadDashboardData = useCallback(async () => {
    setLoading(true);
    setBanner(null);

    const errors: string[] = [];

    try {
      const [ordersRes, itemsRes, menuRes] = await Promise.all([
        supabase
          .from("orders")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase.from("order_items").select("*, menu_items(name, price)"),
        supabase.from("menu_items").select("*").order("name", { ascending: true }),
      ]);

      if (ordersRes.error) {
        errors.push(`orders: ${ordersRes.error.message}`);
        setOrders([]);
      } else {
        setOrders((ordersRes.data as OrderRow[]) || []);
      }

      if (itemsRes.error) {
        errors.push(`order_items: ${itemsRes.error.message}`);
        setOrderItemsByOrder({});
      } else {
        const grouped: Record<string, OrderItemRow[]> = {};
        for (const row of (itemsRes.data as OrderItemRow[]) || []) {
          if (!grouped[row.order_id]) grouped[row.order_id] = [];
          grouped[row.order_id].push(row);
        }
        setOrderItemsByOrder(grouped);
      }

      if (menuRes.error) {
        errors.push(`menu_items: ${menuRes.error.message}`);
        setMenuItems([]);
      } else {
        setMenuItems((menuRes.data as MenuItemRow[]) || []);
      }

      if (errors.length > 0) {
        setBanner({
          type: "error",
          text: `ዳሽቦርድ መጫን አልተቻለም፦ ${errors.join(" | ")}`,
        });
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err !== null && "message" in err
          ? String((err as { message?: unknown }).message)
          : "ያልታወቀ ስህተት ተፈጥሯል።";
      setBanner({
        type: "error",
        text: `ዳሽቦርድ መጫን አልተቻለም፦ ${msg}`,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingId(orderId);
    setBanner(null);

    const { error } = await supabase
      .from("orders")
      .update({ status: nextStatus })
      .eq("id", orderId);

    setUpdatingId(null);

    if (error) {
      setBanner({
        type: "error",
        text: `ሁኔታ ማዘመን አልተቻለም፦ ${error.message}`,
      });
      return;
    }

    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
    );
    setBanner({
      type: "success",
      text: `የትዕዛዝ (#${orderId.slice(0, 8)}) ሁኔታ ወደ "${nextStatus}" ተቀይሯል።`,
    });
  };

  const handleAddMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(newPrice);
    if (!newName.trim() || Number.isNaN(numericPrice) || numericPrice <= 0) {
      setBanner({
        type: "error",
        text: "እባክህ የምግቡን ስም እና ትክክለኛ ዋጋ አስገባ።",
      });
      return;
    }

    setSavingMenu(true);
    setBanner(null);

    const { data, error } = await supabase
      .from("menu_items")
      .insert({
        name: newName.trim(),
        category: newCategory.trim() || "General",
        price: numericPrice,
        description: newDescription.trim() || null,
        is_available: true,
      })
      .select()
      .single();

    setSavingMenu(false);

    if (error) {
      setBanner({
        type: "error",
        text: `ምናሌ ማከል አልተቻለም፦ ${error.message}`,
      });
      return;
    }

    if (data) {
      setMenuItems((prev) =>
        [...prev, data as MenuItemRow].sort((a, b) =>
          a.name.localeCompare(b.name)
        )
      );
    }

    setNewName("");
    setNewPrice("");
    setNewDescription("");
    setBanner({
      type: "success",
      text: "አዲስ ምግብ ወደ ምናሌው ተጨምሯል።",
    });
  };

  const handleToggleAvailability = async (item: MenuItemRow) => {
    const nextAvail = !(item.is_available ?? true);
    const { error } = await supabase
      .from("menu_items")
      .update({ is_available: nextAvail })
      .eq("id", item.id);

    if (error) {
      setBanner({
        type: "error",
        text: `የምግብ ሁኔታ መቀየር አልተቻለም፦ ${error.message}`,
      });
      return;
    }

    setMenuItems((prev) =>
      prev.map((m) => (m.id === item.id ? { ...m, is_available: nextAvail } : m))
    );
  };

  const filteredOrders =
    statusFilter === "all"
      ? orders
      : orders.filter((o) => (o.status || "pending") === statusFilter);

  const totalRevenue = orders
    .filter((o) => (o.status || "pending") !== "cancelled")
    .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

  const pendingCount = orders.filter(
    (o) => (o.status || "pending") === "pending"
  ).length;

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100 p-6 md:p-10">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-neutral-800 pb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              የአስተዳዳሪ ዳሽቦርድ (Admin Dashboard)
            </h1>
            <p className="text-neutral-400 text-sm mt-1">
              የደንበኞችን ትዕዛዞች ይከታተሉ፣ ሁኔታ ይቀይሩ እና ምናሌ ያስተዳድሩ።
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={loadDashboardData}
              className="px-4 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-sm font-medium transition cursor-pointer"
            >
              አድስ (Refresh)
            </button>
            <Link
              href="/"
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-neutral-950 text-sm font-semibold transition"
            >
              ወደ ምናሌ ገጽ
            </Link>
          </div>
        </div>

        {/* Status / Error Banner */}
        {banner && (
          <div
            className={`p-4 rounded-xl border text-sm ${
              banner.type === "success"
                ? "bg-emerald-950/60 border-emerald-700 text-emerald-200"
                : "bg-red-950/60 border-red-700 text-red-200"
            }`}
          >
            {banner.text}
          </div>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5">
            <p className="text-xs text-neutral-400">ጠቅላላ ትዕዛዞች</p>
            <p className="text-2xl font-bold mt-1">{orders.length}</p>
          </div>
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5">
            <p className="text-xs text-neutral-400">በመጠባበቅ ላይ (Pending)</p>
            <p className="text-2xl font-bold text-amber-400 mt-1">
              {pendingCount}
            </p>
          </div>
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5">
            <p className="text-xs text-neutral-400">ጠቅላላ ገቢ (ETB)</p>
            <p className="text-2xl font-bold text-emerald-400 mt-1">
              {totalRevenue.toFixed(2)} ETB
            </p>
          </div>
        </div>

        {/* Orders Section */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">የገቡ ትዕዛዞች (Orders)</h2>
            <div className="flex flex-wrap gap-2">
              {(
                ["all", "pending", "preparing", "delivered", "cancelled"] as const
              ).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition cursor-pointer ${
                    statusFilter === tab
                      ? tab === "cancelled"
                        ? "bg-red-500 text-white font-semibold"
                        : "bg-amber-500 text-neutral-950 font-semibold"
                      : "bg-neutral-900 text-neutral-300 border border-neutral-800 hover:bg-neutral-800"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <p className="text-neutral-400 text-sm">ትዕዛዞች በመጫን ላይ...</p>
          ) : filteredOrders.length === 0 ? (
            <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 text-neutral-400 text-sm">
              በዚህ ማጣሪያ የታየ ትዕዛዝ የለም።
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order) => {
                const currentStatus = (order.status ||
                  "pending") as OrderStatus;
                const phone = order.customer_phone || order.phone || "-";
                const address =
                  order.address || order.delivery_address || "-";
                const items = orderItemsByOrder[order.id] || [];

                return (
                  <div
                    key={order.id}
                    className={`bg-neutral-900 border rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 ${
                      currentStatus === "cancelled"
                        ? "border-red-900/70 opacity-80"
                        : "border-neutral-800"
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-mono text-xs bg-neutral-800 px-2.5 py-1 rounded-md text-amber-300">
                          #{order.id.slice(0, 8)}
                        </span>
                        <span className="font-semibold text-base">
                          {order.customer_name || "ደንበኛ"}
                        </span>
                        <span className="text-xs text-neutral-400">
                          📞 {phone} • 📍 {address}
                        </span>
                      </div>

                      <div className="text-sm text-neutral-300">
                        {items.length > 0 ? (
                          <ul className="list-disc list-inside space-y-0.5">
                            {items.map((it) => (
                              <li key={it.id}>
                                {it.menu_items?.name || "ምግብ"} × {it.quantity}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-xs text-neutral-500">
                            የምግብ ዝርዝር አልተገኘም
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                      <div className="text-right">
                        <p className="text-xs text-neutral-400">ድምር</p>
                        <p
                          className={`font-bold ${
                            currentStatus === "cancelled"
                              ? "text-red-400 line-through"
                              : "text-emerald-400"
                          }`}
                        >
                          {Number(order.total_amount || 0).toFixed(2)} ETB
                        </p>
                      </div>

                      <select
                        aria-label="Order status"
                        value={currentStatus}
                        disabled={updatingId === order.id}
                        onChange={(e) =>
                          handleStatusChange(
                            order.id,
                            e.target.value as OrderStatus
                          )
                        }
                        className="bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-amber-400"
                      >
                        <option value="pending">pending</option>
                        <option value="preparing">preparing</option>
                        <option value="delivered">delivered</option>
                        <option value="cancelled">cancelled</option>
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Menu Management Section */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-4 border-t border-neutral-800">
          {/* Add Menu Form */}
          <form
            onSubmit={handleAddMenuItem}
            className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4 h-fit"
          >
            <h2 className="text-lg font-semibold">አዲስ ምግብ ጨምር</h2>

            <div>
              <label className="block text-xs text-neutral-400 mb-1">
                የምግብ ስም
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="ለምሳሌ፡ Kitfo"
                className="w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-neutral-400 mb-1">
                  ምድብ (Category)
                </label>
                <input
                  type="text"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-xs text-neutral-400 mb-1">
                  ዋጋ (ETB)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  placeholder="450"
                  className="w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-neutral-400 mb-1">
                መግለጫ (አማራጭ)
              </label>
              <textarea
                rows={2}
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="አጭር የምግብ መግለጫ..."
                className="w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
              />
            </div>

            <button
              type="submit"
              disabled={savingMenu}
              className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-neutral-950 font-semibold text-sm transition cursor-pointer"
            >
              {savingMenu ? "በማስቀመጥ ላይ..." : "ምናሌ ጨምር"}
            </button>
          </form>

          {/* Existing Menu Items */}
          <div className="lg:col-span-2 bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-3">
            <h2 className="text-lg font-semibold">
              የምናሌ ዝርዝር ({menuItems.length})
            </h2>
            <div className="divide-y divide-neutral-800">
              {menuItems.map((item) => {
                const avail = item.is_available ?? true;
                return (
                  <div
                    key={item.id}
                    className="py-3 flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="font-medium">
                        {item.name}{" "}
                        <span className="text-xs text-neutral-400">
                          ({item.category || "General"})
                        </span>
                      </p>
                      <p className="text-sm text-amber-400 font-semibold">
                        {Number(item.price).toFixed(2)} ETB
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleAvailability(item)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                        avail
                          ? "bg-emerald-950 text-emerald-300 border border-emerald-700"
                          : "bg-neutral-800 text-neutral-400 border border-neutral-700"
                      }`}
                    >
                      {avail ? "ይገኛል (Available)" : "አልቋል (Unavailable)"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}