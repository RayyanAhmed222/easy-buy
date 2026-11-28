import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_SECRET_KEY
});

export const uploadAvatarToCloudinary = async (imageUrl, userKey) => {
    if (!imageUrl) return null;

    const result = await cloudinary.uploader.upload(imageUrl, {
        folder: "easybuy/avatars",
        public_id: `avatar_${userKey}`,
        overwrite: true,
        transformation: [{ width: 300, height: 300, crop: "fill", gravity: "face" }]
    });

    return result.secure_url;
};