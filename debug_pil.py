import os
from PIL import Image

# Test with PIL
image_path = r"c:\object_detect\track-scan-see-main\uploads\2af502c3-a05a-4011-9249-2598919d4e41_number.jpeg"

print(f"File exists: {os.path.exists(image_path)}")

try:
    img = Image.open(image_path)
    print(f"PIL can open: True")
    print(f"Image format: {img.format}")
    print(f"Image size: {img.size}")
    print(f"Image mode: {img.mode}")
    img.load()  # Force load
    print(f"Image loaded successfully")
except Exception as e:
    print(f"PIL error: {e}")

# Also try with another file
print("\n--- Trying another file ---")
image_path2 = r"c:\object_detect\uploads\test_car.jpg"
print(f"File exists: {os.path.exists(image_path2)}")
try:
    img2 = Image.open(image_path2)
    print(f"PIL can open: True")
    print(f"Image format: {img2.format}")
    print(f"Image size: {img2.size}")
except Exception as e:
    print(f"PIL error: {e}")
