import fs from "fs";
import { v2 as cloudinary } from "cloudinary";
import productModel from "../models/productModel.js";

const DEFAULT_PRODUCT_LIMIT = 50;
const MAX_PRODUCT_LIMIT = 200;
const PRODUCT_CACHE_TTL_MS = 15 * 1000;
const MAX_PRODUCT_CACHE_ENTRIES = 100;
const MAX_PRODUCT_IMAGES = 4;

const productCache = new Map();
const inFlightListRequests = new Map();

const clearProductCache = () => {
    productCache.clear();
    inFlightListRequests.clear();
};

const cleanupTempFiles = async (files = []) => {
    await Promise.allSettled(
        files
            .filter((file) => file?.path)
            .map((file) => fs.promises.unlink(file.path).catch(() => {}))
    );
};

const getCachedListPayload = (cacheKey) => {
    const entry = productCache.get(cacheKey);
    if (!entry) return null;
    if (Date.now() >= entry.expiresAt) {
        productCache.delete(cacheKey);
        return null;
    }
    return entry.payload;
};

const setCachedListPayload = (cacheKey, payload) => {
    if (productCache.has(cacheKey)) {
        productCache.delete(cacheKey);
    } else if (productCache.size >= MAX_PRODUCT_CACHE_ENTRIES) {
        const oldestKey = productCache.keys().next().value;
        if (oldestKey !== undefined) {
            productCache.delete(oldestKey);
        }
    }

    productCache.set(cacheKey, {
        payload,
        expiresAt: Date.now() + PRODUCT_CACHE_TTL_MS
    });
};

const parseSizes = (sizes) => {
    if (Array.isArray(sizes)) {
        return sizes.map((s) => String(s).trim()).filter(Boolean);
    }
    if (typeof sizes === "string" && sizes.trim()) {
        const parsed = JSON.parse(sizes);
        if (Array.isArray(parsed)) {
            return parsed.map((s) => String(s).trim()).filter(Boolean);
        }
    }
    return null;
};

const parseBoolean = (val, fallback = false) => {
    if (typeof val === "boolean") return val;
    if (typeof val === "string") {
        if (val.toLowerCase() === "true") return true;
        if (val.toLowerCase() === "false") return false;
    }
    return fallback;
};

