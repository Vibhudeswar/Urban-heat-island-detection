import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any
from services.stac_service import fetch_city_historical_data, generate_india_heatmap_mock
from services.ml_service import predict_future_temperatures
from services.report_service import generate_pdf_report
from fastapi.responses import FileResponse
import tempfile
import pandas as pd

app = FastAPI(title="Urban Heat Intelligence API", version="1.0.0")

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, restrict to frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

CITIES = {
    "Delhi": [77.1025, 28.7041],
    "Mumbai": [72.8777, 19.0760],
    "Bangalore": [77.5946, 12.9716],
    "Chennai": [80.2707, 13.0827],
    "Hyderabad": [78.4867, 17.3850],
    "Kolkata": [88.3639, 22.5726],
    "Pune": [73.8567, 18.5204],
    "Ahmedabad": [72.5714, 23.0225],
    "Jaipur": [75.7873, 26.9124],
    "Surat": [72.8311, 21.1702],
}

class PastTempResponse(BaseModel):
    city: str
    years: List[int]
    temperatures: List[float] # Average LST in Celsius
    uhi_intensity: float # UHI difference compared to rural baseline (dummy for now)

class ForecastResponse(BaseModel):
    city: str
    past_years: List[int]
    past_temps: List[float]
    future_years: List[int]
    future_temps: List[float]

import json
import os

@app.get("/")
def read_root():
    return {"message": "Urban Heat Intelligence API is running", "endpoints": ["/past-temperature", "/forecast", "/heatmap", "/download-report", "/download-csv", "/districts"]}

@app.get("/districts")
def get_districts():
    try:
        # Use absolute path relative to this file
        base_dir = os.path.dirname(os.path.abspath(__file__))
        data_path = os.path.join(base_dir, "data", "districts.json")
        with open(data_path, "r") as f:
            districts = json.load(f)
            return {"districts": sorted(list(set(districts)))}
    except Exception as e:
        print(f"Error loading districts: {e}")
        return {"districts": list(CITIES.keys())}

@app.get("/past-temperature", response_model=PastTempResponse)
def get_past_temperature(city: str):
    coords = CITIES.get(city, [None, None]) # Pass None if dynamic district
    data = fetch_city_historical_data(city, coords[0], coords[1])
    
    return PastTempResponse(
        city=data["city"],
        years=data["years"],
        temperatures=data["temperatures"],
        uhi_intensity=data.get("uhi_intensity", 2.5) # Default UHI of 2.5C if not calculated
    )

@app.get("/forecast", response_model=ForecastResponse)
def get_forecast(city: str):
    coords = CITIES.get(city, [None, None])
    past_data = fetch_city_historical_data(city, coords[0], coords[1])
    
    future_years, future_temps = predict_future_temperatures(past_data["years"], past_data["temperatures"], target_years=[2025, 2026, 2027, 2028, 2029, 2030])
    
    return ForecastResponse(
        city=city,
        past_years=past_data["years"],
        past_temps=past_data["temperatures"],
        future_years=future_years,
        future_temps=future_temps
    )

@app.get("/heatmap")
def get_heatmap():
    heatmap_data = generate_india_heatmap_mock()
    return heatmap_data

@app.get("/compare-cities")
def compare_cities():
    """Returns latest temperature and UHI data for all major cities for comparison charts."""
    results = []
    for city_name, coords in CITIES.items():
        data = fetch_city_historical_data(city_name, coords[0], coords[1])
        latest_temp = data["temperatures"][-1]
        results.append({
            "city": city_name,
            "temperature": latest_temp,
            "uhi_intensity": data["uhi_intensity"],
            "trend": round(data["temperatures"][-1] - data["temperatures"][0], 2),
            "lat": coords[1],
            "lon": coords[0]
        })
    # Sort by temperature descending
    results.sort(key=lambda x: x["temperature"], reverse=True)
    return results

@app.get("/download-report")
def download_report(city: str):
    coords = CITIES.get(city, [None, None])
    past_data = fetch_city_historical_data(city, coords[0], coords[1])
    future_years, future_temps = predict_future_temperatures(past_data["years"], past_data["temperatures"], target_years=[2025, 2026, 2027, 2028, 2029, 2030])
    
    # Create temporary PDF file
    fd, path = tempfile.mkstemp(suffix=".pdf")
    os.close(fd)
    
    generate_pdf_report(
        city=city,
        past_years=past_data["years"],
        past_temps=past_data["temperatures"],
        future_years=future_years,
        future_temps=future_temps,
        uhi_intensity=past_data.get("uhi_intensity", 2.5),
        output_path=path
    )
    
    return FileResponse(path, media_type="application/pdf", filename=f"{city}_UHI_Report.pdf")

@app.get("/download-csv")
def download_csv(city: str):
    coords = CITIES.get(city, [None, None])
    past_data = fetch_city_historical_data(city, coords[0], coords[1])
    future_years, future_temps = predict_future_temperatures(past_data["years"], past_data["temperatures"], target_years=[2025, 2026, 2027, 2028, 2029, 2030])
    
    fd, path = tempfile.mkstemp(suffix=".csv")
    os.close(fd)
    
    df = pd.DataFrame({
        "Year": past_data["years"] + future_years,
        "Temperature_C": past_data["temperatures"] + future_temps,
        "Type": ["Historical"] * len(past_data["years"]) + ["Forecast"] * len(future_years)
    })
    
    df.to_csv(path, index=False)
    
    return FileResponse(path, media_type="text/csv", filename=f"{city}_Temperature_Forecast.csv")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
