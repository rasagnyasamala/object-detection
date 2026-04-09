"""
Combined Object Detection and License Plate Training Script
Trains YOLO model on COCO val2017 dataset and License Plate dataset
"""

import os
import shutil
import yaml
from pathlib import Path
from ultralytics import YOLO
import torch

def create_yolo_dataset_structure():
    """Create YOLO format dataset structure"""
    
    # Create directories
    dirs = [
        'yolo_dataset/images/train',
        'yolo_dataset/images/val',
        'yolo_dataset/labels/train',
        'yolo_dataset/labels/val',
    ]
    
    for d in dirs:
        os.makedirs(d, exist_ok=True)
    
    print("Created YOLO dataset structure")

def prepare_coco_for_yolo():
    """Prepare COCO val2017 for YOLO training"""
    
    print("Preparing COCO val2017 dataset...")
    
    # COCO has 80 classes, we'll use a subset for vehicle detection
    coco_vehicle_classes = [2, 3, 5, 7, 1, 0]  # car, motorcycle, bus, train, person, bicycle
    
    # For training with COCO, we need annotations
    # Since val2017 only has images, we'll use pretrained weights
    # and fine-tune on the license plate dataset
    
    print("Note: COCO val2017 images don't have annotations.")
    print("Will use pretrained COCO weights for transfer learning.")
    
    return coco_vehicle_classes

def prepare_license_plate_dataset():
    """Prepare license plate dataset for YOLO training"""
    
    print("Preparing license plate dataset...")
    
    # The dataset folder structure:
    # dataset/train/hsrp/ - HSRP (High Security Number Plates)
    # dataset/train/non-hsrp/ - Non-HSRP plates
    # dataset/val/hsrp/
    # dataset/val/non-hsrp/
    
    train_hsrp = Path('dataset/train/hsrp')
    train_non_hsrp = Path('dataset/train/non-hsrp')
    val_hsrp = Path('dataset/val/hsrp')
    val_non_hsrp = Path('dataset/val/non-hsrp')
    
    # Count images
    counts = {
        'train_hsrp': len(list(train_hsrp.glob('*'))) if train_hsrp.exists() else 0,
        'train_non_hsrp': len(list(train_non_hsrp.glob('*'))) if train_non_hsrp.exists() else 0,
        'val_hsrp': len(list(val_hsrp.glob('*'))) if val_hsrp.exists() else 0,
        'val_non_hsrp': len(list(val_non_hsrp.glob('*'))) if val_non_hsrp.exists() else 0
    }
    
    print(f"License Plate Dataset:")
    print(f"  Train HSRP: {counts['train_hsrp']}")
    print(f"  Train Non-HSRP: {counts['train_non_hsrp']}")
    print(f"  Val HSRP: {counts['val_hsrp']}")
    print(f"  Val Non-HSRP: {counts['val_non_hsrp']}")
    
    return counts

def create_data_yaml(license_plate_classes):
    """Create data.yaml for YOLO training"""
    
    # Combined classes: COCO vehicles + license plate
    data = {
        'path': 'yolo_dataset',
        'train': 'images/train',
        'val': 'images/val',
        'nc': len(license_plate_classes),
        'names': license_plate_classes
    }
    
    with open('data.yaml', 'w') as f:
        yaml.dump(data, f)
    
    print(f"Created data.yaml with {len(license_plate_classes)} classes")
    return data

def generate_pseudo_labels(model, image_dir, output_dir, confidence=0.5):
    """Generate pseudo-labels using pretrained model"""
    
    print(f"Generating pseudo-labels for {image_dir}...")
    
    image_extensions = ['*.jpg', '*.jpeg', '*.png', '*.JPG', '*.JPEG', '*.PNG']
    images = []
    
    for ext in image_extensions:
        images.extend(Path(image_dir).glob(ext))
    
    print(f"Found {len(images)} images")
    
    for img_path in images:
        try:
            # Run inference
            results = model(img_path, conf=confidence)
            
            # Get image dimensions
            img = results[0].orig_img
            h, w = img.shape[:2]
            
            # Get bounding boxes
            boxes = results[0].boxes
            
            if len(boxes) > 0:
                # Create label file
                label_path = Path(output_dir) / f"{img_path.stem}.txt"
                
                with open(label_path, 'w') as f:
                    for box in boxes:
                        xywhn = box.xywhn[0].cpu().numpy()  # normalized xywh
                        cls = int(box.cls[0].cpu().numpy())
                        
                        # class_id, x_center, y_center, width, height
                        f.write(f"{cls} {xywhn[0]:.6f} {xywhn[1]:.6f} {xywhn[2]:.6f} {xywhn[3]:.6f}\n")
                
                print(f"Generated labels for {img_path.name}")
        except Exception as e:
            print(f"Error processing {img_path}: {e}")
    
    print(f"Pseudo-label generation complete for {image_dir}")

