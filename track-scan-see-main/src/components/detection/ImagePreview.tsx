import React, { useState, useRef, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ZoomIn, ZoomOut, RotateCcw, Download, Maximize2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { DetectionOverlay } from "./DetectionOverlay";
import type { Detection } from "@/lib/detection-types";

interface ImagePreviewProps {
  src: string;
  alt?: string;
  detections?: Detection[];
  showControls?: boolean;
  selectedDetectionId?: string;
  onDetectionSelect?: (detection: Detection) => void;
  onDownload?: () => void;
  className?: string;
}

export function ImagePreview({
  src,
  alt = "Preview",
  detections = [],
  showControls = true,
  selectedDetectionId,
  onDetectionSelect,
  onDownload,
  className,
}: ImagePreviewProps) {
  const [zoom, setZoom] = useState(1);
  const [imageDimensions, setImageDimensions] = useState({ width: 0, height: 0 });
  const [containerDimensions, setContainerDimensions] = useState({ width: 0, height: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (imageRef.current) {
      const updateDimensions = () => {
        if (imageRef.current) {
          // Use natural dimensions for accurate bounding box scaling
          const naturalWidth = imageRef.current.naturalWidth;
          const naturalHeight = imageRef.current.naturalHeight;

          if (naturalWidth > 0 && naturalHeight > 0) {
            setImageDimensions({
              width: naturalWidth,
              height: naturalHeight,
            });
          } else {
            // Fallback to displayed dimensions if natural not available
            setImageDimensions({
              width: imageRef.current.offsetWidth,
              height: imageRef.current.offsetHeight,
            });
          }
        }

        // Update container dimensions
        if (containerRef.current) {
          const rect = containerRef.current.getBoundingClientRect();
          setContainerDimensions({
            width: rect.width,
            height: rect.height,
          });
        }
      };

      const img = imageRef.current;
      img.addEventListener("load", updateDimensions);
      window.addEventListener("resize", updateDimensions);

      // Update immediately if image is already loaded
      if (img.complete) {
        updateDimensions();
      }

      return () => {
        img.removeEventListener("load", updateDimensions);
        window.removeEventListener("resize", updateDimensions);
      };
    }
  }, [src]);

  const handleZoomIn = () => setZoom((z) => Math.min(z + 0.25, 3));
  const handleZoomOut = () => setZoom((z) => Math.max(z - 0.25, 0.5));
  const handleReset = () => setZoom(1);

  return (
    <Card className={cn("overflow-hidden", className)}>
      {showControls && (
        <div className="flex items-center justify-between p-3 border-b bg-muted/30">
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleZoomOut}
              disabled={zoom <= 0.5}
            >
              <ZoomOut className="w-4 h-4" />
            </Button>
            <span className="text-sm font-medium w-16 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleZoomIn}
              disabled={zoom >= 3}
            >
              <ZoomIn className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={handleReset}>
              <RotateCcw className="w-4 h-4" />
            </Button>
          </div>
          <div className="flex items-center gap-1">
            {onDownload && (
              <Button variant="ghost" size="icon" onClick={onDownload}>
                <Download className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>
      )}
      <CardContent className="p-0">
        <div
          ref={containerRef}
          className="relative overflow-auto bg-muted/20"
          style={{ maxHeight: "500px" }}
        >
          <div
            className="relative inline-block transition-transform origin-top-left"
            style={{ transform: `scale(${zoom})` }}
          >
            <img
              ref={imageRef}
              src={src}
              alt={alt}
              className="max-w-full h-auto"
              onLoad={() => {
                if (imageRef.current) {
                  // Use natural dimensions for accurate bounding box scaling
                  const naturalWidth = imageRef.current.naturalWidth;
                  const naturalHeight = imageRef.current.naturalHeight;
                  
                  if (naturalWidth > 0 && naturalHeight > 0) {
                    setImageDimensions({
                      width: naturalWidth,
                      height: naturalHeight,
                    });
                  } else {
                    // Fallback to displayed dimensions
                    setImageDimensions({
                      width: imageRef.current.offsetWidth,
                      height: imageRef.current.offsetHeight,
                    });
                  }
                }
              }}
            />
            {detections.length > 0 && imageDimensions.width > 0 && (
              <DetectionOverlay
                detections={detections}
                imageWidth={imageDimensions.width}
                imageHeight={imageDimensions.height}
                containerWidth={containerDimensions.width}
                containerHeight={containerDimensions.height}
                selectedId={selectedDetectionId}
                onSelect={onDetectionSelect}
              />
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
