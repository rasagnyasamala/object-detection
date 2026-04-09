from flask import Flask, request, jsonify
from flask_cors import CORS

# Import auth blueprint
from auth import auth_bp
import torch
import cv2
import numpy as np
from ultralytics import YOLO
import re

import os
from datetime import datetime
import uuid 
import base64
from PIL import Image
import io
import logging
import json
from werkzeug.utils import secure_filename

# Try to import EasyOCR - if not available, fall back to pytesseract
try:
    import easyocr
    EASYOCR_AVAILABLE = True
    logger = logging.getLogger(__name__)
except ImportError:
    import pytesseract
    EASYOCR_AVAILABLE = False
    logger = logging.getLogger(__name__)

# Configure pytesseract path if needed (Windows typically needs this)
# pytesseract.pytesseract.tesseract_cmd = r'C:\Program Files\Tesseract-OCR\tesseract.exe'

app = Flask(__name__)
CORS(app)

# Register auth blueprint with /api prefix
app.register_blueprint(auth_bp, url_prefix='/api')

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Configure upload folder - use absolute path
script_dir = os.path.dirname(os.path.abspath(__file__))
# Go up one level from backend to the project root
project_root = os.path.dirname(script_dir)
UPLOAD_FOLDER = os.path.join(project_root, 'uploads')
if not os.path.exists(UPLOAD_FOLDER):
    os.makedirs(UPLOAD_FOLDER)

app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = 200 * 1024 * 1024  # 200MB max file size

# Global model variables - one for general detection, one for traffic/plate detection
model_general = None
model_traffic = None
model_device = None
loaded_model_general = None
loaded_model_traffic = None

# Detection statistics - global
detection_stats = {
    'totalDetections': 0,
    'todayDetections': 0,
    'totalVehicles': 0,
    'totalPlates': 0,
}

# User detection statistics - tracks detections per user
user_detection_stats = {}

# Track the date for daily reset
last_date = datetime.now().date()

# ============================================================
# DETECTION HISTORY - In-memory storage
# ============================================================

# Detection history storage
detection_history = []

def save_detection_to_history(detection_data: dict, detection_type: str, user_id: str = None):
    """Save a detection result to history"""
    history_item = {
        'id': detection_data.get('id', str(uuid.uuid4())),
        'type': detection_type,  # 'image', 'video', 'traffic'
        'filename': detection_data.get('filename', 'unknown'),
        'timestamp': detection_data.get('timestamp', datetime.now().isoformat()),
        'detectionCount': len(detection_data.get('detections', [])),
        'avgConfidence': sum(d.get('confidence', 0) for d in detection_data.get('detections', [])) / max(len(detection_data.get('detections', [])), 1),
        'classes': list(set(d.get('class', 'unknown') for d in detection_data.get('detections', []))),
        'plates': [d.get('plateText') for d in detection_data.get('detections', []) if d.get('plateText')],
        'processingTime': detection_data.get('processingTime', 0),
        'userId': user_id,
    }
    detection_history.insert(0, history_item)  # Add to beginning (most recent first)
    
    # Keep only last 1000 items to prevent memory issues
    if len(detection_history) > 1000:
        del detection_history[1000:]
    
    return history_item


@app.route('/api/history', methods=['GET'])
def get_history():
    """Get all detection history"""
    try:
        # Get query parameters for filtering
        detection_type = request.args.get('type', 'all')
        limit = int(request.args.get('limit', 50))
        
        filtered_history = detection_history
        
        # Filter by type if specified
        if detection_type != 'all':
            filtered_history = [h for h in filtered_history if h.get('type') == detection_type]
        
        # Apply limit
        filtered_history = filtered_history[:limit]
        
        return jsonify({
            'success': True,
            'history': filtered_history,
            'total': len(filtered_history)
        })
    except Exception as e:
        logger.error(f"Error fetching history: {e}")
        return jsonify({'error': str(e)}), 500


@app.route('/api/history/<history_id>', methods=['GET'])
def get_history_item(history_id: str):
    """Get a specific history item by ID"""
    try:
        for item in detection_history:
            if item.get('id') == history_id:
                return jsonify({'success': True, 'item': item})
        
        return jsonify({'error': 'History item not found'}), 404
    except Exception as e:
        logger.error(f"Error fetching history item: {e}")
        return jsonify({'error': str(e)}), 500


@app.route('/api/history/<history_id>', methods=['DELETE'])
def delete_history_item(history_id: str):
    """Delete a specific history item"""
    try:
        global detection_history
        detection_history = [h for h in detection_history if h.get('id') != history_id]
        
        return jsonify({'success': True, 'message': 'History item deleted'})
    except Exception as e:
        logger.error(f"Error deleting history item: {e}")
        return jsonify({'error': str(e)}), 500


@app.route('/api/history', methods=['DELETE'])
def clear_history():
    """Clear all detection history"""
    try:
        global detection_history
        detection_history = []
        
        return jsonify({'success': True, 'message': 'All history cleared'})
    except Exception as e:
        logger.error(f"Error clearing history: {e}")
        return jsonify({'error': str(e)}), 500

# ============================================================
# OPTIMIZED OCR PIPELINE WITH EASYOCR
# ============================================================

# EasyOCR reader - initialized lazily
easyocr_reader = None

def get_easyocr_reader():
    """Get or initialize EasyOCR reader"""
    global easyocr_reader
    if easyocr_reader is None:
        try:
            logger.info("Initializing EasyOCR reader...")
            easyocr_reader = easyocr.Reader(['en'], gpu=True)
            logger.info("EasyOCR reader initialized successfully")
        except Exception as e:
            logger.error(f"Failed to initialize EasyOCR: {e}")
            easyocr_reader = False
    return easyocr_reader if easyocr_reader else None

# ============================================================
# INDIAN PLATE VALIDATION
# ============================================================

# Primary Indian plate regex: Two letters + two digits + 1-2 letters + 4 digits
INDIAN_PLATE_PATTERN = re.compile(r'^[A-Z]{2}[0-9]{2}[A-Z]{0,2}[0-9]{4}$')
# Old format: Two letters + 4 digits (e.g., AB 1234)
OLD_INDIAN_PATTERN = re.compile(r'^[A-Z]{2}[0-9]{4}$')
# Commercial vehicle format: Two letters + two digits + 1-2 letters (state code + district + series)
COMMERCIAL_PATTERN = re.compile(r'^[A-Z]{2}[0-9]{2}[A-Z]{1,2}$')
# Electric vehicle format
EV_PATTERN = re.compile(r'^[A-Z]{2}[0-9]{2}[A-Z]{1,2}[0-9]{4}E$')

def validate_indian_plate(text):
    """Strict Indian plate validation."""
    if not text or len(text) < 6:
        return False, None
    
    cleaned = re.sub(r'[^A-Z0-9]', '', text.upper())
    
    if INDIAN_PLATE_PATTERN.match(cleaned):
        return True, cleaned
    elif OLD_INDIAN_PATTERN.match(cleaned) or COMMERCIAL_PATTERN.match(cleaned) or EV_PATTERN.match(cleaned):
        return True, cleaned
    
    return False, None

# ============================================================
# PLATE TRACKING FOR FRAME-BASED DETECTION
# ============================================================

