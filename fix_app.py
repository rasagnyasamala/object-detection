#!/usr/bin/env python3
"""Script to fix the license plate detection thresholds in app.py"""

import re

# Read the file with UTF-8 encoding
with open('track-scan-see-main/backend/app.py', 'r', encoding='utf-8') as f:
    content = f.read()

# Fix 1: Add indentation to the comment
content = content.replace(
    '\n# Extract text from license plate bounding box\n                    plate_text, plate_confidence',
    '\n                    # Extract text from license plate bounding box\n                    plate_text, plate_confidence'
)

# Fix 2: Change 0.05 to 0.001 for vehicle plate detection
content = content.replace(
    'if plate_text and plate_confidence > 0.05:  # Much lower threshold',
    'if plate_text and plate_confidence > 0.001:  # Much lower threshold'
)

# Fix 3: Change 0.01 to 0.001 for uncertain plate detection  
content = content.replace(
    'if plate_text and plate_confidence > 0.01:',
    'if plate_text and plate_confidence > 0.001:'
)

# Write the file back with UTF-8 encoding
with open('track-scan-see-main/backend/app.py', 'w', encoding='utf-8') as f:
    f.write(content)

print("✅ Fixed license plate detection thresholds in app.py")
