"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { cancelCheckoutAction } from "@/data/main/actions/cartActions";
import { getUserMeLoader } from "@/data/main/services/getUserMeLoader";
import useGlobalStore from "@/stores/global";
import { MdOutlineCancel } from "react-icons/md";

import Button from "@/components/ui/main/button/Button";

function CancelContent() {
    const [isUser, setIsUser] = useState<boolean | null>(null);
    const router = useRouter();
    const searchParams = useSearchParams();
    const sessionId = searchParams.get("session_id");
    const [isConfirm, setIsConfirm] = useState<boolean>(false);
    const isRefreshedPage = useGlobalStore((state) => state.isRefreshedPage);
    const setIsRefreshedPage = useGlobalStore(
        (state) => state.setIsRefreshedPage,
    );
    const cancellation = useRef<Promise<{ isCancelled: boolean }> | null>(null);

    useEffect(() => {
        (async () => {
            const userData = await getUserMeLoader();

            setIsUser(userData.ok);
        })();
    }, []);

    useEffect(() => {
        if (isUser === false) {
            router.push("/");
        }
    }, [isUser, router]);

    useEffect(() => {
        if (isUser !== true) {
            return;
        }

        let active = true;

        (async () => {
            if (sessionId) {
                try {
                    cancellation.current ??= cancelCheckoutAction(sessionId);
                    await cancellation.current;
                } catch (error) {
                    console.error("Failed to cancel checkout session:", error);
                }
            }

            if (!isRefreshedPage) {
                setIsRefreshedPage(true);
                router.refresh();
            }

            if (active) {
                setIsConfirm(true);
            }
        })();

        return () => {
            active = false;
        };
    }, [isUser, sessionId, isRefreshedPage, router, setIsRefreshedPage]);

    if (!isConfirm || isUser === null) {
        return (
            <main>
                <div className="grid place-content-center h-svh">
                    <div className="animate-spin h-12 w-12 border-t-4 border-pink-600 rounded-full" />
                </div>
            </main>
        );
    }

    return (
        <main className="grid place-content-center container mx-auto mb-auto px-3 py-10 md:px-5">
            <section className="grid place-content-center justify-items-center gap-5 max-w-[500px] py-20">
                <div className="w-min p-5 bg-red-400 rounded-full shadow-md">
                    <MdOutlineCancel className="text-7xl text-white" />
                </div>
                <h1 className="text-4xl font-bold text-gray-800">
                    Order Cancelled
                </h1>
                <p className="text-lg text-center text-gray-600">
                    Your order has been cancelled successfully. No charges have
                    been made to your account. Feel free to continue shopping
                    when you&apos;re ready.
                </p>
                <div className="flex gap-5">
                    <Button href="/cart" text="View Cart" theme="dark" isLink />
                    <Button
                        href="/"
                        text="Go Home"
                        theme="dark"
                        inline
                        isLink
                    />
                </div>
            </section>
        </main>
    );
}

export default function CancelPage() {
    return (
        <Suspense
            fallback={
                <main>
                    <div className="grid place-content-center h-svh">
                        <div className="animate-spin h-12 w-12 border-t-4 border-pink-600 rounded-full" />
                    </div>
                </main>
            }
        >
            <CancelContent />
        </Suspense>
    );
}
