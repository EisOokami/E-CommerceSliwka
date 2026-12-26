"use client";

import { memo, useEffect, useState } from "react";
import { twMerge } from "tailwind-merge";
import { FaStar, FaRegStar } from "react-icons/fa6";
import { RatingProps } from "./Rating.interfaces";

const Rating = memo(function Rating({
    maxStars = 5,
    currentRating,
    onRate,
    initialRating = 0,
    isEdited = false,
    starsClassName = "",
}: Readonly<RatingProps>) {
    const [rating, setRating] = useState<number>(initialRating);
    const [hover, setHover] = useState<number | null>(null);

    useEffect(() => {
        if (typeof currentRating === "number") {
            setRating(currentRating);
        }
    }, [currentRating]);

    const handleClick = (value: number) => {
        setRating(value);

        if (onRate) {
            onRate(value);
        }
    };

    if (!isEdited) {
        return (
            <div
                className="flex items-center gap-0.5"
                role="img"
                aria-label={`Rated ${rating} out of ${maxStars} stars`}
            >
                {[...Array(rating)].map((_, index) => (
                    <span key={index + 20} aria-hidden="true">
                        <FaStar
                            className={twMerge(
                                `text-yellow-300 ${starsClassName}`,
                            )}
                        />
                    </span>
                ))}
                {[...Array(Math.max(0, maxStars - rating))].map((_, index) => (
                    <span key={index} aria-hidden="true">
                        <FaRegStar
                            className={twMerge(
                                `text-gray-300 ${starsClassName}`,
                            )}
                        />
                    </span>
                ))}
            </div>
        );
    }

    return (
        <div
            className="flex items-center gap-0.5"
            role="group"
            aria-label="Star rating"
        >
            {[...Array(rating)].map((_, index) => {
                const value = index + 1;

                return (
                    <button
                        key={index + 20}
                        type="button"
                        aria-label={`Rate ${value} out of ${maxStars} stars`}
                        aria-pressed={rating === value}
                        onMouseEnter={() => setHover(value)}
                        onMouseLeave={() => setHover(null)}
                        onClick={() => handleClick(value)}
                    >
                        <FaStar
                            aria-hidden="true"
                            className={twMerge(
                                `transition-colors duration-200 ${
                                    (hover ?? rating) >= value
                                        ? "text-yellow-300"
                                        : "text-gray-300"
                                } cursor-pointer ${starsClassName}`,
                            )}
                        />
                    </button>
                );
            })}
            {[...Array(Math.max(0, maxStars - rating))].map((_, index) => {
                const value = rating + index + 1;

                return (
                    <button
                        key={index}
                        type="button"
                        aria-label={`Rate ${value} out of ${maxStars} stars`}
                        aria-pressed={rating === value}
                        onMouseEnter={() => setHover(value)}
                        onMouseLeave={() => setHover(null)}
                        onClick={() => handleClick(value)}
                    >
                        <FaRegStar
                            aria-hidden="true"
                            className={twMerge(
                                `transition-colors duration-200 ${
                                    (hover ?? value) >= value
                                        ? "text-yellow-300"
                                        : "text-gray-300"
                                } cursor-pointer ${starsClassName}`,
                            )}
                        />
                    </button>
                );
            })}
        </div>
    );
});

export default Rating;
