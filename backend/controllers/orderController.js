import mongoose from "mongoose";
import orderModel from "../models/orderModel.js";
import userModel from "../models/userModel.js";
import productModel from "../models/productModel.js";

const DEFAULT_ORDER_LIMIT = 50;
const MAX_ORDER_LIMIT = 200;

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const getItemProductId = (item) => item?._id || item?.productId || item?.id;

const ALLOWED_TRANSITIONS = {
    "Order Placed": new Set(["Packing", "Shipped", "Cancelled"]),
    "Packing": new Set(["Shipped", "Cancelled"]),
    "Shipped": new Set(["Out for Delivery", "Delivered"]),
    "Out for Delivery": new Set(["Delivered"]),
    "Delivered": new Set([]),
    "Cancelled": new Set([])
};

const CANCELLABLE_BY_USER = new Set(["Order Placed", "Packing"]);

const restoreOrderStock = async (items = []) => {
    for (const item of items) {
        const productId = getItemProductId(item);
        const qty = Number(item?.quantity);
        if (productId && isValidObjectId(productId) && Number.isInteger(qty) && qty > 0) {
            await productModel.findByIdAndUpdate(productId, { $inc: { stock: qty } });
        }
    }
};

// Place COD order with atomic stock reservation & server-side price calculation
const placeOrder = async (req, res) => {
    const reservedItems = [];

    try {
        const userId = req.userId;
        const { items, address } = req.body;

        if (!userId) {
            return res.status(401).json({ success: false, message: "Not Authorized. Login Again" });
        }

        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ success: false, message: "Order must contain at least one item" });
        }

        let serverAmount = 0;

        for (const item of items) {
            const productId = getItemProductId(item);
            const quantity = Number(item?.quantity);

            if (!productId || !isValidObjectId(productId)) {
                await restoreOrderStock(reservedItems);
                return res.status(400).json({ success: false, message: "Invalid product ID in order" });
            }

            if (!Number.isInteger(quantity) || quantity <= 0) {
                await restoreOrderStock(reservedItems);
                return res.status(400).json({ success: false, message: "Item quantity must be a positive whole number" });
            }

            const updatedProduct = await productModel.findOneAndUpdate(
                {
                    _id: productId,
                    $or: [{ stock: { $gte: quantity } }, { stock: { $exists: false } }]
                },
                {
                    $inc: { stock: -quantity }
                },
                {
                    new: true
                }
            ).select("price stock");

            if (!updatedProduct) {
                await restoreOrderStock(reservedItems);
                return res.status(409).json({
                    success: false,
                    message: "Insufficient stock for one or more items in your order"
                });
            }

            reservedItems.push({ _id: productId, quantity });
            serverAmount += Number(updatedProduct.price) * quantity;
        }

        const newOrder = new orderModel({
            userId,
            items,
            address,
            amount: serverAmount,
            status: "Order Placed",
            paymentMethod: "COD",
            payment: false,
            date: Date.now()
        });

        await newOrder.save();
        await userModel.findByIdAndUpdate(userId, { cartData: {} });

        return res.status(201).json({
            success: true,
            message: "Order Placed",
            orderId: newOrder._id
        });
    } catch (error) {
        await restoreOrderStock(reservedItems);
        req.log?.error("placeOrder failed", { error: error.message });
        console.error("placeOrder error:", error);
        return res.status(500).json({ success: false, message: "Failed to place order" });
    }
};

// All Orders - Admin
const allOrders = async (req, res) => {
    try {
        const hasPaginationParams = req.query.page !== undefined || req.query.limit !== undefined;
        const rawPage = Number.parseInt(req.query.page, 10);
        const rawLimit = Number.parseInt(req.query.limit, 10);

        const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
        const limit = Number.isInteger(rawLimit) && rawLimit > 0
            ? Math.min(rawLimit, MAX_ORDER_LIMIT)
            : DEFAULT_ORDER_LIMIT;

        const query = orderModel.find({}).sort({ date: -1 }).lean();

        if (hasPaginationParams) {
            const skip = (page - 1) * limit;
            const [orders, total] = await Promise.all([
                query.skip(skip).limit(limit),
                orderModel.countDocuments({})
            ]);

            return res.json({
                success: true,
                orders,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.max(1, Math.ceil(total / limit))
                }
            });
        }

        const orders = await query.limit(DEFAULT_ORDER_LIMIT);
        return res.json({ success: true, orders });
    } catch (error) {
        req.log?.error("allOrders failed", { error: error.message });
        console.error("allOrders error:", error);
        return res.status(500).json({ success: false, message: "Failed to fetch orders" });
    }
};

