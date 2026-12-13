import * as core from "@actions/core";

export const socketTimeoutEnvVar = "RUNS_ON_S3_SOCKET_TIMEOUT_SECONDS";

export interface S3RequestHandlerOptions {
    socketTimeout: number;
}

// The AWS SDK sets no timeout on its sockets by default, so a request whose
// connection stays open but silent (for example a CompleteMultipartUpload
// that never gets an answer) waits until the job's own timeout. With a socket
// timeout, the request fails with a TimeoutError after that many seconds
// without any traffic, and the SDK's default retry strategy tries it again.
// Slow transfers that keep moving are not affected.
export function getS3RequestHandlerOptions(
    env: NodeJS.ProcessEnv = process.env
): S3RequestHandlerOptions | undefined {
    const value = env[socketTimeoutEnvVar];
    if (value === undefined || value.trim() === "") {
        return undefined;
    }

    // 0 would mean "no timeout" to the SDK, so anything below a millisecond
    // is rejected rather than silently turned off.
    const socketTimeout = Math.round(Number(value) * 1000);
    if (!Number.isFinite(socketTimeout) || socketTimeout <= 0) {
        core.warning(
            `Ignoring ${socketTimeoutEnvVar}="${value}": expected a positive number of seconds.`
        );
        return undefined;
    }

    return { socketTimeout };
}
