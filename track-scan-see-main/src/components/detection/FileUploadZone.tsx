import React, { useCallback, useState } from "react";
import { Upload, Image, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface FileUploadZoneProps {
  accept: string;
  onFileSelect: (file: File) => void;
  maxSize?: number; // in MB
  className?: string;
  disabled?: boolean;
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
}

export function FileUploadZone({
  accept,
  onFileSelect,
  maxSize = 50,
  className,
  disabled = false,
  title = "Drop your file here",
  subtitle = "or click to browse",
  icon,
}: FileUploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDragIn = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  }, []);

  const handleDragOut = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const validateFile = useCallback(
    (file: File): string | null => {
      const acceptedTypes = accept.split(",").map((t) => t.trim());
      const fileType = file.type;
      const fileExtension = `.${file.name.split(".").pop()?.toLowerCase()}`;

      const isAccepted = acceptedTypes.some(
        (type) =>
          type === fileType ||
          type === fileExtension ||
          (type.endsWith("/*") && fileType.startsWith(type.replace("/*", "/")))
      );

      if (!isAccepted) {
        return `Invalid file type. Accepted: ${accept}`;
      }

      if (file.size > maxSize * 1024 * 1024) {
        return `File too large. Maximum size: ${maxSize}MB`;
      }

      return null;
    },
    [accept, maxSize]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      setError(null);

      if (disabled) return;

      const files = e.dataTransfer.files;
      if (files && files.length > 0) {
        const file = files[0];
        const validationError = validateFile(file);
        if (validationError) {
          setError(validationError);
        } else {
          onFileSelect(file);
        }
      }
    },
    [disabled, validateFile, onFileSelect]
  );

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setError(null);
      const files = e.target.files;
      if (files && files.length > 0) {
        const file = files[0];
        const validationError = validateFile(file);
        if (validationError) {
          setError(validationError);
        } else {
          onFileSelect(file);
        }
      }
      // Reset input to allow selecting same file again
      e.target.value = "";
    },
    [validateFile, onFileSelect]
  );

  return (
    <div className={cn("relative", className)}>
      <label
        className={cn(
          "upload-zone flex flex-col items-center justify-center min-h-[200px] p-8",
          isDragging && "upload-zone-active",
          disabled && "opacity-50 cursor-not-allowed",
          error && "border-destructive"
        )}
        onDragEnter={handleDragIn}
        onDragLeave={handleDragOut}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <input
          type="file"
          accept={accept}
          onChange={handleFileInput}
          disabled={disabled}
          className="sr-only"
        />

        <div className="flex flex-col items-center text-center space-y-4">
          <div
            className={cn(
              "p-4 rounded-full bg-primary/10 text-primary transition-colors",
              isDragging && "bg-primary/20"
            )}
          >
            {icon || <Upload className="w-8 h-8" />}
          </div>

          <div>
            <p className="text-lg font-medium text-foreground">{title}</p>
            <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
          </div>

          <p className="text-xs text-muted-foreground">
            Max file size: {maxSize}MB
          </p>
        </div>
      </label>

      {error && (
        <div className="absolute -bottom-6 left-0 right-0 flex items-center justify-center gap-1 text-sm text-destructive">
          <X className="w-4 h-4" />
          {error}
        </div>
      )}
    </div>
  );
}
