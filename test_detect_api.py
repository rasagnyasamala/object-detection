import requests

# Test the detect/image endpoint
url = 'http://localhost:5000/api/detect/image'

# Use the Delhi traffic image
with open(r'c:\object_detect\uploads\1e106ebb-a402-427d-9be5-389bd35efb6d_Delhi_traffic_1655708813068_1676952707444_1676952707444.jpg', 'rb') as f:
    files = {'image': ('test.jpg', f, 'image/jpeg')}
    r = requests.post(url, files=files)
    
print('Status:', r.status_code)
result = r.json()
print('Detections:', len(result.get('detections', [])))
print('Processing time:', result.get('processingTime', 0), 'ms')

# Show first few detections
for d in result.get('detections', [])[:5]:
    print(f"  - {d.get('label')}: {d.get('category')}")
