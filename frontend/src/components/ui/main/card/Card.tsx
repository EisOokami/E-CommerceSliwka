"use client";

import { memo, useEffect, useRef, useState } from "react";
import useWishlistStore from "@/stores/wishlist";
import useGlobalStore from "@/stores/global";
import Link from "next/link";
import { toast } from "sonner";
import {
    addProductToWishlistAction,
    deleteProductFromWishlistAction,
} from "@/data/main/actions/productActions";
import { getProductsInWishlistCount } from "@/data/main/loaders";
import { BiCommentDetail } from "react-icons/bi";
import { GoHeart, GoHeartFill } from "react-icons/go";
import { FaStar } from "react-icons/fa";
import { CardProps } from "./Card.interfaces";

import Button from "@/components/ui/main/button/Button";
import AppImage from "../appImage/AppImage";

const Card = memo(function Card({
    productDocumentId,
    imageSrc,
    imageAlt,
    name,
    price,
    isDiscount,
    discountedPrice,
    averageRating,
    reviewsCount,
    quantity,
    inStock,
    buttonHref,
}: Readonly<CardProps>) {
    const wishlist = useWishlistStore((state) => state.wishlist);
    const setProductsInWishlist = useWishlistStore(
        (state) => state.setProductsInWishlist,
    );
    const productsInWishlist = useWishlistStore(
        (state) => state.productsInWishlist,
    );
    const setProductsInWishlistCount = useGlobalStore(
        (state) => state.setProductsInWishlistCount,
    );
    const [wishlistDocumentId, setWishlistDocumentId] = useState<
        string | undefined
    >(undefined);
    const busy = useRef(false);

    useEffect(() => {
        if (wishlist.length) {
            setWishlistDocumentId(
                wishlist.find(
                    (wishlist) => wishlist.product.id === productDocumentId,
                )?.id,
            );
        }
    }, [productDocumentId, wishlist]);

    const showToast = (ok: boolean, message: string) => {
        const toastFn = ok ? toast.success : toast.error;
        const borderColor = ok ? "border-green-500" : "border-red-500";

        toastFn(message, {
            className: `text-xl border-l-8 ${borderColor}`,
        });
    };

    const handleAddProductToWishlist = async () => {
        if (busy.current) {
            return;
        }

        busy.current = true;

        try {
            const result = await addProductToWishlistAction(productDocumentId);

            if (result.ok) {
                setProductsInWishlist([
                    ...productsInWishlist,
                    productDocumentId,
                ]);
                setWishlistDocumentId(result.wishlistDocumentId);

                const updatedProductsInWishlistCount =
                    await getProductsInWishlistCount();

                setProductsInWishlistCount(updatedProductsInWishlistCount);
            }

            showToast(result.ok, result.message);
        } catch {
            toast.error("Wishlist could not be updated. Please reload.");
        } finally {
            busy.current = false;
        }
    };

    const handleDeleteProductFromWishlist = async () => {
        if (busy.current) {
            return;
        }

        busy.current = true;

        try {
            if (!wishlistDocumentId) {
                return;
            }

            const result =
                await deleteProductFromWishlistAction(wishlistDocumentId);

            if (result.ok) {
                setProductsInWishlist(
                    productsInWishlist.filter((id) => id !== productDocumentId),
                );

                const updatedProductsInWishlistCount =
                    await getProductsInWishlistCount();

                setProductsInWishlistCount(updatedProductsInWishlistCount);
            }

            showToast(result.ok, result.message);
        } catch {
            toast.error("Wishlist could not be updated. Please reload.");
        } finally {
            busy.current = false;
        }
    };

    const isInWishlist = productsInWishlist.includes(productDocumentId);

    return (
        <article className="group relative grid justify-items-center gap-3 xl:min-h-[500px] p-3 md:p-8 bg-white border border-gray-200 rounded-3xl hover:shadow-lg transition">
            <div className="absolute top-3 right-3 z-10">
                {isInWishlist ? (
                    <button
                        type="button"
                        aria-label={`Remove ${name} from wishlist`}
                        aria-pressed={true}
                        className="h-min p-2 md:p-3 bg-gray-100 hover:bg-gray-100/50 rounded-full transition hover:scale-105"
                        onClick={handleDeleteProductFromWishlist}
                    >
                        <GoHeartFill className="text-2xl md:text-3xl text-red-500" aria-hidden="true" />
                    </button>
                ) : (
                    <button
                        type="button"
                        aria-label={`Add ${name} to wishlist`}
                        aria-pressed={false}
                        className="h-min p-2 md:p-3 bg-gray-100/50 hover:bg-gray-100 rounded-full transition hover:scale-105"
                        onClick={handleAddProductToWishlist}
                    >
                        <GoHeart className="text-2xl md:text-3xl text-gray-500" aria-hidden="true" />
                    </button>
                )}
            </div>
            <div className="grid grid-rows-[min-content_1fr]">
                <div className="grid place-content-center">
                    <Link href={buttonHref} aria-hidden="true" tabIndex={-1}>
                        <AppImage
                            src={imageSrc}
                            alt={imageAlt}
                            width={250}
                            height={250}
                            className="size-32 sm:size-48 xl:size-64 object-contain transition-transform group-hover:scale-105"
                        />
                    </Link>
                </div>
                <div className="grid justify-items-center gap-1 md:gap-3">
                    <div className="grid place-content-between md:place-content-baseline">
                        <Link
                            href={buttonHref}
                            className="text-center sm:text-lg font-medium after:absolute after:inset-0 after:rounded-3xl"
                        >
                            {name}
                        </Link>
                        <div className="flex justify-center items-center gap-1 sm:gap-2">
                            <div className="flex items-center gap-1">
                                <FaStar className="text-base md:text-2xl text-yellow-300" aria-hidden="true" />
                                <span className="text-sm md:text-lg">
                                    {averageRating}
                                </span>
                            </div>
                            <div className="flex items-center gap-1">
                                <BiCommentDetail className="text-sm md:text-lg text-gray-600" aria-hidden="true" />
                                <span className="text-sm md:text-lg text-gray-600">
                                    {reviewsCount}
                                </span>
                            </div>
                        </div>
                    </div>
                    <div className="grid content-end justify-items-center gap-2 h-full">
                        {isDiscount && discountedPrice ? (
                            <div className="grid">
                                <span className="text-center text-sm md:text-lg text-gray-500 line-through font-semibold">
                                    <span className="sr-only">Original price </span>${price}
                                </span>
                                <span className="text-xl md:text-3xl font-semibold">
                                    ${discountedPrice}
                                </span>
                            </div>
                        ) : (
                            <span className="text-xl md:text-3xl font-semibold">
                                ${price}
                            </span>
                        )}
                        <Button
                            isLink
                            href={buttonHref}
                            theme="dark"
                            text={quantity && inStock ? "Buy Now" : "Out of stock"}
                            inline={!(quantity && inStock)}
                            className="relative z-10 md:w-max text-xs sm:text-sm md:text-base"
                        />
                    </div>
                </div>
            </div>
        </article>
    );
});

export default Card;
