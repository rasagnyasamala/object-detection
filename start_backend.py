import subprocess
import os

# Change to the backend directory
os.chdir('c:/object_detect/track-scan-see-main/backend')

# Run the Flask app
subprocess.Popen(['python', 'app.py'], creationflags=subprocess.CREATE_NEW_PROCESS_GROUP)
print("Backend server starting...")
