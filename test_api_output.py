import requests
import json

# Test the API
r = requests.post(
    'http://localhost:5000/api/detect/image',
    files={'image': open('track-scan-see-main/realistic_person.jpg', 'rb')},
    timeout=60
)

print(f"Status: {r.status_code}")
d = r.json()
print(f"Detections: {len(d['detections'])}")
for x in d['detections']:
    print(f"  - {x['class']}: {x['confidence']*100:.1f}%")