class PlateTracker:
    """Track plates across frames for confirmation"""
    
    def __init__(self, min_detections=1, min_avg_confidence=0.35):
        self.plate_memory = {}
        self.confirmed_plates = set()
        self.min_detections = min_detections
        self.min_avg_confidence = min_avg_confidence
        self.current_frame = 0
    
    def reset(self):
        """Reset tracker for new video/stream"""
        self.plate_memory = {}
        self.confirmed_plates = set()
        self.current_frame = 0
    
    def update(self, plate_text, confidence, frame_number=None):
        """Update plate tracking with new detection."""
        if frame_number is not None:
            self.current_frame = frame_number
        
        # Lower minimum confidence threshold for single-image detection
        if not plate_text or confidence < 0.15:
            return False
        
        is_valid, validated_text = validate_indian_plate(plate_text)
        if not is_valid:
            return False
        
        if validated_text not in self.plate_memory:
            self.plate_memory[validated_text] = {
                'total_conf': confidence,
                'count': 1,
                'last_seen': self.current_frame
            }
        else:
            self.plate_memory[validated_text]['total_conf'] += confidence
            self.plate_memory[validated_text]['count'] += 1
            self.plate_memory[validated_text]['last_seen'] = self.current_frame
        
        plate_info = self.plate_memory[validated_text]
        avg_confidence = plate_info['total_conf'] / plate_info['count']
        
        if (plate_info['count'] >= self.min_detections and 
            avg_confidence >= self.min_avg_confidence):
            if validated_text not in self.confirmed_plates:
                self.confirmed_plates.add(validated_text)
                logger.info(f"✅ Plate CONFIRMED: {validated_text} (avg conf: {avg_confidence:.2f})")
            return True
        
        return False
    
    def get_confirmed_plates(self):
        """Get list of confirmed plates with their average confidence"""
        result = []
        for plate_text in self.confirmed_plates:
            if plate_text in self.plate_memory:
                avg_conf = self.plate_memory[plate_text]['total_conf'] / self.plate_memory[plate_text]['count']
                result.append({
                    'text': plate_text,
                    'avg_confidence': avg_conf,
                    'detection_count': self.plate_memory[plate_text]['count']
                })
        return result
    
    def is_confirmed(self, plate_text):
        """Check if a plate has been confirmed"""
        return plate_text in self.confirmed_plates

# Global plate tracker
plate_tracker = PlateTracker()

# ============================================================
# IMAGE PREPROCESSING FOR OCR
# ============================================================

def preprocess_plate_image(plate_region):
    """Preprocess plate region for OCR"""
    if plate_region is None or plate_region.size == 0:
        return None
    
    if len(plate_region.shape) == 3:
        gray = cv2.cvtColor(plate_region, cv2.COLOR_BGR2GRAY)
    else:
        gray = plate_region.copy()
    
    h, w = gray.shape
    if w < 320:
        scale = 320 / w
        new_w = 320
        new_h = int(h * scale)
        gray = cv2.resize(gray, (new_w, new_h), interpolation=cv2.INTER_CUBIC)
    
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    enhanced = clahe.apply(gray)
    
    thresh = cv2.adaptiveThreshold(
        enhanced, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, 
        cv2.THRESH_BINARY, 11, 2
    )
    
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3))
    morph = cv2.morphologyEx(thresh, cv2.MORPH_CLOSE, kernel)
    
    return morph

# ============================================================
# OPTIMIZED OCR FUNCTION
# ============================================================

# Fixed version of perform_ocr_on_plate function
# This replaces the old function in app.py

def perform_ocr_on_plate(image, bbox):
    """Perform OCR on a detected license plate region - simplified."""
    try:
        x1, y1, x2, y2 = map(int, bbox)
        
        h_img, w_img = image.shape[:2]
        x1 = max(0, min(x1, w_img))
        y1 = max(0, min(y1, h_img))
        x2 = max(0, min(x2, w_img))
        y2 = max(0, min(y2, h_img))
        
        plate_region = image[y1:y2, x1:x2]
        
        if plate_region.size == 0:
            return None, 0.0

        # Use original image, not preprocessed (our test showed this works better)
        processed = plate_region
        
        best_text = None
        best_confidence = 0.0

        # Try EasyOCR on original plate region
        if EASYOCR_AVAILABLE:
            reader = get_easyocr_reader()
            if reader:
                try:
                    results = reader.readtext(processed)
                    
                    if results:
                        for (bbox_text, text, confidence) in results:
                            cleaned_text = re.sub(r'[^A-Z0-9]', '', text.upper())
                            
                            if len(cleaned_text) < 4:
                                continue
                            
                            if confidence < 0.15:
                                continue
                            
                            if re.search(r'[0-9]', cleaned_text):
                                logger.info(f"OCR: '{cleaned_text}' conf={confidence:.2f}")
                                if confidence > best_confidence:
                                    best_text = cleaned_text
                                    best_confidence = confidence
                    
                except Exception as e:
                    logger.debug(f"EasyOCR failed: {e}")
        
        # Try full image scan if nothing found
        if not best_text or best_confidence < 0.25:
            logger.info("Trying full image OCR scan...")
            if EASYOCR_AVAILABLE:
                reader = get_easyocr_reader()
                if reader:
                    try:
                        lower_half = image[int(h_img*0.3):h_img, 0:w_img]
                        results = reader.readtext(lower_half)
                        
                        if results:
                            for (bbox_text, text, confidence) in results:
                                cleaned_text = re.sub(r'[^A-Z0-9]', '', text.upper())
                                
                                if len(cleaned_text) < 4:
                                    continue
                                
                                if confidence < 0.15:
                                    continue
                                
                                if re.search(r'[0-9]', cleaned_text):
                                    logger.info(f"OCR full: '{cleaned_text}' conf={confidence:.2f}")
                                    if confidence > best_confidence:
                                        best_text = cleaned_text
                                        best_confidence = confidence
                    except Exception as e:
                        logger.debug(f"EasyOCR full scan failed: {e}")
        
        if best_text and best_confidence > 0:
            logger.info(f"OCR returning: {best_text} (conf: {best_confidence:.2f})")
            return best_text, best_confidence
        
        return None, 0.0
        
    except Exception as e:
        logger.error(f"Error in OCR: {e}")
        return None, 0.0

def perform_ocr_pytesseract_fallback(plate_region):
    """Fallback OCR using pytesseract"""
    try:
        if plate_region is None or plate_region.size == 0:
            return None, 0.0
        
        processed = preprocess_plate_image(plate_region)
        
        if processed is None:
            return None, 0.0
        
        best_text = None
        best_confidence = 0.0
        
        for psm in [6, 7, 3, 4]:
            custom_config = f'--oem 3 --psm {psm} -c tessedit_char_whitelist=ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
            try:
                plate_text = pytesseract.image_to_string(processed, config=custom_config)
                cleaned = re.sub(r'[^A-Z0-9]', '', plate_text.strip().upper())
                
                # Strict length check - Indian plates are 6-12 chars
                if len(cleaned) >= 6 and len(cleaned) <= 12:
                    is_valid, validated = validate_indian_plate(cleaned)
                    
                    if is_valid:
                        # Higher confidence threshold
                        confidence = min(0.90, 0.75 + (len(cleaned) / 30))
                        if confidence > best_confidence:
                            best_text = validated
                            best_confidence = confidence
            except Exception as e:
                logger.debug(f"PSM {psm} failed: {e}")
        
        return best_text, best_confidence
        
    except Exception as e:
        logger.error(f"Pytesseract fallback error: {e}")
        return None, 0.0


