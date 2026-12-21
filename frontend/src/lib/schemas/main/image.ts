import z from "zod";

export const MAX_REVIEW_IMAGES = 5;
export const MAX_IMAGE_SIZE_BYTES = 4 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
] as const;

export const imageSchema = z
    .instanceof(File)
    .refine((file) => {
        return file.size > 0 && file.size <= MAX_IMAGE_SIZE_BYTES;
    }, "Images must be between 1 byte and 4 MB.")
    .refine((file) => {
        return file.name.length <= 50;
    }, "Filename must not exceed 50 characters.")
    .refine((file) => {
        return (ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type);
    }, "Only JPEG, PNG, or WebP images are supported.");

export const imagesSchema = z
    .array(imageSchema)
    .max(MAX_REVIEW_IMAGES, "Upload no more than five images at a time.");
