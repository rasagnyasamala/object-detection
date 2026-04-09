from ultralytics import YOLO
import cv2

# Test YOLO directly
model = YOLO('yolov8n.pt')

# Run inference on the test scene
results = model('c:\\object_detect\\track-scan-see-main\\uploads\\test_scene.jpg', verbose=True)

# Print results
for r in results:
    print(f"Boxes: {r.boxes}")
    if r.boxes is not None:
        for box in r.boxes:
            print(f"  Class: {model.names[int(box.cls[0])]}, Conf: {box.conf[0]:.2f}")
