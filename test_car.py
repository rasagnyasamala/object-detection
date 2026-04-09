import requests

# Test the detect/image endpoint with car image
url = 'http://localhost:5000/api/detect/image'

# Use the test_car.jpg image
with open(r'c:\object_detect\uploads\test_car.jpg', 'rb') as f:
    files = {'image': ('test.jpg', f, 'image/jpeg')}
    r = requests.post(url, files=files)
    
print('Status:', r.status_code)
result = r.json()

# Show all detections
detections = result.get('detections', [])
print(f'\n=== Total Detections: {len(detections)} ===')

# Check for plates
plates = [d for d in detections if d.get('category') == 'plate']
print(f'\n=== Plates Detected: {len(plates)} ===')
for p in plates:
    print(f"  Text: {p.get('plateText')}, Confidence: {p.get('plateConfidence')}")
    print(f"  Bounding Box: {p.get('boundingBox')}")

# Show traffic analysis
if detections and 'trafficAnalysis' in detections[0]:
    ta = detections[0]['trafficAnalysis']
    print(f'\n=== Traffic Analysis ===')
    print(f"  Total Vehicles: {ta.get('totalVehicles')}")
    print(f"  Plates: {ta.get('licensePlatesDetected')}")
    print(f"  Plates with Text: {ta.get('platesWithText')}")
    print(f"  Traffic Density: {ta.get('trafficDensity')}")

# Show all categories
categories = {}
for d in detections:
    cat = d.get('category', 'unknown')
    categories[cat] = categories.get(cat, 0) + 1
    
print(f'\n=== Categories ===')
for cat, count in categories.items():
    print(f"  {cat}: {count}")
