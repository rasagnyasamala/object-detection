import requests
import sys

# Test the backend API
url = "http://127.0.0.1:5000/api/health"

try:
    response = requests.get(url, timeout=5)
    print(f"Status: {response.status_code}")
    print(f"Response: {response.json()}")
except Exception as e:
    print(f"Error: {e}")
