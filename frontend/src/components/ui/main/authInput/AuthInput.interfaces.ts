import type { InputHTMLAttributes, ReactNode } from "react";

export interface AuthInputProps extends Pick<
    InputHTMLAttributes<HTMLInputElement>,
    | "autoComplete"
    | "inputMode"
    | "maxLength"
    | "required"
    | "disabled"
    | "pattern"
    | "placeholder"
> {
    defaultValue?: string | number;
    zodErrorMsg: string[] | undefined;
    id: string;
    name: string;
    type?: string;
    labelValue: string;
    labelAction?: ReactNode;
    containerClassName?: string;
    inputClassName?: string;
    labelClassName?: string;
}
