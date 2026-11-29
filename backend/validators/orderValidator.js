import { z } from "zod";

const objectIdRegex = /^[a-f\d]{24}$/i;

export const ALLOWED_ORDER_STATUSES = [
    "Order Placed",
    "Packing",
    "Shipped",
    "Out for Delivery",
    "Delivered",
    "Cancelled"
];

export const orderItemSchema = z.object({
    _id: z.string().regex(objectIdRegex, "Invalid product ID").optional(),
    productId: z.string().regex(objectIdRegex, "Invalid product ID").optional(),
    id: z.string().regex(objectIdRegex, "Invalid product ID").optional(),
    size: z.string().trim().min(1, "Item size is required").optional(),
    quantity: z.coerce.number().int("Quantity must be a whole number").min(1, "Quantity must be at least 1")
}).refine((item) => Boolean(item._id || item.productId || item.id), {
    message: "Product ID is required for each item"
});

export const placeOrderSchema = z.object({
    items: z.array(orderItemSchema).min(1, "At least one item is required"),
    address: z.object({
        firstName: z.string().trim().min(1, "First name is required"),
        lastName: z.string().trim().min(1, "Last name is required"),
        email: z.string().trim().email("Valid email is required"),
        street: z.string().trim().min(1, "Street address is required"),
        city: z.string().trim().min(1, "City is required"),
        phone: z.string().trim().min(6, "Valid phone number is required"),
        state: z.string().trim().optional(),
        zipcode: z.string().trim().optional(),
        country: z.string().trim().optional()
    })
});

export const updateOrderStatusSchema = z.object({
    orderId: z.string().regex(objectIdRegex, "Valid Order ID is required"),
    status: z.enum(ALLOWED_ORDER_STATUSES, {
        errorMap: () => ({ message: "Invalid order status value" })
    })
});

export const cancelOrderSchema = z.object({
    orderId: z.string().regex(objectIdRegex, "Valid Order ID is required")
});