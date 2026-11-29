import { v2 as cloudinary } from "cloudinary";
import productModel from "../models/productModel.js";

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

const getUploadedFiles = (files) => [
    files?.image1?.[0],
    files?.image2?.[0],
    files?.image3?.[0],
    files?.image4?.[0]
];

const addProduct = async (req, res) => {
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
            return res.status(400).json({ success: false, message: "All required product fields must be provided" });
        }

        if (!Number.isFinite(numericPrice) || numericPrice < 0) {
            return res.status(400).json({ success: false, message: "Price must be a valid non-negative number" });
        }

        let parsedSizes;
        try {
            parsedSizes = parseSizes(sizes);
        } catch {
            return res.status(400).json({ success: false, message: "Invalid sizes format" });
        }

        if (!parsedSizes || parsedSizes.length === 0) {
            return res.status(400).json({ success: false, message: "At least one size is required" });
        }

        const images = getUploadedFiles(req.files).filter(Boolean);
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
        return res.status(201).json({ success: true, message: "Product Added" });
    } catch (error) {
        console.log(error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

const listProducts = async (req, res) => {
    try {
        const products = await productModel.find({}).sort({ date: -1 });
        return res.json({ success: true, products });
    } catch (error) {
        console.log(error);
        return res.status(500).json({ success: false, message: error.message });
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

        return res.json({ success: true, message: "Product Removed" });
    } catch (error) {
        console.log(error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

const singleProduct = async (req, res) => {
    try {
        const { productId } = req.body;
        if (!productId) {
            return res.status(400).json({ success: false, message: "Product ID is required" });
        }

        const product = await productModel.findById(productId);
        if (!product) {
            return res.status(404).json({ success: false, message: "Product not found" });
        }

        return res.json({ success: true, product });
    } catch (error) {
        console.log(error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

const updateProduct = async (req, res) => {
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
            return res.status(400).json({ success: false, message: "Product ID is required" });
        }

        const product = await productModel.findById(id);
        if (!product) {
            return res.status(404).json({ success: false, message: "Product not found" });
        }

        if (name !== undefined) {
            if (!String(name).trim()) {
                return res.status(400).json({ success: false, message: "Product name cannot be empty" });
            }
            product.name = String(name).trim();
        }

        if (description !== undefined) {
            if (!String(description).trim()) {
                return res.status(400).json({ success: false, message: "Product description cannot be empty" });
            }
            product.description = String(description).trim();
        }

        if (price !== undefined) {
            const numericPrice = Number(price);
            if (!Number.isFinite(numericPrice) || numericPrice < 0) {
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
                return res.status(400).json({ success: false, message: "Invalid sizes format" });
            }
            if (!parsedSizes || parsedSizes.length === 0) {
                return res.status(400).json({ success: false, message: "At least one size is required" });
            }
            product.sizes = parsedSizes;
        }

        if (bestSeller !== undefined) {
            product.bestSeller = parseBoolean(bestSeller, product.bestSeller);
        }

        const imageUrl = [...product.image];
        const newImages = getUploadedFiles(req.files);

        for (let i = 0; i < newImages.length; i++) {
            if (newImages[i]) {
                const oldPublicId = extractCloudinaryPublicId(imageUrl[i]);
                const result = await cloudinary.uploader.upload(newImages[i].path, {
                    resource_type: "image"
                });
                imageUrl[i] = result.secure_url;

                if (oldPublicId) {
                    await cloudinary.uploader.destroy(oldPublicId, { resource_type: "image" }).catch(() => {});
                }
            }
        }

        product.image = imageUrl;
        await product.save();

        return res.json({ success: true, message: "Product Updated" });
    } catch (error) {
        console.log(error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

export { addProduct, listProducts, removeProduct, singleProduct, updateProduct };