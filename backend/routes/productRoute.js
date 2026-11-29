import express from 'express';
import multer from 'multer';
import {
    listProducts,
    addProduct,
    removeProduct,
    singleProduct,
    updateProduct
} from '../controllers/productController.js';
import upload from '../middleware/multer.js';
import adminAuth from '../middleware/adminAuth.js';

const productRouter = express.Router();

const productImageUpload = upload.fields([
    { name: 'image1', maxCount: 1 },
    { name: 'image2', maxCount: 1 },
    { name: 'image3', maxCount: 1 },
    { name: 'image4', maxCount: 1 }
]);

const handleProductUpload = (req, res, next) => {
    productImageUpload(req, res, (err) => {
        if (err instanceof multer.MulterError) {
            return res.status(400).json({ success: false, message: err.message });
        }
        if (err) {
            return res.status(400).json({ success: false, message: err.message || 'Image upload failed' });
        }
        return next();
    });
};

productRouter.post('/add', adminAuth, handleProductUpload, addProduct);
productRouter.post('/update', adminAuth, handleProductUpload, updateProduct);
productRouter.post('/remove', adminAuth, removeProduct);
productRouter.post('/single', singleProduct);
productRouter.get('/list', listProducts);

export default productRouter;