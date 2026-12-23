"use client";

import {
    ChangeEvent,
    useActionState,
    useEffect,
    useRef,
    useState,
} from "react";
import useProductStore from "@/stores/product";
import Image from "next/image";
import { toast } from "sonner";
import { PhotoProvider, PhotoView } from "react-photo-view";
import "react-photo-view/dist/react-photo-view.css";
import {
    deleteReviewAction,
    editReviewAction,
    updateProductAverageRatingAction,
    uploadReviewImageAction,
} from "@/data/main/actions/productActions";
import { getReviewsData } from "@/data/main/loaders";
import { getAppMedia } from "@/lib/utils";
import {
    ALLOWED_IMAGE_TYPES,
    MAX_IMAGE_SIZE_BYTES,
    MAX_REVIEW_IMAGES,
    imagesSchema,
} from "@/lib/schemas/main/image";
import { FaRegTrashCan } from "react-icons/fa6";
import { LuPencilLine } from "react-icons/lu";
import { MdDone } from "react-icons/md";
import { IoClose } from "react-icons/io5";
import { FiPlusCircle } from "react-icons/fi";
import { ReviewCommentProps } from "./ReviewComment.interfaces";
import { IImage } from "@/interfaces/interfaces";
import { IEditReviewAction } from "@/interfaces/data";

import RatingStars from "../ratingStars/RatingStars";
import Rating from "../rating/Rating";
import { ZodErrors } from "../zodErrors/ZodErrors";
import { StrapiErrors } from "../strapiErrors/StrapiErrors";
import AppImage from "../appImage/AppImage";

const INITIAL_STATE = {
    zodErrors: null,
    strapiErrors: null,
    message: null,
    strapiErrorsDetails: null,
    formData: null,
};

