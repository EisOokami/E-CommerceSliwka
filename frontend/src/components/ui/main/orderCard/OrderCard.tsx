"use client";

import { useState } from "react";
import Link from "next/link";
import { FiPackage } from "react-icons/fi";
import { MdOutlineCancel } from "react-icons/md";
import { LuClock, LuTruck, LuCalendar, LuTag } from "react-icons/lu";
import { IoMdCheckmarkCircleOutline } from "react-icons/io";
import { IoChevronDown, IoChevronUp } from "react-icons/io5";
import { OrderCardProps } from "./OrderCard.interfaces";

import AppImage from "../appImage/AppImage";

const getStatusIcon = (status: string) => {
    switch (status) {
        case "delivered":
            return (
                <IoMdCheckmarkCircleOutline className="text-sm text-emerald-600" />
            );
        case "shipped":
            return <LuTruck className="text-sm text-sky-600" />;
        case "processing":
            return <LuClock className="text-sm text-amber-600" />;
        case "cancelled":
            return <MdOutlineCancel className="text-sm text-red-600" />;
        default:
            return <FiPackage className="text-sm text-gray-500" />;
    }
};

const getStatusColor = (status: string) => {
    switch (status) {
        case "delivered":
            return "bg-emerald-50 text-emerald-800 border-emerald-200";
        case "shipped":
            return "bg-sky-50 text-sky-800 border-sky-200";
        case "processing":
            return "bg-amber-50 text-amber-800 border-amber-200";
        case "cancelled":
            return "bg-red-50 text-red-700 border-red-200";
        default:
            return "bg-gray-100 text-gray-700 border-gray-200";
    }
};

const formatDate = (dateString: string | Date) => {
    return new Date(dateString).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
    });
};

