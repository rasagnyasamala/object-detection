import React, { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Loader2, Car, Bus, Truck, Bike, Copy, Check, Upload, RefreshCw, CreditCard, AlertCircle, ZoomIn, ZoomOut, RotateCcw, TrendingUp } from "lucide-react";
import { FileUploadZone } from "@/components/detection/FileUploadZone";
import { StatsCard } from "@/components/detection/StatsCard";
import { ConfidenceBadge } from "@/components/detection/ConfidenceBadge";
import { DetectionOverlay } from "@/components/detection/DetectionOverlay";
import { cn } from "@/lib/utils";
import { useTrafficDetection } from "@/hooks/use-traffic-detection";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { TrafficAnalysis, ConfirmedPlate, Detection } from "@/lib/detection-types";
import { updateDetectionStats } from "@/lib/stats";

interface VehicleDetection {
  id: string;
  type: "car" | "bus" | "truck" | "motorcycle" | "bicycle";
  confidence: number;
  timestamp: string;
  plateDetected: boolean;
  plateText?: string;
  plateConfidence?: number;
}

// Mock data
const mockDetections: VehicleDetection[] = [
  { id: "1", type: "car", confidence: 0.96, timestamp: "2024-01-15 14:32:15", plateDetected: true, plateText: "MH12AB1234", plateConfidence: 0.92 },
  { id: "2", type: "truck", confidence: 0.91, timestamp: "2024-01-15 14:32:08", plateDetected: true, plateText: "DL7CAB5678", plateConfidence: 0.88 },
  { id: "3", type: "bus", confidence: 0.88, timestamp: "2024-01-15 14:31:55", plateDetected: true, plateText: "KA03XY9012", plateConfidence: 0.85 },
  { id: "4", type: "motorcycle", confidence: 0.94, timestamp: "2024-01-15 14:31:42", plateDetected: false },
  { id: "5", type: "car", confidence: 0.89, timestamp: "2024-01-15 14:31:30", plateDetected: true, plateText: "TN22PQ3456", plateConfidence: 0.79 },
  { id: "6", type: "bicycle", confidence: 0.82, timestamp: "2024-01-15 14:31:18", plateDetected: false },
];

const vehicleIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  car: Car,
  bus: Bus,
  truck: Truck,
  motorcycle: Bike,
  bicycle: Bike,
};

