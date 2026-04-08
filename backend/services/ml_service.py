import numpy as np
from sklearn.linear_model import LinearRegression

def predict_future_temperatures(past_years: list, past_temps: list, target_years: list):
    """
    Takes historical years and temperatures, and trains a Linear Regression model 
    to forecast temperatures for the target_years.
    """
    if not past_years or not past_temps:
        return [], []
        
    X_train = np.array(past_years).reshape(-1, 1)
    y_train = np.array(past_temps)
    
    model = LinearRegression()
    model.fit(X_train, y_train)
    
    X_test = np.array(target_years).reshape(-1, 1)
    y_pred = model.predict(X_test)
    
    # Optional: Add small variation reflecting inter-annual variability
    noise = np.random.normal(0, 0.2, len(target_years))
    future_temps = np.round(y_pred + noise, 2)
    
    return target_years, list(future_temps)
