import numpy as np
import cv2

# Create a simple test image with some shapes (simulating a car and road scene)
# This will create a valid image file

# Create a 640x480 image (road scene)
img = np.zeros((480, 640, 3), dtype=np.uint8)

# Sky (light blue)
img[0:200, :] = [135, 206, 235]

# Road (gray)
img[200:480, :] = [80, 80, 80]

# Draw a simple car (rectangle)
# Car body (red)
cv2.rectangle(img, (250, 280), (420, 380), (0, 0, 255), -1)
# Car roof (darker red)
cv2.rectangle(img, (280, 250), (380, 280), (0, 0, 150), -1)
# Windows (light blue)
cv2.rectangle(img, (290, 260), (330, 275), (135, 206, 235), -1)
cv2.rectangle(img, (340, 260), (370, 275), (135, 206, 235), -1)

# License plate (white rectangle with black text simulation)
cv2.rectangle(img, (300, 350), (360, 380), (255, 255, 255), -1)
cv2.putText(img, "ABC123", (305, 370), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 0, 0), 2)

# Another car in the distance (smaller)
cv2.rectangle(img, (50, 300), (150, 360), (0, 255, 0), -1)

# Road markings (white lines)
cv2.rectangle(img, (310, 400), (330, 410), (255, 255, 255), -1)
cv2.rectangle(img, (310, 430), (330, 440), (255, 255, 255), -1)

# Save the image
output_path = r"c:\object_detect\track-scan-see-main\uploads\test_scene.jpg"
cv2.imwrite(output_path, img)
print(f"Test image saved to: {output_path}")

# Verify it was saved correctly
img2 = cv2.imread(output_path)
if img2 is not None:
    print(f"Image verified - shape: {img2.shape}")
else:
    print("ERROR: Could not verify image!")
