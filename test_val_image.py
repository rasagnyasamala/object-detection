from ultralytics import YOLO

# Test YOLO on a val image
model = YOLO('yolov8n.pt')
image_path = r"c:\object_detect\val2017\000000000139.jpg"

results = model(image_path, verbose=False)

print(f"Image: {image_path}")
print("Detections:")
for r in results:
    if r.boxes is not None:
        for box in r.boxes:
            cls = int(box.cls[0])
            conf = float(box.conf[0])
            print(f"  {model.names[cls]}: {conf:.2f}")
    else:
        print("  No detections")
