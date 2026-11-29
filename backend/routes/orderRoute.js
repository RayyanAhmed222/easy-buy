import express from "express";
import {
    placeOrder,
    allOrders,
    userOrders,
    updateStatus,
    cancelOrder,
    updatePaymentStatus,
    deleteOrder
} from "../controllers/orderController.js";
import { validateBody } from "../middleware/validate.js";
import {
    placeOrderSchema,
    updateOrderStatusSchema,
    cancelOrderSchema
} from "../validators/orderValidator.js";
import adminAuth from "../middleware/adminAuth.js";
import authUser from "../middleware/auth.js";

const orderRouter = express.Router();

// Admin routes
orderRouter.post("/list", adminAuth, allOrders);
orderRouter.post("/status", adminAuth, validateBody(updateOrderStatusSchema), updateStatus);
orderRouter.post("/payment-status", adminAuth, updatePaymentStatus);
orderRouter.post("/delete", adminAuth, deleteOrder);

// User routes
orderRouter.post("/place", authUser, validateBody(placeOrderSchema), placeOrder);
orderRouter.post("/userorders", authUser, userOrders);
orderRouter.post("/cancel", authUser, validateBody(cancelOrderSchema), cancelOrder);

export default orderRouter;