import requests
import os

url = 'http://localhost:5000/api/detect/image'
image_path = 'val2017/000000000139.jpg'

if os.path.exists(image_path):
    with open(image_path, 'rb') as f:
        response = requests.post(url, files={'image': f})
    print(f'Status: {response.status_code}')
    print(response.json())
else:
    print(f'Image not found: {image_path}')

