import type { Metadata } from "next";

import Sidebar from "@/components/layout/main/account/sidebar/Sidebar";

export const metadata: Metadata = {
    title: "E-Commerce Sliwka",
    description: "",
    icons: "/icon.ico",
};

export default function AccountLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <div className="container mx-auto mb-auto w-full max-w-[1240px] px-4 py-6 sm:px-6 md:py-12 lg:px-8">
            <div className="flex flex-col gap-6 md:flex-row md:items-start md:gap-8 lg:gap-12">
                <Sidebar />
                <div className="min-w-0 flex-1 md:border-l md:border-gray-200 md:pl-8 lg:pl-12">
                    {children}
                </div>
            </div>
        </div>
    );
}
