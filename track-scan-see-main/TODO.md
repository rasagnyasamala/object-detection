# TODO List

## Backend Model Optimization
- [x] Switch from YOLOv8m to YOLOv8n for real-time detection
- [x] Update model version reporting in health endpoint
- [x] Test live webcam object detection after changes

## Frontend Improvements
- [x] Verify detection overlay displays correctly
- [x] Check FPS performance with new model

## Live Webcam Detection Fixes
- [x] Use detectionSettings from SettingsContext instead of hardcoded values
- [x] Increase detection interval from 500ms to 1000ms to reduce server load
- [x] Improve API error handling to avoid toast spam and provide better user feedback
- [x] Enhance video synchronization checks with additional stability validations
- [x] Add canvas content validation and blob size checks
- [x] Use lower confidence threshold (0.1) for live webcam detection

## License Plate Detection with OCR
- [x] Add pytesseract OCR functionality for license plate text recognition
- [x] Add perform_ocr_on_plate function with image preprocessing
- [x] Update detect_objects to handle license_plate class detection
- [x] Add plateText and plateConfidence fields to detection results
- [x] Add TrafficAnalysis interface and traffic analysis data
- [x] Update frontend TypeScript types for license plate support

## Testing
- [x] Test with various objects in live webcam
- [x] Verify confidence thresholds work properly
- [x] Fix DetectionOverlay TypeScript errors
- [x] Fix setContainerDimensions undefined error
- [x] Verify build passes without errors
