import mongoose from 'mongoose';
import userModel from '../models/userModel.js';
import productModel from '../models/productModel.js';

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const hasCleanKey = (val) => typeof val === 'string' && val.trim().length > 0;

// Add product to user cart
const addToCart = async (req, res) => {
    try {
        const userId = req.userId;
        const { itemId, size } = req.body;

        if (!hasCleanKey(itemId) || !isValidObjectId(itemId)) {
            return res.status(400).json({ success: false, message: 'Valid product ID is required' });
        }

        if (!hasCleanKey(size)) {
            return res.status(400).json({ success: false, message: 'Size is required' });
        }

        const cleanSize = size.trim();

        const [userData, productData] = await Promise.all([
            userModel.findById(userId),
            productModel.findById(itemId).select('_id')
        ]);

        if (!userData) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        if (!productData) {
            return res.status(404).json({ success: false, message: 'Product not found' });
        }

        const cartData =
            userData.cartData && typeof userData.cartData === 'object'
                ? { ...userData.cartData }
                : {};

        const itemSizes =
            cartData[itemId] && typeof cartData[itemId] === 'object'
                ? { ...cartData[itemId] }
                : {};

        itemSizes[cleanSize] = (Number(itemSizes[cleanSize]) || 0) + 1;
        cartData[itemId] = itemSizes;

        userData.cartData = cartData;
        userData.markModified('cartData');
        await userData.save();

        return res.json({ success: true, message: 'Added To Cart' });
    } catch (error) {
        console.log(error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Update user cart
const updateCart = async (req, res) => {
    try {
        const userId = req.userId;
        const { itemId, size, quantity } = req.body;

        if (!hasCleanKey(itemId) || !isValidObjectId(itemId)) {
            return res.status(400).json({ success: false, message: 'Valid product ID is required' });
        }

        if (!hasCleanKey(size)) {
            return res.status(400).json({ success: false, message: 'Size is required' });
        }

        const numericQuantity = Number(quantity);
        if (!Number.isInteger(numericQuantity) || numericQuantity < 0) {
            return res.status(400).json({ success: false, message: 'Quantity must be a non-negative whole number' });
        }

        const cleanSize = size.trim();

        const userData = await userModel.findById(userId);
        if (!userData) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        const cartData =
            userData.cartData && typeof userData.cartData === 'object'
                ? { ...userData.cartData }
                : {};

        const itemSizes =
            cartData[itemId] && typeof cartData[itemId] === 'object'
                ? { ...cartData[itemId] }
                : {};

        if (numericQuantity === 0) {
            delete itemSizes[cleanSize];
        } else {
            itemSizes[cleanSize] = numericQuantity;
        }

        if (Object.keys(itemSizes).length === 0) {
            delete cartData[itemId];
        } else {
            cartData[itemId] = itemSizes;
        }

        userData.cartData = cartData;
        userData.markModified('cartData');
        await userData.save();

        return res.json({ success: true, message: 'Cart Updated' });
    } catch (error) {
        console.log(error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Get user cart
const getUserCart = async (req, res) => {
    try {
        const userId = req.userId;
        const userData = await userModel.findById(userId).select('cartData');

        if (!userData) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        return res.json({ success: true, cartData: userData.cartData || {} });
    } catch (error) {
        console.log(error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

export { addToCart, updateCart, getUserCart };