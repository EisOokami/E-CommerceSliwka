"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { loginUserAction } from "@/data/main/actions/authActions";
import { SignInProps } from "./SignIn.interfaces";

import Button from "@/components/ui/main/button/Button";
import { StrapiErrors } from "@/components/ui/main/strapiErrors/StrapiErrors";
import AuthInput from "@/components/ui/main/authInput/AuthInput";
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
        "To continue with Google, accept the Terms of Service and confirm that you have read the Privacy Policy.",
    email_not_verified:
        "Your Google account email is not verified. Verify it with Google or sign in with a password.",
    oauth_state_mismatch:
        "Google sign-in expired or was interrupted. Please try again.",
    oauth_failed: "Google sign-in failed. Please try again.",
};

export default function SignIn({
    error,
    mfaPending = false,
}: Readonly<SignInProps>) {
    const [formState, formAction, pending] = useActionState(loginUserAction, {
        ...INITIAL_STATE,
        requiresMfa: mfaPending,
    });
    const [googleTermsAccepted, setGoogleTermsAccepted] = useState(false);
    const googleTermsRequired = error === "terms_required";

    return (
        <form action={formAction} className="grid gap-5" noValidate>
            <div>
                <h1 className="text-2xl font-semibold tracking-[-0.02em] text-gray-900 sm:text-[28px]">
                    {formState?.requiresMfa
                        ? "Two-factor verification"
                        : "Welcome back"}
                </h1>
                {!formState?.requiresMfa && (
                    <p className="mt-2 text-sm text-gray-500">
                        Don&apos;t have an account?{" "}
                        <Link
                            href="/signUp"
                            className="font-medium text-black underline underline-offset-4 hover:text-gray-700"
                        >
                            Sign up
                        </Link>
                    </p>
                )}
            </div>

            {!formState?.requiresMfa && (
                <div className="grid gap-4">
                    <AuthInput
                        id="email"
                        name="email"
                        type="email"
                        labelValue="Email"
                        placeholder="you@example.com"
                        autoComplete="email"
                        zodErrorMsg={formState?.zodErrors?.identifier}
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
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        labelAction={
                            <Link
                                href="/forgotPassword"
                                className="text-xs font-medium text-gray-500 underline-offset-4 hover:text-black hover:underline"
                            >
                                Forgot password?
                            </Link>
                        }
                        zodErrorMsg={formState?.zodErrors?.password}
                        defaultValue={
                            formState?.formData?.get("password")?.toString() ??
                            undefined
                        }
                    />
                </div>
            )}

            {formState?.requiresMfa && (
                <AuthInput
                    id="code"
                    name="code"
                    labelValue="Authenticator code"
                    placeholder="6-digit code"
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    maxLength={6}
                    zodErrorMsg={formState.zodErrors?.code}
                />
            )}

            {formState?.requiresTermsAcceptance && !formState?.requiresMfa && (
                <div className="flex items-start gap-2.5 text-xs leading-relaxed text-gray-600">
                    <input
                        type="checkbox"
                        name="acceptTerms"
                        id="acceptTerms"
                        className="mt-0.5 h-4 w-4 shrink-0 rounded-[5px]"
                    />
                    <label htmlFor="acceptTerms" className="cursor-pointer">
                        I accept the updated{" "}
                        <Link
                            href="/terms"
                            target="_blank"
                            className="font-medium text-gray-900 underline underline-offset-2"
                        >
                            Terms of Service
                        </Link>{" "}
                        and confirm that I have read the updated{" "}
                        <Link
                            href="/privacy"
                            target="_blank"
                            className="font-medium text-gray-900 underline underline-offset-2"
                        >
                            Privacy Policy
                        </Link>
                    </label>
                </div>
            )}

            {error && OAUTH_ERRORS[error] && !formState?.message && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {OAUTH_ERRORS[error]}
                </p>
            )}

            {formState?.message && (
                <p className="text-xs text-gray-600">{formState.message}</p>
            )}

            {formState?.strapiErrorsDetails &&
            formState?.strapiErrorsDetails.length ? (
                formState?.strapiErrorsDetails.map((error, i) => (
                    <StrapiErrors key={i} error={error} />
                ))
            ) : (
                <StrapiErrors error={formState?.strapiErrors} />
            )}

            <Button
                text={formState?.requiresMfa ? "Verify code" : "Sign in"}
                theme="dark"
                type="submit"
                isLoading={pending}
                className="h-11 w-full rounded-lg text-sm font-medium"
            />

            {isGoogleSignInAvailable && !formState?.requiresMfa && (
                <div className="grid gap-4">
                    <div className="flex items-center gap-3 text-xs text-gray-400">
                        <span className="h-px flex-1 bg-gray-200" />
                        Or continue with
                        <span className="h-px flex-1 bg-gray-200" />
                    </div>
                    {googleTermsRequired && (
                        <div className="flex items-start gap-2.5 text-xs leading-relaxed text-gray-600">
                            <input
                                type="checkbox"
                                id="googleTerms"
                                className="mt-0.5 h-4 w-4 shrink-0 rounded-[5px]"
                                checked={googleTermsAccepted}
                                onChange={(event) =>
                                    setGoogleTermsAccepted(
                                        event.target.checked,
                                    )
                                }
                            />
                            <label
                                htmlFor="googleTerms"
                                className="cursor-pointer"
                            >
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
                    )}
                    <GoogleButton
                        termsAccepted={googleTermsAccepted}
                        disabled={googleTermsRequired && !googleTermsAccepted}
                    />
                </div>
            )}

            <Link
                href="/verifyEmail"
                className="text-center text-xs text-gray-500 underline-offset-4 hover:text-black hover:underline"
            >
                Resend verification email
            </Link>
        </form>
    );
}
