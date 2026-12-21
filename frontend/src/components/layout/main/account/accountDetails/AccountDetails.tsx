"use client";

import { ChangeEvent, useActionState, useState } from "react";
import Image from "next/image";
import {
    changePasswordAction,
    updateProfileAction,
} from "@/data/main/actions/profileActions";
import { getAppMedia } from "@/lib/utils";
import { LuCheck } from "react-icons/lu";
import { RiImageAddFill } from "react-icons/ri";
import { AccountDetailsProps } from "./AccountDetails.interfaces";

import Button from "@/components/ui/main/button/Button";
import { StrapiErrors } from "@/components/ui/main/strapiErrors/StrapiErrors";
import { ZodErrors } from "@/components/ui/main/zodErrors/ZodErrors";
import AccountInput from "@/components/ui/main/accountInput/AccountInput";

const ACCOUNT_INPUT_CLASS =
    "h-[42px] bg-white border-gray-200 shadow-[0_1px_2px_rgba(16,24,40,0.05)] hover:bg-white focus-visible:border-gray-950 focus-visible:ring-gray-950/10";
const ACCOUNT_LABEL_CLASS = "text-xs font-medium text-gray-700";
const PRIMARY_BUTTON_CLASS =
    "h-10 w-full sm:w-fit rounded-lg bg-gray-950 border-gray-950 px-4 sm:px-5 py-0 text-sm font-medium text-white shadow-[0_1px_2px_rgba(16,24,40,0.05)] hover:bg-gray-800 hover:border-gray-800";

const INITIAL_STATE = {
    zodErrors: null,
    data: null,
    strapiErrors: null,
    strapiErrorsDetails: null,
    message: null,
    formData: null,
};

