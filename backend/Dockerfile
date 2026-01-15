FROM python:3.11-slim
RUN apt-get update && apt-get install -y zip
WORKDIR /app

#COPY requirements.txt .
#RUN pip install --no-cache-dir -r requirements.txt -t .

# Copy your code into the same directory
COPY utils.py ingest.py list_metadata.py get_data.py ./

# Create the zips from the current directory (explicitly include all)
RUN zip -r ingest.zip . -x "*.zip"
RUN zip -r metadata.zip . -x "*.zip"
RUN zip -r data.zip . -x "*.zip"

CMD ["sh", "-c", "cp /app/*.zip /dist/"]
