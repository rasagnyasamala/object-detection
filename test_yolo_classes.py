from ultralytics import YOLO
m = YOLO('yolov8n.pt')
print('Classes:', m.names)
