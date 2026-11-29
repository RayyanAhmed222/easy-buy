import { v2 as cloudinary } from "cloudinary";

const connectCloudinary = () => {
    const { CLOUDINARY_NAME, CLOUDINARY_API_KEY, CLOUDINARY_SECRET_KEY } = process.env;

    if (!CLOUDINARY_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_SECRET_KEY) {
        throw new Error(
            "Missing Cloudinary environment variables: CLOUDINARY_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_SECRET_KEY are required."
        );
    }

    cloudinary.config({
        cloud_name: CLOUDINARY_NAME.trim(),
        api_key: CLOUDINARY_API_KEY.trim(),
        api_secret: CLOUDINARY_SECRET_KEY.trim(),
        secure: true
    });
};

export default connectCloudinary;