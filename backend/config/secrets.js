import { SecretsManagerClient, GetSecretValueCommand } from "@aws-sdk/client-secrets-manager";

export async function loadAwsSecrets() {
    const secretId = process.env.AWS_SECRET_NAME?.trim();
    const region = process.env.AWS_REGION?.trim();

    // Agar AWS_SECRET_NAME set nahi hai toh normal .env / Vercel env chalne dega
    if (!secretId || !region) {
        return;
    }

    const accessKeyId = process.env.AWS_ACCESS_KEY_ID?.trim();
    const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY?.trim();

    if ((accessKeyId && !secretAccessKey) || (!accessKeyId && secretAccessKey)) {
        throw new Error(
            "Incomplete AWS credentials: provide both AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY or omit both to use default credentials."
        );
    }

    const client = new SecretsManagerClient({
        region,
        ...(accessKeyId && secretAccessKey
            ? {
                  credentials: {
                      accessKeyId,
                      secretAccessKey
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

    let parsed;
    try {
        parsed = JSON.parse(response.SecretString);
    } catch {
        throw new Error("AWS secret value is not valid JSON");
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("AWS secret JSON root must be an object");
    }

    for (const [key, value] of Object.entries(parsed)) {
        const cleanKey = key.trim();
        if (!cleanKey || value === undefined || value === null) continue;

        if (!process.env[cleanKey]) {
            process.env[cleanKey] = String(value);
        }
    }
}