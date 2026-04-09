import cv2
import os

# Test direct image loading with one of the original files
image_path = r"c:\object_detect\track-scan-see-main\uploads\2af502c3-a05a-4011-9249-2598919d4e41_number.jpeg"

print(f"File exists: {os.path.exists(image_path)}")
print(f"File size: {os.path.getsize(image_path)}")

# Try loading with cv2
img = cv2.imread(image_path)
print(f"cv2.imread result: {img is not None}")

if img is not None:
    print(f"Image shape: {img.shape}")
else:
    # Try with imdecode
    import numpy as np
    with open(image_path, 'rb') as f:
        data = f.read()
    img3 = cv2.imdecode(np.frombuffer(data, dtype=np.uint8), cv2.IMREAD_COLOR)
    print(f"cv2.imdecode result: {img3 is not None}")
    if img3 is not None:
        print(f"Image shape from imdecode: {img3.shape}")
