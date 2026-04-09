# YOLOv8 Object Detection Backend

This is the Flask backend for the YOLOv8 object detection system with GPU support.

## Features

- YOLOv8 object detection with GPU acceleration
- Image and video processing
- License plate OCR using Tesseract
- RESTful API endpoints
- CORS support for frontend integration

## Setup

1. Create a virtual environment:
```bash
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
```

2. Install dependencies:
```bash
pip install -r requirements.txt
```

3. Install Tesseract OCR:
   - Windows: Download from https://github.com/UB-Mannheim/tesseract/wiki
   - Linux: `sudo apt-get install tesseract-ocr`
   - macOS: `brew install tesseract`

4. Download YOLOv8 model (optional, will download automatically):
```bash
# The model will be downloaded automatically on first run
# Or manually download yolov8m.pt from ultralytics
```

## Running the Application

1. Start the Flask server:
```bash
python app.py
```

The server will start on `http://localhost:5000`

## API Endpoints

### Health Check
- `GET /api/health`
- Returns system status and GPU information

### Image Detection
- `POST /api/detect/image`
- Upload an image file for object detection
- Returns detection results with bounding boxes

### Video Detection
- `POST /api/detect/video`
- Upload a video file for frame-by-frame detection
- Returns detection results for each frame

## Training Custom Model

To fine-tune YOLOv8 on your custom dataset:

1. Prepare your dataset in COCO format
2. Run the training script:
```bash
python train_model.py --train-images /path/to/train/images --val-images /path/to/val/images --annotations /path/to/annotations.json --epochs 50
```

## Configuration

- Model: YOLOv8m (medium size for balance of speed and accuracy)
- Image size: 640x640
- Confidence threshold: 0.5 (configurable)
- IOU threshold: 0.45 (configurable)

## GPU Support

The application automatically detects and uses GPU if available. Make sure you have:
- CUDA-compatible GPU
- PyTorch with CUDA support
- Proper CUDA installation

## Accuracy Improvement

To achieve 90-98% accuracy:

1. Use larger YOLOv8 models (l, x)
2. Fine-tune on domain-specific data
3. Use higher resolution images (1280x1280)
4. Adjust confidence and IOU thresholds
5. Implement test-time augmentation
6. Use ensemble methods

## License

This project is licensed under the MIT License.
