import { FaGoogle } from "react-icons/fa";
import { focusClass } from "@/constants/styles";
import { GoogleButtonProps } from "./GoogleButton.interfaces";

const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");

export const isGoogleSignInAvailable = Boolean(apiUrl);

const googleButtonClass = `flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-gray-200 bg-white px-4 text-sm font-medium text-gray-800 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 ${focusClass}`;

export default function GoogleButton({
    termsAccepted = false,
    disabled = false,
}: Readonly<GoogleButtonProps>) {
    if (!apiUrl) {
        return null;
    }

    const content = (
        <>
            <FaGoogle className="h-4 w-4 text-gray-700" />
            Continue with Google
        </>
    );

    if (disabled) {
        return (
            <button type="button" disabled className={googleButtonClass}>
                {content}
            </button>
        );
    }

    return (
        <a
            href={`${apiUrl}/api/auth/google${termsAccepted ? "?terms=accepted" : ""}`}
            className={googleButtonClass}
        >
            {content}
        </a>
    );
}
