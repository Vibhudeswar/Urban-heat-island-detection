import os
import matplotlib.pyplot as plt
from fpdf import FPDF
import tempfile

class PDFReport(FPDF):
    def header(self):
        self.set_font('Arial', 'B', 15)
        self.cell(0, 10, 'Urban Heat Island Analysis & Forecasting Report', 0, 1, 'C')
        self.ln(10)

    def footer(self):
        self.set_y(-15)
        self.set_font('Arial', 'I', 8)
        self.cell(0, 10, f'Page {self.page_no()}', 0, 0, 'C')

def generate_pdf_report(city, past_years, past_temps, future_years, future_temps, uhi_intensity, output_path):
    # 1. Generate line plot using matplotlib
    plt.figure(figsize=(8, 4))
    plt.plot(past_years, past_temps, marker='o', label='Historical Data', color='blue')
    
    # Connecting past and future smoothly
    combined_years = [past_years[-1]] + list(future_years)
    combined_temps = [past_temps[-1]] + list(future_temps)
    
    plt.plot(combined_years, combined_temps, marker='x', linestyle='--', label='Predicted Trend', color='red')
    
    plt.title(f"Temperature Analysis & Forecast for {city}")
    plt.xlabel("Year")
    plt.ylabel("Land Surface Temperature (°C)")
    plt.grid(True, linestyle=':', alpha=0.6)
    plt.legend()
    
    # Save plot to temp file
    fd, temp_img_path = tempfile.mkstemp(suffix=".png")
    os.close(fd)
    plt.tight_layout()
    plt.savefig(temp_img_path, dpi=150)
    plt.close()
    
    # 2. Build the PDF
    pdf = PDFReport()
    pdf.add_page()
    
    pdf.set_font('Arial', '', 12)
    pdf.cell(0, 10, f'City: {city}', 0, 1)
    pdf.cell(0, 10, f'UHI Intensity: {uhi_intensity} °C', 0, 1)
    
    pdf.ln(5)
    pdf.multi_cell(0, 8, txt=(
        f"This report presents an analysis of the Land Surface Temperature over the past 5 years "
        f"and the predicted temperature trends for the next 5 years in {city}. The Urban Heat Island "
        f"effect is clearly quantifiable, showing localized heat intensities up to {uhi_intensity}°C "
        "higher than surrounding rural areas."
    ))
    
    pdf.ln(10)
    pdf.set_font('Arial', 'B', 12)
    pdf.cell(0, 10, 'Temperature Forecasting Graph', 0, 1)
    
    # Insert image into PDF
    pdf.image(temp_img_path, x=10, w=190)
    
    pdf.ln(10)
    pdf.set_font('Arial', '', 11)
    pdf.multi_cell(0, 7, txt=(
        "Methodology: Historical data was sourced from Landsat Level 2 Surface Temperature products. "
        "Predictions were generated using a Scikit-Learn Linear Regression model trained on this data.\n\n"
        "Why is the temperature rising? The Urban Heat Island (UHI) effect occurs when natural landscapes "
        "are replaced with dense concentrations of pavement, buildings, and other surfaces that absorb and "
        "retain heat. In rapidly developing cities like the ones analyzed, three major factors contribute "
        "to this extreme localized warming:\n\n"
        "1. Material Heat Retention: Asphalt and concrete have high thermal mass, meaning they absorb large "
        "amounts of solar radiation during the day and slowly release it at night, preventing cooling.\n"
        "2. Loss of Vegetation: Trees and vegetation provide natural cooling via evapotranspiration. Deforestation "
        "for urban sprawl removes this critical balancing mechanism.\n"
        "3. Anthropogenic Heat: Waste heat exhausted from millions of air conditioning units, vehicles, "
        "and industrial factories directly pumps additional thermal energy into the micro-climate.\n\n"
        "To combat this trend, urban planners must prioritize green roofs, cool pavements, and expanded "
        "urban forestry initiatives to restore natural ecological heat dispersal."
    ))
    
    pdf.output(output_path)
    
    # Cleanup temp image
    if os.path.exists(temp_img_path):
        os.remove(temp_img_path)
