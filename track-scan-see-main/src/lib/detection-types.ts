// Detection Types and Interfaces

export type DetectionClass = 
  | "person" 
  | "male" 
  | "female" 
  | "cat" 
  | "dog" 
  | "car" 
  | "bus" 
  | "truck" 
  | "bicycle" 
  | "motorcycle" 
  | "license_plate";

export type DetectionCategory = "person" | "animal" | "vehicle" | "plate";

export interface BoundingBox {
  x: number;      // Top-left x coordinate (0-1 normalized)
  y: number;      // Top-left y coordinate (0-1 normalized)
  width: number;  // Width (0-1 normalized)
  height: number; // Height (0-1 normalized)
}

export interface Detection {
  id: string;
  class: DetectionClass;
  category: DetectionCategory;
  confidence: number; // 0-1
  boundingBox: BoundingBox;
  label: string;
  color: string;
  // For license plates
  plateText?: string;
  plateConfidence?: number;
  isConfirmed?: boolean;
  // Traffic analysis (added to first detection)
  trafficAnalysis?: TrafficAnalysis;
}

// Traffic analysis data
export interface TrafficAnalysis {
  totalVehicles: number;
  carCount: number;
  truckCount: number;
  busCount: number;
  motorcycleCount: number;
  bicycleCount: number;
  licensePlatesDetected: number;
  confirmedPlates: number;
  platesWithText: number;
  trafficDensity: 'low' | 'medium' | 'high';
  plateDetectionRate: number;
  extractedPlates: ConfirmedPlate[];
}

// Confirmed plate information
export interface ConfirmedPlate {
  text: string;
  avg_confidence: number;
  detection_count: number;
}

export interface ImageDetectionResult {
  id: string;
  timestamp: string;
  imageUrl: string;
  annotatedImageUrl?: string;
  detections: Detection[];
  processingTime: number; // milliseconds
  modelUsed: string;
  confirmedPlates?: ConfirmedPlate[];
  // Traffic analysis can be at root level or in detections
  trafficAnalysis?: TrafficAnalysis;
}

export interface VideoDetectionResult {
  id: string;
  timestamp: string;
  videoUrl: string;
  annotatedVideoUrl?: string;
  frames: FrameDetection[];
  summary: DetectionSummary;
  processingTime: number;
  modelUsed: string;
}

export interface FrameDetection {
  frameNumber: number;
  timestamp: number; // seconds
  detections: Detection[];
}

export interface DetectionSummary {
  totalDetections: number;
  byClass: Record<DetectionClass, number>;
  averageConfidence: number;
  uniquePlates: string[];
}

export interface HealthStatus {
  status: "online" | "offline" | "error";
  gpuAvailable: boolean;
  gpuName?: string;
  cudaVersion?: string;
  modelLoaded: boolean;
  modelVersion?: string;
  uptime: number;
}

export interface DetectionSettings {
  confidenceThreshold: number;
  iouThreshold: number;
  maxDetections: number;
  enableOcr: boolean;
  modelSize: "n" | "s" | "m" | "l" | "x";
}

export const DEFAULT_DETECTION_SETTINGS: DetectionSettings = {
  confidenceThreshold: 0.1, // Very low threshold for live webcam detection
  iouThreshold: 0.45,
  maxDetections: 100,
  enableOcr: true,
  modelSize: "m",
};

// Helper function to get category from class
export const getCategoryFromClass = (cls: DetectionClass): DetectionCategory => {
  if (["person", "male", "female"].includes(cls)) return "person";
  if (["cat", "dog"].includes(cls)) return "animal";
  if (["car", "bus", "truck", "bicycle", "motorcycle"].includes(cls)) return "vehicle";
  return "plate";
};

// Get color based on category
export const getCategoryColor = (category: DetectionCategory): string => {
  const colors: Record<DetectionCategory, string> = {
    person: "hsl(230, 80%, 55%)",
    animal: "hsl(280, 70%, 55%)",
    vehicle: "hsl(165, 70%, 45%)",
    plate: "hsl(38, 92%, 50%)",
  };
  return colors[category];
};

// Get confidence level
export const getConfidenceLevel = (confidence: number): "high" | "medium" | "low" => {
  if (confidence >= 0.8) return "high";
  if (confidence >= 0.5) return "medium";
  return "low";
};
