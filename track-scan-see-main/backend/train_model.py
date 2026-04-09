import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import DataLoader, Dataset
from torchvision import transforms
from ultralytics import YOLO
import os
import cv2
import numpy as np
from PIL import Image
import json
from tqdm import tqdm
import argparse

class COCODataset(Dataset):
    """Custom dataset for COCO format training"""

    def __init__(self, images_dir, annotations_file, transform=None):
        self.images_dir = images_dir
        self.transform = transform

        # Load annotations
        with open(annotations_file, 'r') as f:
            self.annotations = json.load(f)

        self.image_ids = list(self.annotations['images'].keys())
        self.category_map = {cat['id']: cat['name'] for cat in self.annotations['categories']}

    def __len__(self):
        return len(self.image_ids)

    def __getitem__(self, idx):
        image_id = self.image_ids[idx]
        image_info = self.annotations['images'][image_id]

        # Load image
        image_path = os.path.join(self.images_dir, image_info['file_name'])
        image = Image.open(image_path).convert('RGB')

        # Get annotations for this image
        image_annotations = [ann for ann in self.annotations['annotations'] if ann['image_id'] == image_id]

        # Convert to YOLO format
        boxes = []
        labels = []

        for ann in image_annotations:
            # Convert COCO bbox to YOLO format
            x, y, w, h = ann['bbox']
            x_center = (x + w/2) / image_info['width']
            y_center = (y + h/2) / image_info['height']
            w_norm = w / image_info['width']
            h_norm = h / image_info['height']

            boxes.append([x_center, y_center, w_norm, h_norm])
            labels.append(ann['category_id'])

        if self.transform:
            image = self.transform(image)

        return image, torch.tensor(boxes, dtype=torch.float32), torch.tensor(labels, dtype=torch.long)

def create_data_yaml(train_images, val_images, num_classes, class_names):
    """Create data.yaml file for YOLO training"""
    data_yaml = f"""
train: {train_images}
val: {val_images}

nc: {num_classes}
names: {class_names}
"""

    with open('data.yaml', 'w') as f:
        f.write(data_yaml)

    return 'data.yaml'

def fine_tune_yolov8(train_images_dir, val_images_dir, annotations_file, epochs=50, batch_size=16):
    """Fine-tune YOLOv8 model on custom dataset"""

    # Load pretrained model
    model = YOLO('yolov8m.pt')  # Start with medium model

    # Create data configuration
    class_names = ['person', 'bicycle', 'car', 'motorcycle', 'airplane', 'bus', 'train', 'truck',
                   'boat', 'traffic light', 'fire hydrant', 'stop sign', 'parking meter', 'bench',
                   'bird', 'cat', 'dog', 'horse', 'sheep', 'cow', 'elephant', 'bear', 'zebra',
                   'giraffe', 'backpack', 'umbrella', 'handbag', 'tie', 'suitcase', 'frisbee',
                   'skis', 'snowboard', 'sports ball', 'kite', 'baseball bat', 'baseball glove',
                   'skateboard', 'surfboard', 'tennis racket', 'bottle', 'wine glass', 'cup',
                   'fork', 'knife', 'spoon', 'bowl', 'banana', 'apple', 'sandwich', 'orange',
                   'broccoli', 'carrot', 'hot dog', 'pizza', 'donut', 'cake', 'chair', 'couch',
                   'potted plant', 'bed', 'dining table', 'toilet', 'tv', 'laptop', 'mouse',
                   'remote', 'keyboard', 'cell phone', 'microwave', 'oven', 'toaster', 'sink',
                   'refrigerator', 'book', 'clock', 'vase', 'scissors', 'teddy bear', 'hair drier',
                   'toothbrush', 'license_plate']  # Added license_plate class

    data_yaml = create_data_yaml(train_images_dir, val_images_dir, len(class_names), class_names)

    # Training configuration
    training_args = {
        'data': data_yaml,
        'epochs': epochs,
        'batch': batch_size,
        'imgsz': 640,
        'device': 0 if torch.cuda.is_available() else 'cpu',
        'workers': 4,
        'patience': 50,
        'save': True,
        'project': 'yolov8_finetune',
        'name': 'exp',
        'exist_ok': True,
        'pretrained': True,
        'optimizer': 'AdamW',
        'lr0': 0.001,
        'lrf': 0.01,
        'momentum': 0.937,
        'weight_decay': 0.0005,
        'warmup_epochs': 3.0,
        'warmup_momentum': 0.8,
        'warmup_bias_lr': 0.1,
        'box': 7.5,
        'cls': 0.5,
        'dfl': 1.5,
        'pose': 12.0,
        'kobj': 1.0,
        'label_smoothing': 0.0,
        'nbs': 64,
        'overlap_mask': True,
        'mask_ratio': 4,
        'dropout': 0.0,
        'val': True,
        'plots': True
    }

    # Start training
    results = model.train(**training_args)

    # Save the trained model
    model.save('yolov8_finetuned.pt')

    return model, results

def evaluate_model(model, test_images_dir, test_annotations_file):
    """Evaluate the trained model"""
    # Load test data
    test_dataset = COCODataset(test_images_dir, test_annotations_file)

    # Run evaluation
    metrics = model.val(data='data.yaml', split='test')

    return metrics

def main():
    parser = argparse.ArgumentParser(description='Fine-tune YOLOv8 on COCO dataset')
    parser.add_argument('--train-images', required=True, help='Path to training images directory')
    parser.add_argument('--val-images', required=True, help='Path to validation images directory')
    parser.add_argument('--test-images', help='Path to test images directory')
    parser.add_argument('--annotations', required=True, help='Path to COCO annotations file')
    parser.add_argument('--epochs', type=int, default=50, help='Number of training epochs')
    parser.add_argument('--batch-size', type=int, default=16, help='Batch size for training')

    args = parser.parse_args()

    print("Starting YOLOv8 fine-tuning...")

    # Fine-tune the model
    model, results = fine_tune_yolov8(
        args.train_images,
        args.val_images,
        args.annotations,
        args.epochs,
        args.batch_size
    )

    print("Training completed!")

    # Evaluate if test data is provided
    if args.test_images:
        print("Evaluating model...")
        metrics = evaluate_model(model, args.test_images, args.annotations)
        print(f"Evaluation metrics: {metrics}")

    print("Model saved as 'yolov8_finetuned.pt'")

if __name__ == '__main__':
    main()
