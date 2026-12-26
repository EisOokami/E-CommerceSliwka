"use client";

import { useState } from "react";
import { twMerge } from "tailwind-merge";
import { LuEye, LuEyeOff } from "react-icons/lu";
import { AuthInputProps } from "./AuthInput.interfaces";

import { ZodErrors } from "../zodErrors/ZodErrors";

export default function AuthInput({
    defaultValue = "",
    zodErrorMsg,
    id,
    name,
    type = "text",
    labelValue,
    labelAction,
    placeholder,
    containerClassName = "",
    inputClassName = "",
    labelClassName = "",
    ...inputProps
}: Readonly<AuthInputProps>) {
    const [showPassword, setShowPassword] = useState<boolean>(false);
    const hasError = Boolean(zodErrorMsg && zodErrorMsg.length > 0);

    const handleShowPassword = () => {
        setShowPassword((prevState) => !prevState);
    };

    return (
        <div className={twMerge(`w-full ${containerClassName}`)}>
            <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                    className={twMerge(
                        `text-xs font-medium text-gray-600 ${labelClassName}`,
                    )}
                    htmlFor={id}
                >
                    {labelValue}
                </label>
                {labelAction}
            </div>
            <div className="relative">
                <input
                    {...inputProps}
                    className={twMerge(
                        `h-11 w-full rounded-lg border bg-gray-50/70 px-3.5 text-sm text-gray-900 placeholder:text-gray-400 transition-colors hover:bg-gray-50 focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-50 ${
                            type === "password" ? "pr-10" : ""
                        } ${
                            hasError
                                ? "border-red-400 focus-visible:border-red-500 focus-visible:ring-red-500/15"
                                : "border-gray-200/90 focus-visible:border-black focus-visible:ring-black/15"
                        } ${inputClassName}`,
                    )}
                    id={id}
                    name={name}
                    type={type === "password" && showPassword ? "text" : type}
                    defaultValue={defaultValue || ""}
                    placeholder={placeholder}
                    aria-invalid={hasError ? true : undefined}
                    aria-describedby={hasError ? `${id}-errors` : undefined}
                />
                {type === "password" && (
                    <button
                        type="button"
                        aria-label={
                            showPassword ? "Hide password" : "Show password"
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-gray-500 transition-colors hover:text-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-0"
                        onClick={handleShowPassword}
                    >
                        {showPassword ? (
                            <LuEyeOff className="h-[18px] w-[18px]" aria-hidden="true" />
                        ) : (
                            <LuEye className="h-[18px] w-[18px]" aria-hidden="true" />
                        )}
                    </button>
                )}
            </div>
            <div id={`${id}-errors`} className="mt-1">
                <ZodErrors error={zodErrorMsg} />
            </div>
        </div>
    );
}
