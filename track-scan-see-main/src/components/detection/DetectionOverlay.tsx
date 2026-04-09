import React from "react";
import type { Detection } from "@/lib/detection-types";

interface DetectionOverlayProps {
  detections: Detection[];
  imageWidth: number;
  imageHeight: number;
  containerWidth: number;
  containerHeight: number;
  selectedId?: string;
  onSelect?: (detection: Detection) => void;
}

export function DetectionOverlay({
  detections,
  imageWidth,
  imageHeight,
  containerWidth,
  containerHeight,
  selectedId,
  onSelect,
}: DetectionOverlayProps) {
  // Don't render if dimensions are invalid
  if (imageWidth <= 0 || imageHeight <= 0 || detections.length === 0 || containerWidth <= 0 || containerHeight <= 0) {
    return null;
  }

  const scale = Math.min(containerWidth / imageWidth, containerHeight / imageHeight);
  const offsetX = (containerWidth - imageWidth * scale) / 2;
  const offsetY = (containerHeight - imageHeight * scale) / 2;

  return (
    <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 10 }}>
      <svg
        className="w-full h-full"
        viewBox={`0 0 ${containerWidth} ${containerHeight}`}
        preserveAspectRatio="none"
        style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
      >
        {detections.map((detection) => {
          const bbox = detection.boundingBox;
          // Ensure bounding box values are valid (0-1 range)
          const x = offsetX + Math.max(0, Math.min(1, bbox.x)) * imageWidth * scale;
          const y = offsetY + Math.max(0, Math.min(1, bbox.y)) * imageHeight * scale;
          const width = Math.max(0, Math.min(1, bbox.width)) * imageWidth * scale;
          const height = Math.max(0, Math.min(1, bbox.height)) * imageHeight * scale;

          const isSelected = selectedId === detection.id;
          const strokeWidth = isSelected ? 4 : 3;

          return (
            <g key={detection.id}>
              {/* Bounding box */}
              <rect
                x={x}
                y={y}
                width={width}
                height={height}
                fill="none"
                stroke={detection.color || "#3b82f6"}
                strokeWidth={strokeWidth}
                className="pointer-events-auto cursor-pointer"
                onClick={() => onSelect?.(detection)}
                style={{ filter: 'drop-shadow(0 0 4px rgba(0,0,0,0.5))' }}
              />

              {/* Label background */}
              <rect
                x={x}
                y={Math.max(0, y - 25)}
                width={Math.max(100, detection.label.length * 7 + 10)}
                height={20}
                fill={detection.color || "#3b82f6"}
                rx={4}
                className="pointer-events-auto cursor-pointer"
                onClick={() => onSelect?.(detection)}
                opacity={0.9}
              />

              {/* Label text */}
              <text
                x={x + 5}
                y={Math.max(15, y - 8)}
                fill="white"
                fontSize="12"
                fontWeight="bold"
                className="pointer-events-auto cursor-pointer select-none"
                onClick={() => onSelect?.(detection)}
              >
                {detection.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
