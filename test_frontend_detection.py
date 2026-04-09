import requests
import json

# Test the detection API
url = "http://localhost:5000/api/detect/image"
image_path = r"c:\object_detect\uploads\test_car.jpg"

try:
    with open(image_path, 'rb') as f:
        files = {'image': f}
        response = requests.post(url, files=files, timeout=60)

    print(f"Status: {response.status_code}")
    if response.status_code == 200:
        result = response.json()
        detections = result.get('detections', [])
        print(f"Detections found: {len(detections)}")
        for det in detections:
            print(f"  - {det.get('label')} (conf: {det.get('confidence', 0):.2f})")
        
        # Print traffic analysis if available
        if detections and 'trafficAnalysis' in detections[0]:
            ta = detections[0]['trafficAnalysis']
            print(f"Traffic: {ta.get('totalVehicles')} vehicles")
    else:
        print(f"Error: {response.text}")
except FileNotFoundError:
    # Try another image
    image_path = r"c:\object_detect\val2017\000000000139.jpg"
    with open(image_path, 'rb') as f:
        files = {'image': f}
        response = requests.post(url, files=files, timeout=60)
    
    print(f"Status: {response.status_code}")
    if response.status_code == 200:
        result = response.json()
        detections = result.get('detections', [])
        print(f"Detections found: {len(detections)}")
        for det in detections[:5]:
            print(f"  - {det.get('label')} (conf: {det.get('confidence', 0):.2f})")
except Exception as e:
    print(f"Error: {e}")
