import requests
import json

# Test the new OCR endpoint
url = 'http://localhost:5000/api/ocr/license-plate'

# Test 1: Test with synthetic plate image (full image OCR)
print("=== Test 1: Full Image OCR with synthetic plate ===")
with open(r'c:\object_detect\uploads\test_plate_synthetic.png', 'rb') as f:
    files = {'image': ('test.png', f, 'image/png')}
    r = requests.post(url, files=files)

print('Status:', r.status_code)
result = r.json()
print(f"Plate Text: {result.get('plateText')}")
print(f"Confidence: {result.get('confidence')}")
print(f"Full result: {result}")

# Test 2: Test with a specific bounding box (lower portion of Delhi traffic image)
print("\n=== Test 2: OCR on Delhi traffic image (lower 30% - typical plate location) ===")
with open(r'c:\object_detect\uploads\1e106ebb-a402-427d-9be5-389bd35efb6d_Delhi_traffic_1655708813068_1676952707444_1676952707444.jpg', 'rb') as f:
    files = {'image': ('test.jpg', f, 'image/jpeg')}
    r = requests.post(url, files=files)

print('Status:', r.status_code)
result = r.json()
print(f"Plate Text: {result.get('plateText')}")
print(f"Confidence: {result.get('confidence')}")