export default function ReviewComment({
    productDocumentId,
    review,
    user,
}: Readonly<ReviewCommentProps>) {
    const setUpdatedReviewsData = useProductStore(
        (state) => state.setUpdatedReviewsData,
    );
    const setUpdatedAverageRating = useProductStore(
        (state) => state.setUpdatedAverageRating,
    );
    const [showForm, setShowForm] = useState<boolean>(false);
    const [formState, formAction, isPending] = useActionState(
        handleSubmitEditReview,
        INITIAL_STATE,
    );
    const [rating, setRating] = useState<number>(review.rating);
    const [imagesFromReview, setImagesFromReview] = useState<IImage[] | null>(
        review.images,
    );
    const [imagesFromUpload, setImagesFromUpload] = useState<File[] | null>([]);
    const [previewUrls, setPreviewUrls] = useState<string[]>([]);
    const deleting = useRef(false);
    const [isDeleting, setIsDeleting] = useState(false);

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

    const handleEditReview = () => {
        setShowForm(!showForm);
    };

    const handleDeleteReview = async () => {
        if (deleting.current) {
            return;
        }

        deleting.current = true;

        setIsDeleting(true);

        try {
            const deletedReviewDocumentId = await deleteReviewAction(review.id);

            if (
                deletedReviewDocumentId &&
                typeof deletedReviewDocumentId.data === "string"
            ) {
                const updatedReviewsData =
                    await getReviewsData(productDocumentId);
                const updatedAverageRating =
                    await updateProductAverageRatingAction(productDocumentId);

                setUpdatedReviewsData(updatedReviewsData ?? null);
                setUpdatedAverageRating(updatedAverageRating);
            }
        } catch {
            toast.error(
                "Review update failed. Reload to check its current state.",
            );
        } finally {
            deleting.current = false;
            setIsDeleting(false);
        }
    };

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
        const currentTotal = (imagesFromReview?.length ?? 0) + existing.length;
        const availableSlots = Math.max(0, MAX_REVIEW_IMAGES - currentTotal);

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

    const handleDeleteImage = (
        index: number,
        type: "fromReview" | "fromUpload",
    ) => {
        if (imagesFromUpload && type === "fromUpload") {
            const updatedImages = imagesFromUpload.filter(
                (_, i) => i !== index,
            );

            setImagesFromUpload(updatedImages);
        }

        if (imagesFromReview && type === "fromReview") {
            const updatedImages = imagesFromReview.filter(
                (_, i) => i !== index,
            );

            setImagesFromReview(updatedImages);
        }
    };

    async function handleSubmitEditReview(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        prevState: any,
        formData: FormData,
    ): Promise<IEditReviewAction | undefined> {
        formData.delete("upload-images");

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
            const result = await editReviewAction(
                prevState,
                formData,
                imagesFromReview,
                [],
                review.id,
                review.publicationDate,
                review.product.id,
                rating,
            );

            if (result && !result.strapiErrors && !result.zodErrors) {
                let failedUploads = 0;

                if (selectedImages.length > 0) {
                    for (const image of selectedImages) {
                        const singleForm = new FormData();

                        singleForm.set("file", image);

                        const uploadResult = await uploadReviewImageAction(
                            review.id,
                            singleForm,
                        );

                        if (!uploadResult.ok) {
                            failedUploads += 1;
                        }
                    }
                }

                setImagesFromUpload([]);
                setShowForm(false);

                if (failedUploads > 0) {
                    toast.error(
                        `Review saved, but ${failedUploads} image(s) failed to upload. Edit the review to retry.`,
                    );
                } else if (result.message) {
                    toast.info(result.message);
                }

                try {
                    const [reviews, average] = await Promise.all([
                        getReviewsData(productDocumentId),
                        updateProductAverageRatingAction(productDocumentId),
                    ]);

                    setUpdatedReviewsData(reviews ?? null);
                    setUpdatedAverageRating(average);
                    setImagesFromReview(
                        reviews?.find((item) => item.id === review.id)
                            ?.images ?? [],
                    );
                } catch {
                    toast.error(
                        "Review saved, but the list could not be refreshed. Please reload.",
                    );
                }
            }

            return result;
        } catch (error) {
            console.error("[ReviewComment] submit failed:", error);

            return {
                ...INITIAL_STATE,
                strapiErrors: {
                    status: 500,
                    name: "UploadError",
                    message:
                        "Could not update your review. Please check your images (max 4 MB each) and try again.",
                    details: { errors: [] },
                },
                formData,
            };
        }
    }

    return (
        <article className="flex items-start gap-3 md:gap-5 p-3 md:p-5 bg-gray-100 rounded-xl">
            <div className="w-14 h-14">
                <Image
                    src={
                        review.user.avatar
                            ? `${getAppMedia(review.user.avatar.url)}`
                            : "/avatar.png"
                    }
                    width={70}
                    height={70}
                    alt={review.user.username}
                    className="aspect-square rounded-full object-cover"
                />
            </div>
            {showForm ? (
                <form action={formAction} className="grid gap-1 w-full">
                    <div className="flex justify-between items-start">
                        <div className="grid gap-1">
                            <h6 className="text-lg md:text-xl font-medium">
                                {review.user.username}
                            </h6>
                            <Rating
                                initialRating={review.rating}
                                onRate={setRating}
                                isEdited
                                starsClassName="text-xl md:text-2xl"
                            />
                            <span className="inline md:hidden text-gray-500">
                                {review.publicationDate}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="hidden md:inline text-gray-500">
                                {review.publicationDate}
                            </span>
                            {user.ok && user.data?.id === review.user.id && (
                                <>
                                    <button
                                        type="submit"
                                        disabled={isPending || isDeleting}
                                    >
                                        <MdDone className="text-xl hover:text-green-500 transition cursor-pointer" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleEditReview}
                                    >
                                        <IoClose className="text-xl hover:text-red-500 transition cursor-pointer" />
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                    <textarea
                        name="description"
                        id="description"
                        defaultValue={
                            formState?.formData
                                ?.get("description")
                                ?.toString() ?? review.description
                        }
                        className="text-gray-600 bg-gray-100"
                    ></textarea>
                    <div className="flex flex-wrap gap-3">
                        {imagesFromReview &&
                            imagesFromReview.map((image, i) => (
                                <div key={image.id} className="relative">
                                    <AppImage
                                        src={image.url}
                                        alt={
                                            image.alternativeText ??
                                            review.user.username
                                        }
                                        width={300}
                                        height={300}
                                        className="w-20 md:w-32 h-16 md:h-24 rounded-xl"
                                    />
                                    <button
                                        type="button"
                                        className="absolute -top-2 -right-2.5 w-min h-min p-1 text-white bg-red-500 rounded-full z-50"
                                        onClick={() =>
                                            handleDeleteImage(i, "fromReview")
                                        }
                                    >
                                        <IoClose className="text-lg" />
                                    </button>
                                </div>
                            ))}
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
                                            width={300}
                                            height={300}
                                            className="w-20 md:w-32 h-16 md:h-24 rounded-xl object-cover"
                                        />
                                        <button
                                            type="button"
                                            className="absolute -top-2 -right-2.5 w-min h-min p-1 text-white bg-red-500 rounded-full z-50"
                                            onClick={() =>
                                                handleDeleteImage(
                                                    i,
                                                    "fromUpload",
                                                )
                                            }
                                        >
                                            <IoClose className="text-lg" />
                                        </button>
                                    </div>
                                ) : null,
                            )}
                        <div
                            tabIndex={0}
                            onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                    document
                                        .getElementById("upload-images")
                                        ?.click();
                                }
                            }}
                        >
                            <label
                                htmlFor="upload-images"
                                className="grid place-content-center w-20 md:w-32 h-16 md:h-24 border-2 border-dashed border-gray-600 rounded-xl cursor-pointer"
                            >
                                <FiPlusCircle className="text-3xl text-gray-600" />
                            </label>
                            <input
                                type="file"
                                id="upload-images"
                                className="hidden"
                                multiple
                                onChange={onImageChange}
                                accept=".jpg, .jpeg, .png, .webp"
                            />
                        </div>
                    </div>
                    <ZodErrors error={formState?.zodErrors?.description} />
                    <ZodErrors error={formState?.zodErrors?.rating} />
                    <ZodErrors error={formState?.zodErrors?.images} />
                    {formState?.strapiErrorsDetails &&
                    formState?.strapiErrorsDetails.length ? (
                        formState?.strapiErrorsDetails.map((error, i) => (
                            <StrapiErrors key={i} error={error} />
                        ))
                    ) : (
                        <StrapiErrors error={formState?.strapiErrors} />
                    )}
                </form>
            ) : (
                <div className="grid gap-1 w-full">
                    <div className="flex justify-between items-start">
                        <div className="grid gap-1">
                            <h6 className="text-lg md:text-xl font-medium">
                                {review.user.username}
                            </h6>
                            <RatingStars
                                count={review.rating}
                                starsClassName="text-xl md:text-2xl"
                            />
                            <span className="inline md:hidden text-gray-500">
                                {review.publicationDate}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="hidden md:inline text-gray-500">
                                {review.publicationDate}
                            </span>
                            {user.ok && user.data?.id === review.user.id && (
                                <>
                                    <button onClick={handleEditReview}>
                                        <LuPencilLine className="text-xl hover:text-blue-500 transition cursor-pointer" />
                                    </button>
                                    <button
                                        disabled={isDeleting || isPending}
                                        onClick={handleDeleteReview}
                                    >
                                        <FaRegTrashCan className="text-xl hover:text-red-500 transition cursor-pointer" />
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                    <p className="text-gray-600 text-pretty">
                        {review.description
                            .split(" ")
                            .map((word) =>
                                word.length > 30
                                    ? word.match(/.{1,30}/g)?.join("\n")
                                    : word,
                            )
                            .join(" ")}
                    </p>
                    {review.images && (
                        <PhotoProvider>
                            <div className="flex flex-wrap gap-3">
                                {review.images.map((image, i) => (
                                    <PhotoView
                                        key={i}
                                        src={`${getAppMedia(image.url)}`}
                                    >
                                        <Image
                                            key={image.id}
                                            src={`${getAppMedia(image.url)}`}
                                            alt={
                                                image.alternativeText ??
                                                review.user.username
                                            }
                                            width={300}
                                            height={300}
                                            className="w-20 md:w-32 h-16 md:h-24 rounded-xl cursor-pointer object-cover"
                                        />
                                    </PhotoView>
                                ))}
                            </div>
                        </PhotoProvider>
                    )}
                </div>
            )}
        </article>
    );
}
