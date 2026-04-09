import requests
import json

test_image = 'c:/object_detect/yolo_dataset/images/val/0CKYHOL_lgmnkp83079.jpg'
url = 'http://localhost:5000/api/detect/image'

settings = {"confidenceThreshold": 0.1, "iouThreshold": 0.45}

with open(test_image, 'rb') as f:
    files = {'image': ('test.jpg', f, 'image/jpeg')}
    r = requests.post(url, files=files, data={'settings': json.dumps(settings)})

result = r.json()
print('Total detections:', len(result.get('detections', [])))
for det in result.get('detections', []):
    print('- Class:', det.get('class'), '| Category:', det.get('category'), '| Label:', det.get('label'))
    if 'plateText' in det:
        print('  *** Plate Text:', det.get('plateText'))
