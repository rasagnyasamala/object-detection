import requests
url = 'http://localhost:5000/api/detect/image'
with open(r'c:\object_detect\val2017\000000000139.jpg', 'rb') as f:
    files = {'image': f}
    r = requests.post(url, files=files)
print('Status:', r.status_code)
result = r.json()
detections = result.get('detections', [])
print(f'Total Detections: {len(detections)}')
for d in detections[:10]:
    print(f'  - {d.get("class")}: {d.get("confidence")*100:.1f}%')
