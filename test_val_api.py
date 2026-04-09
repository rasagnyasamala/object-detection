import requests
import json

# Test the detection API with a real COCO val image
url = "http://localhost:5000/api/detect/image"
image_path = r"c:\object_detect\val2017\000000000139.jpg"

with open(image_path, 'rb') as f:
    files = {'image': f}
    response = requests.post(url, files=files)

print(f"Status: {response.status_code}")
result = response.json()
print(json.dumps(result, indent=2))
