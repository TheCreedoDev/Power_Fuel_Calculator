# Power and Fuel Cost Calculator

A TypeScript web app that estimates monthly and yearly spend on grid electricity and generator fuel, in naira.

nginx serves the web app and forwards `/api/` to a small Node backend, which saves each browser's inputs in SQLite on the `PFC_data` volume. There are no user accounts: a cookie identifies the browser. Calculations run in the browser.

## Deploy with Docker Compose (recommended)

```bash
git pull https://github.com/TheCreedoDev/Power_Fuel_Calculator
cd power-fuel-calculator
docker compose up build
docker compose up -d
```

To use another port, change the left side of `8080:5000` in `compose.yaml`

The image build runs the tests and type check, and fails if either fails.


## Local development

```bash
npm ci
npm run dev
```

## How to run the application

1. Open http://localhost:8080
2. If server is remote, use http://<IP address or domain name>:8080

## How to stop the application

1. Stop the application without deleting files in container and database, using:
    
    ```bash
    docker compose stop
    ```

2. Stop the application and delete container files but keep data, using:
    
    ```bash
    docker compose down 
    ```

3. Stop application, delete all files including data, using:

    ```bash
    docker compose down -v
    ```

## Check the Database (Volume)

```bash
docker compose exec api node -e "const {DatabaseSync}=require('node:sqlite'); \
const db=new DatabaseSync('/app/data/calculator.db',{readOnly:true}); \
console.table(db.prepare('SELECT id, substr(user_id,1,8) AS user, saved_at, json_extract(data, ?) \
AS tariff, json_extract(data, ?) AS fuel_price FROM history ORDER BY id DESC LIMIT 20').all('$.tariffPerKwh','$.fuelPricePerLitre'))
```

## How Docker Volume works

compose.yaml mounts the named volume "PFC_data" at /app/data in the api container. Container files are lost when the container is removed while the volume is stored separately by Docker so that the data is retained when container restarts, rebuild and down respectively.

## Backup the data

To backup the data, a copy of the volume has to be stored on another machine. The backup contains users' cookie IDs. Ensure to keep it away from git (.gitignore). 

Send the following command to carry out a backup:

```bash
docker compose stop api
docker compose cp api:/app/data ./backup
docker compose start api
```

## How the Containers Communicate

The api and main application container join the "PFC_network" bridge network. Docker DNS resolves the service names to the respective container such that the service name api is to the backend while calc interacts with the public via stated port (8080:5000)

## Docker Hub URL

Access the docker images below:

Power Fuel Calculator Image: https://hub.docker.com/r/iclef007/pf_calculator_image


## How it calculates

- Appliance kWh per month = watts x quantity x hours per day x days / 1000
- Grid cost = appliance kWh x grid share x tariff x (1 + VAT)
- Generator cost = litres per hour x running hours x days x fuel price + maintenance
- Generator unit cost = generator cost / (average load in kW x running hours x days)
- Overload warning when average load exceeds kVA x 0.8

Grid share, fuel use and average load are entered by the user, so results are estimated.

## Default prices

Starting values (late December 2026): Band A tariff 209.50 per kWh before VAT; petrol 1,200 and diesel 1,600 per litre. Fuel figures are rounded estimates, not official prices.



