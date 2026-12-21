"use client";

import { memo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LuClock } from "react-icons/lu";
import { IoPersonOutline } from "react-icons/io5";

const initialSidebarItems = [
    {
        icon: IoPersonOutline,
        name: "Account Details",
        url: "/account/account-details",
    },
    {
        icon: LuClock,
        name: "Order History",
        url: "/account/order-history",
    },
];

const Sidebar = memo(function Sidebar() {
    const currentPath = usePathname();

    return (
        <nav
            aria-label="Account navigation"
            className="w-full shrink-0 md:w-56 lg:w-60"
        >
            <p className="hidden px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-gray-400 md:block">
                Account
            </p>
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-gray-200 bg-gray-50 p-1 md:flex md:flex-col md:gap-1 md:rounded-none md:border-0 md:bg-transparent md:p-0">
                {initialSidebarItems.map((item, i) => {
                    const isActive = currentPath === item.url;

                    return (
                        <Link
                            key={i}
                            href={item.url}
                            aria-current={isActive ? "page" : undefined}
                            className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors sm:text-sm md:justify-start md:gap-2.5 ${
                                isActive
                                    ? "bg-white text-gray-950 shadow-[0_1px_2px_rgba(16,24,40,0.06)] ring-1 ring-gray-200/80 md:bg-gray-100 md:shadow-none md:ring-0"
                                    : "text-gray-600 hover:text-gray-950 md:hover:bg-gray-50"
                            }`}
                        >
                            <item.icon
                                className={`shrink-0 text-base md:text-[18px] ${
                                    isActive ? "text-gray-950" : "text-gray-400"
                                }`}
                            />
                            <span>{item.name}</span>
                        </Link>
                    );
                })}
            </div>
        </nav>
    );
});

export default Sidebar;
