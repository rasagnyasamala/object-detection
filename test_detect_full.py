import requests

# Test the detect/image endpoint with full response
url = 'http://localhost:5000/api/detect/image'

# Use the Delhi traffic image
with open(r'c:\object_detect\uploads\1e106ebb-a402-427d-9be5-389bd35efb6d_Delhi_traffic_1655708813068_1676952707444_1676952707444.jpg', 'rb') as f:
    files = {'image': ('test.jpg', f, 'image/jpeg')}
    r = requests.post(url, files=files)
    
print('Status:', r.status_code)
result = r.json()

# Check for traffic analysis
if 'trafficAnalysis' in result:
    ta = result['trafficAnalysis']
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
for d in result.get('detections', []):
    cat = d.get('category', 'unknown')
    categories[cat] = categories.get(cat, 0) + 1
    
print('\n=== Detection Categories ===')
for cat, count in categories.items():
    print(f'  {cat}: {count}')
