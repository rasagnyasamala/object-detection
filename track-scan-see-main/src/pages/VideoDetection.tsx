import React, { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Loader2, Video as VideoIcon, Play, Pause, Download, RefreshCw, AlertCircle } from "lucide-react";
import { FileUploadZone } from "@/components/detection/FileUploadZone";
import { DetectionResultsList } from "@/components/detection/DetectionResultsList";
import { useVideoDetection } from "@/hooks/use-detection-api";
import type { Detection, VideoDetectionResult } from "@/lib/detection-types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { updateDetectionStats } from "@/lib/stats";

export default function VideoDetection() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<VideoDetectionResult | null>(null);
  const [selectedDetection, setSelectedDetection] = useState<Detection | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const videoDetection = useVideoDetection();

  const handleFileSelect = async (file: File) => {
    setSelectedFile(file);
    setResult(null);
    setIsProcessing(true);
    setProgress(0);
    setError(null);

    try {
      // Simulate initial progress
      setProgress(10);
      
      const detectionResult = await videoDetection.mutateAsync({ file });
      setProgress(100);
      setResult(detectionResult);
      
      // Update stats after successful detection
      if (detectionResult?.summary?.totalDetections > 0) {
        const totalDetections = detectionResult.frames.reduce(
          (sum: number, frame: { detections: unknown[] }) => sum + frame.detections.length, 
          0
        );
        updateDetectionStats(totalDetections);
      }
    } catch (err) {
      console.error("Video detection failed:", err);
      setError(err instanceof Error ? err.message : "Video detection failed");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setResult(null);
    setProgress(0);
    setSelectedDetection(null);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Video Detection</h1>
        <p className="text-muted-foreground">
          Upload a video for frame-by-frame object detection and analysis
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Upload / Video Section */}
        <div className="lg:col-span-2 space-y-4">
          {!selectedFile ? (
            <FileUploadZone
              accept="video/*"
              onFileSelect={handleFileSelect}
              maxSize={200}
              title="Drop your video here"
              subtitle="Supports MP4, AVI, MOV (max 200MB)"
              icon={<VideoIcon className="w-8 h-8" />}
              className="min-h-[400px]"
            />
          ) : (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-4">
                <div>
                  <CardTitle className="text-lg">{selectedFile.name}</CardTitle>
                  <CardDescription>
                    {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                    {result && ` • ${result.frames.length} frames processed`}
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={handleReset}>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    New Video
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {isProcessing ? (
                  <div className="flex flex-col items-center justify-center py-16">
                    <Loader2 className="w-12 h-12 animate-spin text-primary mb-4" />
                    <p className="text-lg font-medium mb-4">Processing video...</p>
                    <div className="w-full max-w-md">
                      <Progress value={progress} className="mb-2" />
                      <p className="text-sm text-center text-muted-foreground">
                        {progress}% complete
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Video Player Placeholder */}
                    <div className="relative aspect-video bg-muted rounded-lg overflow-hidden">
                      <video
                        className="w-full h-full object-contain"
                        src={URL.createObjectURL(selectedFile)}
                        controls={!isPlaying}
                      />
                      <div className="absolute bottom-4 left-4 right-4 flex items-center gap-4">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setIsPlaying(!isPlaying)}
                        >
                          {isPlaying ? (
                            <Pause className="w-4 h-4 mr-2" />
                          ) : (
                            <Play className="w-4 h-4 mr-2" />
                          )}
                          {isPlaying ? "Pause" : "Play"}
                        </Button>
                      </div>
                    </div>

                    {/* Detection Summary */}
                    {result && (
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <Card>
                          <CardContent className="p-4 text-center">
                            <p className="text-2xl font-bold">{result.summary.totalDetections}</p>
                            <p className="text-sm text-muted-foreground">Total Detections</p>
                          </CardContent>
                        </Card>
                        <Card>
                      <CardContent className="p-4 text-center">
                        <p className="text-2xl font-bold">{result.frames.length}</p>
                        <p className="text-sm text-muted-foreground">Frames Processed</p>
                      </CardContent>
                        </Card>
                        <Card>
                          <CardContent className="p-4 text-center">
                            <p className="text-2xl font-bold">
                              {Math.round(result.summary.averageConfidence * 100)}%
                            </p>
                            <p className="text-sm text-muted-foreground">Avg Confidence</p>
                          </CardContent>
                        </Card>
                        <Card>
                          <CardContent className="p-4 text-center">
                            <p className="text-2xl font-bold">
                              {result.summary.uniquePlates.length}
                            </p>
                            <p className="text-sm text-muted-foreground">Unique Plates</p>
                          </CardContent>
                        </Card>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Results Panel */}
        <div className="space-y-4">
          {result && (
            <>
              {/* Unique Plates */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium">Detected Plates</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  {result.summary.uniquePlates.map((plate) => (
                    <Badge key={plate} variant="secondary" className="font-mono">
                      {plate}
                    </Badge>
                  ))}
                </CardContent>
              </Card>

              <DetectionResultsList
                detections={result.frames.flatMap(f => f.detections)}
                selectedId={selectedDetection?.id}
                onSelect={setSelectedDetection}
              />

              {/* Export Options */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium">Export</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Button variant="outline" className="w-full" size="sm">
                    <Download className="w-4 h-4 mr-2" />
                    Download Annotated Video
                  </Button>
                  <Button variant="outline" className="w-full" size="sm">
                    <Download className="w-4 h-4 mr-2" />
                    Export Results (CSV)
                  </Button>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
