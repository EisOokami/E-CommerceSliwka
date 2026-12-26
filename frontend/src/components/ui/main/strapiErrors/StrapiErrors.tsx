import { MdError } from "react-icons/md";
import { StrapiErrorsProps } from "./StrapiErrors.interfaces";

export function StrapiErrors({ error }: Readonly<StrapiErrorsProps>) {
    if (!error) {
        return null;
    }

    return (
        <div
            role="alert"
            className="flex items-center gap-1 py-1 text-sm text-red-600"
        >
            <MdError className="text-lg" aria-hidden="true" />
            <p>{error.message}</p>
        </div>
    );
}
