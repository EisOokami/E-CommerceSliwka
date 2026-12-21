"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { registerUserAction } from "@/data/main/actions/authActions";
import { SignUpProps } from "./SignUp.interfaces";

import Button from "@/components/ui/main/button/Button";
import { StrapiErrors } from "@/components/ui/main/strapiErrors/StrapiErrors";
import AuthInput from "@/components/ui/main/authInput/AuthInput";
import { ZodErrors } from "@/components/ui/main/zodErrors/ZodErrors";
import GoogleButton, {
    isGoogleSignInAvailable,
} from "@/components/ui/main/googleButton/GoogleButton";

const INITIAL_STATE = {
    zodErrors: null,
    strapiErrors: null,
    message: null,
    strapiErrorsDetails: null,
    formData: null,
};

const OAUTH_ERRORS: Record<string, string> = {
    terms_required:
        "To create an account with Google, tick the Terms of Service checkbox first, then use Continue with Google.",
};

export default function SignUp({ error }: Readonly<SignUpProps>) {
    const [formState, formAction, pending] = useActionState(
        registerUserAction,
        INITIAL_STATE,
    );
    const [termsAccepted, setTermsAccepted] = useState(false);

    return (
        <form action={formAction} className="grid gap-5" noValidate>
            <div>
                <h1 className="text-2xl font-semibold tracking-[-0.02em] text-gray-900 sm:text-[28px]">
                    Create an account
                </h1>
                <p className="mt-2 text-sm text-gray-500">
                    Already have an account?{" "}
                    <Link
                        href="/signIn"
                        className="font-medium text-black underline underline-offset-4 hover:text-gray-700"
                    >
                        Sign in
                    </Link>
                </p>
            </div>

            <div className="grid gap-4">
                <AuthInput
                    id="username"
                    name="username"
                    labelValue="Username"
                    placeholder="Choose a username"
                    autoComplete="username"
                    zodErrorMsg={formState?.zodErrors?.username}
                    defaultValue={
                        formState?.formData?.get("username")?.toString() ??
                        undefined
                    }
                />
                <AuthInput
                    id="email"
                    name="email"
                    type="email"
                    labelValue="Email"
                    placeholder="you@example.com"
                    autoComplete="email"
                    zodErrorMsg={formState?.zodErrors?.email}
                    defaultValue={
                        formState?.formData?.get("email")?.toString() ??
                        undefined
                    }
                />
                <AuthInput
                    id="password"
                    name="password"
                    type="password"
                    labelValue="Password"
                    placeholder="Create a strong password"
                    autoComplete="new-password"
                    zodErrorMsg={formState?.zodErrors?.password}
                    defaultValue={
                        formState?.formData?.get("password")?.toString() ??
                        undefined
                    }
                />
            </div>

            <div>
                <div className="flex items-start gap-2.5 text-xs leading-relaxed text-gray-600">
                    <input
                        type="checkbox"
                        name="terms-and-policy"
                        id="terms-and-policy"
                        className="mt-0.5 h-4 w-4 shrink-0 rounded-[5px]"
                        checked={termsAccepted}
                        onChange={(event) =>
                            setTermsAccepted(event.target.checked)
                        }
                    />
                    <label htmlFor="terms-and-policy" className="cursor-pointer">
                        I accept the{" "}
                        <Link
                            href="/terms"
                            target="_blank"
                            className="font-medium text-gray-900 underline underline-offset-2"
                        >
                            Terms of Service
                        </Link>{" "}
                        and confirm that I have read the{" "}
                        <Link
                            href="/privacy"
                            target="_blank"
                            className="font-medium text-gray-900 underline underline-offset-2"
                        >
                            Privacy Policy
                        </Link>
                    </label>
                </div>
                <div className="mt-1">
                    <ZodErrors
                        error={formState?.zodErrors?.agreeToTermsAndPrivacy}
                    />
                </div>
            </div>

            {formState?.strapiErrorsDetails &&
            formState?.strapiErrorsDetails.length ? (
                formState?.strapiErrorsDetails.map((error, i) => (
                    <StrapiErrors key={i} error={error} />
                ))
            ) : (
                <StrapiErrors error={formState?.strapiErrors} />
            )}

            {error && OAUTH_ERRORS[error] && !formState?.message && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {OAUTH_ERRORS[error]}
                </p>
            )}

            {formState?.message && (
                <p className="text-xs text-gray-600">{formState.message}</p>
            )}

            <Button
                text="Create account"
                theme="dark"
                type="submit"
                isLoading={pending}
                className="h-11 w-full rounded-lg text-sm font-medium"
            />

            {isGoogleSignInAvailable && (
                <div className="grid gap-4">
                    <div className="flex items-center gap-3 text-xs text-gray-400">
                        <span className="h-px flex-1 bg-gray-200" />
                        Or continue with
                        <span className="h-px flex-1 bg-gray-200" />
                    </div>
                    <GoogleButton
                        termsAccepted={termsAccepted}
                        disabled={!termsAccepted}
                    />
                </div>
            )}
        </form>
    );
}
