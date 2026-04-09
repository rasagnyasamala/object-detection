import React, { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, Download, RefreshCw, Image as ImageIcon } from "lucide-react";
import { FileUploadZone } from "@/components/detection/FileUploadZone";
import { ImagePreview } from "@/components/detection/ImagePreview";
import { DetectionResultsList } from "@/components/detection/DetectionResultsList";
import { useImageDetection, useMockDetection } from "@/hooks/use-detection-api";
import type { ImageDetectionResult, Detection } from "@/lib/detection-types";
import { updateDetectionStats } from "@/lib/stats";

export default function ImageDetection() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [result, setResult] = useState<ImageDetectionResult | null>(null);
  const [selectedDetection, setSelectedDetection] = useState<Detection | null>(null);
  const imageDetection = useImageDetection();
  const { mockImageDetection } = useMockDetection();

  const handleFileSelect = async (file: File) => {
    setSelectedFile(file);
    setResult(null);
    setSelectedDetection(null);

    // Auto-detect - only use real API, no mock fallback
    try {
      const detectionResult = await imageDetection.mutateAsync({ file });
      setResult(detectionResult);
      // Update stats after successful detection
      if (detectionResult?.detections?.length > 0) {
        updateDetectionStats(detectionResult.detections.length, detectionResult.processingTime);
      }
    } catch (error) {
      console.error("Detection failed:", error);
      // Show error to user - do NOT fallback to mock
      alert("API Error: Could not connect to backend. Please ensure backend is running on port 5000.");
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setResult(null);
    setSelectedDetection(null);
  };

  const handleDownload = () => {
    if (result?.imageUrl) {
      const link = document.createElement("a");
      link.href = result.imageUrl;
      link.download = `detection_${Date.now()}.png`;
      link.click();
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Image Detection</h1>
        <p className="text-muted-foreground">
          Upload an image to detect people, animals, and vehicles with bounding boxes
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Upload / Preview Section */}
        <div className="lg:col-span-2 space-y-4">
          {!selectedFile ? (
            <FileUploadZone
              accept="image/*"
              onFileSelect={handleFileSelect}
              title="Drop your image here"
              subtitle="Supports JPG, PNG, WEBP (max 50MB)"
              icon={<ImageIcon className="w-8 h-8" />}
              className="min-h-[400px]"
            />
          ) : (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-4">
                <div>
                  <CardTitle className="text-lg">{selectedFile.name}</CardTitle>
                  <CardDescription>
                    {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                    {result && ` • ${result.processingTime}ms processing`}
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleReset}
                  >
                    <RefreshCw className="w-4 h-4 mr-2" />
                    New Image
                  </Button>
                  {result && (
                    <Button size="sm" onClick={handleDownload}>
                      <Download className="w-4 h-4 mr-2" />
                      Download
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {imageDetection.isPending ? (
                  <div className="flex flex-col items-center justify-center py-24">
                    <Loader2 className="w-12 h-12 animate-spin text-primary mb-4" />
                    <p className="text-lg font-medium">Processing image...</p>
                    <p className="text-sm text-muted-foreground">
                      Running YOLOv8 detection
                    </p>
                  </div>
                ) : (
                  <ImagePreview
                    src={result?.imageUrl || URL.createObjectURL(selectedFile)}
                    detections={result?.detections || []}
                    selectedDetectionId={selectedDetection?.id}
                    onDetectionSelect={setSelectedDetection}
                    onDownload={handleDownload}
                    showControls
                  />
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Results Panel */}
        <div className="space-y-4">
          <DetectionResultsList
            detections={result?.detections || []}
            selectedId={selectedDetection?.id}
            onSelect={setSelectedDetection}
          />

          {result && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Detection Info</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Model</span>
                  <span className="font-medium">{result.modelUsed}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Processing Time</span>
                  <span className="font-medium">{result.processingTime}ms</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Objects</span>
                  <span className="font-medium">{result.detections.length}</span>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
