"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import useOrderStore from "@/stores/order";
import { getOrdersData } from "@/data/main/loaders";
import { FiPackage } from "react-icons/fi";
import { MdErrorOutline } from "react-icons/md";
import { IOrder } from "@/interfaces/interfaces";

import OrderCardSkeleton from "@/components/ui/main/orderCard/OrderCardSkeleton";
import Pagination from "@/components/ui/main/pagination/Pagination";

const OrderCard = dynamic(
    () => import("@/components/ui/main/orderCard/OrderCard"),
    {
        ssr: false,
        loading: () => <OrderCardSkeleton />,
    },
);

const limit = 8;

export default function OrderList() {
    const selectedDeliveryStatus = useOrderStore(
        (state) => state.selectedDeliveryStatus,
    );
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [ordersData, setOrdersData] = useState<IOrder[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const pathname = usePathname();
    const [error, setError] = useState("");

    useEffect(() => {
        if (pathname === "/account/order-history") {
            setCurrentPage(1);
        }
    }, [pathname]);

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedDeliveryStatus]);

    useEffect(() => {
        let active = true;

        setIsLoading(true);
        setError("");

        getOrdersData(currentPage, limit, selectedDeliveryStatus)
            .then((result) => {
                if (!active) {
                    return;
                }
                if (!result) {
                    throw new Error("Please sign in.");
                }

                setOrdersData(result.data);
                setTotalPages(result.totalPages);
            })
            .catch(() => {
                if (active) {
                    setError("Orders could not be loaded. Please reload.");
                }
            })
            .finally(() => {
                if (active) {
                    setIsLoading(false);
                }
            });

        return () => {
            active = false;
        };
    }, [currentPage, selectedDeliveryStatus]);

    return (
        <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-3.5">
                {error ? (
                    <div
                        role="alert"
                        className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50/60 px-4 py-3.5 text-sm font-medium text-red-700"
                    >
                        <MdErrorOutline className="h-[18px] w-[18px] shrink-0 text-red-600" />
                        <p>{error}</p>
                    </div>
                ) : isLoading ? (
                    [...Array(8)].map((_, i) => <OrderCardSkeleton key={i} />)
                ) : !ordersData.length ? (
                    <div className="flex w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-gray-300 bg-gray-50/60 px-6 py-12 text-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-gray-500">
                            <FiPackage className="h-5 w-5" />
                        </div>
                        <h2 className="text-base font-semibold text-gray-950">
                            No orders found
                        </h2>
                    </div>
                ) : (
                    ordersData.map((orderData) => (
                        <OrderCard key={orderData.id} orderData={orderData} />
                    ))
                )}
            </div>
            <div className="pt-2">
                <Pagination
                    currentPage={currentPage}
                    setCurrentPage={setCurrentPage}
                    totalPages={totalPages}
                />
            </div>
        </div>
    );
}
