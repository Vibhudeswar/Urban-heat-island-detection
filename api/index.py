import sys
import os

# Add the backend directory to the sys.path so we can import services
sys.path.append(os.path.join(os.path.dirname(__file__), "..", "backend"))

from main import app

# This is for Vercel
app = app
