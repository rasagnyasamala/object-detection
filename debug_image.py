import cv2
import os

# Test direct image loading
image_path = r"c:\object_detect\track-scan-see-main\uploads\4723c65f-7a96-4a82-91e6-b293f56ff864_2af502c3-a05a-4011-9249-2598919d4e41_number.jpeg"

print(f"File exists: {os.path.exists(image_path)}")
print(f"File size: {os.path.getsize(image_path)}")

# Try loading with cv2
img = cv2.imread(image_path)
print(f"cv2.imread result: {img is not None}")

if img is not None:
    print(f"Image shape: {img.shape}")
else:
    # Try with imread flags
    img2 = cv2.imread(image_path, cv2.IMREAD_COLOR)
    print(f"cv2.imread (color) result: {img2 is not None}")
    
    # Try with different approach
    import numpy as np
    img3 = cv2.imdecode(np.fromfile(image_path, dtype=np.uint8), cv2.IMREAD_COLOR)
    print(f"cv2.imdecode result: {img3 is not None}")
    if img3 is not None:
        print(f"Image shape from imdecode: {img3.shape}")
