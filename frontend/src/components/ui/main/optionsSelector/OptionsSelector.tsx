"use client";

import Link from "next/link";
import { OptionsSelectorProps } from "./OptionsSelector.interfaces";

export default function OptionsSelector({
    productData,
}: Readonly<OptionsSelectorProps>) {
    return (
        <div className="grid gap-3">
            {productData.options.map((option) => (
                <div key={option.id} className="grid gap-1">
                    <p>{option.title}</p>
                    <div className="flex flex-wrap md:flex-nowrap justify-between items-center gap-2 md:gap-3">
                        {option.optionsArray.map((optionArrayData) => {
                            const isCurrent =
                                productData.slug ===
                                optionArrayData.productSlug;
                            const isUnavailable = !optionArrayData.inStore;

                            if (isUnavailable) {
                                return (
                                    <button
                                        key={optionArrayData.id}
                                        type="button"
                                        disabled
                                        aria-disabled="true"
                                        title="Unavailable"
                                        className="text-center w-full py-3 border rounded-xl border-gray-200 bg-gray-100 text-gray-400 line-through cursor-not-allowed opacity-60"
                                    >
                                        {optionArrayData.optionName}
                                    </button>
                                );
                            }

                            return (
                                <Link
                                    key={optionArrayData.id}
                                    href={`/catalog/${optionArrayData.productSlug}`}
                                    className={`text-center w-full py-3 border rounded-xl ${
                                        isCurrent
                                            ? "border-black text-black pointer-events-none"
                                            : "text-gray-600"
                                    }`}
                                    tabIndex={isCurrent ? -1 : undefined}
                                >
                                    {optionArrayData.optionName}
                                </Link>
                            );
                        })}
                    </div>
                </div>
            ))}
        </div>
    );
}
