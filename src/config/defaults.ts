import { WardenConfig } from "../index";

export const DEFAULT_CONFIG = {
  storage: {
    strategy: "memory",
    config: {
      max_records: 5000,
    },
  },
  capture: {
    capture_body: true,
    request_headers: true,
    response_headers: true,
    exclude_paths: [],
    mask_fields: ["password", "token", "authorization", "credit_card"],
  },
  monitoring: {
    enabled: true,
    endpoint: "/warden",
    auth: {
      enabled: false,
    },
  },
};
