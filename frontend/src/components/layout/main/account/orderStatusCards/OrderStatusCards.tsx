"use client";

import useOrderStore from "@/stores/order";
import { FiPackage } from "react-icons/fi";
import { MdOutlineCancel } from "react-icons/md";
import { LuClock, LuTruck } from "react-icons/lu";
import { IoMdCheckmarkCircleOutline } from "react-icons/io";
import { DeliveryStatus } from "@/types/types";
import {
    IStatusConfig,
    OrderStatusCardsProps,
} from "./OrderStatusCards.interfaces";

const statusConfig: IStatusConfig[] = [
    {
        key: "Delivered",
        label: "Delivered",
        icon: (
            <IoMdCheckmarkCircleOutline className="text-lg text-emerald-600" />
        ),
        textColor: "text-gray-950",
    },
    {
        key: "Shipped",
        label: "Shipped",
        icon: <LuTruck className="text-lg text-sky-600" />,
        textColor: "text-gray-950",
    },
    {
        key: "Processing",
        label: "Processing",
        icon: <LuClock className="text-lg text-amber-600" />,
        textColor: "text-gray-950",
    },
    {
        key: "Cancelled",
        label: "Cancelled",
        icon: <MdOutlineCancel className="text-lg text-red-600" />,
        textColor: "text-gray-950",
    },
];

export default function OrderStatusCards({
    ordersData,
}: Readonly<OrderStatusCardsProps>) {
    const selectedDeliveryStatus = useOrderStore(
        (state) => state.selectedDeliveryStatus,
    );
    const setSelectedDeliveryStatus = useOrderStore(
        (state) => state.setSelectedDeliveryStatus,
    );

    const countByStatus = ordersData.reduce<Record<string, number>>(
        (acc, order) => {
            acc[order.deliveryStatus] = (acc[order.deliveryStatus] || 0) + 1;
            return acc;
        },
        {},
    );

    const handleChangeDeliveryStatus = (status: DeliveryStatus | "All") => {
        setSelectedDeliveryStatus(status);
    };

    const isAllActive = selectedDeliveryStatus === "All";

    return (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            <button
                type="button"
                aria-pressed={isAllActive}
                className={`rounded-xl border p-3.5 text-left shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-950/15 sm:p-4 ${
                    isAllActive
                        ? "border-gray-950 bg-gray-50/80 ring-1 ring-gray-950"
                        : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50/50"
                }`}
                onClick={() => handleChangeDeliveryStatus("All")}
            >
                <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                        <p
                            className={`text-xs font-medium ${
                                isAllActive ? "text-gray-950" : "text-gray-500"
                            }`}
                        >
                            Total Orders
                        </p>
                        <p className="mt-0.5 text-xl font-bold tracking-[-0.02em] text-gray-950 tabular-nums sm:text-2xl">
                            {ordersData.length}
                        </p>
                    </div>
                    <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                            isAllActive ? "bg-gray-100" : "bg-gray-50"
                        }`}
                    >
                        <FiPackage className="text-lg text-gray-950" />
                    </div>
                </div>
            </button>
            {statusConfig.map(({ key, label, icon, textColor }, index) => {
                const isActive = selectedDeliveryStatus === label;
                const isLast = index === statusConfig.length - 1;

                return (
                    <button
                        key={key}
                        type="button"
                        aria-pressed={isActive}
                        className={`rounded-xl border p-3.5 text-left shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-950/15 sm:p-4 ${
                            isLast ? "col-span-2 sm:col-span-1" : ""
                        } ${
                            isActive
                                ? "border-gray-950 bg-gray-50/80 ring-1 ring-gray-950"
                                : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50/50"
                        }`}
                        onClick={() => handleChangeDeliveryStatus(label)}
                    >
                        <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                                <p
                                    className={`text-xs font-medium ${
                                        isActive
                                            ? "text-gray-950"
                                            : "text-gray-500"
                                    }`}
                                >
                                    {label}
                                </p>
                                <p
                                    className={`mt-0.5 text-xl font-bold tracking-[-0.02em] tabular-nums sm:text-2xl ${textColor}`}
                                >
                                    {countByStatus[key] || 0}
                                </p>
                            </div>
                            <div
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                                    isActive ? "bg-gray-100" : "bg-gray-50"
                                }`}
                            >
                                {icon}
                            </div>
                        </div>
                    </button>
                );
            })}
        </div>
    );
}
