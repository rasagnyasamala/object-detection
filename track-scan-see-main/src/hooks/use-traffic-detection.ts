import { useMutation, useQueryClient } from "@tanstack/react-query";
import { getApiConfig, API_ENDPOINTS } from "@/lib/api-config";
import type {
  ImageDetectionResult,
  DetectionSettings,
} from "@/lib/detection-types";

// Helper function to get current user ID from localStorage
function getCurrentUserId(): string | null {
  try {
    const userStr = localStorage.getItem("user");
    if (userStr) {
      const user = JSON.parse(userStr);
      return user?.id || null;
    }
  } catch {
    // Ignore parse errors
  }
  return null;
}

// Helper function to update user stats
async function updateUserStats(detectionCount: number) {
  const userId = getCurrentUserId();
  if (!userId) return;
  
  const config = getApiConfig();
  try {
    await fetch(`${config.baseUrl}/api/auth/stats/${userId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ detectionCount }),
    });
  } catch {
    // Silently fail - stats tracking is not critical
  }
}

// Generic API fetch function
async function apiFetch<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const config = getApiConfig();
  const url = `${config.baseUrl}${endpoint}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), config.timeout);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        ...options?.headers,
      },
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`API Error: ${response.status} ${response.statusText}`);
    }

    return response.json();
  } catch (error) {
    clearTimeout(timeoutId);
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Request timeout");
    }
    throw error;
  }
}

// Traffic detection hook - uses /api/detect/traffic endpoint with license_plate_model
export function useTrafficDetection() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      file,
      settings,
    }: {
      file: File;
      settings?: Partial<DetectionSettings>;
    }) => {
      const formData = new FormData();
      formData.append("image", file);
      if (settings) {
        formData.append("settings", JSON.stringify(settings));
      }

      return apiFetch<ImageDetectionResult>(API_ENDPOINTS.detectImage, {
        method: "POST",
        body: formData,
      });

    },
    onSuccess: (data) => {
      // Track user stats - count the number of detections
      const detectionCount = data?.detections?.length || 1;
      updateUserStats(detectionCount);
      queryClient.invalidateQueries({ queryKey: ["history"] });
    },
  });
}
