import { redirect } from "next/navigation";
import { getAllOrdersData } from "@/data/main/loaders";
import { getUserMeLoader } from "@/data/main/services/getUserMeLoader";

import OrderStatusCards from "@/components/layout/main/account/orderStatusCards/OrderStatusCards";
import OrderList from "@/components/layout/main/account/orderList/OrderList";

export default async function OrderHistoryPage() {
    const user = await getUserMeLoader();
    const ordersData = await getAllOrdersData();

    if (!user.ok) {
        redirect("/signIn");
    }

    return (
        <main className="flex w-full min-w-0 flex-col gap-7">
            <header className="border-b border-gray-200 pb-5">
                <h1 className="text-xl font-semibold tracking-[-0.02em] text-gray-950 sm:text-2xl">
                    Order History
                </h1>
                <p className="mt-1 text-sm text-gray-500">
                    Track your orders and inspect purchased items.
                </p>
            </header>
            {ordersData && ordersData.data.length ? (
                <OrderStatusCards ordersData={ordersData.data} />
            ) : null}
            <OrderList />
        </main>
    );
}
