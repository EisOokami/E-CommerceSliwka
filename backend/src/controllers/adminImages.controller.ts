import type { Response } from "express";
import type { IAdminRequest } from "../types/types.js";
import * as adminImagesService from "../services/adminImages.service.js";
import { uuidSchema } from "../validators/validators.js";

export const listImages = async (req: IAdminRequest, res: Response) => {
    const productId =
        typeof req.query.productId === "string" && req.query.productId.trim()
            ? uuidSchema.parse(req.query.productId.trim())
            : undefined;

    const response = await adminImagesService.listFiles(productId);

    res.status(200).json(response);
};

export const uploadImage = async (req: IAdminRequest, res: Response) => {
    if (!req.file) {
        res.status(400).json({
            status: "error",
            message: "Image is required",
        });

        return;
    }

    const response = await adminImagesService.uploadImage(req.file, req);

    res.status(201).json(response);
};

export const deleteImage = async (req: IAdminRequest, res: Response) => {
    const validateData = uuidSchema.parse(req.params.id);

    await adminImagesService.deleteImage(validateData, req);

    res.status(201).json({ success: true });
};
