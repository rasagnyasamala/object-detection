import requests
import json

# Test the detection API with the new test scene image
url = "http://localhost:5000/api/detect/image"

# Use the new test scene image
image_path = r"c:\object_detect\track-scan-see-main\uploads\test_scene.jpg"

with open(image_path, 'rb') as f:
    files = {'image': f}
    response = requests.post(url, files=files)

print(f"Status: {response.status_code}")
result = response.json()
print(json.dumps(result, indent=2))
