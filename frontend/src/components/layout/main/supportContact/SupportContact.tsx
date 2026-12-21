"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { LuCheck, LuCopy, LuMail, LuX } from "react-icons/lu";

export default function SupportContact() {
    const [open, setOpen] = useState(false);
    const [copied, setCopied] = useState(false);
    const pathname = usePathname();

    if (pathname?.startsWith("/admin")) {
        return null;
    }

    const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || "";

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(supportEmail);

            setCopied(true);

            setTimeout(() => setCopied(false), 2000);
        } catch {
            setCopied(false);
        }
    };

    return (
        <div className="fixed bottom-4 left-4 z-40">
            {open && (
                <div className="mb-3 w-72 rounded-xl border border-gray-200 bg-white p-4 shadow-lg">
                    <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-gray-900">
                            Contact Support
                        </span>
                        <button
                            type="button"
                            aria-label="Close support panel"
                            onClick={() => setOpen(false)}
                            className="rounded-md p-1 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900"
                        >
                            <LuX size={16} />
                        </button>
                    </div>
                    <p className="mt-2 text-xs text-gray-500">
                        Have a question? Reach us by email:
                    </p>
                    <p className="mt-1 break-all text-sm font-medium text-gray-900">
                        {supportEmail}
                    </p>
                    <div className="mt-3 flex gap-2">
                        <a
                            href={`mailto:${supportEmail}`}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-black px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-gray-800"
                        >
                            <LuMail size={14} />
                            Send Email
                        </a>
                        <button
                            type="button"
                            onClick={handleCopy}
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50"
                        >
                            {copied ? (
                                <>
                                    <LuCheck size={14} />
                                    Copied
                                </>
                            ) : (
                                <>
                                    <LuCopy size={14} />
                                    Copy
                                </>
                            )}
                        </button>
                    </div>
                </div>
            )}
            <button
                type="button"
                aria-expanded={open}
                aria-label="Contact support"
                onClick={() => setOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-black px-4 py-2.5 text-sm font-medium text-white shadow-md transition-colors hover:bg-gray-800"
            >
                <LuMail size={16} />
                <span>Support</span>
            </button>
        </div>
    );
}
