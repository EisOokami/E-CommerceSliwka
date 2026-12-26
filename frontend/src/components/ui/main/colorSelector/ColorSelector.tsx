"use client";

import Link from "next/link";
import { ColorSelectorProps } from "./ColorSelector.interfaces";

import Tooltip from "../tooltip/Tooltip";

export default function ColorSelector({
    productData,
}: Readonly<ColorSelectorProps>) {
    if (!productData.colors || !productData.colors.length) {
        return;
    }

    return (
        <div className="flex items-center gap-3 md:gap-5">
            <span className="min-w-max">Select color: </span>
            <div className="flex flex-wrap md:flex-nowrap items-center gap-3">
                {productData.colors.map((colorData) => {
                    const isCurrent =
                        productData.slug === colorData.productSlug;
                    const isUnavailable = !colorData.inStock;

                    return (
                        <Tooltip
                            key={colorData.id}
                            message={
                                isUnavailable
                                    ? `${colorData.colorName} (Unavailable)`
                                    : colorData.colorName
                            }
                        >
                            {isUnavailable ? (
                                <button
                                    type="button"
                                    disabled
                                    aria-disabled="true"
                                    aria-label={`${colorData.colorName} (unavailable)`}
                                    className={`p-1 opacity-40 cursor-not-allowed ${
                                        isCurrent
                                            ? "outline outline-1 outline-black rounded-full"
                                            : ""
                                    }`}
                                >
                                    <div
                                        aria-hidden="true"
                                        className="w-9 h-9 border border-gray-400 rounded-full"
                                        style={{
                                            backgroundColor: colorData.colorHex,
                                        }}
                                    ></div>
                                </button>
                            ) : (
                                <Link
                                    href={`/catalog/${colorData.productSlug}`}
                                    aria-label={colorData.colorName}
                                    aria-current={isCurrent ? "page" : undefined}
                                    className={`p-1 rounded-full ${
                                        isCurrent
                                            ? "outline outline-1 outline-black rounded-full pointer-events-none"
                                            : ""
                                    }`}
                                    tabIndex={isCurrent ? -1 : undefined}
                                >
                                    <div
                                        aria-hidden="true"
                                        className="w-9 h-9 border border-gray-400 rounded-full"
                                        style={{
                                            backgroundColor: colorData.colorHex,
                                        }}
                                    ></div>
                                </Link>
                            )}
                        </Tooltip>
                    );
                })}
            </div>
        </div>
    );
}
