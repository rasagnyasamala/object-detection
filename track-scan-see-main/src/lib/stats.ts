// Stats management utilities for tracking detection statistics

// Get stats from localStorage
export const getDetectionStats = () => {
  const stored = localStorage.getItem("detection_stats");
  const today = new Date().toDateString();
  const lastDate = localStorage.getItem("detection_stats_date");
  
  const defaultStats = { 
    totalDetections: 0, 
    todayDetections: 0, 
    avgAccuracy: 94.2, 
    processingTime: 45 
  };
  
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      // Reset todayDetections if it's a new day
      if (lastDate !== today) {
        parsed.todayDetections = 0;
        localStorage.setItem("detection_stats_date", today);
      }
      return parsed;
    } catch {
      return defaultStats;
    }
  }
  return defaultStats;
};

// Event name for stats updates
export const STATS_UPDATED_EVENT = 'detection-stats-updated';

// Update stats after detection
export const updateDetectionStats = (detectionCount: number, processingTimeMs: number = 0) => {
  const stats = getDetectionStats();
  const today = new Date().toDateString();
  const lastDate = localStorage.getItem("detection_stats_date");
  
  if (lastDate !== today) {
    stats.todayDetections = 0;
  }
  
  stats.totalDetections += detectionCount;
  stats.todayDetections += detectionCount;
  
  if (processingTimeMs > 0) {
    stats.processingTime = Math.round((stats.processingTime + processingTimeMs) / 2);
  }
  
  localStorage.setItem("detection_stats", JSON.stringify(stats));
  localStorage.setItem("detection_stats_date", today);
  
  // Dispatch custom event to notify components of stats update
  window.dispatchEvent(new CustomEvent(STATS_UPDATED_EVENT, { detail: stats }));
  
  return stats;
};

// Reset stats for new user/login
export const resetDetectionStats = () => {
  const defaultStats = { 
    totalDetections: 0, 
    todayDetections: 0, 
    avgAccuracy: 94.2, 
    processingTime: 45 
  };
  const today = new Date().toDateString();
  localStorage.setItem("detection_stats", JSON.stringify(defaultStats));
  localStorage.setItem("detection_stats_date", today);
  
  // Dispatch custom event to notify components of stats update
  window.dispatchEvent(new CustomEvent(STATS_UPDATED_EVENT, { detail: defaultStats }));
  
  return defaultStats;
};