// User Orders
const userOrders = async (req, res) => {
    try {
        const userId = req.userId;
        const orders = await orderModel.find({ userId }).sort({ date: -1 }).lean();
        return res.json({ success: true, orders });
    } catch (error) {
        req.log?.error("userOrders failed", { error: error.message });
        console.error("userOrders error:", error);
        return res.status(500).json({ success: false, message: "Failed to fetch user orders" });
    }
};

// Update order status - Admin (with transition rules & stock restoration on cancel)
const updateStatus = async (req, res) => {
    try {
        const { orderId, status } = req.body;

        const order = await orderModel.findById(orderId);
        if (!order) {
            return res.status(404).json({ success: false, message: "Order not found" });
        }

        if (order.status === status) {
            return res.json({ success: true, message: "Status Updated" });
        }

        const allowedNext = ALLOWED_TRANSITIONS[order.status] || new Set();
        if (!allowedNext.has(status)) {
            return res.status(400).json({
                success: false,
                message: `Cannot change order status from "${order.status}" to "${status}"`
            });
        }

        if (status === "Cancelled") {
            await restoreOrderStock(order.items);
        }

        order.status = status;
        await order.save();

        return res.json({ success: true, message: "Status Updated" });
    } catch (error) {
        req.log?.error("updateStatus failed", { error: error.message });
        console.error("updateStatus error:", error);
        return res.status(500).json({ success: false, message: "Failed to update status" });
    }
};

// Cancel order - User (restores stock and removes order from DB)
const cancelOrder = async (req, res) => {
    try {
        const userId = req.userId;
        const { orderId } = req.body;

        const order = await orderModel.findOne({ _id: orderId, userId });
        if (!order) {
            return res.status(404).json({ success: false, message: "Order not found" });
        }

        if (!CANCELLABLE_BY_USER.has(order.status)) {
            return res.status(400).json({
                success: false,
                message: `Order cannot be cancelled once it is "${order.status}"`
            });
        }

        await restoreOrderStock(order.items);
        await orderModel.findOneAndDelete({ _id: orderId, userId });

        return res.json({ success: true, message: "Order cancelled successfully" });
    } catch (error) {
        req.log?.error("cancelOrder failed", { error: error.message });
        console.error("cancelOrder error:", error);
        return res.status(500).json({ success: false, message: "Failed to cancel order" });
    }
};

// Update payment status - Admin
const updatePaymentStatus = async (req, res) => {
    try {
        const { orderId, payment } = req.body;

        if (!orderId || !isValidObjectId(orderId)) {
            return res.status(400).json({ success: false, message: "Valid Order ID is required" });
        }

        if (typeof payment !== "boolean") {
            return res.status(400).json({ success: false, message: "Payment status must be true or false" });
        }

        const updatedOrder = await orderModel.findByIdAndUpdate(
            orderId,
            { payment },
            { new: true }
        );

        if (!updatedOrder) {
            return res.status(404).json({ success: false, message: "Order not found" });
        }

        return res.json({ success: true, message: "Payment status updated" });
    } catch (error) {
        req.log?.error("updatePaymentStatus failed", { error: error.message });
        console.error("updatePaymentStatus error:", error);
        return res.status(500).json({ success: false, message: "Failed to update payment status" });
    }
};

// Delete order - Admin
const deleteOrder = async (req, res) => {
    try {
        const { orderId } = req.body;

        if (!orderId || !isValidObjectId(orderId)) {
            return res.status(400).json({ success: false, message: "Valid Order ID is required" });
        }

        const deletedOrder = await orderModel.findByIdAndDelete(orderId);
        if (!deletedOrder) {
            return res.status(404).json({ success: false, message: "Order not found" });
        }

        return res.json({ success: true, message: "Order deleted successfully" });
    } catch (error) {
        req.log?.error("deleteOrder failed", { error: error.message });
        console.error("deleteOrder error:", error);
        return res.status(500).json({ success: false, message: "Failed to delete order" });
    }
};

export {
    placeOrder,
    allOrders,
    userOrders,
    updateStatus,
    cancelOrder,
    updatePaymentStatus,
    deleteOrder
};