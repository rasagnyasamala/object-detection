import requests
import json

# Test the detection API with an image from the correct uploads folder
url = "http://localhost:5000/api/detect/image"

# Use an existing image in the correct uploads folder
image_path = r"c:\object_detect\track-scan-see-main\uploads\2af502c3-a05a-4011-9249-2598919d4e41_number.jpeg"

# First check if file exists
import os
print(f"File exists: {os.path.exists(image_path)}")

with open(image_path, 'rb') as f:
    files = {'image': f}
    response = requests.post(url, files=files)

print(f"Status: {response.status_code}")
result = response.json()
print(json.dumps(result, indent=2))
