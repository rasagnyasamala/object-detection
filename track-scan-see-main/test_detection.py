import requests
import json

def test_detection_api():
    """Test the object detection API with a sample image"""

    # Test health endpoint first
    print("Testing health endpoint...")
    try:
        response = requests.get("http://localhost:5000/api/health")
        if response.status_code == 200:
            health_data = response.json()
            print(f"✓ Health check passed: {health_data['status']}")
            print(f"  Model: {health_data['modelVersion']}")
            print(f"  Device: {health_data['device']}")
        else:
            print(f"✗ Health check failed: {response.status_code}")
            return
    except Exception as e:
        print(f"✗ Health check error: {e}")
        return

    # Test detection with sample image
    print("\nTesting object detection...")
    try:
        with open("test_person.jpg", "rb") as image_file:
            files = {"image": ("test_person.jpg", image_file, "image/jpeg")}
            data = {"settings": json.dumps({
                "confidenceThreshold": 0.1,
                "iouThreshold": 0.45
            })}

            response = requests.post("http://localhost:5000/api/detect/image", files=files, data=data)

            if response.status_code == 200:
                result = response.json()
                detections = result.get("detections", [])
                print(f"✓ Detection successful: {len(detections)} objects detected")
                print(f"  Processing time: {result.get('processingTime', 'N/A')}ms")

                if detections:
                    print("  Detected objects:")
                    for i, detection in enumerate(detections[:3]):  # Show first 3 detections
                        print(f"    {i+1}. {detection['class']} ({detection['confidence']:.2f})")
                else:
                    print("  No objects detected")
            else:
                print(f"✗ Detection failed: {response.status_code}")
                print(f"  Error: {response.text}")

    except FileNotFoundError:
        print("✗ Test image 'test_person.jpg' not found")
    except Exception as e:
        print(f"✗ Detection test error: {e}")

if __name__ == "__main__":
    test_detection_api()
