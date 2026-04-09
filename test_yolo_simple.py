#!/usr/bin/env python3
"""Direct test of YOLO model"""

from ultralytics import YOLO
import cv2
import numpy as np
from PIL import Image

# Load the model
print("Loading model...")
model = YOLO('yolov8x.pt')

# Test image
image_path = 'track-scan-see-main/realistic_person.jpg'

# Load image
print(f"Loading image: {image_path}")
img = Image.open(image_path)
img_array = np.array(img)
print(f"Image shape: {img_array.shape}")

# Run inference directly
print("Running inference...")
results = model(image_path, conf=0.01, verbose=True)

# Check results
print("\nResults:")
for result in results:
    boxes = result.boxes
    print(f"Number of boxes: {len(boxes)}")
    if boxes is not None and len(boxes) > 0:
        for i, box in enumerate(boxes):
            cls = int(box.cls[0].cpu().numpy())
            conf = float(box.conf[0].cpu().numpy())
            class_name = result.names[cls]
            print(f"  Box {i}: {class_name} ({conf:.2%})")
