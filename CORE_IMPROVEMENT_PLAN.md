# Core Detection Improvement Plan

## Information Gathered:
1. **Backend**: app.py in track-scan-see-main/backend/ handles all detection
2. **Models**: yolov8m.pt (general), license_plate_detector.pt (traffic)
3. **OCR**: EasyOCR with fallback to Pytesseract
4. **Current Issues**:
   - Vehicle count may be undercounted due to high confidence thresholds (0.25)
   - OCR may miss plates due to limited region sampling
   - No multi-scale detection for plates

## Plan:

### 1. Lower Detection Thresholds (app.py)
- Change vehicle confidence from 0.25 to 0.15 for better detection
- Change plate confidence from 0.25 to 0.10 for more plate captures

### 2. Improve OCR Region Detection (app.py)
- Add more plate search regions (front, rear, side views)
- Add full image plate scanning as fallback
- Improve plate image preprocessing (contrast enhancement)

### 3. Improve Vehicle Counting (app.py)
- Use better NMS overlap threshold (0.3 instead of 0.5)
- Add multi-scale detection by running inference at multiple sizes

### 4. Add Enhanced Plate Detection (app.py)
- Use morphological operations to enhance plate regions
- Add edge detection for plate localization
- Improve text validation logic

## Dependent Files to Edit:
- track-scan-see-main/backend/app.py (main detection logic)

## Followup Steps:
1. Test the improved detection with sample images
2. Verify vehicle count accuracy
3. Verify plate detection and OCR accuracy