# ============================================================
# IOU CALCULATION FOR NMS
# ============================================================

def calculate_iou(box1, box2):
    """Calculate IoU between two boxes in xyxy format"""
    x1_1, y1_1, x2_1, y2_1 = box1
    x1_2, y1_2, x2_2, y2_2 = box2
    
    x1_i = max(x1_1, x1_2)
    y1_i = max(y1_1, y1_2)
    x2_i = min(x2_1, x2_2)
    y2_i = min(y2_1, y2_2)
    
    if x2_i < x1_i or y2_i < y1_i:
        return 0.0
    
    intersection_area = (x2_i - x1_i) * (y2_i - y1_i)
    
    box1_area = (x2_1 - x1_1) * (y2_1 - y1_1)
    box2_area = (x2_2 - x1_2) * (y2_2 - y1_2)
    union_area = box1_area + box2_area - intersection_area
    
    if union_area == 0:
        return 0.0
    
    return intersection_area / union_area


# ============================================================
# YOLO MODEL LOADING
# ============================================================

# Alias for backward compatibility
model = None

def load_model():
    """Load both general and traffic models"""
    global model_general, model_traffic, model_device, model
    try:
        script_dir = os.path.dirname(os.path.abspath(__file__))
        project_root = os.path.dirname(script_dir)
        parent_root = os.path.dirname(project_root)
        
        model_device = 0 if torch.cuda.is_available() else 'cpu'
        
        # Load general model (yolov8m.pt) for Image/Video/Webcam detection
        # Using medium model for better accuracy and fewer false positives
        if model_general is None:
            general_paths = [
                os.path.join(project_root, 'yolov8m.pt'),
                os.path.join(parent_root, 'yolov8m.pt'),
                os.path.join(project_root, 'yolov8n.pt'),
                os.path.join(parent_root, 'yolov8n.pt'),
                'yolov8m.pt',
                'yolov8n.pt',
            ]
            for path in general_paths:
                if os.path.exists(path):
                    logger.info(f"Loading general model from: {path}")
                    model_general = YOLO(path)
                    break
            if model_general is None:
                logger.info("Downloading yolov8m.pt...")
                model_general = YOLO('yolov8m.pt')
            
            # Warm up
            dummy = np.zeros((640, 640, 3), dtype=np.uint8)
            model_general(dummy, conf=0.25, verbose=False, device=model_device)
            logger.info("✅ General model (yolov8m.pt) loaded!")
        
        # Load traffic model (license_plate_model) for Traffic Detection
        if model_traffic is None:
            traffic_paths = [
                os.path.join(parent_root, 'runs', 'train', 'license_plate_model', 'weights', 'best.pt'),
                os.path.join(project_root, 'runs', 'train', 'license_plate_model', 'weights', 'best.pt'),
                os.path.join(parent_root, 'license_plate_detector.pt'),
                os.path.join(project_root, 'license_plate_detector.pt'),
            ]
            for path in traffic_paths:
                if os.path.exists(path):
                    logger.info(f"Loading traffic model from: {path}")
                    model_traffic = YOLO(path)
                    break
            if model_traffic is None:
                logger.warning("No traffic model found, using general model")
                model_traffic = model_general
            
            # Warm up
            dummy = np.zeros((640, 640, 3), dtype=np.uint8)
            model_traffic(dummy, conf=0.25, verbose=False, device=model_device)
            logger.info("✅ Traffic model loaded!")
        
        # For backward compatibility
        model = model_general
        global loaded_model_general, loaded_model_traffic
        loaded_model_general = 'yolov8m.pt'
        loaded_model_traffic = 'license_plate_model'
        
        logger.info("✅ All models loaded and ready!")
        return True
        
    except Exception as e:
        logger.error(f"❌ Failed to load models: {str(e)}")
        import traceback
        logger.error(traceback.format_exc())
        return False


# ============================================================
# DETECTION FUNCTION WITH FIXED VEHICLE COUNTING
# ============================================================

def enhance_plate_region(plate_region):
    """Enhance plate region for better OCR"""
    if plate_region is None or plate_region.size == 0:
        return None
    
    # Convert to grayscale if needed
    if len(plate_region.shape) == 3:
        gray = cv2.cvtColor(plate_region, cv2.COLOR_BGR2GRAY)
    else:
        gray = plate_region.copy()
    
    # Resize for better OCR
    h, w = gray.shape
    if w < 400:
        scale = 400 / w
        new_w = 400
        new_h = int(h * scale)
        gray = cv2.resize(gray, (new_w, new_h), interpolation=cv2.INTER_CUBIC)
    
    # Apply CLAHE for contrast enhancement
    clahe = cv2.createCLAHE(clipLimit=3.0, tileGridSize=(8, 8))
    enhanced = clahe.apply(gray)
    
    # Apply moderate denoising
    denoised = cv2.fastNlMeansDenoising(enhanced, None, 10, 7, 21)
    
    # Apply adaptive thresholding
    thresh = cv2.adaptiveThreshold(
        denoised, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, 
        cv2.THRESH_BINARY, 11, 2
    )
    
    # Morphological operations to clean up
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (2, 2))
    morph = cv2.morphologyEx(thresh, cv2.MORPH_CLOSE, kernel)
    
    return morph