def copy_images_to_yolo_format():
    """Copy images to YOLO format directory structure"""
    
    print("Copying images to YOLO format...")
    
    # Source directories
    sources = [
        ('dataset/train/hsrp', 'yolo_dataset/images/train'),
        ('dataset/train/non-hsrp', 'yolo_dataset/images/train'),
        ('dataset/val/hsrp', 'yolo_dataset/images/val'),
        ('dataset/val/non-hsrp', 'yolo_dataset/images/val'),
    ]
    
    for src, dst in sources:
        src_path = Path(src)
        if src_path.exists():
            images = list(src_path.glob('*'))
            for img in images:
                if img.suffix.lower() in ['.jpg', '.jpeg', '.png', '.heic']:
                    try:
                        shutil.copy2(img, Path(dst) / img.name)
                        print(f"Copied {img.name} to {dst}")
                    except Exception as e:
                        print(f"Error copying {img}: {e}")
    
    print("Image copying complete")

def train_yolo(epochs=50, imgsz=640, batch=16):
    """Train YOLO model"""
    
    print("Starting YOLO training...")
    
    # Check for GPU
    device = 'cuda' if torch.cuda.is_available() else 'cpu'
    print(f"Using device: {device}")
    
    # Load pretrained model
    model = YOLO('yolov8m.pt')  # Medium model - good balance
    
    # Training configuration
    results = model.train(
        data='data.yaml',
        epochs=epochs,
        imgsz=imgsz,
        batch=batch,
        device=device,
        project='runs/train',
        name='license_plate_detection',
        exist_ok=True,
        pretrained=True,
        optimizer='AdamW',
        lr0=0.001,
        lrf=0.01,
        momentum=0.937,
        weight_decay=0.0005,
        warmup_epochs=3.0,
        box=7.5,
        cls=0.5,
        dfl=1.5,
        patience=50,
        save=True,
        save_period=10,
        plots=True,
        val=True,
    )
    
    print("Training complete!")
    return model, results

def main():
    """Main training pipeline"""
    
    print("=" * 60)
    print("Object Detection + License Plate Training Pipeline")
    print("=" * 60)
    
    # Step 1: Create YOLO dataset structure
    create_yolo_dataset_structure()
    
    # Step 2: Prepare datasets
    coco_classes = prepare_coco_for_yolo()
    lp_counts = prepare_license_plate_dataset()
    
    # Step 3: Define combined classes
    # COCO vehicle classes + license plate class
    combined_classes = {
        0: 'person',
        1: 'bicycle', 
        2: 'car',
        3: 'motorcycle',
        4: 'bus',
        5: 'truck',
        6: 'train',
        7: 'license_plate'
    }
    
    # Step 4: Create data.yaml
    create_data_yaml(combined_classes)
    
    # Step 5: Copy images to YOLO format
    copy_images_to_yolo_format()
    
    # Step 6: Generate pseudo-labels using pretrained model
    print("\n" + "=" * 60)
    print("Generating pseudo-labels for training...")
    print("=" * 60)
    
    # Load pretrained model for pseudo-labeling
    model = YOLO('yolov8m.pt')
    
    # Generate pseudo-labels for training images
    generate_pseudo_labels(
        model, 
        'yolo_dataset/images/train',
        'yolo_dataset/labels/train',
        confidence=0.3
    )
    
    # Generate pseudo-labels for validation images
    generate_pseudo_labels(
        model,
        'yolo_dataset/images/val', 
        'yolo_dataset/labels/val',
        confidence=0.3
    )
    
    # Step 7: Train the model
    print("\n" + "=" * 60)
    print("Starting model training...")
    print("=" * 60)
    
    trained_model, results = train_yolo(epochs=50, imgsz=640, batch=16)
    
    # Step 8: Save the trained model
    trained_model.save('license_plate_detector.pt')
    print("\nModel saved as 'license_plate_detector.pt'")
    
    print("\n" + "=" * 60)
    print("Training pipeline complete!")
    print("=" * 60)

if __name__ == '__main__':
    main()
