import cv2
import numpy as np
import re
import easyocr

# Read the test image
image_path = 'c:/object_detect/yolo_dataset/images/val/0CKYHOL_lgmnkp83079.jpg'
image = cv2.imread(image_path)

if image is None:
    print(f"Failed to load image: {image_path}")
    exit(1)

h, w = image.shape[:2]
print(f"Image dimensions: {w}x{h}")

# Use EasyOCR directly on different regions
reader = easyocr.Reader(['en'], gpu=False)

# Try scanning the entire image for text
print("\n=== Scanning entire image ===")
results = reader.readtext(image)
print(f"Found {len(results)} text regions:")
for bbox, text, conf in results:
    print(f"  Text: '{text}', Confidence: {conf:.2f}")

# Try on different regions where plates might be
# Let's first detect vehicles with YOLO to find plate regions
print("\n=== Testing OCR on different approaches ===")

# Try the lower half of the image (common plate position)
lower_half = image[int(h*0.4):h, 0:w]
results = reader.readtext(lower_half)
print(f"Lower half ({lower_half.shape[1]}x{lower_half.shape[0]}): {len(results)} results")
for bbox, text, conf in results:
    print(f"  Text: '{text}', Confidence: {conf:.2f}")

# Try just using grayscale
gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
results = reader.readtext(gray)
print(f"Grayscale: {len(results)} results")
for bbox, text, conf in results:
    print(f"  Text: '{text}', Confidence: {conf:.2f}")

print("\n=== Done ===")
