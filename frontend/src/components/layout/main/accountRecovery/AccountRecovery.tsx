"use client";

import { useActionState } from "react";
import Link from "next/link";
import AccountInput from "@/components/ui/main/accountInput/AccountInput";
import Button from "@/components/ui/main/button/Button";
import { recoverAccount } from "@/data/main/actions/accountRecoveryActions";
import { AccountRecoveryProps } from "./AccountRecovery.interfaces";

export default function AccountRecovery({
    mode,
    token = "",
    id = "",
}: Readonly<AccountRecoveryProps>) {
    const [state, action, pending] = useActionState(
        recoverAccount.bind(null, mode, token, id),
        { ok: false, message: null },
    );

    const title = {
        verify: "Verify email",
        resend: "Resend verification email",
        forgot: "Forgot password",
        reset: "Reset password",
    }[mode];

    return (
        <div className="grid gap-5">
            <div>
                <h1 className="text-2xl font-semibold tracking-[-0.02em] text-gray-900 sm:text-[28px]">
                    {title}
                </h1>
                <p className="mt-2 text-sm text-gray-500">
                    <Link
                        href="/signIn"
                        className="font-medium text-black underline underline-offset-4 hover:text-gray-700"
                    >
                        Back to sign in
                    </Link>
                </p>
            </div>
            <form action={action} className="grid gap-4">
                {(mode === "forgot" || mode === "resend") && (
                    <AccountInput
                        zodErrorMsg={undefined}
                        id="email"
                        name="email"
                        type="email"
                        labelValue="Email"
                        placeholder="you@example.com"
                    />
                )}
                {mode === "reset" && (
                    <>
                        <AccountInput
                            zodErrorMsg={undefined}
                            id="password"
                            name="password"
                            type="password"
                            labelValue="New password"
                            placeholder="Enter new password"
                        />
                        <AccountInput
                            zodErrorMsg={undefined}
                            id="confirmation"
                            name="confirmation"
                            type="password"
                            labelValue="Confirm new password"
                            placeholder="Confirm new password"
                        />
                    </>
                )}
                {state.message && (
                    <p className="text-xs text-gray-600">{state.message}</p>
                )}
                {!state.ok && (
                    <Button
                        type="submit"
                        theme="dark"
                        text={pending ? "Please wait..." : title}
                        isLoading={pending}
                        className="h-11 w-full rounded-lg text-sm font-medium"
                    />
                )}
            </form>
            {mode === "verify" && (
                <Link
                    href="/verifyEmail"
                    className="text-center text-xs text-gray-500 underline-offset-4 hover:text-black hover:underline"
                >
                    Request a new verification link
                </Link>
            )}
        </div>
    );
}
