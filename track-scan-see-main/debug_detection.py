import requests
import json

print('Testing backend connectivity...')
try:
    # Test health
    response = requests.get('http://localhost:5000/api/health', timeout=5)
    print(f'Health check: {response.status_code}')
    if response.status_code == 200:
        health = response.json()
        print(f'Backend is running - Model: {health.get("modelVersion")}, Device: {health.get("device")}')
    else:
        print('Backend not responding properly')
        exit(1)

    # Test with actual test image
    print('\nTesting with test_person.jpg...')
    try:
        with open('test_person.jpg', 'rb') as f:
            files = {'image': ('test_person.jpg', f, 'image/jpeg')}
            data = {'settings': json.dumps({'confidenceThreshold': 0.01, 'iouThreshold': 0.45})}
            response = requests.post('http://localhost:5000/api/detect/image', files=files, data=data, timeout=15)

        print(f'Detection response: {response.status_code}')
        if response.status_code == 200:
            result = response.json()
            detections = result.get('detections', [])
            print(f'Found {len(detections)} detections')
            print(f'Processing time: {result.get("processingTime", "N/A")}ms')
            for d in detections[:5]:
                print(f'  {d["class"]}: {d["confidence"]:.3f} - {d["label"]}')
            if not detections:
                print('  No objects detected - this indicates the model may not be working')
        else:
            print(f'Error response: {response.text[:300]}')
    except FileNotFoundError:
        print('test_person.jpg not found')
    except Exception as e:
        print(f'Error testing detection: {e}')

except Exception as e:
    print(f'Connection error: {e}')
