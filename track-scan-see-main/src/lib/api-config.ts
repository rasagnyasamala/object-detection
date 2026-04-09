// API Configuration for Flask Backend Connection
// Update these settings to point to your local GPU server

export interface ApiConfig {
  baseUrl: string;
  timeout: number;
  retryAttempts: number;
}

// Default configuration - use relative path to go through Vite proxy
export const DEFAULT_API_CONFIG: ApiConfig = {
  baseUrl: "",  // Use empty string to go through Vite proxy
  timeout: 120000, // 120 seconds
  retryAttempts: 3,
};

// Force proxy - no LS override
export const getApiConfig = (): ApiConfig => DEFAULT_API_CONFIG;

// Save API config to localStorage
export const saveApiConfig = (config: Partial<ApiConfig>): void => {
  const current = getApiConfig();
  const updated = { ...current, ...config };
  localStorage.setItem("yolov8_api_config", JSON.stringify(updated));
};

// API Endpoints
export const API_ENDPOINTS = {
  health: "/api/health",
  detectImage: "/api/detect/image",
  detectTraffic: "/api/detect/traffic",
  detectVideo: "/api/detect/video",
  detectWebcam: "/api/detect/webcam",
  history: "/api/history",
} as const;
