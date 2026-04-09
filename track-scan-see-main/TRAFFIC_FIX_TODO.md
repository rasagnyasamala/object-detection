# Traffic Analysis Fix Tasks

## Issues to Fix

### 1. Hardcoded Bounding Boxes in DetectionOverlay
- **File**: `src/pages/TrafficDetection.tsx`
- **Issue**: The `getOverlayDetections` function uses hardcoded values (x: 0, y: 0, width: 0.1, height: 0.1)
- **Fix**: Use actual detection bounding box coordinates from the API result

### 2. Traffic Analysis Data Not Displayed
- **File**: `src/pages/TrafficDetection.tsx`
- **Issue**: `trafficAnalysis` state is populated from API but never rendered in UI
- **Fix**: Add a section to display traffic analysis data (total vehicles, density, etc.)

### 3. Vehicle Type Mapping Issues
- **File**: `src/pages/TrafficDetection.tsx`
- **Issue**: Some vehicle types from API might not correctly map to frontend format
- **Fix**: Ensure proper type mapping for all vehicle categories
