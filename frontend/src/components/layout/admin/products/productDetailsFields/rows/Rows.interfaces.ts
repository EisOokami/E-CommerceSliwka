export interface RowsProps<T> {
    label: string;
    rows: T[];
    fields: {
        key: keyof T;
        label: string;
        type?: "text" | "color" | "checkbox" | "select";
        options?: readonly { value: string; label: string }[];
    }[];
    emptyText?: string;
    blank: T;
    onChange: (rows: T[]) => void;
}
