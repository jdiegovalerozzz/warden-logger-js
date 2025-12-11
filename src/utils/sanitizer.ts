const DEFAULT_SENSITIVE_FIELDS = [
  "password",
  "token",
  "authorization",
  "secret",
  "credit_card",
  "cvv",
];

export const sanitizeData = (
  data: any,
  sensitiveFields: string[] = DEFAULT_SENSITIVE_FIELDS
): any => {
  if (!data) return data;

  if (data instanceof Date) {
    return data;
  }

  if (typeof data === "object" && data !== null) {
    if (Array.isArray(data)) {
      return data.map((item) => sanitizeData(item, sensitiveFields));
    }

    const sanitized: any = {};
    for (const key in data) {
      if (Object.prototype.hasOwnProperty.call(data, key)) {
        const lowerKey = key.toLowerCase();

        if (sensitiveFields.some((field) => lowerKey.includes(field))) {
          sanitized[key] = "*****";
        } else {
          sanitized[key] = sanitizeData(data[key], sensitiveFields);
        }
      }
    }
    return sanitized;
  }

  return data;
};