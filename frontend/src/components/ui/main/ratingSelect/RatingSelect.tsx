"use client";

import { memo, useRef, useState } from "react";
import useCatalogStore from "@/stores/catalog";
import useClickOutside from "@/hooks/UseClickOutside";
import { IoChevronDown } from "react-icons/io5";

const options = [
    { label: "All", value: "all" },
    { label: "5.0", value: "5.0" },
    { label: "Above 4.5", value: "4.5" },
    { label: "Above 4.0", value: "4.0" },
    { label: "Above 3.0", value: "3.0" },
    { label: "Below 3.0", value: "0.0" },
];

const RatingSelect = memo(function RatingSelect() {
    const setProductRating = useCatalogStore((state) => state.setProductRating);
    const [isMounted, setIsMounted] = useState<boolean>(false);
    const [isVisible, setIsVisible] = useState<boolean>(false);
    const [selectedValue, setSelectedValue] = useState("By rating");
    const selectRef = useRef<HTMLUListElement>(null);
    const btnRef = useRef<HTMLButtonElement>(null);

    useClickOutside(selectRef, () => handleCloseList(), [btnRef]);

    const handleOpenList = () => {
        setTimeout(() => setIsVisible(true), 10);
        setIsMounted(true);
    };

    const handleCloseList = () => {
        setTimeout(() => setIsMounted(false), 200);
        setIsVisible(false);
    };

    const toggleList = () => {
        if (isVisible) {
            handleCloseList();
        }

        if (!isVisible) {
            handleOpenList();
        }
    };

    const handleUpdateProductRating = (value: string, label: string) => {
        setProductRating(value);
        setSelectedValue(label);
        handleCloseList();
    };

    return (
        <div
            className="relative w-full md:w-52"
            onKeyDown={(event) => {
                if (event.key === "Escape" && isVisible) {
                    handleCloseList();

                    btnRef.current?.focus();
                }
            }}
            onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) {
                    handleCloseList();
                }
            }}
        >
            <button
                ref={btnRef}
                type="button"
                aria-haspopup="listbox"
                aria-expanded={isVisible}
                aria-label={`Filter by rating: ${selectedValue}`}
                className="flex justify-between items-center w-full px-4 py-2 text-left outline outline-1 outline-[#e5e7eb] focus:outline-black rounded-md"
                onClick={toggleList}
            >
                {selectedValue}
                <IoChevronDown aria-hidden="true" />
            </button>
            {isMounted && (
                <ul
                    ref={selectRef}
                    role="listbox"
                    aria-label="Rating filter options"
                    className={`absolute mt-1 w-full bg-white border border-gray-200 rounded-md shadow-md z-50 transition-all duration-200 ease-out ${
                        isVisible
                            ? "opacity-100 scale-100"
                            : "opacity-0 scale-90"
                    }`}
                >
                    {options.map((option) => (
                        <li
                            key={option.value}
                            role="option"
                            aria-selected={selectedValue === option.label}
                        >
                            <button
                                type="button"
                                onClick={() =>
                                    handleUpdateProductRating(
                                        option.value,
                                        option.label,
                                    )
                                }
                                className="text-left w-full px-4 py-2 hover:bg-gray-100 cursor-pointer transition"
                            >
                                {option.label}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
});

export default RatingSelect;
