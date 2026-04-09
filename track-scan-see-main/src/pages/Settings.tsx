import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSettings } from "@/contexts/SettingsContext";
import { Moon, Sun, Server, Cpu, Sliders, RotateCcw } from "lucide-react";
import { DEFAULT_DETECTION_SETTINGS } from "@/lib/detection-types";
import { DEFAULT_API_CONFIG } from "@/lib/api-config";
import { toast } from "sonner";

export default function Settings() {
  const {
    detectionSettings,
    updateDetectionSettings,
    apiConfig,
    updateApiConfig,
    isDarkMode,
    toggleDarkMode,
  } = useSettings();

  const handleResetDetection = () => {
    updateDetectionSettings(DEFAULT_DETECTION_SETTINGS);
    toast.success("Detection settings reset to defaults");
  };

  const handleResetApi = () => {
    updateApiConfig(DEFAULT_API_CONFIG);
    toast.success("API configuration reset to defaults");
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground">
          Configure detection parameters and API connection
        </p>
      </div>

      {/* Appearance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {isDarkMode ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
            Appearance
          </CardTitle>
          <CardDescription>Customize the look and feel</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Dark Mode</Label>
              <p className="text-sm text-muted-foreground">
                Switch between light and dark theme
              </p>
            </div>
            <Switch checked={isDarkMode} onCheckedChange={toggleDarkMode} />
          </div>
        </CardContent>
      </Card>

      {/* API Configuration */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Server className="w-5 h-5" />
                API Configuration
              </CardTitle>
              <CardDescription>
                Connect to your Flask backend server
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={handleResetApi}>
              <RotateCcw className="w-4 h-4 mr-2" />
              Reset
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="baseUrl">Backend URL</Label>
            <Input
              id="baseUrl"
              placeholder="http://localhost:5000/api"
              value={apiConfig.baseUrl}
              onChange={(e) => updateApiConfig({ baseUrl: e.target.value })}
            />
            <p className="text-xs text-muted-foreground">
              The base URL of your Flask API server (e.g., http://192.168.1.100:5000/api)
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="timeout">Request Timeout (ms)</Label>
            <Input
              id="timeout"
              type="number"
              value={apiConfig.timeout}
              onChange={(e) =>
                updateApiConfig({ timeout: parseInt(e.target.value) || 60000 })
              }
            />
            <p className="text-xs text-muted-foreground">
              Maximum time to wait for API responses (default: 60000ms)
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Detection Settings */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sliders className="w-5 h-5" />
                Detection Settings
              </CardTitle>
              <CardDescription>Fine-tune detection parameters</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={handleResetDetection}>
              <RotateCcw className="w-4 h-4 mr-2" />
              Reset
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Model Size */}
          <div className="space-y-2">
            <Label>Model Size</Label>
            <Select
              value={detectionSettings.modelSize}
              onValueChange={(value: "n" | "s" | "m" | "l" | "x") =>
                updateDetectionSettings({ modelSize: value })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="n">Nano (Fastest)</SelectItem>
                <SelectItem value="s">Small</SelectItem>
                <SelectItem value="m">Medium (Recommended)</SelectItem>
                <SelectItem value="l">Large</SelectItem>
                <SelectItem value="x">XLarge (Most Accurate)</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Larger models are more accurate but slower
            </p>
          </div>

          <Separator />

          {/* Confidence Threshold */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Confidence Threshold</Label>
              <span className="text-sm font-medium">
                {Math.round(detectionSettings.confidenceThreshold * 100)}%
              </span>
            </div>
            <Slider
              value={[detectionSettings.confidenceThreshold]}
              onValueChange={([value]) =>
                updateDetectionSettings({ confidenceThreshold: value })
              }
              min={0.1}
              max={0.95}
              step={0.05}
            />
            <p className="text-xs text-muted-foreground">
              Minimum confidence score for detections (higher = fewer but more
              accurate detections)
            </p>
          </div>

          {/* IOU Threshold */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>IOU Threshold (NMS)</Label>
              <span className="text-sm font-medium">
                {Math.round(detectionSettings.iouThreshold * 100)}%
              </span>
            </div>
            <Slider
              value={[detectionSettings.iouThreshold]}
              onValueChange={([value]) =>
                updateDetectionSettings({ iouThreshold: value })
              }
              min={0.1}
              max={0.9}
              step={0.05}
            />
            <p className="text-xs text-muted-foreground">
              Non-Maximum Suppression threshold for overlapping detections
            </p>
          </div>

          {/* Max Detections */}
          <div className="space-y-2">
            <Label htmlFor="maxDetections">Max Detections per Image</Label>
            <Input
              id="maxDetections"
              type="number"
              value={detectionSettings.maxDetections}
              onChange={(e) =>
                updateDetectionSettings({
                  maxDetections: parseInt(e.target.value) || 100,
                })
              }
            />
          </div>

          <Separator />

          {/* OCR Toggle */}
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Enable License Plate OCR</Label>
              <p className="text-sm text-muted-foreground">
                Extract text from detected license plates
              </p>
            </div>
            <Switch
              checked={detectionSettings.enableOcr}
              onCheckedChange={(checked) =>
                updateDetectionSettings({ enableOcr: checked })
              }
            />
          </div>
        </CardContent>
      </Card>

      {/* GPU Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cpu className="w-5 h-5" />
            GPU Information
          </CardTitle>
          <CardDescription>
            Current hardware acceleration status
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="p-4 rounded-lg bg-muted/50 text-sm">
            <p className="text-muted-foreground">
              GPU status will be displayed when connected to the Flask backend.
              Ensure CUDA is properly configured on your local machine.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
