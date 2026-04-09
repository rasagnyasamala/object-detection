import requests
import json

# Test the detection API
url = "http://localhost:5000/api/detect/image"

# Use the test car image
image_path = r"c:\object_detect\uploads\test_car.jpg"

with open(image_path, 'rb') as f:
    files = {'image': f}
    response = requests.post(url, files=files)

print(f"Status: {response.status_code}")
result = response.json()
print(json.dumps(result, indent=2))