const extractCloudinaryPublicId = (url) => {
    try {
        if (!url || !url.includes("res.cloudinary.com")) return null;
        const withoutQuery = url.split("?")[0];
        const uploadIndex = withoutQuery.indexOf("/upload/");
        if (uploadIndex === -1) return null;

        let publicIdWithExt = withoutQuery.slice(uploadIndex + "/upload/".length);
        publicIdWithExt = publicIdWithExt.replace(/^v\d+\//, "");
        return publicIdWithExt.replace(/\.[^/.]+$/, "");
    } catch {
        return null;
    }
};

// Keeps slot index aligned with image1..image4 (undefined if that slot was not uploaded)
const getUploadedFiles = (files) => [
    files?.image1?.[0],
    files?.image2?.[0],
    files?.image3?.[0],
    files?.image4?.[0]
];

const addProduct = async (req, res) => {
    const slottedImages = getUploadedFiles(req.files);
    const images = slottedImages.filter(Boolean);

    try {
        const {
            name,
            description,
            price,
            category,
            gender,
            subCategory,
            subSubCategory,
            sizes,
            bestSeller
        } = req.body;

        const numericPrice = Number(price);
        if (!name?.trim() || !description?.trim() || !category?.trim() || !subCategory?.trim() || !subSubCategory?.trim()) {
            await cleanupTempFiles(images);
            return res.status(400).json({ success: false, message: "All required product fields must be provided" });
        }

        if (!Number.isFinite(numericPrice) || numericPrice < 0) {
            await cleanupTempFiles(images);
            return res.status(400).json({ success: false, message: "Price must be a valid non-negative number" });
        }

        let parsedSizes;
        try {
            parsedSizes = parseSizes(sizes);
        } catch {
            await cleanupTempFiles(images);
            return res.status(400).json({ success: false, message: "Invalid sizes format" });
        }

        if (!parsedSizes || parsedSizes.length === 0) {
            await cleanupTempFiles(images);
            return res.status(400).json({ success: false, message: "At least one size is required" });
        }

        if (images.length === 0) {
            return res.status(400).json({ success: false, message: "At least one product image is required" });
        }

        const imageUrl = await Promise.all(
            images.map(async (file) => {
                const result = await cloudinary.uploader.upload(file.path, { resource_type: "image" });
                return result.secure_url;
            })
        );

        const product = new productModel({
            name: name.trim(),
            description: description.trim(),
            price: numericPrice,
            category: category.trim(),
            gender: typeof gender === "string" ? gender.trim() : "",
            subCategory: subCategory.trim(),
            subSubCategory: subSubCategory.trim(),
            sizes: parsedSizes,
            bestSeller: parseBoolean(bestSeller, false),
            image: imageUrl,
            date: Date.now()
        });

        await product.save();
        clearProductCache();
        await cleanupTempFiles(images);
        return res.status(201).json({ success: true, message: "Product Added" });
    } catch (error) {
        await cleanupTempFiles(images);
        console.error("addProduct error:", error);
        return res.status(500).json({ success: false, message: "Failed to add product" });
    }
};

const listProducts = async (req, res) => {
    try {
        const hasPaginationParams = req.query.page !== undefined || req.query.limit !== undefined;
        const rawPage = Number.parseInt(req.query.page, 10);
        const rawLimit = Number.parseInt(req.query.limit, 10);

        const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
        const limit = Number.isInteger(rawLimit) && rawLimit > 0
            ? Math.min(rawLimit, MAX_PRODUCT_LIMIT)
            : DEFAULT_PRODUCT_LIMIT;

        const filter = {};
        if (typeof req.query.category === "string" && req.query.category.trim()) {
            filter.category = req.query.category.trim();
        }
        if (typeof req.query.subCategory === "string" && req.query.subCategory.trim()) {
            filter.subCategory = req.query.subCategory.trim();
        }
        if (typeof req.query.subSubCategory === "string" && req.query.subSubCategory.trim()) {
            filter.subSubCategory = req.query.subSubCategory.trim();
        }
        if (req.query.bestSeller !== undefined) {
            filter.bestSeller = parseBoolean(req.query.bestSeller, false);
        }

        const cacheKey = JSON.stringify({
            hasPaginationParams,
            page,
            limit,
            filter
        });

        const cachedPayload = getCachedListPayload(cacheKey);
        if (cachedPayload) {
            return res.json(cachedPayload);
        }

        let pendingPromise = inFlightListRequests.get(cacheKey);
        if (!pendingPromise) {
            pendingPromise = (async () => {
                const query = productModel.find(filter).sort({ date: -1 }).lean();

                if (hasPaginationParams) {
                    const skip = (page - 1) * limit;
                    const [products, total] = await Promise.all([
                        query.skip(skip).limit(limit),
                        productModel.countDocuments(filter)
                    ]);

                    return {
                        success: true,
                        products,
                        pagination: {
                            page,
                            limit,
                            total,
                            totalPages: Math.max(1, Math.ceil(total / limit))
                        }
                    };
                }

                const products = await query.limit(DEFAULT_PRODUCT_LIMIT);
                return { success: true, products };
            })()
                .then((payload) => {
                    setCachedListPayload(cacheKey, payload);
                    return payload;
                })
                .finally(() => {
                    inFlightListRequests.delete(cacheKey);
                });

            inFlightListRequests.set(cacheKey, pendingPromise);
        }

        const payload = await pendingPromise;
        return res.json(payload);
    } catch (error) {
        console.error("listProducts error:", error);
        return res.status(500).json({ success: false, message: "Failed to fetch products" });
    }
};

const removeProduct = async (req, res) => {
    try {
        const { id } = req.body;
        if (!id) {
            return res.status(400).json({ success: false, message: "Product ID is required" });
        }

        const deleted = await productModel.findByIdAndDelete(id);
        if (!deleted) {
            return res.status(404).json({ success: false, message: "Product not found" });
        }

        if (Array.isArray(deleted.image) && deleted.image.length > 0) {
            await Promise.allSettled(
                deleted.image.map((url) => {
                    const publicId = extractCloudinaryPublicId(url);
                    return publicId
                        ? cloudinary.uploader.destroy(publicId, { resource_type: "image" })
                        : Promise.resolve();
                })
            );
        }

        clearProductCache();
        return res.json({ success: true, message: "Product Removed" });
    } catch (error) {
        console.error("removeProduct error:", error);
        return res.status(500).json({ success: false, message: "Failed to remove product" });
    }
};

const singleProduct = async (req, res) => {
    try {
        const { productId } = req.body;
        if (!productId) {
            return res.status(400).json({ success: false, message: "Product ID is required" });
        }

        const product = await productModel.findById(productId).lean();
        if (!product) {
            return res.status(404).json({ success: false, message: "Product not found" });
        }

        return res.json({ success: true, product });
    } catch (error) {
        console.error("singleProduct error:", error);
        return res.status(500).json({ success: false, message: "Failed to fetch product" });
    }
};

const updateProduct = async (req, res) => {
    const slottedImages = getUploadedFiles(req.files);
    const uploadedFiles = slottedImages.filter(Boolean);

    try {
        const {
            id,
            name,
            description,
            price,
            category,
            gender,
            subCategory,
            subSubCategory,
            sizes,
            bestSeller
        } = req.body;

        if (!id) {
            await cleanupTempFiles(uploadedFiles);
            return res.status(400).json({ success: false, message: "Product ID is required" });
        }

        const product = await productModel.findById(id);
        if (!product) {
            await cleanupTempFiles(uploadedFiles);
            return res.status(404).json({ success: false, message: "Product not found" });
        }

        if (name !== undefined) {
            if (!String(name).trim()) {
                await cleanupTempFiles(uploadedFiles);
                return res.status(400).json({ success: false, message: "Product name cannot be empty" });
            }
            product.name = String(name).trim();
        }

        if (description !== undefined) {
            if (!String(description).trim()) {
                await cleanupTempFiles(uploadedFiles);
                return res.status(400).json({ success: false, message: "Product description cannot be empty" });
            }
            product.description = String(description).trim();
        }

        if (price !== undefined) {
            const numericPrice = Number(price);
            if (!Number.isFinite(numericPrice) || numericPrice < 0) {
                await cleanupTempFiles(uploadedFiles);
                return res.status(400).json({ success: false, message: "Price must be a valid non-negative number" });
            }
            product.price = numericPrice;
        }

        if (category !== undefined && String(category).trim()) {
            product.category = String(category).trim();
        }

        if (gender !== undefined) {
            product.gender = String(gender).trim();
        }

        if (subCategory !== undefined && String(subCategory).trim()) {
            product.subCategory = String(subCategory).trim();
        }

        if (subSubCategory !== undefined && String(subSubCategory).trim()) {
            product.subSubCategory = String(subSubCategory).trim();
        }

        if (sizes !== undefined) {
            let parsedSizes;
            try {
                parsedSizes = parseSizes(sizes);
            } catch {
                await cleanupTempFiles(uploadedFiles);
                return res.status(400).json({ success: false, message: "Invalid sizes format" });
            }
            if (!parsedSizes || parsedSizes.length === 0) {
                await cleanupTempFiles(uploadedFiles);
                return res.status(400).json({ success: false, message: "At least one size is required" });
            }
            product.sizes = parsedSizes;
        }

        if (bestSeller !== undefined) {
            product.bestSeller = parseBoolean(bestSeller, product.bestSeller);
        }

        const imageUrl = Array.isArray(product.image) ? [...product.image] : [];

        for (let i = 0; i < MAX_PRODUCT_IMAGES; i++) {
            const file = slottedImages[i];
            if (!file) continue;

            const oldUrl = imageUrl[i];
            const oldPublicId = extractCloudinaryPublicId(oldUrl);

            const result = await cloudinary.uploader.upload(file.path, {
                resource_type: "image"
            });
            imageUrl[i] = result.secure_url;

            if (oldPublicId) {
                await cloudinary.uploader.destroy(oldPublicId, { resource_type: "image" }).catch(() => {});
            }
        }

        product.image = imageUrl.filter(Boolean);
        await product.save();
        clearProductCache();
        await cleanupTempFiles(uploadedFiles);

        return res.json({ success: true, message: "Product Updated" });
    } catch (error) {
        await cleanupTempFiles(uploadedFiles);
        console.error("updateProduct error:", error);
        return res.status(500).json({ success: false, message: "Failed to update product" });
    }
};

export { addProduct, listProducts, removeProduct, singleProduct, updateProduct };