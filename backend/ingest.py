import os
import subprocess
import sys
import time
from decimal import Decimal


#installing requests and ijson for better streaming json parsing
def install_dependencies():
    install_path = "/tmp/site-packages"

    # Check if already installed to save time on subsequent runs  - warm starts
    if not os.path.exists(os.path.join(install_path, "requests")):
        print("DEBUG: Installing requests and ijson...")
        start = time.time()
        try:
            subprocess.check_call(
                [
                    sys.executable,
                    "-m",
                    "pip",
                    "install",
                    "--target",
                    install_path,
                    "--no-cache-dir",
                    "requests",
                    "ijson",
                ]
            )
            print(f"DEBUG: Install complete in {time.time() - start:.2f}s")
        except Exception as e:
            print(f"DEBUG: Install failed: {e}")
            raise

    # add to path so can be imported
    if install_path not in sys.path:
        sys.path.insert(0, install_path)


# make sure dependencies are installed before importing
install_dependencies()

import hashlib
import json
import queue
import threading
import traceback
from datetime import datetime, timezone

import boto3
import ijson
import requests
from utils import add_cors, ensure_table_exists, get_db


class DecimalEncoder(json.JSONEncoder):
    def default(self, o):
        if isinstance(o, Decimal):
            return float(o)
        return super(DecimalEncoder, self).default(o)


def lambda_handler(event, context):
    print("DEBUG: Lambda Started (Streaming Mode)")
    db = get_db()
    META_TABLE = os.environ.get("META_TABLE", "MoldingMachineDataIngestMetadata")

    try:
        # parsing url input and dataset name from event body
        body = json.loads(event.get("body", "{}") or "{}")
        url = body.get("dataset_url")
        dataset_name = body.get("dataset_name")

        if not url or not dataset_name:
            return add_cors(
                {
                    "statusCode": 400,
                    "body": json.dumps(
                        {"error": "dataset_url and dataset_name are required"}
                    ),
                }
            )

        # Sanitize dataset name
        sanitized_name = "".join(c for c in dataset_name if c.isalnum() or c in "_-.")
        if not sanitized_name:
            sanitized_name = "dataset"

        # Generate table name
        timestamp_str = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
        table_name = f"{sanitized_name}_{timestamp_str}"


        # this method creates the table if need be
        meta_table = ensure_table_exists(db, META_TABLE, "url")
        data_table = ensure_table_exists(db, table_name, "machine_id", "timestamp")

        # 2. Setup Streaming Request - using a user agent to prevent aws cloudfront from blocking
        headers = {
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            "Accept": "application/json, text/plain, */*",
            "Accept-Language": "en-US,en;q=0.9",
            "Accept-Encoding": "gzip, deflate, br",
            "Connection": "keep-alive",
        }

        print(f"DEBUG: Connecting to {url}...")

        with requests.get(url, headers=headers, stream=True, timeout=60) as response:
            if response.status_code == 403:
                raise Exception(
                    "Access Denied (403). The server blocked the request."
                )
            response.raise_for_status()

            # using ijson, read directly from the network socket stream
            print("DEBUG: Starting Stream Parse...")
            parse_stream = ijson.items(response.raw, "item")

            # Multi-threaded writer setup 
            item_queue = queue.Queue(maxsize=2000)
            num_threads = 10 
            threads = []

            def worker():
                # Create a fresh DynamoDB resource per thread to avoid lock contention
                local_db = get_db()
                local_table = local_db.Table(table_name)
                
                with local_table.batch_writer() as batch:
                    while True:
                        item = item_queue.get()
                        if item is None:
                            item_queue.task_done()
                            break
                        try:
                            batch.put_item(Item=item)
                        except Exception as e:
                            print(f"Worker error: {e}")
                        item_queue.task_done()

            # Start workers
            print(f"DEBUG: Starting {num_threads} worker threads...")
            for _ in range(num_threads):
                t = threading.Thread(target=worker)
                t.daemon = True
                t.start()
                threads.append(t)

            count = 0
            for entry in parse_stream:
                # making sure all entries have a machine id
                if not entry.get("molding_machine_id"):
                    continue

                item = {
                    "machine_id": entry.get("molding_machine_id"),
                    "timestamp": str(
                        entry.get("timestamp")
                    ), 
                    "ingest_url": url,
                    "full_data": entry.get("molding-machine-state", {}),
                }

                item_queue.put(item)

                count += 1
                if count % 1000 == 0:
                    print(f"DEBUG: Processed {count} items...")

            # Signal workers to stop
            for _ in range(num_threads):
                item_queue.put(None)

            # Wait for all threads to finish
            for t in threads:
                t.join()

            print("DEBUG: All threads finished.")

        meta_table.put_item(
            Item={
                "url": url,
                "dataset_name": dataset_name,
                "table_name": table_name,
                "last_ingested": datetime.now(timezone.utc).strftime(
                    "%Y-%m-%dT%H:%M:%S.%fZ"
                ),
                "record_count": count,
                "status": "SUCCESS",
            }
        )

        return add_cors(
            {
                "statusCode": 200,
                "body": json.dumps(
                    {"message": "Ingest successful", "records_processed": count},
                    cls=DecimalEncoder,
                ),
            }
        )

    except Exception as e:
        error_details = traceback.format_exc()
        print("DEBUG: Lambda Error")
        print(f"DEBUG: {error_details}")

        return add_cors(
            {
                "statusCode": 500,
                "body": json.dumps(
                    {"error": str(e), "stack": error_details}, cls=DecimalEncoder
                ),
            }
        )
