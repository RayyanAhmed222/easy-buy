import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        description: { type: String, required: true, trim: true },
        price: { type: Number, required: true, min: 0 },
        image: { type: [String], required: true },
        category: { type: String, required: true, trim: true },
        gender: { type: String, trim: true, default: "" },
        subCategory: { type: String, required: true, trim: true },
        subSubCategory: { type: String, required: true, trim: true },
        sizes: { type: [String], required: true },
        bestSeller: { type: Boolean, default: false },
        date: { type: Number, required: true }
    },
    { minimize: false }
);

productSchema.index({ date: -1 });
productSchema.index({ category: 1, subCategory: 1, subSubCategory: 1 });
productSchema.index({ bestSeller: 1, date: -1 });

const productModel = mongoose.models.product || mongoose.model("product", productSchema);

export default productModel;