def detect_objects(image_path, conf_threshold=0.25, iou_threshold=0.45, enable_ocr=True, detection_model=None):
    """Run YOLOv8 detection on image with FIXED vehicle counting
    enable_ocr: If False, skip OCR for faster detection (useful for live webcam)
    detection_model: Optional model to use. If None, uses global model
    """
    # Use provided model or fall back to global model
    if detection_model is None:
        detection_model = model
    try:
        logger.info(f"🔍 Running detection on {image_path}")
        logger.info(f"Settings: conf={conf_threshold}, iou={iou_threshold}, enable_ocr={enable_ocr}")

        image = cv2.imread(image_path)
        if image is None:
            logger.error(f"❌ Failed to load image: {image_path}")
            return []
        
        height, width = image.shape[:2]
        logger.info(f"📐 Image dimensions: {width}x{height}")

        device = model_device if model_device is not None else (0 if torch.cuda.is_available() else 'cpu')
        use_half = torch.cuda.is_available() and device != 'cpu'

        logger.info(f"🚀 Running inference (device={device}, half={use_half})")

        # Use LOWER confidence threshold for detection to catch more vehicles
        # This will be overridden in detection loop for better results
        detection_conf = 0.25  # Standard threshold for reliable detections
        
        results = detection_model(
            image_path,
            conf=detection_conf,
            iou=iou_threshold,
            verbose=False,
            half=use_half,
            device=device,
            imgsz=640,
            agnostic_nms=False,
            max_det=300
        )

        logger.info(f"📊 Inference completed, processing results...")

        detections = []
        total_boxes = 0
        
        # Vehicle counters - reset per image
        car_count = 0
        truck_count = 0
        bus_count = 0
        motorcycle_count = 0
        bicycle_count = 0
        
        # Valid vehicle classes - include 'vehicle' from license_plate_detector model
        vehicle_classes = ['car', 'truck', 'bus', 'motorcycle', 'bicycle', 'vehicle']
        
        # Store unique vehicles after NMS
        unique_vehicles = []
        
        plate_texts = {}
        plates = []
        
        for result in results:


            boxes = result.boxes
            if boxes is None or len(boxes) == 0:
                continue
                
            total_boxes += len(boxes)
            logger.info(f"📦 Found {len(boxes)} boxes")

            for box in boxes:
                x1, y1, x2, y2 = box.xyxy[0].cpu().numpy()
                conf = float(box.conf[0].cpu().numpy())
                cls = int(box.cls[0].cpu().numpy())

                class_name = result.names[cls]
                
                # Debug print
                logger.info(f"🔍 Detected: {class_name}, Confidence: {conf:.2f}")

                # LOWER confidence thresholds to detect MORE vehicles
                # Using 0.10 for vehicles - significantly improves detection
                min_conf_threshold = 0.10
                
                # Calculate vehicle size to filter out background vehicles
                veh_box_area = (x2 - x1) * (y2 - y1)
                img_area = width * height
                veh_size_ratio = veh_box_area / img_area
                
                # Filter out small vehicles (likely background) - minimum 0.5% of image
                if veh_size_ratio < 0.005:
                    logger.info(f"⏭️ Skipping {class_name} - too small/background (size: {veh_size_ratio:.4f})")
                    continue
                
                # For vehicles - use very low threshold to catch more
                if class_name in ['truck', 'bus', 'train', 'boat', 'airplane']:
                    min_conf_threshold = 0.30  # HIGHER threshold for trucks/buses to reduce false positives
                    if conf < min_conf_threshold:
                        logger.info(f"⏭️ Skipping {class_name} - low confidence ({conf:.2f})")
                        continue
                elif class_name in ['car', 'motorcycle', 'bicycle']:
                    min_conf_threshold = 0.15
                    if conf < min_conf_threshold:
                        logger.info(f"⏭️ Skipping {class_name} - low confidence ({conf:.2f})")
                        continue
                elif class_name == 'vehicle':
                    # Generic vehicle class from license_plate_model - use lower threshold
                    min_conf_threshold = 0.10
                    if conf < min_conf_threshold:
                        logger.info(f"⏭️ Skipping {class_name} - low confidence ({conf:.2f})")
                        continue
                else:
                    # For other classes, use lower threshold
                    if conf < 0.15:
                        logger.info(f"⏭️ Skipping {class_name} - low confidence ({conf:.2f})")
                        continue
                
                x1 = max(0, min(float(x1), width))
                y1 = max(0, min(float(y1), height))
                x2 = max(0, min(float(x2), width))
                y2 = max(0, min(float(y2), height))

                bbox = {
                    'x': float(x1 / width),
                    'y': float(y1 / height),
                    'width': float((x2 - x1) / width),
                    'height': float((y2 - y1) / height)
                }

                confidence_percent = float(conf) * 100
                
                plate_text = None
                plate_confidence = None
                is_confirmed = False
                
                if class_name in ['person']:
                    category = 'person'
                    enhanced_class = 'person'
                    display_label = f'Person: {confidence_percent:.1f}%'
                    color = '#4ade80'
                elif class_name in ['cat', 'dog', 'bird', 'horse', 'sheep', 'cow', 'elephant', 'bear', 'zebra', 'giraffe']:
                    category = 'animal'
                    enhanced_class = class_name
                    display_label = f'{class_name.capitalize()}: {confidence_percent:.1f}%'
                    color = '#f59e0b'
                elif class_name in vehicle_classes:
                    # Apply NMS to prevent duplicates
                    current_box = [x1, y1, x2, y2]
                    is_duplicate = False
                    is_false_positive_truck = False
                    
                    for unique_veh in unique_vehicles:
                        # Check if this truck detection overlaps significantly with a car detection
                        # This helps filter out false positive truck detections
                        if class_name == 'truck' and unique_veh['class'] == 'car':
                            iou = calculate_iou(current_box, [unique_veh['x1'], unique_veh['y1'], unique_veh['x2'], unique_veh['y2']])
                            # If truck overlaps > 40% with car, it's likely a false positive
                            if iou > 0.4:
                                is_false_positive_truck = True
                                logger.info(f"⏭️ Filtering FALSE POSITIVE truck (overlaps {iou:.2f} with car)")
                                break
                        elif unique_veh['class'] == class_name:
                            iou = calculate_iou(current_box, [unique_veh['x1'], unique_veh['y1'], unique_veh['x2'], unique_veh['y2']])
                            if iou > 0.5:
                                is_duplicate = True
                                logger.info(f"⏭️ Skipping duplicate {class_name} (IoU: {iou:.2f})")
                                break
                    
                    if is_false_positive_truck:
                        continue
                    
                    if is_duplicate:
                        continue
                    
                    # Count vehicles by class name
                    # The 'vehicle' class is from license_plate_detector model
                    # Count it as a generic vehicle (will show as car in UI)
                    if class_name == 'car':
                        car_count += 1
                    elif class_name == 'truck':
                        truck_count += 1
                    elif class_name == 'bus':
                        bus_count += 1
                    elif class_name == 'motorcycle':
                        motorcycle_count += 1
                    elif class_name == 'bicycle':
                        bicycle_count += 1
                    elif class_name == 'vehicle':
                        # license_plate_detector model only detects 'vehicle' class
                        # Count it as a car (most common vehicle type)
                        car_count += 1
                    
                    unique_vehicles.append({
                        'x1': x1, 'y1': y1, 'x2': x2, 'y2': y2,
                        'class': class_name,
                        'conf': conf
                    })
                    
                    category = 'vehicle'
                    enhanced_class = class_name
                    display_label = f'{class_name.capitalize()}: {confidence_percent:.1f}%'
                    color = '#60a5fa'
                    
                    # Only run OCR if enabled (skip for live webcam for faster detection)
                    best_plate_text = None
                    best_plate_conf = 0
                    best_plate_bbox = None
                    
                    if enable_ocr:
                        # Try to run OCR on vehicle to find license plate
                        # Try multiple regions for better plate detection
                        veh_h = y2 - y1
                        veh_w = x2 - x1
                        
                        # Region 1: Lower rear (typical plate position)
                        plate_regions = [
                            (int(y1 + veh_h * 0.6), int(y2), int(x1 + veh_w * 0.1), int(x1 + veh_w * 0.9)),  # Lower part
                            (int(y1 + veh_h * 0.5), int(y1 + veh_h * 0.9), int(x1 + veh_w * 0.05), int(x1 + veh_w * 0.95)),  # Lower center
                            (int(y1 + veh_h * 0.7), int(y2), int(x1), int(x2)),  # Full width lower
                            (int(y1 + veh_h * 0.4), int(y1 + veh_h * 0.8), int(x1 + veh_w * 0.2), int(x1 + veh_w * 0.8)),  # Center
                        ]
                        
                        for region_idx, (py1, py2, px1, px2) in enumerate(plate_regions):
                            if py2 > py1 and px2 > px1:
                                plate_text, plate_conf = perform_ocr_on_plate(
                                    image, 
                                    [px1, py1, px2, py2]
                                )
                                
                                if plate_text and plate_conf > best_plate_conf and plate_conf >= 0.35:
                                    logger.info(f"🔤 OCR found plate in region {region_idx}: {plate_text} (conf: {plate_conf:.2f})")
                                    best_plate_text = plate_text
                                    best_plate_conf = plate_conf
                                    best_plate_bbox = {
                                        'x': float(px1 / width),
                                        'y': float(py1 / height),
                                        'width': float((px2 - px1) / width),
                                        'height': float((py2 - py1) / height)
                                    }
                        
                        # Also try scanning the entire lower half of the image for plates
                        if not best_plate_text:
                            logger.info("🔍 Trying full lower half OCR scan...")
                            full_lower_half = (int(height * 0.4), height, 0, width)
                            plate_text, plate_conf = perform_ocr_on_plate(
                                image,
                                [full_lower_half[2], full_lower_half[0], full_lower_half[3], full_lower_half[1]]
                            )
                            if plate_text and plate_conf > best_plate_conf:
                                logger.info(f"🔤 OCR found plate in full scan: {plate_text} (conf: {plate_conf:.2f})")
                                best_plate_text = plate_text
                                best_plate_conf = plate_conf
                                best_plate_bbox = {
                                    'x': 0,
                                    'y': 0.4,
                                    'width': 1.0,
                                    'height': 0.6
                                }
                    
                    if best_plate_text and best_plate_conf >= 0.15:
                        # Lowered from 0.25 to 0.15 for better plate detection
                        logger.info(f"🔤 OCR found plate: {best_plate_text} (conf: {best_plate_conf:.2f})")
                        is_confirmed = plate_tracker.update(best_plate_text, best_plate_conf)
                        
                        plate_detection = {
                            'id': str(uuid.uuid4()),
                            'class': 'license_plate',
                            'category': 'plate',
                            'confidence': best_plate_conf,
                            'boundingBox': best_plate_bbox,
                            'label': f'Plate: {best_plate_text}',
                            'color': '#22c55e',
                            'plateText': best_plate_text,
                            'plateConfidence': best_plate_conf,
                            'isConfirmed': plate_tracker.is_confirmed(best_plate_text)
                        }
                        detections.append(plate_detection)
                        plates.append({
                            'x1': int(best_plate_bbox['x'] * width), 
                            'y1': int(best_plate_bbox['y'] * height),
                            'x2': int((best_plate_bbox['x'] + best_plate_bbox['width']) * width),
                            'y2': int((best_plate_bbox['y'] + best_plate_bbox['height']) * height),
                            'text': best_plate_text,
                            'confidence': best_plate_conf,
                            'is_confirmed': plate_tracker.is_confirmed(best_plate_text)
                        })
                    
                    logger.info(f"✅ Counted: {class_name} (cars: {car_count}, trucks: {truck_count})")
                elif class_name == 'license_plate':
                    category = 'plate'
                    enhanced_class = 'license_plate'
                    
                    # Only run OCR if enabled (skip for live webcam for faster detection)
                    if enable_ocr:
                        plate_text, plate_confidence = perform_ocr_on_plate(image, [x1, y1, x2, y2])
                        
                        if plate_text and plate_confidence >= 0.35:
                            is_confirmed = plate_tracker.update(plate_text, plate_confidence)
                        
                        if plate_text:
                            display_label = f'Plate: {plate_text}'
                            if plate_tracker.is_confirmed(plate_text):
                                color = '#22c55e'
                                logger.info(f"✅ OCR CONFIRMED plate: {plate_text}")
                            else:
                                color = '#f59e0b'
                        else:
                            display_label = f'License Plate: {confidence_percent:.1f}%'
                            color = '#f59e0b'
                        
                        if plate_text:
                            plates.append({
                                'x1': x1, 'y1': y1, 'x2': x2, 'y2': y2,
                                'text': plate_text,
                                'confidence': plate_confidence,
                                'is_confirmed': plate_tracker.is_confirmed(plate_text)
                            })
                    else:
                        # OCR disabled - just show detection without text
                        display_label = f'License Plate: {confidence_percent:.1f}%'
                        color = '#f59e0b'
                elif class_name in ['bottle', 'cup', 'fork', 'knife', 'spoon', 'bowl']:
                    category = 'object'
                    enhanced_class = class_name
                    display_label = f'{class_name.capitalize()}: {confidence_percent:.1f}%'
                    color = '#8b5cf6'
                elif class_name in ['laptop', 'mouse', 'remote', 'keyboard', 'cell phone', 'cellphone', 'mobile', 'tv', 'clock', 'book', ' scissors', 'teddy bear', 'hair drier', 'toothbrush']:
                    # Handle cell phone specifically - map "cell phone", "cellphone", "mobile" to "Mobile Phone"
                    # Also map "mouse" and "remote" to display as "Mobile Phone" if confidence is moderate or high
                    # This is a workaround since YOLO often misclassifies phones as mouse/remote
                    if class_name in ['cell phone', 'cellphone', 'mobile']:
                        category = 'electronics'
                        enhanced_class = 'mobile_phone'
                        display_label = f'Mobile Phone: {confidence_percent:.1f}%'
                    elif class_name in ['mouse', 'remote'] and conf > 0.40:
                        # Lowered threshold from 0.70 to 0.40 to catch more misclassified phones
                        # YOLO often misclassifies phones as mouse/remote, so we treat any moderate confidence as potential phone
                        category = 'electronics'
                        enhanced_class = 'mobile_phone'
                        display_label = f'Mobile Phone: {confidence_percent:.1f}%'
                        logger.info(f"🔍 Note: '{class_name}' at {conf:.2f} might be misclassified phone")
                    else:
                        category = 'electronics'
                        enhanced_class = class_name
                        display_label = f'{class_name.capitalize()}: {confidence_percent:.1f}%'
                    color = '#06b6d4'
                else:
                    category = 'object'
                    enhanced_class = class_name
                    display_label = f'{class_name.capitalize()}: {confidence_percent:.1f}%'
                    color = '#8b5cf6'

                if display_label is None:
                    continue

                detection = {
                    'id': str(uuid.uuid4()),
                    'class': enhanced_class,
                    'category': category,
                    'confidence': float(conf),
                    'boundingBox': bbox,
                    'label': display_label,
                    'color': color
                }
                
                if class_name == 'license_plate' or category == 'plate':
                    if plate_text:
                        detection['plateText'] = plate_text
                        detection['plateConfidence'] = plate_confidence
                        detection['isConfirmed'] = is_confirmed
                
                detections.append(detection)

        # If no explicit license_plate class detected, try OCR on vehicle regions (only if OCR enabled)
        # Fixed: 'plates' now defined earlier
        if len(plates) == 0 and unique_vehicles and enable_ocr:
            logger.info("🔍 No explicit plates detected, trying OCR on vehicle regions...")
            for veh in unique_vehicles:
                veh_h = veh['y2'] - veh['y1']
                veh_w = veh['x2'] - veh['x1']
                
                plate_region_y1 = int(veh['y1'] + veh_h * 0.7)
                plate_region_y2 = int(veh['y2'])
                plate_region_x1 = int(veh['x1'] + veh_w * 0.2)
                plate_region_x2 = int(veh['x1'] + veh_w * 0.8)
                
                if plate_region_y2 > plate_region_y1 and plate_region_x2 > plate_region_x1:
                    plate_text, plate_conf = perform_ocr_on_plate(
                        image, 
                        [plate_region_x1, plate_region_y1, plate_region_x2, plate_region_y2]
                    )
                    
                    if plate_text:
                        logger.info(f"🔤 OCR found plate on vehicle: {plate_text}")
                        
                        if plate_text not in plate_texts or plate_conf > plate_texts[plate_text]['conf']:
                            plate_texts[plate_text] = {'conf': plate_conf, 'bbox': {
                                'x': float(plate_region_x1 / width),
                                'y': float(plate_region_y1 / height),
                                'width': float((plate_region_x2 - plate_region_x1) / width),
                                'height': float((plate_region_y2 - plate_region_y1) / height)
                            }}
                        
                        plate_tracker.update(plate_text, plate_conf)



        # Traffic analysis with FIXED vehicle counting
        total_vehicles = car_count + truck_count + bus_count + motorcycle_count + bicycle_count
        logger.info(f"🚗 FINAL COUNT: Cars: {car_count}, Trucks: {truck_count}, Buses: {bus_count}, Motorcycles: {motorcycle_count}, Bicycles: {bicycle_count}")
        
        # Plate deduplication using Levenshtein distance < 2
        def levenshtein_distance(s1, s2):
            if len(s1) < len(s2):
                return levenshtein_distance(s2, s1)
            if len(s2) == 0:
                return len(s1)
            previous_row = range(len(s2) + 1)
            for i, c1 in enumerate(s1):
                current_row = [i + 1]
                for j, c2 in enumerate(s2):
                    insertions = previous_row[j + 1] + 1
                    deletions = current_row[j] + 1
                    substitutions = previous_row[j] + (c1 != c2)
                    current_row.append(min(insertions, deletions, substitutions))
                previous_row = current_row
            return previous_row[-1]

        # Dedup plates: group similar (distance <2), keep highest conf
        deduped_plates = {}
        for text, info in plate_texts.items():
            plate_conf = info['conf']
            bbox = info['bbox']
            best_match = None
            best_conf = plate_conf
            for existing, existing_info in deduped_plates.items():
                dist = levenshtein_distance(text, existing)
                if dist < 2 and existing_info['conf'] < plate_conf:
                    best_match = existing
                    best_conf = max(best_conf, existing_info['conf'])
            if best_match:
                # Update existing
                deduped_plates[best_match] = {'conf': best_conf, 'bbox': bbox}
            else:
                deduped_plates[text] = {'conf': plate_conf, 'bbox': bbox}

        plate_texts = deduped_plates  # Replace with deduped
        logger.info(f"🔤 Plate dedup: {len(plate_texts)} unique plates after deduplication")

        logger.info(f"Adding unique plates to detections...")
        for text, info in plate_texts.items():
            bbox = info['bbox']
            is_confirmed = plate_tracker.is_confirmed(text)
            plate_conf = info['conf']
            
            plate_detection = {
                'id': str(uuid.uuid4()),
                'class': 'license_plate',
                'category': 'plate',
                'confidence': plate_conf,
                'boundingBox': bbox,
                'label': f'Plate: {text}',
                'color': '#22c55e' if is_confirmed else '#f59e0b',
                'plateText': text,
                'plateConfidence': plate_conf,
                'isConfirmed': is_confirmed
            }
            detections.append(plate_detection)
            plates.append({
                'x1': int(bbox['x'] * width),
                'y1': int(bbox['y'] * height),
                'x2': int((bbox['x'] + bbox['width']) * width),
                'y2': int((bbox['y'] + bbox['height']) * height),
                'text': text,
                'confidence': plate_conf,
                'is_confirmed': is_confirmed
            })

        
        if total_vehicles > 0 or plates:

            confirmed_plates_info = plate_tracker.get_confirmed_plates()
            confirmed_plates_count = len(confirmed_plates_info)
            
            if total_vehicles == 0:
                traffic_density = "low"
            elif total_vehicles <= 3:
                traffic_density = "low"
            elif total_vehicles <= 8:
                traffic_density = "medium"
            else:
                traffic_density = "high"
            
            plate_detection_rate = (len(plate_texts) / total_vehicles * 100) if total_vehicles > 0 else 0
            
            traffic_analysis = {
                'totalVehicles': total_vehicles,
                'carCount': car_count,
                'truckCount': truck_count,
                'busCount': bus_count,
                'motorcycleCount': motorcycle_count,
                'bicycleCount': bicycle_count,
                'licensePlatesDetected': len(plate_texts),
                'confirmedPlates': confirmed_plates_count,
                'platesWithText': len(plate_texts),
                'trafficDensity': traffic_density,
                'plateDetectionRate': round(plate_detection_rate, 1),
                'extractedPlates': confirmed_plates_info,
                'uniquePlates': list(plate_texts.keys())
            }
            
            if detections:
                detections[0]['trafficAnalysis'] = traffic_analysis
                logger.info(f"🚗 Traffic Analysis: {total_vehicles} vehicles (Cars: {car_count}, Trucks: {truck_count}), {len(plate_texts)} unique plates, {confirmed_plates_count} confirmed")


        logger.info(f"🎯 Total detections: {len(detections)} objects")
        return detections

    except Exception as e:
        logger.error(f"❌ Detection error: {str(e)}")
        import traceback
        logger.error(traceback.format_exc())
        return []


