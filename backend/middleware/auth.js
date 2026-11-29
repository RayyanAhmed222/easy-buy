import jwt from "jsonwebtoken";

const extractToken = (req) => {
    if (req.headers.token) {
        return String(req.headers.token).trim();
    }
    if (req.headers.authorization?.startsWith("Bearer ")) {
        return req.headers.authorization.slice(7).trim();
    }
    return "";
};

const authUser = async (req, res, next) => {
    const token = extractToken(req);

    if (!token) {
        return res.status(401).json({
            success: false,
            message: "Not Authorized. Login Again"
        });
    }

    if (!process.env.JWT_SECRET) {
        console.error("Missing JWT_SECRET environment variable");
        return res.status(500).json({
            success: false,
            message: "Server authentication configuration error"
        });
    }

    try {
        const tokenDecode = jwt.verify(token, process.env.JWT_SECRET);
        if (tokenDecode.purpose === "mfa_challenge") {
            return res.status(401).json({
                success: false,
                message: "Complete MFA verification first"
            });
        }

        req.userId = tokenDecode.id;
        req.userRole = tokenDecode.role;
        next();
    } catch (error) {
        console.log(error);
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token"
        });
    }
};

export default authUser;