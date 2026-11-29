import { ZodError } from "zod";

export const validateBody = (schema) => (req, res, next) => {
    try {
        req.body = schema.parse(req.body);
        next();
    } catch (err) {
        if (err instanceof ZodError) {
            return res.status(400).json({
                success: false,
                message: err.issues[0]?.message || "Invalid request payload",
                errors: err.issues.map((issue) => ({
                    field: issue.path.join("."),
                    message: issue.message
                }))
            });
        }
        next(err);
    }
};