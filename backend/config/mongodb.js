import mongoose from "mongoose";

let connectionPromise = null;

const buildMongoUri = (rawUri) => {
    const trimmed = rawUri.trim();
    const queryIndex = trimmed.indexOf("?");
    const basePart = queryIndex === -1 ? trimmed : trimmed.slice(0, queryIndex);
    const queryPart = queryIndex === -1 ? "" : trimmed.slice(queryIndex);

    const hasDatabasePath = /^mongodb(\+srv)?:\/\/[^/]+\/[^/?]+/.test(basePart);
    if (hasDatabasePath) {
        return `${basePart}${queryPart}`;
    }

    const normalizedBase = basePart.replace(/\/+$/, "");
    return `${normalizedBase}/e-commerce${queryPart}`;
};

const connectDB = async () => {
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    if (!process.env.MONGODB_URI) {
        throw new Error("Missing MONGODB_URI environment variable.");
    }

    if (!connectionPromise) {
        mongoose.connection.once("connected", () => {
            console.log("DB Connected");
        });

        const uri = buildMongoUri(process.env.MONGODB_URI);
        connectionPromise = mongoose
            .connect(uri, {
                serverSelectionTimeoutMS: 10000
            })
            .catch((error) => {
                connectionPromise = null;
                console.error("MongoDB connection failed:", error.message);
                throw error;
            });
    }

    await connectionPromise;
    return mongoose.connection;
};

export default connectDB;