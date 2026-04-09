import requests
import json

# Test detection on synthetic plate image
test_image = 'c:/object_detect/uploads/test_plate_synthetic.png'
url = 'http://localhost:5000/api/detect/image'

with open(test_image, 'rb') as f:
    files = {'image': ('test.png', f, 'image/png')}
    r = requests.post(url, files=files)

result = r.json()
print('Detections:')
for det in result.get('detections', []):
    print('  Class:', det.get('class'), '| Label:', det.get('label'))
    if 'plateText' in det:
        print('    *** Plate Text:', det.get('plateText'))
        print('    *** Plate Confidence:', det.get('plateConfidence'))
