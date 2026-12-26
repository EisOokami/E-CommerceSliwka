import { MdErrorOutline } from "react-icons/md";
import { ZodErrorsProps } from "./ZodErrors.interfaces";

export function ZodErrors({ error }: Readonly<ZodErrorsProps>) {
    if (!error) {
        return null;
    }

    return error.map((err: string, index: number) => (
        <div
            key={index}
            role="alert"
            className="flex items-center gap-1 py-1 text-sm text-red-600"
        >
            <div>
                <MdErrorOutline className="text-lg" aria-hidden="true" />
            </div>
            <p>{err}</p>
        </div>
    ));
}
