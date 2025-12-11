// Helper to reconstruct response body from captured chunks
export const reconstructResponseBody = (chunks: Buffer[]): any => {
  if (chunks.length === 0) return null;

  try {
    const bodyBuffer = Buffer.concat(chunks);
    const bodyStr = bodyBuffer.toString("utf8");

    try {
      return JSON.parse(bodyStr);
    } catch {
      return bodyStr;
    }
  } catch (error) {
    return "[Error decoding response body]";
  }
};

export const truncateBody = (body: any, maxKb: number = 50): any => {
  if (!body) return body;

  try {
    const str = JSON.stringify(body);
    const maxBytes = maxKb * 1024;

    if (Buffer.byteLength(str) > maxBytes) {
      return {
        _truncated: true,
        message: `Body too large (> ${maxKb}KB). Truncated by Warden.`,
        preview: str.substring(0, 100) + "...",
      };
    }
    return body;
  } catch (e) {
    return "[Error processing body size]";
  }
};
