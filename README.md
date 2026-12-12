# Hackstage

## Crowd prediction experiment

The Python experiment uses simulated observations every 15 minutes. Install the
packages in `backend/requirements.txt` in a Python environment, then run
`python -m backend.ml.train_crowd` from the repository root.

The experiment trains linear regression and XGBoost on earlier observations,
selects the lower validation MAE (XGBoost on ties), retrains the selected model
on the training and validation periods, and reports MAE on the later test period.
If XGBoost is not installed, it warns and uses linear regression. Other errors
are reported rather than silently switching models.

The simulation is not the CSV fixture or real festival data. The trained model
exists only for the run; it is not saved or connected to the Expo app.
