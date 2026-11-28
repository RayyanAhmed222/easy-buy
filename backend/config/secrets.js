import { SecretsManagerClient, GetSecretValueCommand } from "@aws-sdk/client-secrets-manager";

export async function loadAwsSecrets() {
    const secretId = process.env.AWS_SECRET_NAME;
    const region = process.env.AWS_REGION;

    // Agar AWS_SECRET_NAME set nahi hai toh normal .env / Vercel env chalne dega
    if (!secretId || !region) {
        return;
    }

    const client = new SecretsManagerClient({
        region,
        ...(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
            ? {
                  credentials: {
                      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
                      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
                  }
              }
            : {})
    });

    const response = await client.send(
        new GetSecretValueCommand({ SecretId: secretId })
    );

    if (!response.SecretString) {
        throw new Error("AWS secret value is empty");
    }

    const parsed = JSON.parse(response.SecretString);
    for (const [key, value] of Object.entries(parsed)) {
        if (value !== undefined && value !== null) {
            process.env[key] = String(value);
        }
    }
}