loaded_model_path = None

@app.route('/api/stats', methods=['GET'])
def get_stats():
    """Get detection statistics"""
    global detection_stats, last_date
    
    # Check if we need to reset today's count
    current_date = datetime.now().date()
    if current_date != last_date:
        detection_stats['todayDetections'] = 0
        last_date = current_date
    
    return jsonify(detection_stats)


@app.route('/api/stats', methods=['POST'])
def reset_stats():
    """Reset detection statistics"""
    global detection_stats, last_date
    
    try:
        data = request.get_json() or {}
        
        if data.get('reset'):
            # Reset all stats
            detection_stats['totalDetections'] = 0
            detection_stats['todayDetections'] = 0
            detection_stats['totalVehicles'] = 0
            detection_stats['totalPlates'] = 0
            
            # Also reset user detection stats
            global user_detection_stats
            user_detection_stats = {}
            
            return jsonify({'success': True, 'message': 'All stats reset successfully', 'stats': detection_stats})
        
        return jsonify({'error': 'Invalid request'}), 400
        
    except Exception as e:
        logger.error(f"Error resetting stats: {e}")
        return jsonify({'error': str(e)}), 500


@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    global loaded_model_path
    gpu_available = torch.cuda.is_available()
    gpu_name = torch.cuda.get_device_name(0) if gpu_available else None
    cuda_version = torch.version.cuda if gpu_available else None
    device_used = model_device if model_device is not None else ('cpu' if not gpu_available else 0)
    
    if loaded_model_path:
        if 'license_plate' in loaded_model_path:
            model_version = 'YOLOv8n (License Plate Model)'
        elif 'yolov8x' in loaded_model_path:
            model_version = 'YOLOv8x'
        elif 'yolov8m' in loaded_model_path:
            model_version = 'YOLOv8m'
        elif 'yolov8s' in loaded_model_path:
            model_version = 'YOLOv8s'
        else:
            model_version = 'YOLOv8n'
    else:
        model_version = 'YOLOv8n'

    return jsonify({
        'status': 'online' if model is not None else 'error',
        'gpuAvailable': gpu_available,
        'gpuName': gpu_name,
        'cudaVersion': cuda_version,
        'modelLoaded': model is not None,
        'modelVersion': model_version,
        'device': str(device_used),
        'uptime': 0,
        'ocrEngine': 'EasyOCR' if EASYOCR_AVAILABLE else 'Pytesseract'
    })


