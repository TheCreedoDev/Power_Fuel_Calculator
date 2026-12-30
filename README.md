# Power and Fuel Cost Calculator

A TypeScript web app that estimates monthly and yearly spend on grid electricity and generator fuel, in naira.

It is a static site: no backend, database, API keys or secrets. Calculations run in the browser, and each user's inputs stay in their own browser.

## Server requirements

| Item | Requirement |
| --- | --- |
| OS | 64-bit Linux (e.g. Ubuntu 24.04 LTS)


## How it calculates

- Appliance kWh per month = watts x quantity x hours per day x days / 1000
- Grid cost = appliance kWh x grid share x tariff x (1 + VAT)
- Generator cost = litres per hour x running hours x days x fuel price + maintenance
- Generator unit cost = generator cost / (average load in kW x running hours x days)
- Overload warning when average load exceeds kVA x 0.8

Grid share, fuel use and average load are entered by the user, so results are estimates. The overload check uses average load and does not cover motor starting surges.