export default function TrafficDetection() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
const [detections, setDetections] = useState<VehicleDetection[]>([]);
  const [trafficAnalysis, setTrafficAnalysis] = useState<TrafficAnalysis | null>(null);
  const [confirmedPlates, setConfirmedPlates] = useState<ConfirmedPlate[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);
  const trafficDetection = useTrafficDetection();

  // State for image dimensions and zoom for bounding box overlay
  const [zoom, setZoom] = useState(1);
  const [imageDimensions, setImageDimensions] = useState({ width: 0, height: 0 });
  const [containerDimensions, setContainerDimensions] = useState({ width: 0, height: 0 });
  const [selectedDetectionId, setSelectedDetectionId] = useState<string | undefined>();
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  // Transform detections to Detection format for overlay
  // Use actual detection data from the API result, not the transformed detections
  const getOverlayDetections = (): Detection[] => {
    if (!result?.detections) return [];
    // Return all detections including vehicles and plates for proper bounding box rendering
    return result.detections.map(d => ({
      id: d.id,
      class: d.class,
      category: d.category,
      confidence: d.confidence,
      boundingBox: d.boundingBox,
      label: d.label,
      color: d.color,
      plateText: d.plateText,
      plateConfidence: d.plateConfidence,
      isConfirmed: d.isConfirmed
    }));
  };

  // Update image dimensions when image loads
  useEffect(() => {
    if (imageRef.current && selectedFile) {
      const updateDimensions = () => {
        if (imageRef.current) {
          const naturalWidth = imageRef.current.naturalWidth;
          const naturalHeight = imageRef.current.naturalHeight;
          
          if (naturalWidth > 0 && naturalHeight > 0) {
            setImageDimensions({ width: naturalWidth, height: naturalHeight });
          } else {
            setImageDimensions({ width: imageRef.current.offsetWidth, height: imageRef.current.offsetHeight });
          }
        }
        
        if (containerRef.current) {
          const rect = containerRef.current.getBoundingClientRect();
          setContainerDimensions({ width: rect.width, height: rect.height });
        }
      };

      const img = imageRef.current;
      img.addEventListener('load', updateDimensions);
      
      if (img.complete) {
        updateDimensions();
      }

      return () => {
        img.removeEventListener('load', updateDimensions);
      };
    }
  }, [selectedFile]);

  // Show error if API call failed
  if (trafficDetection.isError) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div>
          <h1 className="text-2xl font-bold">Traffic Analysis</h1>
          <p className="text-muted-foreground">
            Detect vehicles and extract license plate numbers using OCR
          </p>
        </div>
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Failed to process image. Please try again or check if the backend server is running.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const handleFileSelect = (file: File) => {
    setSelectedFile(file);
    setDetections([]);
    setTrafficAnalysis(null);
    setConfirmedPlates([]);
    setImageDimensions({ width: 0, height: 0 });

    // Use the API hook to detect objects
    trafficDetection.mutate(
      {
        file,
        settings: {
          confidenceThreshold: 0.25,
          iouThreshold: 0.45
        }
      },
{
        onSuccess: (result) => {
          // Store the result for overlay
          setResult(result);
          
          // Filter for vehicles only - not plates (plates are separate detections)
          const vehicleDetections = result.detections.filter((d) => d.category === 'vehicle');
          
          // Transform to match the expected format - use the detected vehicle class directly
          const transformedDetections: VehicleDetection[] = vehicleDetections.map((d) => {
            const vehicleType = (d.class === 'car' || d.class === 'bus' || d.class === 'truck' || d.class === 'motorcycle' || d.class === 'bicycle') 
                ? d.class as VehicleDetection['type'] 
                : 'car';
            
            return {
              id: d.id,
              type: vehicleType,
              confidence: d.confidence,
              timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
              plateDetected: !!d.plateText,
              plateText: d.plateText,
              plateConfidence: d.plateConfidence
            };
          });
          
          setDetections(transformedDetections);
          
          // Extract all plates from detections (not just confirmed ones) - MUST BE DEFINED FIRST
          const platesWithTextArray = result.detections
            .filter(d => d.plateText)
            .map(d => ({
              text: d.plateText,
              avg_confidence: d.plateConfidence || d.confidence,
              detection_count: 1
            }));
          
          // Extract traffic analysis - check both in detections and at root level
          const detectionWithAnalysis = result.detections.find((d) => d.trafficAnalysis);
          if (detectionWithAnalysis?.trafficAnalysis) {
            setTrafficAnalysis(detectionWithAnalysis.trafficAnalysis);
          } else if (result.trafficAnalysis) {
            // Also check if trafficAnalysis is at the root level
            setTrafficAnalysis(result.trafficAnalysis);
          } else {
            // If no traffic analysis from API, compute from detections data
            const vehicleDets = result.detections.filter((d) => d.category === 'vehicle');
            const carDets = vehicleDets.filter((d) => d.class === 'car').length;
            const truckDets = vehicleDets.filter((d) => d.class === 'truck').length;
            const busDets = vehicleDets.filter((d) => d.class === 'bus').length;
            const motorcycleDets = vehicleDets.filter((d) => d.class === 'motorcycle').length;
            const bicycleDets = vehicleDets.filter((d) => d.class === 'bicycle').length;
            const totalVehicles = vehicleDets.length;
            
            // Determine traffic density
            let trafficDensity: 'low' | 'medium' | 'high' = 'low';
            if (totalVehicles > 8) trafficDensity = 'high';
            else if (totalVehicles > 3) trafficDensity = 'medium';
            
            // Calculate plate detection rate
            const platesWithText = result.detections.filter((d) => d.plateText).length;
            const plateDetectionRate = totalVehicles > 0 ? (platesWithText / totalVehicles) * 100 : 0;
            
            const computedAnalysis: TrafficAnalysis = {
              totalVehicles,
              carCount: carDets,
              truckCount: truckDets,
              busCount: busDets,
              motorcycleCount: motorcycleDets,
              bicycleCount: bicycleDets,
              licensePlatesDetected: platesWithText,
              confirmedPlates: platesWithText,
              platesWithText,
              trafficDensity,
              plateDetectionRate: Math.round(plateDetectionRate * 10) / 10,
              extractedPlates: platesWithTextArray
            };
            setTrafficAnalysis(computedAnalysis);
          }
          
          // Set confirmed plates from the result - include ALL detected plates
          if (platesWithTextArray.length > 0) {
            setConfirmedPlates(platesWithTextArray);
          } else if (result.confirmedPlates) {
            setConfirmedPlates(result.confirmedPlates);
          }
          
          // Update detection stats
          if (result.detections && result.detections.length > 0) {
            updateDetectionStats(result.detections.length, result.processingTime || 0);
          }
          
          // Update image dimensions after detection
          if (imageRef.current) {
            setTimeout(() => {
              if (imageRef.current) {
                setImageDimensions({
                  width: imageRef.current.naturalWidth || imageRef.current.offsetWidth,
                  height: imageRef.current.naturalHeight || imageRef.current.offsetHeight
                });
              }
            }, 100);
          }
        },
        onError: (error) => {
          console.error('Detection failed:', error);
          // Fallback to mock data for demo
          setDetections(mockDetections);
        }
      }
    );
  };

