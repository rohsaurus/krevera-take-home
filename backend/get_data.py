import json
import os
import traceback
import uuid
from urllib.parse import urlparse, urlunparse

from utils import add_cors, convert_decimals, ensure_table_exists, get_db, get_s3


def _scan_all(table, filter_fn=None):
    #scans the entire table, handling pagination filters
    print(f"DEBUG: Scanning table {table.table_name}...")
    items = []
    kwargs = {}
    while True:
        response = table.scan(**kwargs)
        items.extend(response.get("Items", []))
        if "LastEvaluatedKey" in response:
            kwargs["ExclusiveStartKey"] = response["LastEvaluatedKey"]
        else:
            break
    print(f"DEBUG: Finished scanning {len(items)} items.")
    if filter_fn:
        items = [i for i in items if filter_fn(i)]
    return items


def lambda_handler(event, context):
    print("DEBUG: get_data Lambda started (S3 Offload Mode)")
    db = get_db()
    s3 = get_s3()

    DATA_TABLE = os.environ.get("DATA_TABLE", "MoldingMachineData")
    META_TABLE = os.environ.get("META_TABLE", "MoldingMachineDataIngestMetadata")
    # using s3 bucket to return the data as lambda has payload size limits
    EXPORT_BUCKET = "krevera-data-exports"

    try:
        params = event.get("queryStringParameters") or {}
        url_filter = params.get("url")

        if not url_filter:
            return add_cors(
                {
                    "statusCode": 400,
                    "body": json.dumps({"error": "url parameter is required"}),
                }
            )

        print(f"DEBUG: Requesting data for URL: {url_filter}")
        meta_table = ensure_table_exists(db, META_TABLE, "url")
        meta_item = meta_table.get_item(Key={"url": url_filter}).get("Item")

        items = []
        if meta_item and meta_item.get("table_name"):
            table_name = meta_item["table_name"]
            print(f"DEBUG: Found specific table: {table_name}")
            dataset_table = ensure_table_exists(
                db, table_name, "machine_id", "timestamp"
            )
            items = _scan_all(dataset_table)
        else:
            print("DEBUG: Fallback to legacy table")
            table = ensure_table_exists(db, DATA_TABLE, "machine_id", "timestamp")
            items = _scan_all(table, lambda i: i.get("ingest_url") == url_filter)

        # Sort items by timestamp before converting decimals
        print("DEBUG: Sorting items by timestamp...")
        try:
            # Try sorting as numbers 
            items.sort(key=lambda x: float(x.get("timestamp", 0)))
        except (ValueError, TypeError):
            # Fallback to string sort - works for ISO dates
            items.sort(key=lambda x: str(x.get("timestamp", "")))

        # Convert Decimals to float to prevent JSON serailization issues
        print("DEBUG: Converting decimals...")
        items = convert_decimals(items)

        # Offload to S3
        print(f"DEBUG: Uploading {len(items)} items to S3...")
        json_data = json.dumps(items)
        file_key = f"exports/{uuid.uuid4()}.json"

        s3.put_object(
            Bucket=EXPORT_BUCKET,
            Key=file_key,
            Body=json_data,
            ContentType="application/json",
        )

        # Generate URL to share - vlaid for 5 minutes
        print("DEBUG: Generating presigned URL...")
        presigned_url = s3.generate_presigned_url(
            "get_object",
            Params={"Bucket": EXPORT_BUCKET, "Key": file_key},
            ExpiresIn=300,
        )

        # Force localhost:4566 to ensure the frontend container can access it
        parsed = urlparse(presigned_url)
        presigned_url = urlunparse(parsed._replace(netloc="localhost:4566"))

        return add_cors(
            {"statusCode": 200, "body": json.dumps({"download_url": presigned_url})}
        )

    except Exception as e:
        print("DEBUG: Lambda Error")
        traceback.print_exc()
        return add_cors({"statusCode": 500, "body": json.dumps({"error": str(e)})})
