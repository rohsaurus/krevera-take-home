
# Krevera Fullstack Take Home

## Overview
A full-stack visualization dashboard for molding machine data. The application ingests data from a provided URL, stores it in a database, and provides an interactive frontend for analysis.

## Features
- **Data Ingestion:** 
	- Asynchronous ingestion of large JSON datasets into DynamoDB. Lambda function streams the JSON data from the website directly into the DynamoDB, reducing the amount of memory needed within the lambda function. It also utilized parallelism reduce processing time. 
- **Interactive Dashboard:**
    - Combined and Individual machine views.
    - Customizable plotting variables.
    - Zoom capabilities.
- **Architecture:** Dockerized setup using LocalStack to emulate AWS services (Lambda, API Gateway, DynamoDB, and S3 buckets) locally.
- **Backend and Frontend:** The backend was written in plain Python mainly utilizing the requests and ijson library, as well as boto3 which was available in the lambda environment. The frontend was built with React and Tailwinds CSS in TypeScript for its static type system. 

## Prerequisites
- Docker

## How to Run
1. Start the application:
   ```bash
   docker-compose up --build

This will package the backend lambda functions and setup the localstack architecture before then setting up the frontend container. The frontend will be running on port 5173, ```http://localhost:5173/```.

2. Navigate to the frontend on your browser and if you already have a dataset ingested, navigate to the load existing tab and select a dataset. If there isn't data there, the frontend will run a quick get request to the metadata lambda to quickly retrieve the table names currently present in the database.
3. If you haven't ingested data yet, simply put in the dataset url as well what you would like the table to be named. The program will send the url over to the ingestion lambda where it will stream the json values into the DynamoDB before the frontend will then load the dataset to be ready for plotting.
4. Once the frontend has loaded it in, the program will automatically switch to a dashboard like view where it starts off plotting all the machines on a singular graph, plotted by the first variable in the dataset. From here, you can change which variable is plotted, as well as choosing to hide certain machines from the graph. In addition, you can instead plot all the machines on separate graphs and manipulate them individually. There is also the ability to zoom in on a certain time range with the provided sliders.

## Notes on Persistence
This project uses LocalStack to emulate a cloud environment. By design, the `init-aws.sh` script initializes a fresh environment (Tables, Lambdas, and API Gateways) on every `docker-compose up`. 
- **Data Persistence:** While data is stored in DynamoDB, the environment is treated as ephemeral for this evaluation to ensure a clean, reproducible state.
- **Ingestion:** As per the requirements, ingestion from the external URL only needs to be performed once per environment lifecycle.
