"use client";

import { ChangeEvent, useActionState, useEffect, useState } from "react";
import useProductStore from "@/stores/product";
import Image from "next/image";
import { toast } from "sonner";
import {
    addReviewToProductAction,
    updateProductAverageRatingAction,
    uploadReviewImageAction,
} from "@/data/main/actions/productActions";
import { getReviewsData, getAllOrdersData } from "@/data/main/loaders";
import {
    ALLOWED_IMAGE_TYPES,
    MAX_IMAGE_SIZE_BYTES,
    MAX_REVIEW_IMAGES,
    imagesSchema,
} from "@/lib/schemas/main/image";
import { MdOutlineImage } from "react-icons/md";
import { IoClose } from "react-icons/io5";
import { ReviewInputProps } from "./ReviewInput.interfaces";

import WarningMsg from "../warningMsg/WarningMsg";
import Button from "../button/Button";
import Rating from "../rating/Rating";
import { StrapiErrors } from "../strapiErrors/StrapiErrors";
import { ZodErrors } from "../zodErrors/ZodErrors";

const INITIAL_STATE = {
    zodErrors: null,
    strapiErrors: null,
    message: null,
    strapiErrorsDetails: null,
    formData: null,
};

export default function ReviewInput({
    productData,
    user,
}: Readonly<ReviewInputProps>) {
    const setUpdatedReviewsData = useProductStore(
        (state) => state.setUpdatedReviewsData,
    );
    const setUpdatedAverageRating = useProductStore(
        (state) => state.setUpdatedAverageRating,
    );
    const [rating, setRating] = useState<number>(0);
    const [imagesFromUpload, setImagesFromUpload] = useState<File[] | null>(
        null,
    );
    const [previewUrls, setPreviewUrls] = useState<string[]>([]);
    const [formState, formAction, isPending] = useActionState(
        handleSubmitAddReview,
        INITIAL_STATE,
    );
    const [hasProduct, setHasProduct] = useState<boolean | null>(null);
    const [purchaseError, setPurchaseError] = useState("");

    useEffect(() => {
        if (!imagesFromUpload?.length) {
            setPreviewUrls([]);

            return;
        }

        const urls = imagesFromUpload.map((file) => URL.createObjectURL(file));

        setPreviewUrls(urls);

        return () => {
            urls.forEach((url) => URL.revokeObjectURL(url));
        };
    }, [imagesFromUpload]);

    useEffect(() => {
        setUpdatedReviewsData(productData.reviews);
        setUpdatedAverageRating(productData.averageRating);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        let active = true;

        if (!user.ok) {
            return;
        }

        getAllOrdersData()
            .then((result) => {
                if (active) {
                    setHasProduct(
                        !!result?.data.some(
                            (order) =>
                                order.isSuccess &&
                                order.deliveryStatus === "Delivered" &&
                                order.cartItems.some(
                                    (item) =>
                                        item.product.id === productData.id,
                                ),
                        ),
                    );
                }
            })
            .catch(() => {
                if (active) {
                    setPurchaseError(
                        "Purchase history could not be loaded. Please reload.",
                    );
                }
            });

        return () => {
            active = false;
        };
    }, [user.ok, productData.id]);

    if (!user.ok) {
        return (
            <WarningMsg message="Please sign in to your account to leave a comment." />
        );
    }

    if (user.error) {
        return (
            <WarningMsg
                message="An error occurred while processing the user. Please try
                    again later."
            />
        );
    }

    if (purchaseError) {
        return <WarningMsg message={purchaseError} />;
    }

    if (hasProduct === null) {
        return <WarningMsg message="Checking purchase history..." />;
    }

    if (!hasProduct) {
        return (
            <WarningMsg message="You must purchase this product to leave a comment." />
        );
    }

    const onImageChange = (event: ChangeEvent<HTMLInputElement>) => {
        if (!event.target.files) {
            return;
        }

        const filesArray = Array.from(event.target.files);
        event.target.value = "";

        const validFiles: File[] = [];

        filesArray.forEach((file) => {
            if (
                !(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)
            ) {
                toast.error(
                    `${file.name}: only JPEG, PNG, or WebP images are supported.`,
                );

                return;
            }

            if (file.size === 0 || file.size > MAX_IMAGE_SIZE_BYTES) {
                toast.error(`${file.name}: image must be 4 MB or smaller.`);

                return;
            }

            if (file.name.length > 50) {
                toast.error(
                    `${file.name}: filename must not exceed 50 characters.`,
                );

                return;
            }

            validFiles.push(file);
        });

        if (!validFiles.length) {
            return;
        }

        const existing = imagesFromUpload ?? [];
        const availableSlots = Math.max(0, MAX_REVIEW_IMAGES - existing.length);

        if (availableSlots === 0 || validFiles.length > availableSlots) {
            toast.error(
                `You can attach up to ${MAX_REVIEW_IMAGES} images per review.`,
            );
        }

        const nextFiles = validFiles.slice(0, availableSlots);

        if (nextFiles.length) {
            setImagesFromUpload([...existing, ...nextFiles]);
        }
    };

    const handleDeleteImage = (index: number) => {
        if (!imagesFromUpload) {
            return;
        }

        const updatedImages = imagesFromUpload.filter((_, i) => i !== index);

        setImagesFromUpload(updatedImages);
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async function handleSubmitAddReview(prevState: any, formData: FormData) {
        formData.delete("images");

        const selectedImages = imagesFromUpload ?? [];
        const validatedImages = imagesSchema.safeParse(selectedImages);

        if (!validatedImages.success) {
            return {
                ...INITIAL_STATE,
                zodErrors: {
                    images: validatedImages.error.issues.map(
                        (issue) => issue.message,
                    ),
                },
                formData,
            };
        }

        try {
            const result = await addReviewToProductAction(
                prevState,
                formData,
                [],
                rating,
                productData.id,
            );

            if (result && !result.strapiErrors && !result.zodErrors) {
                let failedUploads = 0;

                if (result.reviewId && selectedImages.length > 0) {
                    for (const image of selectedImages) {
                        const singleForm = new FormData();

                        singleForm.set("file", image);

                        const uploadResult = await uploadReviewImageAction(
                            result.reviewId,
                            singleForm,
                        );

                        if (!uploadResult.ok) {
                            failedUploads += 1;
                        }
                    }
                }

                setRating(0);
                setImagesFromUpload(null);

                if (failedUploads > 0) {
                    toast.error(
                        `Review saved, but ${failedUploads} image(s) failed to upload. Edit the review to retry.`,
                    );
                } else if (result.message) {
                    toast.info(result.message);
                }

                try {
                    const [reviews, average] = await Promise.all([
                        getReviewsData(productData.id),
                        updateProductAverageRatingAction(productData.id),
                    ]);

                    setUpdatedReviewsData(reviews ?? null);
                    setUpdatedAverageRating(average);
                } catch {
                    toast.error(
                        "Review saved, but the list could not be refreshed. Reload before submitting again.",
                    );
                }
            }

            return result;
        } catch (error) {
            console.error("[ReviewInput] submit failed:", error);

            return {
                ...INITIAL_STATE,
                strapiErrors: {
                    status: 500,
                    name: "UploadError",
                    message:
                        "Could not submit your review. Please check your images (max 4 MB each) and try again.",
                    details: { errors: [] },
                },
                formData,
            };
        }
    }

    return (
        <form action={formAction} className="grid gap-5">
            <div className="flex items-center gap-2 px-5 md:px-10 py-2.5 md:py-5 border rounded-xl focus-within:ring-2 focus-within:ring-neutral-900 focus-within:ring-offset-1">
                <textarea
                    name="description"
                    aria-label="Write your review"
                    placeholder="Write your review..."
                    rows={1}
                    className="w-full md:text-xl focus-visible:outline-none focus-visible:ring-0"
                    defaultValue={
                        formState?.formData?.get("description")?.toString() ??
                        ""
                    }
                />
                <input
                    type="file"
                    id="images"
                    multiple
                    onChange={onImageChange}
                    className="hidden"
                    accept=".jpg, .jpeg, .png, .webp"
                />
                <label
                    htmlFor="images"
                    tabIndex={0}
                    aria-label="Attach review images"
                    className="rounded p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
                    onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            document.getElementById("images")?.click();
                        }
                    }}
                >
                    <MdOutlineImage className="text-2xl md:text-3xl text-gray-500 cursor-pointer" aria-hidden="true" />
                </label>
            </div>
            <div className="grid md:flex md:justify-between md:items-start gap-3">
                <div className="flex flex-wrap gap-2">
                    {imagesFromUpload &&
                        imagesFromUpload.map((image, i) =>
                            previewUrls[i] ? (
                                <div
                                    key={`${image.name}-${i}`}
                                    className="relative"
                                >
                                    <Image
                                        unoptimized
                                        src={previewUrls[i]}
                                        alt={image.name}
                                        width={200}
                                        height={200}
                                        className="w-20 h-20 object-cover rounded"
                                    />
                                    <button
                                        type="button"
                                        aria-label={`Remove image ${image.name}`}
                                        className="absolute -top-2 -right-2.5 w-min h-min p-1 text-white bg-red-600 rounded-full z-40"
                                        onClick={() => handleDeleteImage(i)}
                                    >
                                        <IoClose className="text-lg" aria-hidden="true" />
                                    </button>
                                </div>
                            ) : null,
                        )}
                </div>
                <div className="grid md:flex md:justify-end md:items-center gap-3 md:gap-5">
                    <div className="flex items-start gap-2">
                        <p className="w-max md:text-lg">Select rating:</p>
                        <Rating
                            starsClassName="text-2xl"
                            isEdited
                            onRate={setRating}
                            currentRating={rating}
                        />
                    </div>
                    {isPending ? (
                        <Button
                            text="Loading"
                            theme="dark"
                            type="button"
                            isLoading
                            className="w-full md:min-w-48 text-sm md:text-base"
                        />
                    ) : (
                        <Button
                            text="Send review"
                            theme="dark"
                            type="submit"
                            className="w-full md:min-w-48 text-sm md:text-base"
                        />
                    )}
                </div>
            </div>
            {formState?.strapiErrorsDetails &&
            formState?.strapiErrorsDetails.length ? (
                formState?.strapiErrorsDetails.map((error, i) => (
                    <StrapiErrors key={i} error={error} />
                ))
            ) : (
                <StrapiErrors error={formState?.strapiErrors} />
            )}
            <div className="grid gap-1 md:min-w-72">
                <ZodErrors error={formState?.zodErrors?.description} />
                <ZodErrors error={formState?.zodErrors?.rating} />
                <ZodErrors error={formState?.zodErrors?.images} />
            </div>
        </form>
    );
}
