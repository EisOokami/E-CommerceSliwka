"use client";

import { useActionState, useState, useTransition } from "react";
import {
    deleteAccountAction,
    requestAccountDeletionCodeAction,
} from "@/data/main/actions/profileActions";
import type { IDeleteAccountAction } from "@/interfaces/data";
import { LuCheck, LuDownload } from "react-icons/lu";
import { AccountDataProps } from "./AccountData.interfaces";

import Button from "@/components/ui/main/button/Button";
import AccountInput from "@/components/ui/main/accountInput/AccountInput";
import { StrapiErrors } from "@/components/ui/main/strapiErrors/StrapiErrors";
import { ZodErrors } from "@/components/ui/main/zodErrors/ZodErrors";

const ACCOUNT_INPUT_CLASS =
    "h-[42px] bg-white border-gray-200 shadow-[0_1px_2px_rgba(16,24,40,0.05)] hover:bg-white focus-visible:border-gray-950 focus-visible:ring-gray-950/10";
const ACCOUNT_LABEL_CLASS = "text-xs font-medium text-gray-700";

const INITIAL_STATE: IDeleteAccountAction = {
    zodErrors: null,
    strapiErrors: null,
    strapiErrorsDetails: null,
    message: null,
    formData: null,
    codeSent: false,
};

export default function AccountData({ userData }: Readonly<AccountDataProps>) {
    const deleteAccountWithId = deleteAccountAction.bind(null, userData.id);
    const [deleteState, deleteFormAction, isDeleting] = useActionState(
        deleteAccountWithId,
        INITIAL_STATE,
    );
    const [codeState, setCodeState] = useState<IDeleteAccountAction | null>(
        null,
    );
    const [isSendingCode, startSendingCode] = useTransition();

    const codeSent = !!(deleteState.codeSent || codeState?.codeSent);

    const handleSendCode = () => {
        startSendingCode(async () => {
            setCodeState(await requestAccountDeletionCodeAction());
        });
    };

    return (
        <section className="flex flex-col gap-6 border-t border-gray-200 pt-9">
            <div className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:p-6">
                <div className="min-w-0 flex-1">
                    <h2 className="text-base font-semibold text-gray-950">
                        Your Data
                    </h2>
                    <p className="mt-1 text-sm leading-relaxed text-gray-600 text-pretty">
                        Download a copy of the personal data stored about your
                        account (profile, sessions, cart, wishlist, demo orders
                        and reviews) as a JSON file.
                    </p>
                </div>
                <a
                    href="/account/export"
                    download
                    className="inline-flex h-10 w-full shrink-0 items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 text-sm font-medium text-gray-900 shadow-[0_1px_2px_rgba(16,24,40,0.05)] transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-950/15 focus-visible:ring-offset-2 sm:w-auto"
                >
                    <LuDownload className="h-4 w-4" />
                    Download my data
                </a>
            </div>
            <div className="rounded-xl border border-red-200 bg-red-50/50 p-5 sm:p-6">
                <h2 className="text-base font-semibold text-red-600">
                    Delete account
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-gray-600 text-pretty">
                    This permanently deletes your account together with your
                    avatar, reviews and their photos, cart, wishlist, demo
                    orders, sessions and sign-in history. It cannot be undone.
                </p>
                <form
                    action={deleteFormAction}
                    className="mt-5 flex flex-col gap-4"
                    noValidate
                >
                    <input
                        type="hidden"
                        name="delete-code-sent"
                        value={codeSent ? "true" : "false"}
                    />
                    {userData.hasPassword ? (
                        <AccountInput
                            id="delete-password"
                            name="delete-password"
                            type="password"
                            autoComplete="current-password"
                            labelValue="Your password"
                            placeholder="Enter your password"
                            inputClassName={ACCOUNT_INPUT_CLASS}
                            labelClassName={ACCOUNT_LABEL_CLASS}
                            zodErrorMsg={deleteState.zodErrors?.password}
                            containerClassName="place-self-start sm:max-w-[400px]"
                        />
                    ) : (
                        <div className="flex flex-col gap-3">
                            <p className="text-sm text-gray-600 text-pretty">
                                Your account has no password, so we will email
                                you a six-digit code to confirm the deletion.
                            </p>
                            <Button
                                text={
                                    codeSent
                                        ? "Send a new code"
                                        : "Email me a code"
                                }
                                theme="dark"
                                inline
                                type="button"
                                onClick={handleSendCode}
                                isLoading={isSendingCode}
                                className="h-10 w-full rounded-lg border-gray-200 bg-white px-4 py-0 text-sm font-medium text-gray-900 shadow-[0_1px_2px_rgba(16,24,40,0.05)] hover:bg-gray-50 sm:w-fit sm:px-4"
                            />
                            {codeState?.message && !codeState.strapiErrors ? (
                                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-sm font-medium text-emerald-800">
                                    <LuCheck className="h-4 w-4 shrink-0" />
                                    <p>{codeState.message}</p>
                                </div>
                            ) : null}
                            <StrapiErrors error={codeState?.strapiErrors} />
                            {codeSent && (
                                <AccountInput
                                    id="delete-code"
                                    name="delete-code"
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    maxLength={6}
                                    labelValue="Code from the email"
                                    placeholder="123456"
                                    inputClassName={ACCOUNT_INPUT_CLASS}
                                    labelClassName={ACCOUNT_LABEL_CLASS}
                                    zodErrorMsg={
                                        deleteState.zodErrors?.code ??
                                        deleteState.zodErrors?.password
                                    }
                                    containerClassName="place-self-start sm:max-w-[400px]"
                                />
                            )}
                        </div>
                    )}
                    <div>
                        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-gray-800">
                            <input
                                type="checkbox"
                                name="delete-confirm"
                                className="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300 accent-gray-950"
                            />
                            <span>
                                I understand that my account and data will be
                                deleted permanently.
                            </span>
                        </label>
                        <ZodErrors error={deleteState.zodErrors?.confirm} />
                    </div>
                    <StrapiErrors error={deleteState.strapiErrors} />
                    {userData.hasPassword || codeSent ? (
                        <Button
                            text="Delete account permanently"
                            theme="dark"
                            type="submit"
                            isLoading={isDeleting}
                            className="h-10 w-full rounded-lg border-red-600 bg-red-600 px-4 py-0 text-sm font-medium text-white shadow-[0_1px_2px_rgba(16,24,40,0.05)] hover:border-red-700 hover:bg-red-700 sm:w-fit sm:px-5"
                        />
                    ) : null}
                </form>
            </div>
        </section>
    );
}
