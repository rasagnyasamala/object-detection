import requests
import os

url = 'http://localhost:5000/api/detect/traffic'
path = 'uploads/test_plate_synthetic.png'

if os.path.exists(path):
    with open(path, 'rb') as f:
        response = requests.post(url, files={'image': f})
    print(f'Status: {response.status_code}')
    print(response.json())
else:
    print(f'File not found: {path}')

