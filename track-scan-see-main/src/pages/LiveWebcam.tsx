import React, { useState, useRef, useEffect, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Camera, CameraOff, Download, RefreshCw, AlertCircle, Loader2 } from "lucide-react";
import { DetectionOverlay } from "@/components/detection/DetectionOverlay";
import { DetectionResultsList } from "@/components/detection/DetectionResultsList";
import type { Detection } from "@/lib/detection-types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";

// IMPORTANT: Update this to match your backend port
const API_BASE_URL = 'http://localhost:5000';  // Changed from 8000 to 5000
const API_ENDPOINTS = {
  detectImage: '/api/detect/image',
  health: '/api/health'
};

export default function LiveWebcam() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const detectionIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const isDetectingRef = useRef(false);
  
  const [isStreaming, setIsStreaming] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showOverlay, setShowOverlay] = useState(true);
  const [detections, setDetections] = useState<Detection[]>([]);
  const [selectedDetection, setSelectedDetection] = useState<Detection | null>(null);
  const [fps, setFps] = useState(0);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [videoDimensions, setVideoDimensions] = useState({ width: 0, height: 0 });
  const [containerDimensions, setContainerDimensions] = useState({ width: 0, height: 0 });
  const [detectionCount, setDetectionCount] = useState(0);
  const [apiStatus, setApiStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const { toast } = useToast();

  // Check API health on mount
  useEffect(() => {
    const checkApiHealth = async () => {
      try {
        console.log('🔍 Checking API health at:', `${API_BASE_URL}${API_ENDPOINTS.health}`);
        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.health}`);
        if (response.ok) {
          const data = await response.json();
          console.log('✅ API is online:', data);
          setApiStatus('online');
        } else {
          console.error('❌ API returned error:', response.status);
          setApiStatus('offline');
        }
      } catch (error) {
        console.error('❌ API is offline:', error);
        setApiStatus('offline');
      }
    };

    checkApiHealth();
  }, []);

  const detectObjects = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || !isStreaming) {
      return;
    }

    // Prevent overlapping detections
    if (isDetectingRef.current) {
      console.log('⏭️ Detection skipped: already detecting');
      return;
    }

    const video = videoRef.current;
    
    // Check if video is ready
    if (video.readyState < 3 || video.videoWidth === 0 || video.videoHeight === 0 || video.paused) {
      console.log('⏭️ Video not ready');
      return;
    }

    isDetectingRef.current = true;
    const startTime = performance.now();

    try {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });

      if (!ctx) {
        console.error('❌ Failed to get canvas context');
        isDetectingRef.current = false;
        return;
      }

      // Set canvas size
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      // Draw video frame
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      // Convert to blob
      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.8);
      });

      if (!blob) {
        console.error('❌ Failed to create blob');
        isDetectingRef.current = false;
        return;
      }

      console.log('📦 Blob created:', blob.size, 'bytes');

      // Prepare form data - skip OCR for faster live webcam detection
      const formData = new FormData();
      formData.append('image', blob, 'frame.jpg');
      formData.append('settings', JSON.stringify({
        confidenceThreshold: 0.25,  // Standard threshold
        iouThreshold: 0.45,
        enableOcr: false  // Skip OCR for faster live webcam detection
      }));

      const apiUrl = `${API_BASE_URL}${API_ENDPOINTS.detectImage}`;
      console.log('🚀 Sending to:', apiUrl);

      // Send to API
      const response = await fetch(apiUrl, {
        method: 'POST',
        body: formData,
      });

      const endTime = performance.now();
      const detectionTime = endTime - startTime;

      console.log('📡 Response:', response.status);

      if (response.ok) {
        const result = await response.json();
        console.log('✅ Detections:', result.detections?.length || 0);

        if (result.detections && result.detections.length > 0) {
          console.log('📊 First detection:', result.detections[0]);
        }

        setDetections(result.detections || []);
        setDetectionCount(prev => prev + 1);

        // Calculate FPS
        const currentFps = detectionTime > 0 ? Math.round(1000 / detectionTime) : 0;
        setFps(currentFps);

        // Update dimensions
        if (video.videoWidth > 0 && video.videoHeight > 0) {
          setVideoDimensions({
            width: video.videoWidth,
            height: video.videoHeight
          });
        }
      } else {
        const errorText = await response.text();
        console.error('❌ API Error:', response.status, errorText);
        
        if (detectionCount % 10 === 0) {
          toast({
            title: "Detection Error",
            description: `API returned ${response.status}`,
            variant: "destructive",
          });
        }
      }
    } catch (error) {
      console.error('❌ Detection error:', error);
      
      if (detectionCount % 10 === 0) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        toast({
          title: "Detection Error",
          description: message,
          variant: "destructive",
        });
      }
    } finally {
      isDetectingRef.current = false;
    }
  }, [isStreaming, toast, detectionCount]);

  const startStream = useCallback(async () => {
    try {
      setError(null);
      setIsStartingCamera(true);

      // Check API first
      if (apiStatus === 'offline') {
        setError(`Backend API is offline. Please ensure the Flask server is running on port 5000.\n\nRun: python app.py`);
        setIsStartingCamera(false);
        return;
      }

      // Check if we're on HTTPS or localhost
      const isSecure = window.location.protocol === 'https:' ||
                      window.location.hostname === 'localhost' ||
                      window.location.hostname === '127.0.0.1' ||
                      window.location.hostname.startsWith('192.168.') ||
                      window.location.hostname.startsWith('10.');

      if (!isSecure) {
        setError("Camera access requires HTTPS or localhost");
        setIsStartingCamera(false);
        return;
      }

      // Check if mediaDevices is available
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setError("Camera API is not available in this browser");
        setIsStartingCamera(false);
        return;
      }

      // Stop existing stream
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }

      // Request camera access
      console.log('📹 Requesting camera access...');
      let mediaStream: MediaStream;
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 1280, min: 640 },
            height: { ideal: 720, min: 480 },
            facingMode: 'user',
          },
          audio: false,
        });
      } catch (constraintError) {
        console.warn('⚠️ Falling back to basic constraints');
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      if (!videoRef.current) {
        mediaStream.getTracks().forEach(track => track.stop());
        setError("Video element not available");
        setIsStartingCamera(false);
        return;
      }

      const video = videoRef.current;

      // Set up video
      video.srcObject = mediaStream;
      video.muted = true;
      video.playsInline = true;
      video.autoplay = true;
      video.setAttribute('playsinline', 'true');
      video.setAttribute('webkit-playsinline', 'true');

      // Wait for video to be ready
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('Video loading timeout'));
        }, 10000);

        let metadataLoaded = false;
        let playingStarted = false;

        const checkReady = () => {
          if (metadataLoaded && playingStarted) {
            clearTimeout(timeout);
            video.removeEventListener('loadedmetadata', onLoadedMetadata);
            video.removeEventListener('playing', onPlaying);
            video.removeEventListener('error', onError);
            resolve();
          }
        };

        const onLoadedMetadata = () => {
          console.log('📹 Video metadata loaded');
          metadataLoaded = true;
          setVideoDimensions({
            width: video.videoWidth,
            height: video.videoHeight
          });
          
          video.play().then(() => {
            console.log('▶️ Video playing');
            checkReady();
          }).catch((err) => {
            console.warn('⚠️ Play promise rejected:', err);
            checkReady();
          });
        };

        const onPlaying = () => {
          console.log('✅ Video is playing');
          playingStarted = true;
          checkReady();
        };

        const onError = () => {
          clearTimeout(timeout);
          video.removeEventListener('loadedmetadata', onLoadedMetadata);
          video.removeEventListener('playing', onPlaying);
          video.removeEventListener('error', onError);
          reject(new Error('Video element error'));
        };

        video.addEventListener('loadedmetadata', onLoadedMetadata);
        video.addEventListener('playing', onPlaying);
        video.addEventListener('error', onError);

        video.play().catch((err) => {
          console.warn('⚠️ Initial play failed:', err);
        });
      });

      setStream(mediaStream);
      setIsStreaming(true);
      setIsStartingCamera(false);

      // Start detection after 1 second
      console.log('🎬 Starting detection loop...');
      setTimeout(() => {
        if (!detectionIntervalRef.current) {
          detectionIntervalRef.current = setInterval(() => {
            detectObjects();
          }, 1000);  // Every 1 second
          
          // Run first detection immediately
          detectObjects();
        }
      }, 1000);

      toast({
        title: "Camera Started",
        description: "Real-time object detection is active",
      });

    } catch (err) {
      console.error("❌ Camera error:", err);
      setIsStartingCamera(false);

      const error = err instanceof Error ? err : new Error(String(err));
      let errorMessage = "Failed to access webcam. ";

      if (error.name === 'NotAllowedError') {
        errorMessage += "Camera permission denied";
      } else if (error.name === 'NotFoundError') {
        errorMessage += "No camera found";
      } else if (error.name === 'NotReadableError') {
        errorMessage += "Camera already in use";
      } else {
        errorMessage += error.message;
      }

      setError(errorMessage);
    }
  }, [detectObjects, toast, stream, apiStatus]);

  const stopStream = useCallback(() => {
    console.log('🛑 Stopping camera...');
    
    if (detectionIntervalRef.current) {
      clearInterval(detectionIntervalRef.current);
      detectionIntervalRef.current = null;
    }

    isDetectingRef.current = false;

    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
      videoRef.current.pause();
    }

    setStream(null);
    setIsStreaming(false);
    setDetections([]);
    setFps(0);
    setVideoDimensions({ width: 0, height: 0 });
    setError(null);
    setDetectionCount(0);

    toast({
      title: "Camera Stopped",
      description: "Detection stopped",
    });
  }, [stream, toast]);

  const captureSnapshot = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    if (!ctx) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);

    const link = document.createElement("a");
    link.download = `snapshot_${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();

    toast({
      title: "Snapshot Saved",
      description: "Image downloaded",
    });
  }, [toast]);

  // Update container dimensions
  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setContainerDimensions({ width: rect.width, height: rect.height });
      }
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (detectionIntervalRef.current) {
        clearInterval(detectionIntervalRef.current);
      }
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [stream]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Live Webcam Detection</h1>
          <p className="text-muted-foreground">
            Real-time object detection using your camera
          </p>
        </div>
        <Badge variant={apiStatus === 'online' ? 'default' : 'destructive'}>
          API: {apiStatus}
        </Badge>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription className="whitespace-pre-line">
            {error}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Video Section */}
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-4">
              <div>
                <CardTitle className="text-lg">Camera Feed</CardTitle>
                <CardDescription>
                  {isStreaming ? (
                    <span className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                      Live • {fps > 0 && `${fps} FPS`}
                      {videoDimensions.width > 0 && ` • ${videoDimensions.width}x${videoDimensions.height}`}
                    </span>
                  ) : (
                    "Camera inactive"
                  )}
                </CardDescription>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Switch
                    id="overlay"
                    checked={showOverlay}
                    onCheckedChange={setShowOverlay}
                    disabled={!isStreaming}
                  />
                  <Label htmlFor="overlay" className="text-sm">
                    Show Overlay
                  </Label>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div
                ref={containerRef}
                className="relative w-full bg-gray-900 rounded-lg overflow-hidden"
                style={{
                  minHeight: '480px',
                  maxHeight: '720px',
                  backgroundColor: '#111'
                }}
              >
                <div className="relative w-full h-full flex items-center justify-center">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    autoPlay
                    style={{
                      objectFit: 'contain',
                      backgroundColor: '#000',
                      display: 'block',
                      opacity: isStreaming ? 1 : 0,
                      width: '100%',
                      height: '100%',
                      minHeight: '400px',
                      visibility: isStreaming ? 'visible' : 'hidden',
                      position: 'relative',
                      zIndex: 1
                    }}
                  />
                  
                  {!isStreaming && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-900 rounded-lg">
                      <div className="p-6 rounded-full bg-muted-foreground/10 mb-4">
                        <CameraOff className="w-12 h-12 text-muted-foreground" />
                      </div>
                      <p className="text-lg font-medium text-muted-foreground">
                        Camera is not active
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Click Start Camera to begin
                      </p>
                    </div>
                  )}
                  
                  {isStreaming && showOverlay && detections.length > 0 && videoDimensions.width > 0 && (
                    <DetectionOverlay
                      detections={detections}
                      imageWidth={videoDimensions.width}
                      imageHeight={videoDimensions.height}
                      containerWidth={containerDimensions.width}
                      containerHeight={containerDimensions.height}
                      selectedId={selectedDetection?.id}
                      onSelect={setSelectedDetection}
                    />
                  )}

                  {isStreaming && (
                    <div className="absolute top-4 left-4 flex gap-2 z-10">
                      <Badge variant="secondary" className="bg-black/60 backdrop-blur text-white border-0">
                        {detections.length} Objects
                      </Badge>
                      <Badge variant="secondary" className="bg-black/60 backdrop-blur text-white border-0">
                        YOLOv8n
                      </Badge>
                      <Badge 
                        variant="secondary" 
                        className={`backdrop-blur text-white border-0 ${
                          isDetectingRef.current ? 'bg-yellow-500/80' : 'bg-green-500/80'
                        }`}
                      >
                        {isDetectingRef.current ? 'Detecting...' : 'Ready'}
                      </Badge>
                    </div>
                  )}
                </div>
              </div>

              {/* Controls */}
              <div className="flex items-center justify-center gap-4 mt-4">
                {!isStreaming ? (
                  <Button onClick={startStream} size="lg" disabled={isStartingCamera || apiStatus === 'offline'}>
                    {isStartingCamera ? (
                      <>
                        <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                        Starting...
                      </>
                    ) : (
                      <>
                        <Camera className="w-5 h-5 mr-2" />
                        Start Camera
                      </>
                    )}
                  </Button>
                ) : (
                  <>
                    <Button onClick={stopStream} variant="destructive" size="lg">
                      <CameraOff className="w-5 h-5 mr-2" />
                      Stop
                    </Button>
                    <Button onClick={captureSnapshot} variant="outline" size="lg">
                      <Download className="w-5 h-5 mr-2" />
                      Snapshot
                    </Button>
                    <Button onClick={detectObjects} variant="outline" size="lg">
                      <RefreshCw className="w-5 h-5 mr-2" />
                      Detect Now
                    </Button>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          <canvas ref={canvasRef} className="hidden" />
        </div>

        {/* Results Panel */}
        <div className="space-y-4">
          <DetectionResultsList
            detections={detections}
            selectedId={selectedDetection?.id}
            onSelect={setSelectedDetection}
          />

          {isStreaming && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Stream Info</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Status</span>
                  <Badge variant="outline" className="text-green-600 border-green-600">
                    Live
                  </Badge>
                </div>
                {videoDimensions.width > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Resolution</span>
                    <span className="font-medium">{videoDimensions.width}x{videoDimensions.height}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">FPS</span>
                  <span className="font-medium">{fps > 0 ? fps : '--'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Model</span>
                  <span className="font-medium">YOLOv8n</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Objects</span>
                  <span className="font-medium">{detections.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Detections</span>
                  <span className="font-medium">{detectionCount}</span>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}