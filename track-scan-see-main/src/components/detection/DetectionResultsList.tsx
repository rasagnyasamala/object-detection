import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Copy, Check, User, PawPrint, Car, CreditCard } from "lucide-react";
import { cn } from "@/lib/utils";
import { ConfidenceBadge, ConfidenceBar } from "./ConfidenceBadge";
import type { Detection, DetectionCategory } from "@/lib/detection-types";
import { useState } from "react";

interface DetectionResultsListProps {
  detections: Detection[];
  selectedId?: string;
  onSelect?: (detection: Detection) => void;
  className?: string;
}

export function DetectionResultsList({
  detections,
  selectedId,
  onSelect,
  className,
}: DetectionResultsListProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const categoryIcons: Record<DetectionCategory, React.ReactNode> = {
    person: <User className="w-4 h-4" />,
    animal: <PawPrint className="w-4 h-4" />,
    vehicle: <Car className="w-4 h-4" />,
    plate: <CreditCard className="w-4 h-4" />,
  };

  const categoryLabels: Record<DetectionCategory, string> = {
    person: "Person",
    animal: "Animal",
    vehicle: "Vehicle",
    plate: "License Plate",
  };

  const handleCopyPlate = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (detections.length === 0) {
    return (
      <Card className={cn("", className)}>
        <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
          <div className="p-4 rounded-full bg-muted mb-4">
            <Car className="w-8 h-8" />
          </div>
          <p className="text-lg font-medium">No detections found</p>
          <p className="text-sm">Upload an image to detect objects</p>
        </CardContent>
      </Card>
    );
  }

  // Group detections by category
  const grouped = detections.reduce((acc, detection) => {
    const category = detection.category;
    if (!acc[category]) acc[category] = [];
    acc[category].push(detection);
    return acc;
  }, {} as Record<DetectionCategory, Detection[]>);

  return (
    <div className={cn("space-y-4", className)}>
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-lg">
          Detection Results ({detections.length})
        </h3>
      </div>

      {Object.entries(grouped).map(([category, items]) => (
        <Card key={category}>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              {categoryIcons[category as DetectionCategory]}
              {categoryLabels[category as DetectionCategory]}
              <Badge variant="secondary" className="ml-auto">
                {items.length}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {items.map((detection) => (
              <div
                key={detection.id}
                className={cn(
                  "p-3 rounded-lg border transition-all cursor-pointer hover:bg-muted/50",
                  selectedId === detection.id && "ring-2 ring-primary bg-primary/5"
                )}
                onClick={() => onSelect?.(detection)}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium">{detection.label}</span>
                  <ConfidenceBadge confidence={detection.confidence} size="sm" />
                </div>
                <ConfidenceBar confidence={detection.confidence} />

                {/* Plate text section */}
                {detection.plateText && (
                  <div className="mt-3 p-2 bg-muted rounded-md flex items-center justify-between">
                    <span className="font-mono font-bold text-lg">
                      {detection.plateText}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopyPlate(detection.plateText!, detection.id);
                      }}
                    >
                      {copiedId === detection.id ? (
                        <Check className="w-4 h-4 text-success" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
