import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { getDetectionStats, updateDetectionStats, resetDetectionStats, STATS_UPDATED_EVENT } from "@/lib/stats";

interface Stats {
  totalDetections: number;
  todayDetections: number;
  avgAccuracy: number;
  processingTime: number;
}

interface StatsContextType {
  stats: Stats;
  refreshStats: () => void;
}

const defaultStats: Stats = {
  totalDetections: 0,
  todayDetections: 0,
  avgAccuracy: 94.2,
  processingTime: 45
};

const StatsContext = createContext<StatsContextType | undefined>(undefined);

export function StatsProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [stats, setStats] = useState<Stats>(defaultStats);
  
  const refreshStats = () => {
    setStats(getDetectionStats());
  };
  
  useEffect(() => {
    // Initialize stats on mount
    setStats(getDetectionStats());
    
    // Listen for stats updates from other components
    const handleStatsUpdate = (event: CustomEvent) => {
      setStats(event.detail);
    };
    
    window.addEventListener(STATS_UPDATED_EVENT, handleStatsUpdate as EventListener);
    
    // Poll for stats updates every second
    const pollInterval = setInterval(() => {
      setStats(getDetectionStats());
    }, 1000);
    
    // Refresh stats when window gains focus
    const handleFocus = () => {
      setStats(getDetectionStats());
    };
    window.addEventListener('focus', handleFocus);
    
    return () => {
      window.removeEventListener(STATS_UPDATED_EVENT, handleStatsUpdate as EventListener);
      clearInterval(pollInterval);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);
  
  return (
    <StatsContext.Provider value={{ stats, refreshStats }}>
      {children}
    </StatsContext.Provider>
  );
}

export function useStats() {
  const context = useContext(StatsContext);
  if (!context) {
    throw new Error("useStats must be used within a StatsProvider");
  }
  return context;
}
