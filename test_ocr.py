"""
Test script to verify license plate OCR functionality
"""
import sys
sys.path.append('c:/object_detect/track-scan-see-main/backend')

import cv2
import numpy as np
import pytesseract
import re

# Configure pytesseract path if needed
# pytesseract.pytesseract.tesseract_cmd = r'C:\Program Files\Tesseract-OCR\tesseract.exe'

def perform_ocr_on_plate(image, bbox):
    """
    Perform OCR on a detected license plate region.
    Returns the plate text and confidence score.
    """
    try:
        # Extract the license plate region
        x1, y1, x2, y2 = map(int, bbox)
        
        # Ensure coordinates are within image bounds
        h, w = image.shape[:2]
        x1 = max(0, min(x1, w))
        y1 = max(0, min(y1, h))
        x2 = max(0, min(x2, w))
        y2 = max(0, min(y2, h))
        
        # Crop the plate region
        plate_region = image[y1:y2, x1:x2]
        
        if plate_region.size == 0:
            return None, 0.0
        
        # Convert to grayscale for better OCR
        gray = cv2.cvtColor(plate_region, cv2.COLOR_BGR2GRAY)
        
        # Apply preprocessing for better OCR
        # Increase contrast
        gray = cv2.equalizeHist(gray)
        
        # Apply thresholding
        _, binary = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        
        # Denoise
        denoised = cv2.fastNlMeansDenoising(binary, None, h=10, templateWindowSize=7)
        
        # Perform OCR with custom config for license plates
        custom_config = r'--oem 3 --psm 7 -c tessedit_char_whitelist=ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
        
        try:
            plate_text = pytesseract.image_to_string(denoised, config=custom_config)
            plate_text = plate_text.strip()
            
            # Clean up the text - remove common OCR errors
            plate_text = re.sub(r'[^A-Z0-9]', '', plate_text.upper())
            
            if len(plate_text) >= 4:  # Minimum 4 characters for a valid plate
                # Estimate confidence based on text length and clarity
                confidence = min(0.95, 0.5 + (len(plate_text) / 20))
                return plate_text, confidence
        except Exception as e:
            print(f"OCR failed: {e}")
        
        return None, 0.0
        
    except Exception as e:
        print(f"Error in OCR: {e}")
        return None, 0.0


def test_ocr():
    """Test OCR on test image"""
    # Load test image
    image_path = 'c:/object_detect/uploads/test_car.jpg'
    image = cv2.imread(image_path)
    
    if image is None:
        print(f"Failed to load image: {image_path}")
        return
    
    print(f"Image loaded: {image.shape}")
    
    # Test OCR on a region (manually specify a region that might contain a plate)
    # For test_car.jpg, let's try a few regions
    height, width = image.shape[:2]
    
    # Try different regions
    test_regions = [
        [0, height//2, width//4, height-10],  # Bottom left
        [width//2, height//2, 3*width//4, height-10],  # Bottom right
        [width//4, height//3, 3*width//4, height-10],  # Bottom middle
    ]
    
    for i, region in enumerate(test_regions):
        print(f"\n--- Testing region {i+1}: {region} ---")
        plate_text, confidence = perform_ocr_on_plate(image, region)
        if plate_text:
            print(f"Detected plate: {plate_text} (confidence: {confidence:.2f})")
        else:
            print("No plate text detected")
    
    # Also try the full bottom half of the image
    print(f"\n--- Testing bottom half of image ---")
    plate_text, confidence = perform_ocr_on_plate(image, [0, height//2, width, height])
    if plate_text:
        print(f"Detected plate: {plate_text} (confidence: {confidence:.2f})")
    else:
        print("No plate text detected in bottom half")


if __name__ == '__main__':
    test_ocr()