export default function AccountDetails({
    userData,
}: Readonly<AccountDetailsProps>) {
    const [imageFromUpload, setImageFromUpload] = useState<File[] | null>([]);
    const updateProfileWithId = updateProfileAction.bind(
        null,
        userData.id,
        imageFromUpload,
    );
    const [
        accountSettingFormState,
        accountSettingFormAction,
        isPendingAccountSetting,
    ] = useActionState(updateProfileWithId, INITIAL_STATE);
    const [
        changePasswordFormState,
        changePasswordFormAction,
        isPendingChangePassword,
    ] = useActionState(changePasswordAction, INITIAL_STATE);

    const onImageChange = (event: ChangeEvent<HTMLInputElement>) => {
        if (event.target.files) {
            const filesArray = Array.from(event.target.files);

            setImageFromUpload([...filesArray]);
        }
    };

    return (
        <div className="flex w-full flex-col gap-9">
            <header className="border-b border-gray-200 pb-5">
                <h1 className="text-xl font-semibold tracking-[-0.02em] text-gray-950 sm:text-2xl">
                    Account Settings
                </h1>
                <p className="mt-1 text-sm text-gray-500">
                    Manage your profile details, password, and personal data.
                </p>
            </header>
            <section className="flex flex-col gap-6">
                <div>
                    <h2 className="text-base font-semibold text-gray-950">
                        Profile
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                        Update your profile picture, username, and email
                        address.
                    </p>
                </div>
                <form
                    className="flex flex-col gap-5"
                    action={accountSettingFormAction}
                    noValidate
                >
                    <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50/80 px-4 py-3.5 sm:gap-4 sm:px-5 sm:py-4">
                            <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
                                <label
                                    htmlFor="avatar"
                                    className="group relative block h-14 w-14 shrink-0 cursor-pointer overflow-hidden rounded-full border border-gray-200 bg-gray-100 sm:h-[72px] sm:w-[72px]"
                                    tabIndex={0}
                                    onKeyDown={(e) => {
                                        if (
                                            e.key === "Enter" ||
                                            e.key === " "
                                        ) {
                                            e.preventDefault();

                                            document
                                                .getElementById("avatar")
                                                ?.click();
                                        }
                                    }}
                                >
                                    <Image
                                        src={
                                            imageFromUpload &&
                                            imageFromUpload.length
                                                ? URL.createObjectURL(
                                                      imageFromUpload[0],
                                                  )
                                                : userData.avatar
                                                  ? `${getAppMedia(
                                                        userData.avatar.url,
                                                    )}`
                                                  : "/avatar.png"
                                        }
                                        alt="avatar"
                                        width={144}
                                        height={144}
                                        className="h-full w-full object-cover"
                                    />
                                    <div className="absolute inset-0 grid place-content-center rounded-full bg-gray-950/40 opacity-0 transition group-focus:opacity-100 hover:opacity-100">
                                        <RiImageAddFill className="text-xl text-white" />
                                    </div>
                                </label>
                                <div className="min-w-0">
                                    <p className="text-sm font-medium text-gray-950">
                                        Profile picture
                                    </p>
                                    <p className="text-xs text-gray-500">
                                        JPG, PNG or WebP
                                    </p>
                                </div>
                            </div>
                            <label
                                htmlFor="avatar"
                                className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white px-3.5 text-xs font-medium text-gray-900 shadow-[0_1px_2px_rgba(16,24,40,0.05)] transition-colors hover:bg-gray-50 sm:text-sm"
                            >
                                Change photo
                            </label>
                            <input
                                type="file"
                                name="avatar"
                                id="avatar"
                                className="hidden"
                                onChange={onImageChange}
                                accept=".jpg, .jpeg, .png, .webp"
                            />
                        </div>
                        <ZodErrors
                            error={accountSettingFormState?.zodErrors?.avatar}
                        />
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <AccountInput
                            id="username"
                            name="username"
                            labelValue="Username"
                            placeholder="Enter username"
                            inputClassName={ACCOUNT_INPUT_CLASS}
                            labelClassName={ACCOUNT_LABEL_CLASS}
                            zodErrorMsg={
                                accountSettingFormState?.zodErrors?.username
                            }
                            defaultValue={
                                accountSettingFormState?.formData
                                    ?.get("username")
                                    ?.toString() ?? userData.username
                            }
                        />
                        <AccountInput
                            id="email"
                            name="email"
                            type="email"
                            labelValue="Email"
                            placeholder="you@example.com"
                            inputClassName={ACCOUNT_INPUT_CLASS}
                            labelClassName={ACCOUNT_LABEL_CLASS}
                            zodErrorMsg={
                                accountSettingFormState?.zodErrors?.email
                            }
                            defaultValue={
                                accountSettingFormState?.formData
                                    ?.get("email")
                                    ?.toString() ?? userData.email
                            }
                        />
                    </div>
                    <AccountInput
                        id="profile-current-password"
                        name="profile-current-password"
                        type="password"
                        autoComplete="current-password"
                        labelValue="Current password (required to change email)"
                        placeholder="Enter current password to confirm email change"
                        inputClassName={ACCOUNT_INPUT_CLASS}
                        labelClassName={ACCOUNT_LABEL_CLASS}
                        zodErrorMsg={
                            accountSettingFormState?.zodErrors?.currentPassword
                        }
                    />
                    {accountSettingFormState?.message &&
                    !accountSettingFormState?.strapiErrors ? (
                        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-sm font-medium text-emerald-800">
                            <LuCheck className="h-4 w-4 shrink-0" />
                            <p>{accountSettingFormState.message}</p>
                        </div>
                    ) : null}
                    {accountSettingFormState?.strapiErrorsDetails &&
                    accountSettingFormState?.strapiErrorsDetails.length ? (
                        <div className="grid gap-1">
                            {accountSettingFormState.strapiErrorsDetails.map(
                                (error, i) => (
                                    <StrapiErrors key={i} error={error} />
                                ),
                            )}
                        </div>
                    ) : (
                        <StrapiErrors
                            error={accountSettingFormState?.strapiErrors}
                        />
                    )}
                    <div className="flex justify-end pt-1">
                        {isPendingAccountSetting ? (
                            <Button
                                text="Loading"
                                theme="dark"
                                type="button"
                                className={PRIMARY_BUTTON_CLASS}
                                isLoading
                            />
                        ) : (
                            <Button
                                text="Update profile"
                                theme="dark"
                                type="submit"
                                className={PRIMARY_BUTTON_CLASS}
                            />
                        )}
                    </div>
                </form>
            </section>
            <hr className="border-gray-200" />
            <section className="flex flex-col gap-5">
                <div>
                    <h2 className="text-base font-semibold text-gray-950">
                        Change Password
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                        Update your password to keep your account secure. You
                        will be signed out after changing it.
                    </p>
                </div>
                <form
                    className="flex flex-col gap-5"
                    action={changePasswordFormAction}
                    noValidate
                >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <AccountInput
                            id="current-password"
                            name="current-password"
                            type="password"
                            labelValue="Current password"
                            placeholder="Enter current password"
                            inputClassName={ACCOUNT_INPUT_CLASS}
                            labelClassName={ACCOUNT_LABEL_CLASS}
                            zodErrorMsg={
                                changePasswordFormState?.zodErrors
                                    ?.currentPassword
                            }
                            defaultValue={
                                changePasswordFormState?.formData
                                    ?.get("current-password")
                                    ?.toString() ?? ""
                            }
                        />
                        <AccountInput
                            id="confirm-current-password"
                            name="confirm-current-password"
                            type="password"
                            labelValue="Confirm current password"
                            placeholder="Re-enter current password"
                            inputClassName={ACCOUNT_INPUT_CLASS}
                            labelClassName={ACCOUNT_LABEL_CLASS}
                            zodErrorMsg={
                                changePasswordFormState?.zodErrors
                                    ?.confirmCurrentPassword
                            }
                            defaultValue={
                                changePasswordFormState?.formData
                                    ?.get("confirm-current-password")
                                    ?.toString() ?? ""
                            }
                        />
                        <AccountInput
                            id="password"
                            name="password"
                            type="password"
                            labelValue="New password"
                            placeholder="Enter new password"
                            inputClassName={ACCOUNT_INPUT_CLASS}
                            labelClassName={ACCOUNT_LABEL_CLASS}
                            zodErrorMsg={
                                changePasswordFormState?.zodErrors?.password
                            }
                            defaultValue={
                                changePasswordFormState?.formData
                                    ?.get("password")
                                    ?.toString() ?? ""
                            }
                        />
                        <AccountInput
                            id="confirm-password"
                            name="confirm-password"
                            type="password"
                            labelValue="Confirm new password"
                            placeholder="Re-enter new password"
                            inputClassName={ACCOUNT_INPUT_CLASS}
                            labelClassName={ACCOUNT_LABEL_CLASS}
                            zodErrorMsg={
                                changePasswordFormState?.zodErrors
                                    ?.confirmPassword
                            }
                            defaultValue={
                                changePasswordFormState?.formData
                                    ?.get("confirm-password")
                                    ?.toString() ?? ""
                            }
                        />
                    </div>
                    {changePasswordFormState?.strapiErrorsDetails &&
                    changePasswordFormState?.strapiErrorsDetails.length ? (
                        <div className="grid gap-1">
                            {changePasswordFormState.strapiErrorsDetails.map(
                                (error, i) => (
                                    <StrapiErrors key={i} error={error} />
                                ),
                            )}
                        </div>
                    ) : (
                        <StrapiErrors
                            error={changePasswordFormState?.strapiErrors}
                        />
                    )}
                    <div className="flex justify-end pt-1">
                        {isPendingChangePassword ? (
                            <Button
                                text="Loading"
                                theme="dark"
                                type="submit"
                                className={PRIMARY_BUTTON_CLASS}
                                isLoading
                            />
                        ) : (
                            <Button
                                text="Change Password"
                                theme="dark"
                                type="submit"
                                className={PRIMARY_BUTTON_CLASS}
                            />
                        )}
                    </div>
                </form>
            </section>
        </div>
    );
}