@app.route('/api/detect/traffic', methods=['POST'])
def detect_traffic():
    """Detect vehicles and license plates using the traffic model"""
    try:
        logger.info("=" * 60)
        logger.info("🛣️ NEW TRAFFIC DETECTION REQUEST")
        logger.info("=" * 60)
        
        plate_tracker.reset()
        
        if 'image' not in request.files:
            return jsonify({'error': 'No image file provided'}), 400

        file = request.files['image']
        
        if file.filename == '':
            return jsonify({'error': 'No image selected'}), 400

        filename = secure_filename(file.filename)
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], f"{uuid.uuid4()}_{filename}")
        file.save(filepath)

        settings = request.form.get('settings')
        enable_ocr = True
        
        if settings:
            try:
                settings = json.loads(settings)
                conf_threshold = settings.get('confidenceThreshold', 0.25)
                iou_threshold = settings.get('iouThreshold', 0.45)
            except:
                conf_threshold = 0.25
                iou_threshold = 0.45
        else:
            conf_threshold = 0.25
            iou_threshold = 0.45

        current_model = model_general
        logger.info("🛣️ Using General YOLOv8m Model for Traffic Detection + Plate OCR")


        start_time = datetime.now()
        detections = detect_objects(filepath, conf_threshold, iou_threshold, enable_ocr, current_model)
        processing_time = (datetime.now() - start_time).total_seconds() * 1000

        os.remove(filepath)
        
        confirmed_plates = plate_tracker.get_confirmed_plates()
        
        result = {
            'id': str(uuid.uuid4()),
            'timestamp': datetime.now().isoformat(),
            'detections': detections,
            'processingTime': processing_time,
            'modelUsed': 'License Plate Model',
            'confirmedPlates': confirmed_plates
        }

        # Save to history
        result['filename'] = filename
        save_detection_to_history(result, 'traffic')

        return jsonify(result)

    except Exception as e:
        logger.error(f"❌ Error: {str(e)}")
        return jsonify({'error': f'Processing failed: {str(e)}'}), 500