const handleReset = () => {
    setSelectedFile(null);
    setDetections([]);
    setTrafficAnalysis(null);
    setConfirmedPlates([]);
    setZoom(1);
    setImageDimensions({ width: 0, height: 0 });
    setResult(null);
  };

const handleCopyPlate = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCopyAllPlates = async () => {
    const allPlates = [...new Set(confirmedPlates.map(p => p.text))].join('\n');
    await navigator.clipboard.writeText(allPlates);
    setCopiedId('all');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleZoomIn = () => setZoom((z) => Math.min(z + 0.25, 3));
  const handleZoomOut = () => setZoom((z) => Math.max(z - 0.25, 0.5));
  const handleZoomReset = () => setZoom(1);

  // Calculate stats - use trafficAnalysis from API if available, otherwise fall back to detections
  const vehicleBreakdown = trafficAnalysis ? {
    car: trafficAnalysis.carCount || 0,
    truck: trafficAnalysis.truckCount || 0,
    bus: trafficAnalysis.busCount || 0,
    motorcycle: trafficAnalysis.motorcycleCount || 0,
    bicycle: trafficAnalysis.bicycleCount || 0,
  } : detections.reduce(
    (acc, d) => {
      acc[d.type] = (acc[d.type] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  const stats = {
    totalVehicles: trafficAnalysis 
      ? (trafficAnalysis.carCount || 0) + (trafficAnalysis.truckCount || 0) + (trafficAnalysis.busCount || 0) + (trafficAnalysis.motorcycleCount || 0) + (trafficAnalysis.bicycleCount || 0)
      : detections.length,
    platesDetected: trafficAnalysis?.extractedPlates?.length || detections.filter((d) => d.plateDetected).length,
    avgConfidence: detections.length
      ? (detections.reduce((acc, d) => acc + d.confidence, 0) / detections.length) * 100
      : 0,
    vehicleBreakdown,
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Traffic Analysis</h1>
        <p className="text-muted-foreground">
          Detect vehicles and extract license plate numbers using OCR
        </p>
      </div>

      {/* Stats Grid */}
      {detections.length > 0 && (
        <div className="grid gap-4 md:grid-cols-4">
          <StatsCard
            title="Total Vehicles"
            value={stats.totalVehicles}
            icon={Car}
          />
          <StatsCard
            title="Plates Detected"
            value={stats.platesDetected}
            icon={CreditCard}
            iconClassName="bg-detection-plate/10 text-detection-plate"
          />
          <StatsCard
            title="Avg Confidence"
            value={`${stats.avgConfidence.toFixed(1)}%`}
            icon={Car}
            iconClassName="bg-success/10 text-success"
          />
          <StatsCard
            title="Cars Detected"
            value={stats.vehicleBreakdown.car || 0}
            icon={Car}
            iconClassName="bg-detection-vehicle/10 text-detection-vehicle"
          />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Upload Section */}
        <div className="lg:col-span-2 space-y-4">
          {!selectedFile ? (
            <FileUploadZone
              accept="image/*,video/*"
              onFileSelect={handleFileSelect}
              title="Upload traffic image or video"
              subtitle="Detect vehicles and license plates"
              icon={<Car className="w-8 h-8" />}
              className="min-h-[300px]"
            />
          ) : (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-4">
                <div>
                  <CardTitle className="text-lg">{selectedFile.name}</CardTitle>
                  <CardDescription>
                    {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                  </CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={handleReset}>
                  <RefreshCw className="w-4 h-4 mr-2" />
                  New File
                </Button>
              </CardHeader>
<CardContent>
                {trafficDetection.isPending ? (
                  <div className="flex flex-col items-center justify-center py-16">
                    <Loader2 className="w-12 h-12 animate-spin text-primary mb-4" />
                    <p className="text-lg font-medium">Detecting vehicles...</p>
                    <p className="text-sm text-muted-foreground">
                      Running YOLOv8 + Tesseract OCR
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Zoom Controls */}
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
                        <Button variant="ghost" size="icon" onClick={handleZoomReset}>
                          <RotateCcw className="w-4 h-4" />
                        </Button>
                      </div>
                      {detections.length > 0 && (
                        <span className="text-sm text-muted-foreground">
                          {detections.length} vehicle(s) detected
                        </span>
                      )}
                    </div>
                    
                    {/* Image with Bounding Boxes */}
                    <div
                      ref={containerRef}
                      className="relative overflow-auto bg-muted/20"
                      style={{ maxHeight: "500px" }}
                    >
                      <div
                        className="relative inline-block transition-transform origin-top-left"
                        style={{ transform: `scale(${zoom})` }}
                      >
                        {selectedFile.type.startsWith("image") ? (
                          <>
                            <img
                              ref={imageRef}
                              src={URL.createObjectURL(selectedFile)}
                              alt="Traffic"
                              className="max-w-full h-auto"
                            />
{detections.length > 0 && imageDimensions.width > 0 && result && (
                              <DetectionOverlay
                                detections={result?.detections || []}
                                imageWidth={imageDimensions.width}
                                imageHeight={imageDimensions.height}
                                containerWidth={containerDimensions.width}
                                containerHeight={containerDimensions.height}
                                selectedId={selectedDetectionId}
                                onSelect={(d) => setSelectedDetectionId(d.id)}
                              />
                            )}
                          </>
                        ) : (
                          <video
                            src={URL.createObjectURL(selectedFile)}
                            controls
                            className="max-w-full max-h-full"
                          />
                        )}
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {/* Detection Log Table */}
          {detections.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Detection Log</CardTitle>
                <CardDescription>
                  All detected vehicles with timestamps and plate information
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Vehicle</TableHead>
                      <TableHead>Confidence</TableHead>
                      <TableHead>Plate</TableHead>
                      <TableHead>Timestamp</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detections.map((detection) => {
                      const Icon = vehicleIcons[detection.type] || Car;
                      return (
                        <TableRow key={detection.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Icon className="w-4 h-4 text-detection-vehicle" />
                              <span className="capitalize font-medium">
                                {detection.type}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <ConfidenceBadge
                              confidence={detection.confidence}
                              size="sm"
                            />
                          </TableCell>
                          <TableCell>
                            {detection.plateDetected ? (
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold bg-muted px-2 py-1 rounded">
                                  {detection.plateText}
                                </span>
                                <Badge variant="outline" className="text-xs">
                                  {Math.round((detection.plateConfidence || 0) * 100)}%
                                </Badge>
                              </div>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {detection.timestamp}
                          </TableCell>
                          <TableCell>
                            {detection.plateText && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() =>
                                  handleCopyPlate(detection.plateText!, detection.id)
                                }
                              >
{copiedId === detection.id ? (
                                  <Check className="w-4 h-4 text-success" />
                                ) : copiedId === 'all' ? (
                                  <Check className="w-4 h-4 text-success" />
                                ) : (
                                  <Copy className="w-4 h-4" />
                                )}

                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Vehicle Breakdown */}
          {detections.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">
                  Vehicle Breakdown
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {Object.entries(stats.vehicleBreakdown).map(([type, count]) => {
                  const Icon = vehicleIcons[type] || Car;
                  return (
                    <div
                      key={type}
                      className="flex items-center justify-between p-2 rounded-lg bg-muted/50"
                    >
                      <div className="flex items-center gap-2">
                        <Icon className="w-4 h-4" />
                        <span className="capitalize">{type}</span>
                      </div>
                      <Badge variant="secondary">{count}</Badge>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {/* Extracted Plates */}
          {detections.some((d) => d.plateText) && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">
                  Extracted Plates
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {detections
                  .filter((d) => d.plateText)
                  .map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between p-3 rounded-lg border bg-card"
                    >
                      <span className="font-mono font-bold text-lg">
                        {d.plateText}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleCopyPlate(d.plateText!, d.id)}
                      >
                        {copiedId === d.id ? (
                          <Check className="w-4 h-4 text-success" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </Button>
                    </div>
                  ))}
              </CardContent>
            </Card>
          )}

          {/* Confirmed Plates from API */}
{confirmedPlates.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">
                  Confirmed Plates (Unique)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {[...new Set(confirmedPlates.map(p => p.text))].map(text => {
                  const plate = confirmedPlates.find(p => p.text === text);
                  return (
                    <div
                      key={text}
                      className="flex items-center justify-between p-3 rounded-lg border bg-card border-success/50"
                    >
                      <span className="font-mono font-bold text-lg bg-muted px-2 py-1 rounded select-all">
                        {text}
                      </span>
                      <div className="flex items-center gap-1">
                        <Badge variant="outline" className="text-xs">
                          {Math.round((plate.avg_confidence || 0) * 100)}%
                        </Badge>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleCopyPlate(text, text)}
                          title="Copy plate"
                        >
                          <Copy className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}


          {/* Traffic Analysis Display */}
          {trafficAnalysis && (
            <Card className="border-primary/50">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" />
                  Traffic Analysis
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {/* Traffic Density */}
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Traffic Density</span>
                  <Badge 
                    variant={trafficAnalysis.trafficDensity === 'high' ? 'destructive' : 
                             trafficAnalysis.trafficDensity === 'medium' ? 'default' : 'secondary'}
                  >
                    {trafficAnalysis.trafficDensity.toUpperCase()}
                  </Badge>
                </div>

                {/* Vehicle Counts */}
                <div className="space-y-2 pt-2 border-t">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <Car className="w-4 h-4" />
                      <span>Cars</span>
                    </div>
                    <span className="font-medium">{trafficAnalysis.carCount}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <Truck className="w-4 h-4" />
                      <span>Trucks</span>
                    </div>
                    <span className="font-medium">{trafficAnalysis.truckCount}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <Bus className="w-4 h-4" />
                      <span>Buses</span>
                    </div>
                    <span className="font-medium">{trafficAnalysis.busCount}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <Bike className="w-4 h-4" />
                      <span>Motorcycles</span>
                    </div>
                    <span className="font-medium">{trafficAnalysis.motorcycleCount}</span>
                  </div>
                </div>

                {/* Plate Detection Rate */}
                <div className="pt-2 border-t">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Plate Detection Rate</span>
                    <span className="font-medium">{trafficAnalysis.plateDetectionRate}%</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