export default function OrderCard({ orderData }: Readonly<OrderCardProps>) {
    const [isExpanded, setIsExpanded] = useState(false);

    const itemsSubtotal = orderData.cartItems.reduce(
        (accumulator, currentValue) => {
            const price =
                currentValue.product.isDiscount &&
                currentValue.product.discountedPrice
                    ? currentValue.product.discountedPrice *
                      currentValue.quantity
                    : currentValue.product.price * currentValue.quantity;

            return accumulator + price;
        },
        0,
    );
    const discountAmount = orderData.coupon
        ? orderData.coupon.discountMinor / 100
        : 0;
    const total =
        orderData.totalMinor != null
            ? orderData.totalMinor / 100
            : Math.max(0, itemsSubtotal - discountAmount);

    const handleDropdown = () => {
        setIsExpanded(!isExpanded);
    };

    return (
        <div className="w-full overflow-hidden rounded-xl border border-gray-200 bg-white text-left shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:border-gray-300">
            <button
                type="button"
                aria-expanded={isExpanded}
                className="group/toggle w-full p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gray-950/15 sm:px-6 sm:py-5"
                onClick={handleDropdown}
            >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center sm:gap-4">
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <h3 className="break-all text-base font-semibold text-gray-950 tabular-nums">
                                Order #{orderData.orderId}
                            </h3>
                            <div
                                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${getStatusColor(
                                    orderData.deliveryStatus.toLowerCase(),
                                )}`}
                            >
                                {getStatusIcon(
                                    orderData.deliveryStatus.toLowerCase(),
                                )}
                                <span className="capitalize">
                                    {orderData.deliveryStatus}
                                </span>
                            </div>
                        </div>
                        {orderData.createdAt && (
                            <div className="mt-1.5 flex items-center gap-1.5 text-xs text-gray-500 tabular-nums sm:text-[13px]">
                                <LuCalendar className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                                <span>{formatDate(orderData.createdAt)}</span>
                            </div>
                        )}
                    </div>
                    <div className="flex items-baseline justify-between border-t border-gray-100 pt-2.5 sm:block sm:shrink-0 sm:border-0 sm:pt-0 sm:text-right">
                        <p className="text-xs text-gray-500">Total</p>
                        <p className="text-lg font-bold tracking-[-0.02em] text-gray-950 tabular-nums">
                            ${total.toFixed(2)}
                        </p>
                    </div>
                </div>
                <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gray-600 sm:text-[13px]">
                    <div className="flex items-center gap-1.5">
                        <FiPackage className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                        <span className="tabular-nums">
                            {orderData.cartItems.length} item
                            {orderData.cartItems.length > 1 ? "s" : ""}
                        </span>
                    </div>
                    {orderData.trackingNumber && (
                        <div className="break-all">
                            <span className="font-medium text-gray-900">
                                Tracking:
                            </span>{" "}
                            <span className="tabular-nums">
                                {orderData.trackingNumber}
                            </span>
                        </div>
                    )}
                    {orderData.estimatedDelivery && (
                        <div className="tabular-nums">
                            <span className="font-medium text-gray-900">
                                Est. delivery:
                            </span>{" "}
                            {formatDate(orderData.estimatedDelivery)}
                        </div>
                    )}
                    {orderData.coupon && (
                        <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 tabular-nums">
                            <LuTag className="h-3 w-3 shrink-0" />
                            <span>
                                Coupon: {orderData.coupon.code} (-$
                                {discountAmount.toFixed(2)})
                            </span>
                        </div>
                    )}
                </div>
                <div className="mt-3.5 inline-flex items-center gap-1.5 text-xs font-medium text-gray-600 transition-colors group-hover/toggle:text-gray-950 sm:text-[13px]">
                    {isExpanded ? (
                        <>
                            <IoChevronUp className="text-sm" />
                            <span>Hide details</span>
                        </>
                    ) : (
                        <>
                            <IoChevronDown className="text-sm" />
                            <span>Show details</span>
                        </>
                    )}
                </div>
            </button>
            {isExpanded && (
                <div className="border-t border-gray-200 bg-gray-50/80 p-4 sm:px-6 sm:py-5">
                    <h4 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-gray-500">
                        Order Items
                    </h4>
                    <div className="space-y-2.5">
                        {orderData.cartItems.map((cartItem) => {
                            const productSummary = (
                                <>
                                    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gray-200/80 bg-gray-50 p-1 sm:h-12 sm:w-12">
                                        <AppImage
                                            src={cartItem.product.image.url}
                                            alt={
                                                cartItem.product.image
                                                    .alternativeText ??
                                                cartItem.product.name
                                            }
                                            width={50}
                                            height={50}
                                        />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <h5 className="break-words text-sm font-medium text-gray-950 group-hover:underline">
                                            {cartItem.product.name}
                                        </h5>
                                        <p className="mt-0.5 text-xs text-gray-500 tabular-nums">
                                            Qty: {cartItem.quantity}
                                        </p>
                                    </div>
                                </>
                            );

                            return (
                                <div
                                    key={cartItem.id}
                                    className="flex items-center justify-between gap-3 rounded-lg border border-gray-200/90 bg-white p-3 sm:gap-4 sm:px-4 sm:py-3"
                                >
                                    {cartItem.product.slug ? (
                                        <Link
                                            href={`/catalog/${cartItem.product.slug}`}
                                            className="group flex min-w-0 flex-1 items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-950/15 sm:gap-4"
                                        >
                                            {productSummary}
                                        </Link>
                                    ) : (
                                        <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
                                            {productSummary}
                                        </div>
                                    )}
                                    <div className="shrink-0 text-right tabular-nums">
                                        <p className="text-sm font-semibold text-gray-950">
                                            $
                                            {cartItem.product.isDiscount &&
                                            cartItem.product.discountedPrice
                                                ? cartItem.product
                                                      .discountedPrice
                                                : cartItem.product.price}
                                        </p>
                                        <p className="text-xs text-gray-500">
                                            $
                                            {((cartItem.product.isDiscount &&
                                            cartItem.product.discountedPrice
                                                ? cartItem.product
                                                      .discountedPrice
                                                : cartItem.product.price) *
                                                cartItem.quantity
                                            ).toFixed(2)}{" "}
                                            total
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                    {orderData.coupon && (
                        <div className="mt-4 space-y-1.5 border-t border-gray-200 pt-3.5 text-xs tabular-nums sm:text-[13px]">
                            <div className="flex justify-between text-gray-600">
                                <span>Subtotal</span>
                                <span>${itemsSubtotal.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between font-medium text-emerald-700">
                                <span>
                                    Coupon ({orderData.coupon.code})
                                </span>
                                <span>-${discountAmount.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between pt-0.5 text-sm font-semibold text-gray-950">
                                <span>Total</span>
                                <span>${total.toFixed(2)}</span>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