@app.route('/api/detect/image', methods=['POST'])
def detect_image():
    """Detect objects in uploaded image"""
    try:
        logger.info("=" * 60)
        logger.info("📸 NEW DETECTION REQUEST")
        logger.info("=" * 60)
        
        plate_tracker.reset()
        
        if 'image' not in request.files:
            logger.error("❌ No image file in request")
            return jsonify({'error': 'No image file provided'}), 400

        file = request.files['image']
        logger.info(f"📁 File: {file.filename} ({file.content_type})")
        
        if file.filename == '':
            logger.error("❌ Empty filename")
            return jsonify({'error': 'No image selected'}), 400

        filename = secure_filename(file.filename)
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], f"{uuid.uuid4()}_{filename}")
        file.save(filepath)

        file_size = os.path.getsize(filepath)
        logger.info(f"💾 Saved: {filepath} ({file_size} bytes)")

        settings = request.form.get('settings')
        enable_ocr = True  # Default: OCR enabled for image uploads
        if settings:
            try:
                settings = json.loads(settings)
                conf_threshold = settings.get('confidenceThreshold', 0.25)
                iou_threshold = settings.get('iouThreshold', 0.45)
                # Accept both enableOcr (lowercase o) and enableOCR (uppercase O) from frontend
                enable_ocr = settings.get('enableOcr', settings.get('enableOCR', True))
                logger.info(f"⚙️ Settings: conf={conf_threshold}, iou={iou_threshold}, enableOCR={enable_ocr}")
            except json.JSONDecodeError:
                conf_threshold = 0.25
                iou_threshold = 0.45
                enable_ocr = True
        else:
            conf_threshold = 0.25
            iou_threshold = 0.45
            enable_ocr = True

        start_time = datetime.now()
        detections = detect_objects(filepath, conf_threshold, iou_threshold, enable_ocr)
        processing_time = (datetime.now() - start_time).total_seconds() * 1000

        logger.info(f"⏱️ Processing time: {processing_time:.2f}ms")
        logger.info(f"🎯 Found {len(detections)} objects")

        os.remove(filepath)

        global loaded_model_path
        if loaded_model_path and 'license_plate' in loaded_model_path:
            model_used = 'YOLOv8n (License Plate Model)'
        else:
            model_used = 'YOLOv8n'
        
        confirmed_plates = plate_tracker.get_confirmed_plates()
        
        result = {
            'id': str(uuid.uuid4()),
            'timestamp': datetime.now().isoformat(),
            'detections': detections,
            'processingTime': processing_time,
            'modelUsed': model_used,
            'confirmedPlates': confirmed_plates
        }

        # Save to history
        result['filename'] = filename
        save_detection_to_history(result, 'image')

        logger.info("✅ Detection completed successfully")
        logger.info("=" * 60)
        
        return jsonify(result)

    except Exception as e:
        logger.error(f"❌ Error: {str(e)}")
        import traceback
        logger.error(traceback.format_exc())
        return jsonify({'error': f'Processing failed: {str(e)}'}), 500


@app.route('/api/ocr/license-plate', methods=['POST'])
def ocr_license_plate():
    """OCR endpoint for detecting license plate text from an image region"""
    try:
        logger.info("=" * 60)
        logger.info("📸 LICENSE PLATE OCR REQUEST")
        logger.info("=" * 60)
        
        if 'image' not in request.files:
            return jsonify({'error': 'No image file provided'}), 400

        file = request.files['image']
        
        if file.filename == '':
            return jsonify({'error': 'No image selected'}), 400

        filename = secure_filename(file.filename)
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], f"{uuid.uuid4()}_{filename}")
        file.save(filepath)

        image = cv2.imread(filepath)
        if image is None:
            os.remove(filepath)
            return jsonify({'error': 'Failed to load image'}), 400
        
        h, w = image.shape[:2]
        logger.info(f"📐 Image dimensions: {w}x{h}")

        bbox_data = request.form.get('bbox')
        if bbox_data:
            try:
                bbox = json.loads(bbox_data)
                x1 = int(bbox.get('x', 0) * w)
                y1 = int(bbox.get('y', 0) * h)
                x2 = int((bbox.get('x', 0) + bbox.get('width', 0)) * w)
                y2 = int((bbox.get('y', 0) + bbox.get('height', 0)) * h)
            except:
                x1, y1, x2, y2 = 0, 0, w, h
        else:
            x1, y1, x2, y2 = 0, 0, w, h

        plate_text, confidence = perform_ocr_on_plate(image, [x1, y1, x2, y2])
        
        is_validated = False
        if plate_text and confidence >= 0.65:
            is_validated = plate_tracker.update(plate_text, confidence)
        
        os.remove(filepath)

        result = {
            'plateText': plate_text,
            'confidence': confidence,
            'isValidated': is_validated,
            'isConfirmed': plate_tracker.is_confirmed(plate_text) if plate_text else False,
            'bbox': {
                'x': x1 / w,
                'y': y1 / h,
                'width': (x2 - x1) / w,
                'height': (y2 - y1) / h
            }
        }

        if plate_text:
            logger.info(f"🔤 OCR detected plate: {plate_text} (confidence: {confidence:.2f})")
        
        return jsonify(result)

    except Exception as e:
        logger.error(f"❌ OCR Error: {str(e)}")
        return jsonify({'error': f'OCR processing failed: {str(e)}'}), 500


