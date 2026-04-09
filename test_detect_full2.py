import requests

# Test the detect/image endpoint with full response
url = 'http://localhost:5000/api/detect/image'

# Use the Delhi traffic image
with open(r'c:\object_detect\uploads\1e106ebb-a402-427d-9be5-389bd35efb6d_Delhi_traffic_1655708813068_1676952707444_1676952707444.jpg', 'rb') as f:
    files = {'image': ('test.jpg', f, 'image/jpeg')}
    r = requests.post(url, files=files)
    
print('Status:', r.status_code)
result = r.json()

# Check for traffic analysis - it's in the first detection
detections = result.get('detections', [])
if detections and 'trafficAnalysis' in detections[0]:
    ta = detections[0]['trafficAnalysis']
    print('\n=== Traffic Analysis ===')
    print(f'  Total Vehicles: {ta.get("totalVehicles")}')
    print(f'  License Plates Detected: {ta.get("licensePlatesDetected")}')
    print(f'  Plates with Text: {ta.get("platesWithText")}')
    print(f'  Traffic Density: {ta.get("trafficDensity")}')
    print(f'  Plate Detection Rate: {ta.get("plateDetectionRate")}')
else:
    print('\nNo traffic analysis in response')

# Show detection categories
categories = {}
for d in detections:
    cat = d.get('category', 'unknown')
    categories[cat] = categories.get(cat, 0) + 1
    
print('\n=== Detection Categories ===')
for cat, count in categories.items():
    print(f'  {cat}: {count}')

# Check if any plate was detected
plates = [d for d in detections if d.get('category') == 'plate']
print(f'\n=== Plates ===')
print(f'  Number of plates detected: {len(plates)}')
for p in plates:
    print(f"  Plate text: {p.get('plateText')}, Confidence: {p.get('plateConfidence')}")
