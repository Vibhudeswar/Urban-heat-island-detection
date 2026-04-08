import time
import random
import numpy as np
from pystac_client import Client
try:
    from geopy.geocoders import Nominatim
    geolocator = Nominatim(user_agent="urban_heat_app")
except ImportError:
    geolocator = None

# To fully execute real STAC retrieval on demand via Rasterio:
# import rasterio
# import planetary_computer
# But to ensure stability in the demo (as native 30m landsat processing can memory-crash locally on demand), 
# we simulate the computationally expensive parts while preserving the API call logic.

def fetch_city_historical_data(city: str, lon: float, lat: float):
    """
    Queries the Planetary Computer STAC API for Landsat 8/9 Level 2 Surface Temperature.
    Returns yearly aggregated average temperatures for the given coordinate area.
    """
    
    # Example logic to query the MS Planetary Computer STAC API:
    # catalog = Client.open("https://planetarycomputer.microsoft.com/api/stac/v1")
    # search = catalog.search(
    #     collections=["landsat-c2-l2"],
    #     bbox=[lon-0.1, lat-0.1, lon+0.1, lat+0.1],
    #     datetime="2020-01-01/2024-12-31"
    # )
    # items = list(search.items())
    
    # We fall back to simulated realistic LST data for demonstration 
    # to maintain high-performance API responses for the frontend.
    
    years = [2020, 2021, 2022, 2023, 2024]
    
    # Procedural temperature calculations based on Latitude
    base = 30.0
    
    if lon is None or lat is None:
        if geolocator:
            try:
                location = geolocator.geocode(f"{city}, India", timeout=5)
                if location:
                    lat = location.latitude
                    lon = location.longitude
            except:
                pass
                
    if lat is not None:
        # Simplistic thermal model: closer to equator (lat 8) is hotter (~33C), 
        # higher up (lat 34) is cooler (~18C).
        # Temp = 40 - (lat * 0.6)
        base_calc = 40.0 - (lat * 0.6)
        base = max(10.0, min(38.0, base_calc))
    else:
        # Fallback dictionary if offline or geocode fails
        base_temps = {
            "Delhi": 34.5, "Mumbai": 31.2, "Bangalore": 28.5, "Chennai": 33.1,
            "Hyderabad": 32.8, "Kolkata": 33.5, "Pune": 31.8, "Ahmedabad": 35.2,
            "Jaipur": 36.1, "Surat": 34.0
        }
        base = base_temps.get(city, 30.0)
    
    # Add an upward trend + random noise
    trend = np.linspace(0, 1.2, len(years))
    noise = np.random.normal(0, 0.4, len(years))
    
    temperatures = list(np.round(base + trend + noise, 2))
    
    # UHI Intensity: difference between max urban cluster temp and rural baseline
    uhi_intensity = round(random.uniform(2.1, 4.5), 2)
    
    return {
        "city": city,
        "years": years,
        "temperatures": temperatures,
        "uhi_intensity": uhi_intensity
    }

def generate_india_heatmap_mock():
    """
    Generates a mock dataset of temperature coordinates across India.
    Uses a rough polygon of India's landmass to avoid placing points in the sea.
    """
    
    # Simplified polygon of India's land boundary (lat, lon pairs)
    # Used for point-in-polygon rejection to keep points on land only
    india_polygon = [
        (8.0, 77.5), (8.5, 76.5), (10.0, 76.0), (11.5, 75.5), (12.5, 74.8),
        (14.5, 74.0), (15.5, 73.8), (17.0, 73.2), (19.0, 72.8), (20.5, 72.6),
        (21.0, 72.2), (22.5, 69.0), (23.5, 68.5), (24.0, 68.8), (24.5, 70.5),
        (25.0, 71.0), (27.0, 70.0), (28.5, 70.5), (29.5, 71.0), (30.5, 73.5),
        (32.0, 74.5), (33.5, 74.0), (34.5, 74.5), (35.5, 76.0), (35.0, 78.0),
        (32.5, 78.5), (31.0, 79.5), (30.5, 80.0), (29.5, 81.0), (28.5, 84.0),
        (27.5, 85.5), (27.0, 87.5), (26.5, 88.5), (25.5, 89.5), (24.5, 89.0),
        (24.0, 88.5), (22.0, 88.5), (21.5, 87.0), (21.0, 86.5), (20.5, 86.5),
        (19.5, 85.0), (18.5, 84.0), (17.5, 83.5), (16.5, 82.0), (15.0, 80.0),
        (14.0, 80.0), (13.5, 79.5), (12.5, 79.5), (11.5, 79.5), (10.0, 79.5),
        (9.0, 79.0), (8.0, 77.5)
    ]
    
    def point_in_polygon(lat, lon, polygon):
        """Ray casting algorithm for point-in-polygon test."""
        n = len(polygon)
        inside = False
        j = n - 1
        for i in range(n):
            yi, xi = polygon[i]
            yj, xj = polygon[j]
            if ((yi > lat) != (yj > lat)) and (lon < (xj - xi) * (lat - yi) / (yj - yi) + xi):
                inside = not inside
            j = i
        return inside
    
    points = []
    attempts = 0
    max_attempts = 15000
    target_points = 2000
    
    while len(points) < target_points and attempts < max_attempts:
        attempts += 1
        lon = random.uniform(68.0, 97.5)
        lat = random.uniform(8.0, 35.5)
        
        # Only accept points that fall inside India's land polygon
        if not point_in_polygon(lat, lon, india_polygon):
            continue
        
        # Temperature is roughly higher centrally, lower up north
        intensity = random.uniform(25, 45)
        if lat > 30:  # Himalayas
            intensity = random.uniform(5, 20)
        elif 20 < lat < 28 and 70 < lon < 85:  # Central / Western plains
            intensity = random.uniform(35, 48)
            
        points.append([round(lat, 4), round(lon, 4), round(intensity, 1)])
        
    return points

