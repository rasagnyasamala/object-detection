import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { DetectionSettings, DEFAULT_DETECTION_SETTINGS } from "@/lib/detection-types";
import { ApiConfig, DEFAULT_API_CONFIG, getApiConfig, saveApiConfig } from "@/lib/api-config";

interface SettingsContextType {
  detectionSettings: DetectionSettings;
  updateDetectionSettings: (settings: Partial<DetectionSettings>) => void;
  apiConfig: ApiConfig;
  updateApiConfig: (config: Partial<ApiConfig>) => void;
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  isConnected: boolean;
  setIsConnected: (connected: boolean) => void;
  isDemoMode: boolean;
  setIsDemoMode: (demo: boolean) => void;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [detectionSettings, setDetectionSettings] = useState<DetectionSettings>(() => {
    const stored = localStorage.getItem("yolov8_detection_settings");
    if (stored) {
      try {
        return { ...DEFAULT_DETECTION_SETTINGS, ...JSON.parse(stored) };
      } catch {
        return DEFAULT_DETECTION_SETTINGS;
      }
    }
    return DEFAULT_DETECTION_SETTINGS;
  });

  const [apiConfig, setApiConfig] = useState<ApiConfig>(getApiConfig);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const stored = localStorage.getItem("yolov8_dark_mode");
    return stored === "true" || (!stored && window.matchMedia("(prefers-color-scheme: dark)").matches);
  });
  const [isConnected, setIsConnected] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(false);

  // Apply dark mode class
  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDarkMode);
    localStorage.setItem("yolov8_dark_mode", String(isDarkMode));
  }, [isDarkMode]);

  const updateDetectionSettings = (settings: Partial<DetectionSettings>) => {
    setDetectionSettings((prev) => {
      const updated = { ...prev, ...settings };
      localStorage.setItem("yolov8_detection_settings", JSON.stringify(updated));
      return updated;
    });
  };

  const updateApiConfig = (config: Partial<ApiConfig>) => {
    setApiConfig((prev) => {
      const updated = { ...prev, ...config };
      saveApiConfig(updated);
      return updated;
    });
  };

  const toggleDarkMode = () => setIsDarkMode((prev) => !prev);

  // Auto-enable demo mode when backend is offline
  useEffect(() => {
    if (!isConnected) {
      setIsDemoMode(true);
    }
  }, [isConnected]);

  return (
    <SettingsContext.Provider
      value={{
        detectionSettings,
        updateDetectionSettings,
        apiConfig,
        updateApiConfig,
        isDarkMode,
        toggleDarkMode,
        isConnected,
        setIsConnected,
        isDemoMode,
        setIsDemoMode,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return context;
}
