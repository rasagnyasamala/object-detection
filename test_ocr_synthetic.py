import cv2
import numpy as np
import pytesseract
import re

# Create a synthetic license plate image
def create_test_plate():
    # Create white background
    plate = np.ones((60, 200, 3), dtype=np.uint8) * 255
    
    # Add dark rectangle (plate border)
    cv2.rectangle(plate, (2, 2), (197, 57), (0, 0, 0), 2)
    
    # Add text (simulating a license plate)
    font = cv2.FONT_HERSHEY_SIMPLEX
    cv2.putText(plate, "ABC1234", (20, 42), font, 1, (0, 0, 0), 2)
    
    return plate

# Test the OCR function
plate_img = create_test_plate()

# Convert to grayscale
gray = cv2.cvtColor(plate_img, cv2.COLOR_BGR2GRAY)

# Apply preprocessing
gray = cv2.equalizeHist(gray)
_, binary = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)

# Perform OCR
custom_config = r'--oem 3 --psm 7 -c tessedit_char_whitelist=ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
try:
    text = pytesseract.image_to_string(binary, config=custom_config)
    print(f"Raw OCR output: {repr(text)}")
    
    # Clean the text
    cleaned = re.sub(r'[^A-Z0-9]', '', text.upper())
    print(f"Cleaned text: {cleaned}")
    
    if 'ABC1234' in cleaned:
        print("\n✅ OCR Test PASSED - Successfully detected ABC1234")
    else:
        print(f"\n⚠️ OCR found: {cleaned}")
except Exception as e:
    print(f"OCR Error: {e}")

# Save the test image for reference
cv2.imwrite(r'c:\object_detect\uploads\test_plate_synthetic.png', plate_img)
print("Saved test plate image to uploads/test_plate_synthetic.png")