@app.route('/api/plates/reset', methods=['POST'])
def reset_plates():
    """Reset the plate tracker"""
    plate_tracker.reset()
    return jsonify({'status': 'reset', 'message': 'Plate tracker reset successfully'})


@app.route('/api/plates/confirmed', methods=['GET'])
def get_confirmed_plates():
    """Get all confirmed plates"""
    return jsonify({
        'confirmedPlates': plate_tracker.get_confirmed_plates(),
        'totalCount': len(plate_tracker.confirmed_plates)
    })


# ============================================================
# VIDEO DETECTION ENDPOINT
# ============================================================

def process_video_frame(frame, conf_threshold=0.25, iou_threshold=0.45, detection_model=None):
    """Process a single video frame for detection"""
    try:
        height, width = frame.shape[:2]
        
        # Use provided model or fall back to global model
        if detection_model is None:
            detection_model = model
            
        device = model_device if model_device is not None else (0 if torch.cuda.is_available() else 'cpu')
        use_half = torch.cuda.is_available() and device != 'cpu'
        
        results = detection_model(
            frame,
            conf=conf_threshold,
            iou=iou_threshold,
            verbose=False,
            half=use_half,
            device=device,
            imgsz=640,
            agnostic_nms=False,
            max_det=100
        )
        
        detections = []
        
        for result in results:
            boxes = result.boxes
            if boxes is None or len(boxes) == 0:
                continue
            
            for box in boxes:
                x1, y1, x2, y2 = box.xyxy[0].cpu().numpy()
                conf = float(box.conf[0].cpu().numpy())
                cls = int(box.cls[0].cpu().numpy())
                
                class_name = result.names[cls]
                
                if conf < 0.25:
                    continue
                
                x1 = max(0, min(float(x1), width))
                y1 = max(0, min(float(y1), height))
                x2 = max(0, min(float(x2), width))
                y2 = max(0, min(float(y2), height))
                
                bbox = {
                    'x': float(x1 / width),
                    'y': float(y1 / height),
                    'width': float((x2 - x1) / width),
                    'height': float((y2 - y1) / height)
                }
                
                if class_name in ['person']:
                    category = 'person'
                    color = '#4ade80'
                elif class_name in ['cat', 'dog', 'bird', 'horse', 'sheep', 'cow', 'elephant', 'bear', 'zebra', 'giraffe']:
                    category = 'animal'
                    color = '#f59e0b'
                elif class_name in ['car', 'truck', 'bus', 'motorcycle', 'bicycle', 'vehicle']:
                    category = 'vehicle'
                    color = '#60a5fa'
                elif class_name == 'license_plate':
                    category = 'plate'
                    color = '#22c55e'
                else:
                    category = 'object'
                    color = '#8b5cf6'
                
                detection = {
                    'id': str(uuid.uuid4()),
                    'class': class_name,
                    'category': category,
                    'confidence': float(conf),
                    'boundingBox': bbox,
                    'label': f'{class_name.capitalize()}: {conf*100:.1f}%',
                    'color': color
                }
                detections.append(detection)
        
        return detections
        
    except Exception as e:
        logger.error(f"Error processing video frame: {e}")
        return []


@app.route('/api/detect/video', methods=['POST'])
def detect_video():
    """Detect objects in uploaded video"""
    try:
        logger.info("=" * 60)
        logger.info("🎬 NEW VIDEO DETECTION REQUEST")
        logger.info("=" * 60)
        
        plate_tracker.reset()
        
        if 'video' not in request.files:
            return jsonify({'error': 'No video file provided'}), 400

        file = request.files['video']
        
        if file.filename == '':
            return jsonify({'error': 'No video selected'}), 400

        filename = secure_filename(file.filename)
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], f"{uuid.uuid4()}_{filename}")
        file.save(filepath)

        settings = request.form.get('settings')
        conf_threshold = 0.25
        iou_threshold = 0.45
        frame_skip = 5
        
        if settings:
            try:
                settings = json.loads(settings)
                conf_threshold = settings.get('confidenceThreshold', 0.25)
                iou_threshold = settings.get('iouThreshold', 0.45)
                frame_skip = settings.get('frameSkip', 5)
            except:
                pass

        video_capture = cv2.VideoCapture(filepath)
        if not video_capture.isOpened():
            os.remove(filepath)
            return jsonify({'error': 'Failed to open video'}), 400
        
        total_frames = int(video_capture.get(cv2.CAP_PROP_FRAME_COUNT))
        fps = video_capture.get(cv2.CAP_PROP_FPS)
        width = int(video_capture.get(cv2.CAP_PROP_FRAME_WIDTH))
        height = int(video_capture.get(cv2.CAP_PROP_FRAME_HEIGHT))
        
        logger.info(f"📹 Video: {width}x{height}, {total_frames} frames, {fps} FPS")

        frame_number = 0
        all_detections = []
        frames_with_detections = []
        
        while True:
            ret, frame = video_capture.read()
            if not ret:
                break
            
            if frame_number % frame_skip != 0:
                frame_number += 1
                continue
            
            detections = process_video_frame(frame, conf_threshold, iou_threshold)
            
            if detections:
                frames_with_detections.append({
                    'frameNumber': frame_number,
                    'timestamp': frame_number / fps if fps > 0 else 0,
                    'detections': detections
                })
                all_detections.extend(detections)
            
            frame_number += 1
            
            if frame_number >= 500:
                break

        video_capture.release()
        os.remove(filepath)

        by_class = {}
        unique_plates = set()
        total_confidence = 0
        
        for det in all_detections:
            cls = det['class']
            by_class[cls] = by_class.get(cls, 0) + 1
            total_confidence += det['confidence']
            
            if cls == 'license_plate' and det.get('plateText'):
                unique_plates.add(det['plateText'])

        avg_confidence = total_confidence / len(all_detections) if all_detections else 0
        
        logger.info(f"✅ Video processed: {len(all_detections)} detections")

        result = {
            'id': str(uuid.uuid4()),
            'timestamp': datetime.now().isoformat(),
            'detections': all_detections,
            'videoUrl': '',
            'frames': frames_with_detections,
            'summary': {
                'totalDetections': len(all_detections),
                'byClass': by_class,
                'averageConfidence': avg_confidence,
                'uniquePlates': list(unique_plates)
            },
            'processingTime': 0,
            'modelUsed': 'YOLOv8n'
        }

        # Save to history
        result['filename'] = filename
        save_detection_to_history(result, 'video')

        logger.info("✅ Video detection completed")
        
        return jsonify(result)

    except Exception as e:
        logger.error(f"❌ Video Error: {str(e)}")
        return jsonify({'error': f'Video processing failed: {str(e)}'}), 500


if __name__ == '__main__':
    logger.info("🚀 Starting YOLOv8 Object Detection API")
    logger.info(f"OCR Engine: {'EasyOCR' if EASYOCR_AVAILABLE else 'Pytesseract'}")
    logger.info("=" * 60)
    
    if load_model():
        logger.info("✅ Model loaded successfully!")
        logger.info(f"🌐 Starting server on http://0.0.0.0:5000")
        logger.info("=" * 60)
        app.run(host='0.0.0.0', port=5000, debug=True, use_reloader=False)
    else:
        logger.error("❌ Failed to load model. Exiting.")
        exit(1)
