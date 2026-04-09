import torch
from ultralytics import YOLO
import cv2
import numpy as np

def test_model_directly():
    """Test YOLO model directly without the Flask app"""

    print("Testing YOLO model directly...")

    try:
        # Load model
        model = YOLO('yolov8n.pt')
        print("✓ Model loaded successfully")

        # Load test image
        image = cv2.imread('test_person.jpg')
        if image is None:
            print("✗ Could not load test image")
            return

        print(f"✓ Image loaded: {image.shape}")

        # Run inference
        results = model(image, conf=0.1, verbose=True)

        print(f"✓ Inference completed, got {len(results)} results")

        for result in results:
            boxes = result.boxes
            if boxes is not None and len(boxes) > 0:
                print(f"✓ Found {len(boxes)} detections")
                for i, box in enumerate(boxes):
                    conf = float(box.conf[0])
                    cls = int(box.cls[0])
                    class_name = result.names[cls]
                    print(f"  Detection {i+1}: {class_name} with confidence {conf:.3f}")
            else:
                print("✗ No detections found")

        # Try with even lower confidence
        print("\nTesting with very low confidence (0.01)...")
        results_low = model(image, conf=0.01, verbose=False)
        for result in results_low:
            boxes = result.boxes
            if boxes is not None and len(boxes) > 0:
                print(f"✓ Found {len(boxes)} detections with low confidence")
                for i, box in enumerate(boxes):
                    conf = float(box.conf[0])
                    cls = int(box.cls[0])
                    class_name = result.names[cls]
                    print(f"  Detection {i+1}: {class_name} with confidence {conf:.3f}")
            else:
                print("✗ Still no detections even with very low confidence")

    except Exception as e:
        print(f"✗ Error testing model: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    test_model_directly()
