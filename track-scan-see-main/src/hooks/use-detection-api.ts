import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getApiConfig, API_ENDPOINTS } from "@/lib/api-config";
import type {
  ImageDetectionResult,
  VideoDetectionResult,
  HealthStatus,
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

// Health check hook
export function useHealthCheck() {
  return useQuery<HealthStatus>({
    queryKey: ["health"],
    queryFn: () => apiFetch<HealthStatus>(API_ENDPOINTS.health),
    refetchInterval: 30000, // Check every 30 seconds
    retry: 1,
  });
}

// Image detection hook
export function useImageDetection() {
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
        // Don't set Content-Type header, let browser set it with boundary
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

// Video detection hook
export function useVideoDetection() {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState(0);

  const mutation = useMutation({
    mutationFn: async ({
      file,
      settings,
    }: {
      file: File;
      settings?: Partial<DetectionSettings>;
    }) => {
      const formData = new FormData();
      formData.append("video", file);
      if (settings) {
        formData.append("settings", JSON.stringify(settings));
      }

      // For video, we might want to use XHR for progress tracking
      return new Promise<VideoDetectionResult>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        const config = getApiConfig();

        xhr.open("POST", `${config.baseUrl}${API_ENDPOINTS.detectVideo}`);

        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            setProgress(Math.round((e.loaded / e.total) * 50)); // Upload is 50% of progress
          }
        };

        xhr.onprogress = (e) => {
          if (e.lengthComputable) {
            setProgress(50 + Math.round((e.loaded / e.total) * 50)); // Download is other 50%
          }
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              resolve(JSON.parse(xhr.responseText));
            } catch {
              reject(new Error("Invalid response format"));
            }
          } else {
            reject(new Error(`API Error: ${xhr.status}`));
          }
        };

        xhr.onerror = () => reject(new Error("Network error"));
        xhr.ontimeout = () => reject(new Error("Request timeout"));
        xhr.timeout = config.timeout;

        xhr.send(formData);
      });
    },
    onSuccess: (data) => {
      // Track user stats - count the number of detections from summary
      const detectionCount = data?.summary?.totalDetections || 1;
      updateUserStats(detectionCount);
      queryClient.invalidateQueries({ queryKey: ["history"] });
      setProgress(0);
    },
    onError: () => {
      setProgress(0);
    },
  });

  return { ...mutation, progress };
}

// Detection history hook
export function useDetectionHistory() {
  return useQuery<(ImageDetectionResult | VideoDetectionResult)[]>({
    queryKey: ["history"],
    queryFn: () => apiFetch(API_ENDPOINTS.history),
  });
}

// Mock detection for demo purposes (when backend is not connected)
export function useMockDetection() {
  const [isProcessing, setIsProcessing] = useState(false);

  const mockImageDetection = useCallback(
    async (file: File): Promise<ImageDetectionResult> => {
      setIsProcessing(true);

      // Simulate processing delay
      await new Promise((resolve) => setTimeout(resolve, 1500));

      const imageUrl = URL.createObjectURL(file);

      const result: ImageDetectionResult = {
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        imageUrl,
        detections: [
          {
            id: "1",
            class: "person",
            category: "person",
            confidence: 0.95,
            boundingBox: { x: 0.2, y: 0.15, width: 0.25, height: 0.6 },
            label: "Person",
            color: "hsl(230, 80%, 55%)",
          },
          {
            id: "2",
            class: "car",
            category: "vehicle",
            confidence: 0.88,
            boundingBox: { x: 0.55, y: 0.4, width: 0.35, height: 0.3 },
            label: "Car",
            color: "hsl(165, 70%, 45%)",
          },
          {
            id: "3",
            class: "dog",
            category: "animal",
            confidence: 0.72,
            boundingBox: { x: 0.1, y: 0.6, width: 0.15, height: 0.2 },
            label: "Dog",
            color: "hsl(280, 70%, 55%)",
          },
        ],
        processingTime: 1523,
        modelUsed: "YOLOv8m",
      };

      setIsProcessing(false);
      return result;
    },
    []
  );

  const mockVideoDetection = useCallback(
    async (file: File): Promise<VideoDetectionResult> => {
      setIsProcessing(true);

      // Simulate processing delay
      await new Promise((resolve) => setTimeout(resolve, 3000));

      const videoUrl = URL.createObjectURL(file);

      const result: VideoDetectionResult = {
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        videoUrl,
        frames: [
          {
            frameNumber: 1,
            timestamp: 0,
            detections: [
              {
                id: "1",
                class: "car",
                category: "vehicle",
                confidence: 0.94,
                boundingBox: { x: 0.2, y: 0.3, width: 0.3, height: 0.25 },
                label: "Car",
                color: "hsl(165, 70%, 45%)",
              },
              {
                id: "2",
                class: "person",
                category: "person",
                confidence: 0.91,
                boundingBox: { x: 0.6, y: 0.2, width: 0.15, height: 0.4 },
                label: "Person",
                color: "hsl(230, 80%, 55%)",
              },
            ],
          },
        ],
        summary: {
          totalDetections: 847,
          byClass: { car: 245, person: 312, truck: 156, bus: 45, motorcycle: 67, license_plate: 22 },
          averageConfidence: 0.89,
          uniquePlates: ["DL7CAB1234", "MH12XY5678", "KA03AB9012"],
        },
        processingTime: 12500,
        modelUsed: "YOLOv8m",
      };

      setIsProcessing(false);
      return result;
    },
    []
  );

  return { mockImageDetection, mockVideoDetection, isProcessing };
}
