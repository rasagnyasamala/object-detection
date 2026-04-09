import requests
import os

# Find an image from yolo_dataset that might have a plate
val_dir = r'c:\object_detect\yolo_dataset\images\val'
images = os.listdir(val_dir)[:5]
print('Testing with images:', images)

for img in images:
    img_path = os.path.join(val_dir, img)
    with open(img_path, 'rb') as f:
        files = {'image': (img, f, 'image/jpeg')}
        resp = requests.post('http://localhost:5000/api/detect/image', files=files)
        result = resp.json()
        print(f'{img}: {len(result.get("detections", []))} detections')
        for d in result.get('detections', [])[:3]:
            print(f'  - {d.get("class")}: {d.get("confidence", 0)*100:.1f}%')
            if d.get('plateText'):
                print(f'    Plate: {d.get("plateText")}')
