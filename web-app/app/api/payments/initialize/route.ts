import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { orderId, amount, customerName, phone, method } = body;

    if (!orderId || !amount || Number(amount) <= 0) {
      return NextResponse.json(
        { error: "ትክክለኛ ትዕዛዝ እና የክፍያ መጠን ያስፈልጋል።" },
        { status: 400 }
      );
    }

    const txRef = `FOOD-${orderId}-${Date.now()}`;
    const origin = req.nextUrl.origin;

    if (method === "chapa") {
      const chapaKey = process.env.CHAPA_SECRET_KEY?.trim();

      if (chapaKey) {
        const nameParts = String(customerName || "Customer").trim().split(/\s+/);
        const firstName = nameParts[0] || "Customer";
        const lastName = nameParts.slice(1).join(" ") || "User";
        const cleanPhone = String(phone || "0900000000").replace(/\D/g, "") || "0900000000";
        const syntheticEmail = `${cleanPhone}@foodmvp.local`;

        const chapaRes = await fetch(
          "https://api.chapa.co/v1/transaction/initialize",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${chapaKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              amount: String(Number(amount).toFixed(2)),
              currency: "ETB",
              email: syntheticEmail,
              first_name: firstName,
              last_name: lastName,
              phone_number: cleanPhone,
              tx_ref: txRef,
              callback_url: `${origin}/api/payments/callback?method=chapa&tx_ref=${txRef}`,
              return_url: `${origin}/?payment=success&method=chapa&orderId=${encodeURIComponent(
                String(orderId)
              )}&amount=${amount}&tx_ref=${txRef}`,
              customization: {
                title: "Food Ordering MVP",
                description: `Order #${String(orderId).slice(0, 8)}`,
              },
            }),
          }
        );

        const chapaData = await chapaRes.json();
        if (chapaRes.ok && chapaData?.data?.checkout_url) {
          return NextResponse.json({
            checkoutUrl: chapaData.data.checkout_url,
            txRef,
          });
        }

        return NextResponse.json(
          {
            error:
              chapaData?.message ||
              (typeof chapaData?.data === "string" ? chapaData.data : null) ||
              "Chapa ክፍያ መጀመር አልተቻለም።",
          },
          { status: 400 }
        );
      }

      return NextResponse.json({
        checkoutUrl: `${origin}/?payment=simulated&method=chapa&orderId=${encodeURIComponent(
          String(orderId)
        )}&amount=${amount}&tx_ref=${txRef}`,
        txRef,
      });
    }

    if (method === "telebirr") {
      return NextResponse.json({
        checkoutUrl: `${origin}/?payment=simulated&method=telebirr&orderId=${encodeURIComponent(
          String(orderId)
        )}&amount=${amount}&phone=${encodeURIComponent(
          String(phone || "")
        )}&tx_ref=${txRef}`,
        txRef,
      });
    }

    return NextResponse.json(
      { error: "ያልተደገፈ የክፍያ ዘዴ ተመርጧል።" },
      { status: 400 }
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "የአገልጋይ ስህተት ተፈጥሯል";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}