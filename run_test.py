import requests

# Test with a license plate image
image_path = 'track-scan-see-main/uploads/2af502c3-a05a-4011-9249-2598919d4e41_number.jpeg'

print('Sending request to server...')
r = requests.post(
    'http://localhost:5000/api/detect/image',
    files={'image': open(image_path, 'rb')},
    timeout=120  # 120 second timeout
)

print(f'Status: {r.status_code}')
d = r.json()
print(f'Detections: {len(d.get("detections", []))}')
for x in d.get('detections', []):
    print(f'  - {x["class"]}: {x["confidence"]*100:.1f}%')
    if x.get('plateText'):
        print(f'    Plate: {x["plateText"]} (conf: {x.get("plateConfidence", 0)*100:.1f}%)')
